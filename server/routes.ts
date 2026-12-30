import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { apiCache } from "./cache.js";
import { requireAdmin } from "./auth/admin.js";
import { getSupabaseAdminClient } from "./database/supabase.js";
import {
  fetchCricbuzz,
  getProviderStatus,
  probeProviderHealth,
  UpstreamError,
} from "./cricbuzz.js";
import { getEndpointDiagnosticsReport } from "./endpointRegistry.js";
import importAdminRouter from "./import/routes.js";
import {
  adaptCommentary,
  adaptFullCommentary,
  adaptGraphs,
  adaptMatchDetails,
  adaptMatchList,
  adaptMatchPartnerships,
  adaptNewsArticle,
  adaptNewsList,
  adaptPlayerForm,
  adaptPlayerProfile,
  adaptPlayerSearch,
  adaptPointsTable,
  adaptRankings,
  adaptRecords,
  adaptRecordTypes,
  adaptScorecard,
  adaptSeriesArchive,
  adaptSeriesDetails,
  adaptSeriesList,
  adaptSeriesStats,
  adaptSeriesVenues,
  adaptSquads,
  adaptStandings,
  adaptTeamPlayers,
  adaptTeamsDirectory,
  adaptTeamStats,
  adaptVenueDetails,
  adaptVideos,
} from "./adapters.js";
import { getTeamResultsHistory } from "./teamHistoryService.js";
import {
  getFranchiseCoverageRegistry,
  getPlayerFranchiseStats,
} from "./franchiseRegistry.js";
import type {
  BattingScore,
  BowlingScore,
  PlayerFormInning,
  PlayerFormResponse,
  ScorecardResponse,
} from "../src/types/cricket.js";

const router = Router();

// Lightweight sliding-window rate limiter per IP
const hits = new Map<string, { count: number; resetAt: number }>();
router.use((req, res, next) => {
  const ip = req.ip || "local";
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || now > entry.resetAt) {
    hits.set(ip, { count: 1, resetAt: now + 60_000 });
    return next();
  }
  entry.count += 1;
  if (entry.count > 240) {
    res.status(429).json({ error: "Too many requests. Please slow down." });
    return;
  }
  next();
});

router.get("/admin/session", requireAdmin, (_req, res) => {
  res.json({ authenticated: true, admin: res.locals.adminUser });
});

router.use("/admin/import", importAdminRouter);

const ADMIN_RESOURCE_TABLES: Record<string, { table: string; orderBy: string; searchColumns: string[] }> = {
  competitions: { table: "series", orderBy: "created_at", searchColumns: ["name", "short_name"] },
  seasons: { table: "series_seasons", orderBy: "created_at", searchColumns: ["season_name", "status"] },
  matches: { table: "matches", orderBy: "start_time", searchColumns: ["match_name", "match_status", "match_format"] },
  players: { table: "players", orderBy: "created_at", searchColumns: ["name", "full_name"] },
  teams: { table: "teams", orderBy: "created_at", searchColumns: ["name", "short_name"] },
  venues: { table: "venues", orderBy: "created_at", searchColumns: ["name", "city"] },
  statistics: { table: "player_statistics", orderBy: "updated_at", searchColumns: ["format", "source"] },
  rankings: { table: "rankings", orderBy: "ranking_date", searchColumns: ["category", "format"] },
  records: { table: "records", orderBy: "record_date", searchColumns: ["category", "record_type", "format"] },
  "api-health": { table: "provider_endpoint_health", orderBy: "checked_at", searchColumns: ["provider", "endpoint", "status"] },
  media: { table: "provider_raw_data", orderBy: "retrieved_at", searchColumns: ["entity_type", "external_id", "provider"] },
  imports: { table: "import_jobs", orderBy: "created_at", searchColumns: ["job_type", "entity_type", "status"] },
};

async function countRows(table: string, filters?: (query: any) => any) {
  const supabase = getSupabaseAdminClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  let query = supabase.from(table).select("*", { count: "exact", head: true });
  if (filters) query = filters(query);
  const { count, error } = await query;
  if (error) throw error;
  return count || 0;
}

router.get("/admin/overview", requireAdmin, async (_req, res) => {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return res.status(503).json({ error: "Database is not configured." });
  try {
    const [
      competitions, seasons, matches, liveMatches, completedMatches, upcomingMatches,
      players, teams, venues, innings, battingScorecards, bowlingScorecards, deliveries, playerMatchRows, failedImports,
      recentImports, endpointHealth, lastSync,
    ] = await Promise.all([
      countRows("series"),
      countRows("series_seasons"),
      countRows("matches"),
      countRows("matches", (query) => query.eq("match_status", "live")),
      countRows("matches", (query) => query.eq("match_status", "completed")),
      countRows("matches", (query) => query.eq("match_status", "upcoming")),
      countRows("players"),
      countRows("teams"),
      countRows("venues"),
      countRows("match_innings"),
      countRows("batting_scorecards"),
      countRows("bowling_scorecards"),
      countRows("match_deliveries"),
      countRows("player_match_statistics"),
      countRows("import_jobs", (query) => query.in("status", ["failed", "completed_with_errors"])),
      supabase.from("import_jobs").select("id,job_type,entity_type,status,total_records,processed_records,failed_records,created_at,completed_at,error_summary").order("created_at", { ascending: false }).limit(8),
      supabase.from("provider_endpoint_health").select("provider,endpoint,status,http_status,duration_ms,error_code,checked_at").order("checked_at", { ascending: false }).limit(8),
      supabase.from("matches").select("last_synced_at").not("last_synced_at", "is", null).order("last_synced_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const jobsResult = recentImports as { data: unknown; error: unknown };
    const healthResult = endpointHealth as { data: unknown; error: unknown };
    const syncResult = lastSync as { data: { last_synced_at?: string } | null; error: unknown };
    const firstError = [jobsResult.error, healthResult.error, syncResult.error].find(Boolean);
    if (firstError) throw firstError;
    res.json({
      metrics: {
        competitions, seasons, matches, liveMatches, completedMatches, upcomingMatches,
        players, teams, venues, scorecards: battingScorecards + bowlingScorecards, deliveries, playerMatchRows,
      },
      failedImports,
      recentImports: jobsResult.data || [],
      providerHealth: healthResult.data || [],
      database: { status: "operational", checkedAt: new Date().toISOString() },
      lastSuccessfulSync: syncResult.data?.last_synced_at || null,
      coverage: { competitions, seasons, matches, scorecards: battingScorecards + bowlingScorecards, deliveries, playerMatchRows },
    });
  } catch (error) {
    console.error("Admin overview query failed:", error);
    res.status(503).json({ error: "Dashboard metrics could not be loaded." });
  }
});

router.get("/admin/resources/:resource", requireAdmin, async (req, res) => {
  const supabase = getSupabaseAdminClient();
  const config = ADMIN_RESOURCE_TABLES[req.params.resource];
  if (!supabase) return res.status(503).json({ error: "Database is not configured." });
  if (!config) return res.status(404).json({ error: "Admin resource was not found." });

  const page = Math.max(1, Math.min(100_000, Number(req.query.page) || 1));
  const pageSize = Math.max(1, Math.min(100, Number(req.query.pageSize) || 25));
  const search = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : "";
  const from = (page - 1) * pageSize;
  try {
    let query = supabase.from(config.table).select("*", { count: "exact" });
    if (search) {
      const safeSearch = search.replace(/[,%()]/g, " ");
      query = query.or(config.searchColumns.map((column) => `${column}.ilike.%${safeSearch}%`).join(","));
    }
    const { data, error, count } = await query.order(config.orderBy, { ascending: false, nullsFirst: false }).range(from, from + pageSize - 1);
    if (error) throw error;
    res.json({ rows: data || [], total: count || 0, page, pageSize });
  } catch (error) {
    console.error(`Admin resource query failed (${req.params.resource}):`, error);
    res.status(503).json({ error: "This database section could not be loaded." });
  }
});

router.get("/admin/administrators", requireAdmin, async (_req, res) => {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return res.status(503).json({ error: "Database is not configured." });
  try {
    const [{ data: assignments, error: assignmentsError }, { data: authUsers, error: usersError }] = await Promise.all([
      supabase.from("admin_users").select("user_id,role,created_at").order("created_at", { ascending: false }),
      supabase.auth.admin.listUsers({ page: 1, perPage: 500 }),
    ]);
    if (assignmentsError || usersError) throw assignmentsError || usersError;
    const byId = new Map(authUsers.users.map((user) => [user.id, user]));
    res.json((assignments || []).map((assignment) => {
      const user = byId.get(assignment.user_id);
      const metadataName = user?.user_metadata?.full_name || user?.user_metadata?.name;
      return {
        id: assignment.user_id,
        email: user?.email || "",
        name: String(metadataName || user?.email?.split("@")[0] || "Administrator"),
        role: assignment.role,
        createdAt: assignment.created_at,
        lastSignInAt: user?.last_sign_in_at || null,
        active: !user?.banned_until || new Date(user.banned_until).getTime() <= Date.now(),
      };
    }));
  } catch (error) {
    console.error("Admin user list failed:", error);
    res.status(503).json({ error: "Administrator records could not be loaded." });
  }
});

router.get("/admin/health", requireAdmin, async (_req, res) => {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return res.status(503).json({ databaseConfigured: false, status: "unavailable" });
  try {
    const { error } = await supabase.from("countries").select("id", { head: true, count: "exact" }).limit(1);
    if (error) throw error;
    res.json({ databaseConfigured: true, status: "operational", checkedAt: new Date().toISOString() });
  } catch {
    res.status(503).json({ databaseConfigured: true, status: "degraded", checkedAt: new Date().toISOString() });
  }
});

const idSchema = z.string().regex(/^\d{1,12}$/, "Invalid numeric ID");
const queryStrSchema = z.string().trim().min(1).max(80);
const teamTypeSchema = z
  .enum(["international", "league", "domestic", "women"])
  .default("international");
const rankCatSchema = z
  .enum(["batting", "bowling", "allrounder", "teams"])
  .default("batting");
const genderSchema = z.enum(["men", "women"]).default("men");
const formatSchema = z.enum(["test", "odi", "t20"]).default("test");
const statsTypeSchema = z
  .string()
  .regex(/^[a-z0-9-]{2,60}$/, "Invalid stats type")
  .default("most-runs");

// Optional CORS support for split-origin production deployments
const allowedOrigin = process.env.CORS_ORIGIN?.trim();
router.use((req, res, next) => {
  res.setHeader(
    "Access-Control-Expose-Headers",
    "X-Cache-State, X-Cache-Timestamp, X-Provider-State, Retry-After"
  );
  if (allowedOrigin && req.headers.origin === allowedOrigin) {
    res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
    res.setHeader("Vary", "Origin");
  }
  next();
});

async function sendCached<T>(
  res: Response,
  cacheKey: string,
  ttlMs: number,
  loader: () => Promise<T>,
  staleExtraMs = 30 * 60_000
) {
  const start = Date.now();
  try {
    const result = await apiCache.getOrLoad(cacheKey, ttlMs, loader, staleExtraMs);
    const provider = getProviderStatus();
    const cacheState = result.stale ? "stale" : result.cached ? "hit" : "miss";

    res.setHeader("X-Cache-State", cacheState);
    res.setHeader("X-Cache-Timestamp", result.cachedAt);
    res.setHeader("X-Provider-State", provider.status);

    if (cacheState !== "hit") {
      console.log(
        JSON.stringify({
          ts: new Date().toISOString(),
          scope: "api-route",
          event: cacheState === "stale" ? "response_stale" : "response_fresh",
          key: cacheKey,
          durationMs: Date.now() - start,
          cachedAt: result.cachedAt,
          providerState: provider.status,
        })
      );
    }

    res.json(result.data);
  } catch (err) {
    const provider = getProviderStatus();
    const durationMs = Date.now() - start;

    if (err instanceof UpstreamError) {
      res.setHeader("X-Cache-State", "miss");
      res.setHeader("X-Provider-State", provider.status);
      if (err.retryAfterSeconds && err.retryAfterSeconds > 0) {
        res.setHeader("Retry-After", String(err.retryAfterSeconds));
      }
      console.warn(
        JSON.stringify({
          ts: new Date().toISOString(),
          scope: "api-route",
          event: "response_error",
          key: cacheKey,
          status: err.status,
          code: err.code,
          retryable: err.retryable,
          durationMs,
          providerState: provider.status,
        })
      );
      res.status(err.status).json({
        error: err.message,
        code: err.code,
        status: err.status,
        retryable: err.retryable,
        providerState: provider.status,
        cachedAvailable: false,
        retryAfterSeconds: err.retryAfterSeconds ?? null,
      });
      return;
    }

    console.error(
      JSON.stringify({
        ts: new Date().toISOString(),
        scope: "api-route",
        event: "response_unexpected_error",
        key: cacheKey,
        durationMs,
        providerState: provider.status,
      })
    );
    res.status(502).json({
      error: "Unable to load cricket data right now.",
      code: "UPSTREAM_ERROR",
      status: 502,
      retryable: true,
      providerState: provider.status,
      cachedAvailable: false,
      retryAfterSeconds: null,
    });
  }
}

function handleZodError(res: Response, err: z.ZodError) {
  res.status(400).json({
    error: err.issues[0]?.message || "Invalid request parameters",
    code: "VALIDATION_ERROR",
    status: 400,
    retryable: false,
  });
}

function oversToBalls(overs: string): number {
  const parsed = /^(\d+)(?:\.(\d))?$/.exec(overs);
  if (!parsed) return 0;
  return Number(parsed[1]) * 6 + Number(parsed[2] || 0);
}

function ballsToOvers(balls: number): string {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

function enrichPlayerHistoryInning(
  inning: PlayerFormInning,
  scorecard: ScorecardResponse,
  playerId: string,
  type: "batting" | "bowling"
): PlayerFormInning | null {
  const appearances = scorecard.innings.flatMap((card) => {
    const stats =
      type === "batting"
        ? card.batting.find((row) => row.playerId === playerId)
        : card.bowling.find((row) => row.playerId === playerId);
    if (!stats) return [];
    return [{ card, stats }];
  });
  if (appearances.length === 0) return null;

  if (type === "batting") {
    const matchingScore = appearances.find(
      ({ stats }) =>
        "runs" in stats &&
        "balls" in stats &&
        (inning.runs === undefined || inning.runs === null || stats.runs === inning.runs) &&
        (inning.balls === undefined || inning.balls === null || stats.balls === inning.balls)
    );
    const score = matchingScore || appearances[0];
    const batters = matchingScore
      ? [matchingScore.stats as BattingScore]
      : appearances.map(({ stats }) => stats as BattingScore);
    const runs = batters.reduce((total, batter) => total + batter.runs, 0);
    const balls = batters.reduce((total, batter) => total + batter.balls, 0);
    const dismissal = batters
      .filter((batter) => !batter.isNotOut && batter.dismissal)
      .map((batter) => batter.dismissal)
      .join("; ");
    return {
      ...inning,
      team: score.card.battingTeam.name,
      opponent: score.card.bowlingTeam.name,
      runs,
      balls,
      fours: batters.reduce((total, batter) => total + batter.fours, 0),
      sixes: batters.reduce((total, batter) => total + batter.sixes, 0),
      strikeRate: balls > 0 ? Math.round((runs * 100 / balls) * 100) / 100 : null,
      dismissal: dismissal || (batters.every((batter) => batter.isNotOut) ? "Not out" : null),
    };
  }

  const bowlers = appearances.map(({ stats }) => stats as BowlingScore);
  const balls = bowlers.reduce((total, bowler) => total + oversToBalls(bowler.overs), 0);
  const runs = bowlers.reduce((total, bowler) => total + bowler.runs, 0);
  const wickets = bowlers.reduce((total, bowler) => total + bowler.wickets, 0);
  const best = [...bowlers].sort(
    (a, b) => b.wickets - a.wickets || a.runs - b.runs
  )[0];
  return {
    ...inning,
    team: appearances[0].card.bowlingTeam.name,
    opponent: appearances[0].card.battingTeam.name,
    overs: ballsToOvers(balls),
    maidens: bowlers.reduce((total, bowler) => total + bowler.maidens, 0),
    runsConceded: runs,
    wickets,
    economy: balls > 0 ? Math.round((runs * 6 / balls) * 100) / 100 : null,
    bestBowling: best ? `${best.wickets}-${best.runs}` : null,
  };
}

async function loadPlayerHistory(
  playerId: string,
  type: "batting" | "bowling"
): Promise<PlayerFormResponse> {
  let source: PlayerFormResponse["source"] = "/players/form";
  let form: PlayerFormResponse;

  try {
    form = adaptPlayerForm(
      await fetchCricbuzz("/players/form", { player: playerId, type }),
      playerId
    );
    if (form.innings.length === 0) {
      source = "/players/matches";
      form = adaptPlayerForm(
        await fetchCricbuzz("/players/matches", { player: playerId, type }),
        playerId
      );
    }
  } catch (error) {
    if (!(error instanceof UpstreamError) || error.code !== "UPSTREAM_NOT_FOUND") {
      throw error;
    }
    source = "/players/matches";
    form = adaptPlayerForm(
      await fetchCricbuzz("/players/matches", { player: playerId, type }),
      playerId
    );
  }

  const scorecardResults = await Promise.all(
    [...new Set(form.innings.map((inning) => inning.matchId).filter(
      (matchId): matchId is string => Boolean(matchId)
    ))].map(async (matchId) => {
      try {
        const cached = await apiCache.getOrLoad(
          `player-history:scorecard:${matchId}`,
          24 * 60 * 60_000,
          async () =>
            adaptScorecard(await fetchCricbuzz("/matches/scorecard", { match: matchId }), matchId),
          7 * 24 * 60 * 60_000
        );
        return [matchId, cached.data] as const;
      } catch (error) {
        console.warn(
          JSON.stringify({
            ts: new Date().toISOString(),
            scope: "player-history",
            event: "scorecard_enrichment_failed",
            matchId,
            code: error instanceof UpstreamError ? error.code : "UPSTREAM_ERROR",
          })
        );
        return [matchId, null] as const;
      }
    })
  );
  const scorecards = new Map(scorecardResults);
  let scorecardFailures = scorecardResults.filter(([, scorecard]) => scorecard === null).length;
  const seenMatchIds = new Set<string>();
  const innings = form.innings.flatMap((inning) => {
    if (!inning.matchId) return [inning];
    if (seenMatchIds.has(inning.matchId)) return [];
    seenMatchIds.add(inning.matchId);
    const scorecard = scorecards.get(inning.matchId);
    if (!scorecard) return [inning];
    const enriched = enrichPlayerHistoryInning(inning, scorecard, playerId, type);
    if (!enriched) {
      scorecardFailures += 1;
      return [];
    }
    return [enriched];
  });

  return {
    ...form,
    type,
    innings,
    source,
    coverage:
      innings.length > 0
        ? "partial"
        : scorecardFailures > 0
          ? "unavailable"
          : "no-recorded-performance",
    scorecardFailures,
    note:
      source === "/players/matches"
        ? "The player-form endpoint had no data for this category. The provider's player-matches endpoint was checked as a fallback; its history is limited and cannot be paginated."
        : form.note ||
          "The provider returns recent International, IPL and WPL history only; older records and unsupported competitions are not exposed by this endpoint.",
  };
}

// Health check distinguishing backend status, provider status, and cache availability
router.get("/health", async (req: Request, res: Response) => {
  const shouldProbe = req.query.probe === "true";
  const probe = shouldProbe ? await probeProviderHealth() : null;
  const provider = getProviderStatus();
  const cache = apiCache.getStats();

  res.status(200).json({
    status: "ok",
    backend: "operational",
    provider: {
      ...provider,
      ...(probe ? { probe } : {}),
    },
    cache,
    timestamp: new Date().toISOString(),
  });
});

// Development-only endpoint diagnostic report (returns 404 in production)
router.get("/diagnostics/endpoints", (_req: Request, res: Response) => {
  if (process.env.NODE_ENV === "production") {
    res.status(404).json({
      error: "Not found",
      code: "NOT_FOUND",
      status: 404,
      retryable: false,
    });
    return;
  }
  res.status(200).json({
    environment: process.env.NODE_ENV || "development",
    provider: getProviderStatus(),
    cache: apiCache.getStats(),
    endpoints: getEndpointDiagnosticsReport(),
    timestamp: new Date().toISOString(),
  });
});

// Matches (extended stale windows so temporary Render 502s fall back to last cached snapshot)
router.get("/matches/live", (_req, res) =>
  sendCached(
    res,
    "matches:live",
    15_000,
    async () => adaptMatchList(await fetchCricbuzz("/matches/live")),
    30 * 60_000
  )
);

router.get("/matches/recent", (_req, res) =>
  sendCached(
    res,
    "matches:recent",
    5 * 60_000,
    async () => adaptMatchList(await fetchCricbuzz("/matches/recent")),
    60 * 60_000
  )
);

router.get("/matches/upcoming", (_req, res) =>
  sendCached(
    res,
    "matches:upcoming",
    10 * 60_000,
    async () => adaptMatchList(await fetchCricbuzz("/matches/upcoming")),
    2 * 60 * 60_000
  )
);

router.get("/matches/details", (req, res) => {
  const parsed = idSchema.safeParse(req.query.matchId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  sendCached(res, `match:details:${id}`, 10_000, async () => {
    const teamFlags: Record<string, string | null> = {};
    const fallbackInnings: {
      inningsId: number;
      teamId: string;
      runs: number;
      wickets: number;
      overs: string;
      isDeclared?: boolean;
      isFollowOn?: boolean;
    }[] = [];

    // Pull team flags and previously known innings from cached match lists (zero extra upstream calls)
    for (const key of ["matches:live", "matches:recent", "matches:upcoming"]) {
      const cachedList = apiCache.get<{ matches?: Array<Record<string, any>> }>(key);
      const found = cachedList?.value?.matches?.find((m) => String(m.id) === id);
      if (!found) continue;
      for (const side of [found.team1, found.team2]) {
        if (!side?.id) continue;
        if (side.flag && !teamFlags[String(side.id)]) {
          teamFlags[String(side.id)] = String(side.flag);
        }
        if (Array.isArray(side.innings)) {
          for (const inn of side.innings) {
            if (inn && typeof inn === "object") {
              fallbackInnings.push({
                inningsId: Number(inn.inningsId),
                teamId: String(inn.teamId || side.id),
                runs: Number(inn.runs) || 0,
                wickets: Number(inn.wickets) || 0,
                overs: String(inn.overs ?? "0.0"),
                isDeclared: Boolean(inn.isDeclared),
                isFollowOn: Boolean(inn.isFollowOn),
              });
            }
          }
        }
      }
    }

    // Also pull cached scorecard innings as a non-destructive fallback
    const cachedScorecard = apiCache.get<{
      innings?: Array<{
        id: number;
        battingTeam?: { id?: string; flag?: string | null };
        totalRuns: number;
        wickets: number;
        overs: string;
        isDeclared?: boolean;
        isFollowOn?: boolean;
        hasStarted?: boolean;
      }>;
    }>(`match:scorecard:${id}`);
    if (cachedScorecard?.value?.innings) {
      for (const inn of cachedScorecard.value.innings) {
        if (!inn?.battingTeam?.id) continue;
        if (inn.battingTeam.flag && !teamFlags[String(inn.battingTeam.id)]) {
          teamFlags[String(inn.battingTeam.id)] = String(inn.battingTeam.flag);
        }
        if (inn.hasStarted !== false) {
          fallbackInnings.push({
            inningsId: Number(inn.id),
            teamId: String(inn.battingTeam.id),
            runs: Number(inn.totalRuns) || 0,
            wickets: Number(inn.wickets) || 0,
            overs: String(inn.overs ?? "0.0"),
            isDeclared: Boolean(inn.isDeclared),
            isFollowOn: Boolean(inn.isFollowOn),
          });
        }
      }
    }

    const cachedLiveScore = apiCache.get<{ live?: { innings?: unknown } | null }>(
      `match:live-score:${id}`
    );

    return adaptMatchDetails(await fetchCricbuzz("/matches/details", { match: id }), {
      teamFlags,
      fallbackInnings,
      extraLiveInningsRaw: cachedLiveScore?.value?.live?.innings,
    });
  });
});

router.get("/matches/live-score", (req, res) => {
  const parsed = idSchema.safeParse(req.query.matchId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  sendCached(res, `match:live-score:${id}`, 8_000, async () =>
    fetchCricbuzz("/matches/live-score", { match: id })
  );
});

router.get("/matches/scorecard", (req, res) => {
  const parsed = idSchema.safeParse(req.query.matchId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  sendCached(res, `match:scorecard:${id}`, 20_000, async () => {
    const activeBatterIds = new Set<string>();
    let liveInningsId: number | undefined;
    const cachedDetails = apiCache.get<{
      live?: {
        inningsId?: number;
        striker?: { id?: string } | null;
        nonStriker?: { id?: string } | null;
      } | null;
    }>(`match:details:${id}`);
    if (cachedDetails?.value?.live) {
      liveInningsId = cachedDetails.value.live.inningsId;
      if (cachedDetails.value.live.striker?.id) {
        activeBatterIds.add(String(cachedDetails.value.live.striker.id));
      }
      if (cachedDetails.value.live.nonStriker?.id) {
        activeBatterIds.add(String(cachedDetails.value.live.nonStriker.id));
      }
    }
    const cachedLiveScore = apiCache.get<{
      live?: {
        innings_id?: number;
        striker?: { id?: string | number } | null;
        non_striker?: { id?: string | number } | null;
      } | null;
    }>(`match:live-score:${id}`);
    if (cachedLiveScore?.value?.live) {
      if (!liveInningsId && cachedLiveScore.value.live.innings_id) {
        liveInningsId = Number(cachedLiveScore.value.live.innings_id);
      }
      if (cachedLiveScore.value.live.striker?.id) {
        activeBatterIds.add(String(cachedLiveScore.value.live.striker.id));
      }
      if (cachedLiveScore.value.live.non_striker?.id) {
        activeBatterIds.add(String(cachedLiveScore.value.live.non_striker.id));
      }
    }
    return adaptScorecard(
      await fetchCricbuzz("/matches/scorecard", { match: id }),
      id,
      activeBatterIds.size > 0
        ? { inningsId: liveInningsId, activeBatterIds }
        : undefined
    );
  });
});

router.get("/matches/commentary", (req, res) => {
  const parsed = idSchema.safeParse(req.query.matchId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  const before =
    typeof req.query.before === "string" && /^\d{1,16}$/.test(req.query.before)
      ? req.query.before
      : undefined;
  sendCached(
    res,
    `match:commentary:${id}:${before || "latest"}`,
    8_000,
    async () =>
      adaptCommentary(
        await fetchCricbuzz("/matches/commentary", { match: id, before }),
        id
      )
  );
});

const inningsParamSchema = z
  .string()
  .regex(/^[1-4]$/, "Invalid innings number")
  .transform((v) => Number(v));

router.get("/matches/full-commentary", async (req, res) => {
  const parsed = idSchema.safeParse(req.query.matchId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;

  let requestedInnings = 0;
  if (req.query.innings !== undefined) {
    const innParsed = inningsParamSchema.safeParse(String(req.query.innings));
    if (!innParsed.success) return handleZodError(res, innParsed.error);
    requestedInnings = innParsed.data;
  }

  // Derive known innings IDs from scorecard cache/endpoint if available so tabs match real innings
  let knownInningsIds: number[] = [];
  try {
    const sc = await apiCache.getOrLoad(`match:scorecard:${id}`, 20_000, async () =>
      adaptScorecard(await fetchCricbuzz("/matches/scorecard", { match: id }), id)
    );
    knownInningsIds = sc.data.innings.map((inn) => inn.id).filter((n) => n >= 1 && n <= 4);
  } catch {
    knownInningsIds = [];
  }

  const targetInnings =
    requestedInnings > 0
      ? requestedInnings
      : knownInningsIds.length > 0
        ? Math.max(...knownInningsIds)
        : 1;

  sendCached(
    res,
    `match:full-commentary:${id}:${targetInnings}`,
    15_000,
    async () => {
      const raw = await fetchCricbuzz("/matches/full-commentary", {
        match: id,
        innings: String(targetInnings),
      });
      return adaptFullCommentary(raw, id, targetInnings, knownInningsIds);
    }
  );
});

router.get("/matches/squads", (req, res) => {
  const parsed = idSchema.safeParse(req.query.matchId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  sendCached(res, `match:squads:${id}`, 10 * 60_000, async () =>
    adaptSquads(await fetchCricbuzz("/matches/squads", { match: id }))
  );
});

// Negative-cache matches where /matches/graphs returned 404 so we never hammer upstream
const unavailableGraphsCache = new Map<string, { expiresAt: number; reason: string; code: string }>();

router.get("/matches/graphs", (req, res) => {
  const parsed = idSchema.safeParse(req.query.matchId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;

  // Check cached negative lookup
  const neg = unavailableGraphsCache.get(id);
  if (neg && Date.now() < neg.expiresAt) {
    res.status(404).json({
      error: neg.reason,
      code: neg.code,
      status: 404,
      retryable: false,
      providerState: getProviderStatus().status,
      cachedAvailable: false,
      retryAfterSeconds: null,
    });
    return;
  }

  // Guard TEST format matches when details are already cached (upstream returned 502 on Test graphs)
  const cachedDetails = apiCache.get<{ match?: { format?: string } }>(`match:details:${id}`);
  if (cachedDetails?.value?.match?.format === "TEST") {
    const reason = "Match graphs are not supported for Test matches by the cricket data provider.";
    unavailableGraphsCache.set(id, {
      expiresAt: Date.now() + 60 * 60_000,
      reason,
      code: "GRAPH_UNAVAILABLE_FORMAT",
    });
    res.status(404).json({
      error: reason,
      code: "GRAPH_UNAVAILABLE_FORMAT",
      status: 404,
      retryable: false,
      providerState: getProviderStatus().status,
      cachedAvailable: false,
      retryAfterSeconds: null,
    });
    return;
  }

  sendCached(
    res,
    `match:graphs:${id}`,
    30_000,
    async () => {
      try {
        return adaptGraphs(await fetchCricbuzz("/matches/graphs", { match: id }));
      } catch (err) {
        if (err instanceof UpstreamError && err.status === 404) {
          unavailableGraphsCache.set(id, {
            expiresAt: Date.now() + 10 * 60_000,
            reason: "Match graphs are not available for this match from the data provider.",
            code: "UPSTREAM_NOT_FOUND",
          });
        }
        throw err;
      }
    },
    60 * 60_000
  );
});

router.get("/matches/partnerships", (req, res) => {
  const parsed = idSchema.safeParse(req.query.matchId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  sendCached(res, `match:partnerships:${id}`, 30_000, async () =>
    adaptMatchPartnerships(await fetchCricbuzz("/matches/partnerships", { match: id }), id)
  );
});

router.get("/matches/news", (req, res) => {
  const parsed = idSchema.safeParse(req.query.matchId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  sendCached(res, `match:news:${id}`, 10 * 60_000, async () =>
    adaptNewsList(await fetchCricbuzz("/matches/news", { match: id }))
  );
});

router.get("/matches/player-performance", (req, res) => {
  const matchParsed = idSchema.safeParse(req.query.matchId);
  const playerParsed = idSchema.safeParse(req.query.playerId);
  if (!matchParsed.success) return handleZodError(res, matchParsed.error);
  if (!playerParsed.success) return handleZodError(res, playerParsed.error);
  sendCached(
    res,
    `match:player-perf:${matchParsed.data}:${playerParsed.data}`,
    10 * 60_000,
    async () =>
      fetchCricbuzz("/matches/player-performance", {
        match: matchParsed.data,
        player: playerParsed.data,
      }),
    6 * 60 * 60_000
  );
});

const seriesTypeSchema = z
  .enum(["all", "international", "league", "domestic", "women"])
  .default("all");
const yearSchema = z
  .string()
  .regex(/^(all|(18|19|20)\d{2})$/, "Invalid year");
const archiveYearSchema = z
  .string()
  .regex(/^(19|20)\d{2}$/, "Invalid archive year");
const teamOrAllSchema = z
  .string()
  .regex(/^(all|\d{1,12})$/, "Invalid team filter")
  .default("all");

// Series
router.get("/series", (req, res) => {
  const parsed = seriesTypeSchema.safeParse(req.query.type || "all");
  if (!parsed.success) return handleZodError(res, parsed.error);
  const type = parsed.data;
  sendCached(res, `series:${type}`, 15 * 60_000, async () =>
    adaptSeriesList(await fetchCricbuzz("/series", { type }), type)
  );
});

router.get("/series/archive", (req, res) => {
  const parsed = archiveYearSchema.safeParse(req.query.year || String(new Date().getFullYear()));
  if (!parsed.success) return handleZodError(res, parsed.error);
  const year = parsed.data;
  // Historical archive data changes rarely; cache for 6 hours
  sendCached(res, `series:archive:${year}`, 6 * 60 * 60_000, async () =>
    adaptSeriesArchive(await fetchCricbuzz("/series/archive", { year }), year)
  );
});

router.get("/series/details", (req, res) => {
  const parsed = idSchema.safeParse(req.query.seriesId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  sendCached(res, `series:details:${id}`, 30 * 60_000, async () =>
    adaptSeriesDetails(await fetchCricbuzz("/series/details", { series: id }))
  );
});

router.get("/series/matches", (req, res) => {
  const parsed = idSchema.safeParse(req.query.seriesId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  sendCached(res, `series:matches:${id}`, 2 * 60_000, async () =>
    adaptMatchList(await fetchCricbuzz("/series/matches", { series: id }))
  );
});

router.get("/series/points-table", (req, res) => {
  const parsed = idSchema.safeParse(req.query.seriesId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  sendCached(res, `series:points:${id}`, 2 * 60_000, async () =>
    adaptPointsTable(await fetchCricbuzz("/series/points-table", { series: id }), id)
  );
});

router.get("/series/stats", (req, res) => {
  const parsed = idSchema.safeParse(req.query.seriesId);
  const st = statsTypeSchema.safeParse(req.query.statsType || "most-runs");
  if (!parsed.success) return handleZodError(res, parsed.error);
  if (!st.success) return handleZodError(res, st.error);
  const id = parsed.data;
  sendCached(res, `series:stats:${id}:${st.data}`, 10 * 60_000, async () =>
    adaptSeriesStats(
      await fetchCricbuzz("/series/stats", { series: id, stats_type: st.data }),
      id
    )
  );
});

router.get("/series/venues", (req, res) => {
  const parsed = idSchema.safeParse(req.query.seriesId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  sendCached(res, `series:venues:${id}`, 6 * 60 * 60_000, async () =>
    adaptSeriesVenues(await fetchCricbuzz("/series/venues", { series: id }))
  );
});

router.get("/series/news", (req, res) => {
  const parsed = idSchema.safeParse(req.query.seriesId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  sendCached(res, `series:news:${id}`, 10 * 60_000, async () =>
    adaptNewsList(await fetchCricbuzz("/series/news", { series: id }))
  );
});

router.get("/series/squads", (req, res) => {
  const parsed = idSchema.safeParse(req.query.seriesId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  sendCached(
    res,
    `series:squads:${id}`,
    60 * 60_000,
    async () => fetchCricbuzz("/series/squads", { series: id }),
    12 * 60 * 60_000
  );
});

router.get("/series/squad-players", (req, res) => {
  const seriesParsed = idSchema.safeParse(req.query.seriesId);
  const squadParsed = idSchema.safeParse(req.query.squadId);
  if (!seriesParsed.success) return handleZodError(res, seriesParsed.error);
  if (!squadParsed.success) return handleZodError(res, squadParsed.error);
  sendCached(
    res,
    `series:squad-players:${seriesParsed.data}:${squadParsed.data}`,
    60 * 60_000,
    async () =>
      fetchCricbuzz("/series/squad-players", {
        series: seriesParsed.data,
        squad: squadParsed.data,
      }),
    12 * 60 * 60_000
  );
});

// Franchise historical coverage registry (independent per league)
const competitionIdSchema = z
  .string()
  .regex(/^[a-z0-9-]{2,24}$/, "Invalid competition ID")
  .optional();

router.get("/franchise/coverage", async (req, res) => {
  const compParsed = competitionIdSchema.safeParse(
    typeof req.query.competition === "string" && req.query.competition.trim()
      ? req.query.competition.trim().toLowerCase()
      : undefined
  );
  if (!compParsed.success) return handleZodError(res, compParsed.error);
  const forceRefresh = req.query.refresh === "true";
  try {
    const result = await getFranchiseCoverageRegistry({
      competitionId: compParsed.data,
      forceRefresh,
    });
    const cacheState = result.stale ? "stale" : result.cached ? "hit" : "miss";
    res.setHeader("X-Cache-State", cacheState);
    res.setHeader("X-Cache-Timestamp", result.cachedAt);
    res.setHeader("X-Provider-State", getProviderStatus().status);
    res.json(result.data);
  } catch (err) {
    res.status(err instanceof UpstreamError ? err.status : 502).json({
      error:
        err instanceof Error
          ? err.message
          : "Unable to load franchise coverage registry right now.",
      code: err instanceof UpstreamError ? err.code : "UPSTREAM_ERROR",
      status: err instanceof UpstreamError ? err.status : 502,
      retryable: err instanceof UpstreamError ? err.retryable : true,
    });
  }
});

// Teams
router.get("/teams", (req, res) => {
  const parsed = teamTypeSchema.safeParse(req.query.type || "international");
  if (!parsed.success) return handleZodError(res, parsed.error);
  const type = parsed.data;
  sendCached(res, `teams:${type}`, 60 * 60_000, async () =>
    adaptTeamsDirectory(await fetchCricbuzz("/teams", { type }))
  );
});

router.get("/teams/details", (req, res) => {
  const parsed = idSchema.safeParse(req.query.teamId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  sendCached(res, `team:details:${id}`, 30 * 60_000, async () => {
    const raw = (await fetchCricbuzz("/teams/details", { team: id })) as Record<string, any>;
    return {
      id: String(raw.id ?? id),
      name: String(raw.name ?? "Team"),
      shortName: String(raw.short_name ?? ""),
      flag: typeof raw.flag === "string" ? raw.flag : null,
      isFullMember: Boolean(raw.is_full_member),
      news: adaptNewsList({ stories: raw.news || [] }),
    };
  });
});

router.get("/teams/players", (req, res) => {
  const parsed = idSchema.safeParse(req.query.teamId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  sendCached(res, `team:players:${id}`, 60 * 60_000, async () =>
    adaptTeamPlayers(await fetchCricbuzz("/teams/players", { team: id }), id)
  );
});

router.get("/teams/schedule", (req, res) => {
  const parsed = idSchema.safeParse(req.query.teamId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  sendCached(res, `team:schedule:${id}`, 10 * 60_000, async () =>
    adaptMatchList(await fetchCricbuzz("/teams/schedule", { team: id }))
  );
});

router.get("/teams/results", async (req, res) => {
  const parsed = idSchema.safeParse(req.query.teamId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  const forceRefresh = req.query.refresh === "true";
  const start = Date.now();
  try {
    const result = await getTeamResultsHistory(id, { forceRefresh });
    const provider = getProviderStatus();
    const cacheState = result.stale ? "stale" : result.cached ? "hit" : "miss";
    res.setHeader("X-Cache-State", cacheState);
    res.setHeader("X-Cache-Timestamp", result.cachedAt);
    res.setHeader("X-Provider-State", provider.status);
    if (cacheState !== "hit") {
      console.log(
        JSON.stringify({
          ts: new Date().toISOString(),
          scope: "api-route",
          event: "team_results_history",
          teamId: id,
          totalMatches: result.data.matchCount,
          seasons: result.data.meta.seasonsDiscovered.length,
          seriesChecked: result.data.meta.seriesCheckedCount,
          durationMs: Date.now() - start,
        })
      );
    }
    res.json(result.data);
  } catch (err) {
    const provider = getProviderStatus();
    res.status(err instanceof UpstreamError ? err.status : 502).json({
      error:
        err instanceof Error
          ? err.message
          : "Unable to load team results right now.",
      code: err instanceof UpstreamError ? err.code : "UPSTREAM_ERROR",
      status: err instanceof UpstreamError ? err.status : 502,
      retryable: err instanceof UpstreamError ? err.retryable : true,
      providerState: provider.status,
      cachedAvailable: false,
      retryAfterSeconds: null,
    });
  }
});

router.get("/teams/stats", (req, res) => {
  const team = idSchema.safeParse(req.query.teamId);
  const st = statsTypeSchema.safeParse(req.query.statsType || "most-runs");
  const fmt = formatSchema.safeParse(req.query.format || "test");
  const yr = yearSchema.safeParse(req.query.year || "all");
  const opp = teamOrAllSchema.safeParse(req.query.opponent || "all");
  if (!team.success) return handleZodError(res, team.error);
  if (!st.success) return handleZodError(res, st.error);
  if (!fmt.success) return handleZodError(res, fmt.error);
  if (!yr.success) return handleZodError(res, yr.error);
  if (!opp.success) return handleZodError(res, opp.error);
  const currentYear = new Date().getUTCFullYear();
  const isHistoricalYear = yr.data !== "all" && Number(yr.data) < currentYear;
  const ttlMs = isHistoricalYear ? 24 * 60 * 60_000 : 60 * 60_000;
  const staleExtraMs = isHistoricalYear ? 7 * 24 * 60 * 60_000 : 12 * 60 * 60_000;
  sendCached(
    res,
    `team:stats:${team.data}:${st.data}:${fmt.data}:${yr.data}:${opp.data}`,
    ttlMs,
    async () =>
      adaptTeamStats(
        await fetchCricbuzz("/teams/stats", {
          team: team.data,
          stats_type: st.data,
          format: fmt.data,
          year: yr.data,
          opponent: opp.data,
        }),
        team.data
      ),
    staleExtraMs
  );
});

// Players
router.get("/players/trending", (_req, res) =>
  sendCached(res, "players:trending", 15 * 60_000, async () =>
    adaptPlayerSearch(await fetchCricbuzz("/players/trending"))
  )
);

router.get("/players/search", (req, res) => {
  const parsed = queryStrSchema.safeParse(req.query.query);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const q = parsed.data;
  sendCached(res, `players:search:${q.toLowerCase()}`, 10 * 60_000, async () =>
    adaptPlayerSearch(await fetchCricbuzz("/players/search", { query: q }))
  );
});

router.get("/players/details", (req, res) => {
  const parsed = idSchema.safeParse(req.query.playerId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  sendCached(res, `player:details:${id}`, 60 * 60_000, async () =>
    adaptPlayerProfile(await fetchCricbuzz("/players/details", { player: id }))
  );
});

router.get("/players/form", async (req, res) => {
  const parsed = idSchema.safeParse(req.query.playerId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  const type = req.query.type === "bowling" ? "bowling" : "batting";
  const matchType =
    typeof req.query.matchType === "string" && /^[1-3]$/.test(req.query.matchType)
      ? req.query.matchType
      : undefined;

  // Upstream /players/form only accepts 'player' and 'type' (rejects page, next_date, match_type, team, year with HTTP 400).
  const key = `player:form:${id}:${type}`;
  try {
    const result = await apiCache.getOrLoad(
      key,
      15 * 60_000,
      async () => loadPlayerHistory(id, type),
      6 * 60 * 60_000
    );
    const cacheState = result.stale ? "stale" : result.cached ? "hit" : "miss";
    res.setHeader("X-Cache-State", cacheState);
    res.setHeader("X-Cache-Timestamp", result.cachedAt);
    res.setHeader("X-Provider-State", getProviderStatus().status);

    let data = result.data;
    if (matchType) {
      const targetFmt =
        matchType === "1" ? "test" : matchType === "2" ? "odi" : "t20";
      data = {
        ...data,
        innings: data.innings.filter((inn) =>
          (inn.format || "").toLowerCase().includes(targetFmt)
        ),
      };
    }
    res.json(data);
  } catch (err) {
    res.status(err instanceof UpstreamError ? err.status : 502).json({
      error: err instanceof Error ? err.message : "Unable to load player form.",
      code: err instanceof UpstreamError ? err.code : "UPSTREAM_ERROR",
      status: err instanceof UpstreamError ? err.status : 502,
      retryable: err instanceof UpstreamError ? err.retryable : true,
    });
  }
});

router.get("/players/matches", (req, res) => {
  const parsed = idSchema.safeParse(req.query.playerId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  const type = req.query.type === "bowling" ? "bowling" : "batting";
  sendCached(
    res,
    `player:matches:${id}:${type}`,
    15 * 60_000,
    async () =>
      fetchCricbuzz("/players/matches", {
        player: id,
        type,
      }),
    6 * 60 * 60_000
  );
});

router.get("/players/news", (req, res) => {
  const parsed = idSchema.safeParse(req.query.playerId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  sendCached(res, `player:news:${id}`, 15 * 60_000, async () =>
    adaptNewsList(await fetchCricbuzz("/players/news", { player: id }))
  );
});

router.get("/players/franchise-stats", async (req, res) => {
  const parsed = idSchema.safeParse(req.query.playerId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  const forceRefresh = req.query.refresh === "true";
  try {
    const result = await getPlayerFranchiseStats(id, { forceRefresh });
    const cacheState = result.stale ? "stale" : result.cached ? "hit" : "miss";
    res.setHeader("X-Cache-State", cacheState);
    res.setHeader("X-Cache-Timestamp", result.cachedAt);
    res.setHeader("X-Provider-State", getProviderStatus().status);
    res.json(result.data);
  } catch (err) {
    res.status(err instanceof UpstreamError ? err.status : 502).json({
      error:
        err instanceof Error
          ? err.message
          : "Unable to load franchise player statistics right now.",
      code: err instanceof UpstreamError ? err.code : "UPSTREAM_ERROR",
      status: err instanceof UpstreamError ? err.status : 502,
      retryable: err instanceof UpstreamError ? err.retryable : true,
    });
  }
});

// Rankings & Records
router.get("/rankings", (req, res) => {
  const cat = rankCatSchema.safeParse(req.query.category || "batting");
  const gen = genderSchema.safeParse(req.query.gender || "men");
  if (!cat.success) return handleZodError(res, cat.error);
  if (!gen.success) return handleZodError(res, gen.error);
  sendCached(
    res,
    `rankings:${cat.data}:${gen.data}`,
    6 * 60 * 60_000,
    async () =>
      adaptRankings(
        await fetchCricbuzz("/rankings", {
          category: cat.data,
          gender: gen.data,
        })
      )
  );
});

router.get("/standings", (req, res) => {
  const fmt = req.query.format === "odi" ? "odi" : "test";
  const season =
    typeof req.query.season === "string" && /^\d{1,8}$/.test(req.query.season)
      ? req.query.season
      : undefined;
  sendCached(
    res,
    `standings:${fmt}:${season || "current"}`,
    60 * 60_000,
    async () =>
      adaptStandings(
        await fetchCricbuzz("/standings", {
          format: fmt,
          ...(season ? { season } : {}),
        })
      ),
    12 * 60 * 60_000
  );
});

router.get("/records/types", (_req, res) =>
  sendCached(res, "records:types", 24 * 60 * 60_000, async () =>
    adaptRecordTypes(await fetchCricbuzz("/records/types"))
  )
);

router.get("/records", (req, res) => {
  const st = statsTypeSchema.safeParse(req.query.statsType || "most-runs");
  const fmt = formatSchema.safeParse(req.query.format || "test");
  const yr = yearSchema.safeParse(req.query.year || "all");
  const tm = teamOrAllSchema.safeParse(req.query.team || "all");
  const opp = teamOrAllSchema.safeParse(req.query.opponent || "all");
  if (!st.success) return handleZodError(res, st.error);
  if (!fmt.success) return handleZodError(res, fmt.error);
  if (!yr.success) return handleZodError(res, yr.error);
  if (!tm.success) return handleZodError(res, tm.error);
  if (!opp.success) return handleZodError(res, opp.error);
  sendCached(
    res,
    `records:${st.data}:${fmt.data}:${yr.data}:${tm.data}:${opp.data}`,
    60 * 60_000,
    async () =>
      adaptRecords(
        await fetchCricbuzz("/records", {
          stats_type: st.data,
          format: fmt.data,
          year: yr.data,
          team: tm.data,
          opponent: opp.data,
        })
      )
  );
});

router.get("/records/years", (_req, res) =>
  sendCached(res, "records:years", 24 * 60 * 60_000, async () => {
    const rec = adaptRecords(
      await fetchCricbuzz("/records", { stats_type: "most-runs", format: "test" })
    );
    const years = (rec.filters?.years ?? []).filter((y) => /^\d{4}$/.test(y));
    return { years };
  })
);

// Venues
router.get("/venues/details", (req, res) => {
  const parsed = idSchema.safeParse(req.query.venueId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  sendCached(res, `venue:details:${id}`, 6 * 60 * 60_000, async () =>
    adaptVenueDetails(await fetchCricbuzz("/venues/details", { venue: id }))
  );
});

// News & Videos
router.get("/news", (_req, res) =>
  sendCached(res, "news:latest", 5 * 60_000, async () =>
    adaptNewsList(await fetchCricbuzz("/news"))
  )
);

router.get("/news/article", (req, res) => {
  const parsed = idSchema.safeParse(req.query.newsId);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const id = parsed.data;
  sendCached(res, `news:article:${id}`, 30 * 60_000, async () =>
    adaptNewsArticle(await fetchCricbuzz("/news/article", { news: id }))
  );
});

router.get("/videos", (_req, res) =>
  sendCached(res, "videos:latest", 15 * 60_000, async () =>
    adaptVideos(await fetchCricbuzz("/videos"))
  )
);

// Unified global search combining players, teams, current + optional archive series, and matches
router.get("/search", async (req, res) => {
  const parsed = queryStrSchema.safeParse(req.query.q);
  if (!parsed.success) return handleZodError(res, parsed.error);
  const q = parsed.data;
  const qLower = q.toLowerCase();
  const yearParsed = archiveYearSchema.safeParse(req.query.year);
  const searchYear = yearParsed.success ? yearParsed.data : undefined;

  sendCached(res, `search:${qLower}:${searchYear || "current"}`, 2 * 60_000, async () => {
    const [playersRes, teamsRes, seriesRes, archiveRes, liveRes, recentRes] =
      await Promise.allSettled([
        apiCache.getOrLoad(`players:search:${qLower}`, 10 * 60_000, async () =>
          adaptPlayerSearch(await fetchCricbuzz("/players/search", { query: q }))
        ),
        apiCache.getOrLoad("teams:international", 60 * 60_000, async () =>
          adaptTeamsDirectory(await fetchCricbuzz("/teams", { type: "international" }))
        ),
        apiCache.getOrLoad("series:all", 15 * 60_000, async () =>
          adaptSeriesList(await fetchCricbuzz("/series", { type: "all" }))
        ),
        searchYear
          ? apiCache.getOrLoad(`series:archive:${searchYear}`, 6 * 60 * 60_000, async () =>
              adaptSeriesArchive(await fetchCricbuzz("/series/archive", { year: searchYear }), searchYear)
            )
          : Promise.resolve(null),
        apiCache.getOrLoad("matches:live", 15_000, async () =>
          adaptMatchList(await fetchCricbuzz("/matches/live"))
        ),
        apiCache.getOrLoad("matches:recent", 5 * 60_000, async () =>
          adaptMatchList(await fetchCricbuzz("/matches/recent"))
        ),
      ]);

    const players = playersRes.status === "fulfilled" ? playersRes.value.data.slice(0, 12) : [];
    const teamsAll =
      teamsRes.status === "fulfilled" ? teamsRes.value.data.flatMap((g) => g.teams) : [];
    const teams = teamsAll
      .filter((t) => t.name.toLowerCase().includes(qLower) || t.shortName.toLowerCase().includes(qLower))
      .slice(0, 8);

    const seenSeriesIds = new Set<string>();
    const seriesPool = [
      ...(searchYear && archiveRes.status === "fulfilled" && archiveRes.value ? archiveRes.value.data.series : []),
      ...(seriesRes.status === "fulfilled" ? seriesRes.value.data : []),
    ];
    const series = seriesPool
      .filter((s) => {
        if (seenSeriesIds.has(s.id)) return false;
        seenSeriesIds.add(s.id);
        return s.name.toLowerCase().includes(qLower);
      })
      .slice(0, 15);

    const seenMatchIds = new Set<string>();
    const matchesCombined = [
      ...(liveRes.status === "fulfilled" ? liveRes.value.data.matches : []),
      ...(recentRes.status === "fulfilled" ? recentRes.value.data.matches : []),
    ].filter((m) => {
      if (seenMatchIds.has(m.id)) return false;
      seenMatchIds.add(m.id);
      return (
        m.team1.name.toLowerCase().includes(qLower) ||
        m.team2.name.toLowerCase().includes(qLower) ||
        (m.seriesName || "").toLowerCase().includes(qLower) ||
        (m.venue?.name || "").toLowerCase().includes(qLower)
      );
    }).slice(0, 12);

    return {
      query: q,
      year: searchYear || null,
      players,
      teams,
      series,
      matches: matchesCombined,
    };
  });
});

export default router;
