export type VerificationStatus = "verified" | "conditional" | "unsupported";

export interface EndpointCapability {
  id: string;
  upstreamPath: string;
  method: "GET";
  category: "matches" | "series" | "teams" | "players" | "stats" | "venues" | "media" | "auctions";
  requiredParams: string[];
  optionalParams: string[];
  verified: VerificationStatus;
  ttlMs: number;
  staleExtraMs: number;
  note: string;
}

/**
 * Centralized registry of Cricbuzz Scraper API endpoints audited against
 * GET https://cricbuzz-scraper-3nwo.onrender.com/ (58 advertised endpoints).
 */
export const ENDPOINT_REGISTRY: Record<string, EndpointCapability> = {
  "matches.live": {
    id: "matches.live",
    upstreamPath: "/matches/live",
    method: "GET",
    category: "matches",
    requiredParams: [],
    optionalParams: [],
    verified: "verified",
    ttlMs: 15_000,
    staleExtraMs: 30 * 60_000,
    note: "Verified HTTP 200; returns grouped live/active matches.",
  },
  "matches.recent": {
    id: "matches.recent",
    upstreamPath: "/matches/recent",
    method: "GET",
    category: "matches",
    requiredParams: [],
    optionalParams: [],
    verified: "verified",
    ttlMs: 5 * 60_000,
    staleExtraMs: 60 * 60_000,
    note: "Verified HTTP 200; returns recently completed matches.",
  },
  "matches.upcoming": {
    id: "matches.upcoming",
    upstreamPath: "/matches/upcoming",
    method: "GET",
    category: "matches",
    requiredParams: [],
    optionalParams: [],
    verified: "verified",
    ttlMs: 10 * 60_000,
    staleExtraMs: 2 * 60 * 60_000,
    note: "Verified HTTP 200; returns upcoming fixtures.",
  },
  "matches.details": {
    id: "matches.details",
    upstreamPath: "/matches/details",
    method: "GET",
    category: "matches",
    requiredParams: ["match"],
    optionalParams: [],
    verified: "verified",
    ttlMs: 10_000,
    staleExtraMs: 30 * 60_000,
    note: "Verified HTTP 200; returns match metadata, toss, officials, and live state.",
  },
  "matches.liveScore": {
    id: "matches.liveScore",
    upstreamPath: "/matches/live-score",
    method: "GET",
    category: "matches",
    requiredParams: ["match"],
    optionalParams: [],
    verified: "conditional",
    ttlMs: 8_000,
    staleExtraMs: 10 * 60_000,
    note: "Listed in API root; returns compact live score data for active matches.",
  },
  "matches.scorecard": {
    id: "matches.scorecard",
    upstreamPath: "/matches/scorecard",
    method: "GET",
    category: "matches",
    requiredParams: ["match"],
    optionalParams: [],
    verified: "verified",
    ttlMs: 20_000,
    staleExtraMs: 60 * 60_000,
    note: "Verified HTTP 200 on live, completed, and historical matches (e.g. WC 2007 match 4122).",
  },
  "matches.commentary": {
    id: "matches.commentary",
    upstreamPath: "/matches/commentary",
    method: "GET",
    category: "matches",
    requiredParams: ["match"],
    optionalParams: ["before"],
    verified: "verified",
    ttlMs: 8_000,
    staleExtraMs: 30 * 60_000,
    note: "Verified HTTP 200; latest 20 entries (deliveries + non-delivery updates/interviews).",
  },
  "matches.fullCommentary": {
    id: "matches.fullCommentary",
    upstreamPath: "/matches/full-commentary",
    method: "GET",
    category: "matches",
    requiredParams: ["match"],
    optionalParams: ["innings"],
    verified: "verified",
    ttlMs: 15_000,
    staleExtraMs: 60 * 60_000,
    note: "Verified HTTP 200; requires 'innings' (not 'innings_id'). Empty on some old historical matches.",
  },
  "matches.ballByBall": {
    id: "matches.ballByBall",
    upstreamPath: "/matches/ball-by-ball",
    method: "GET",
    category: "matches",
    requiredParams: ["match"],
    optionalParams: ["innings"],
    verified: "conditional",
    ttlMs: 15_000,
    staleExtraMs: 60 * 60_000,
    note: "Verified HTTP 200 on recent T20/ODI/Test; returns 404 when no ball data exists (e.g. match 4122).",
  },
  "matches.squads": {
    id: "matches.squads",
    upstreamPath: "/matches/squads",
    method: "GET",
    category: "matches",
    requiredParams: ["match"],
    optionalParams: [],
    verified: "verified",
    ttlMs: 10 * 60_000,
    staleExtraMs: 60 * 60_000,
    note: "Verified; returns playing XI and bench when announced.",
  },
  "matches.playerPerformance": {
    id: "matches.playerPerformance",
    upstreamPath: "/matches/player-performance",
    method: "GET",
    category: "matches",
    requiredParams: ["match", "player"],
    optionalParams: [],
    verified: "verified",
    ttlMs: 10 * 60_000,
    staleExtraMs: 6 * 60 * 60_000,
    note: "Verified HTTP 200 on BBL 2026-27 match 167530 (returns individual batting & bowling summary).",
  },
  "matches.graphs": {
    id: "matches.graphs",
    upstreamPath: "/matches/graphs",
    method: "GET",
    category: "matches",
    requiredParams: ["match"],
    optionalParams: [],
    verified: "conditional",
    ttlMs: 30_000,
    staleExtraMs: 60 * 60_000,
    note: "Verified HTTP 200 on live & completed T20/ODI (185759, 151668, 167541, 166297). May return 404 when match lacks graph data, and triggered upstream 502 on Test match 151239; guarded server-side for TEST format.",
  },
  "matches.partnerships": {
    id: "matches.partnerships",
    upstreamPath: "/matches/partnerships",
    method: "GET",
    category: "matches",
    requiredParams: ["match"],
    optionalParams: [],
    verified: "verified",
    ttlMs: 30_000,
    staleExtraMs: 60 * 60_000,
    note: "Verified HTTP 200 on T20 (151668, 2 innings) and Test (151239, 4 innings).",
  },
  "matches.news": {
    id: "matches.news",
    upstreamPath: "/matches/news",
    method: "GET",
    category: "matches",
    requiredParams: ["match"],
    optionalParams: [],
    verified: "verified",
    ttlMs: 10 * 60_000,
    staleExtraMs: 60 * 60_000,
    note: "Verified HTTP 200; returns match-related news stories.",
  },
  "matches.overs": {
    id: "matches.overs",
    upstreamPath: "/matches/overs",
    method: "GET",
    category: "matches",
    requiredParams: ["match"],
    optionalParams: ["innings", "before"],
    verified: "verified",
    ttlMs: 15_000,
    staleExtraMs: 60 * 60_000,
    note: "Verified HTTP 200; returns paginated over-by-over summaries.",
  },
  "matches.highlights": {
    id: "matches.highlights",
    upstreamPath: "/matches/highlights",
    method: "GET",
    category: "matches",
    requiredParams: ["match"],
    optionalParams: ["innings"],
    verified: "verified",
    ttlMs: 30_000,
    staleExtraMs: 60 * 60_000,
    note: "Verified HTTP 200; returns key match highlight commentary entries.",
  },
  "matches.schedule": {
    id: "matches.schedule",
    upstreamPath: "/matches/schedule",
    method: "GET",
    category: "matches",
    requiredParams: [],
    optionalParams: ["type"],
    verified: "verified",
    ttlMs: 10 * 60_000,
    staleExtraMs: 60 * 60_000,
    note: "Verified HTTP 200 for type=international|league.",
  },
  "series.list": {
    id: "series.list",
    upstreamPath: "/series",
    method: "GET",
    category: "series",
    requiredParams: [],
    optionalParams: ["type"],
    verified: "verified",
    ttlMs: 15 * 60_000,
    staleExtraMs: 6 * 60 * 60_000,
    note: "Verified HTTP 200 for type=all|international|league|domestic|women.",
  },
  "series.archive": {
    id: "series.archive",
    upstreamPath: "/series/archive",
    method: "GET",
    category: "series",
    requiredParams: ["year"],
    optionalParams: [],
    verified: "verified",
    ttlMs: 6 * 60 * 60_000,
    staleExtraMs: 24 * 60 * 60_000,
    note: "Verified HTTP 200 (1975–2026). Accepts only 'year'; rejects 'type'/'category'/'page' with HTTP 400.",
  },
  "series.details": {
    id: "series.details",
    upstreamPath: "/series/details",
    method: "GET",
    category: "series",
    requiredParams: ["series"],
    optionalParams: [],
    verified: "verified",
    ttlMs: 30 * 60_000,
    staleExtraMs: 6 * 60 * 60_000,
    note: "Verified; returns series metadata and squad list.",
  },
  "series.matches": {
    id: "series.matches",
    upstreamPath: "/series/matches",
    method: "GET",
    category: "series",
    requiredParams: ["series"],
    optionalParams: [],
    verified: "verified",
    ttlMs: 2 * 60_000,
    staleExtraMs: 60 * 60_000,
    note: "Verified HTTP 200; returns { days: [...] } shape (e.g. BBL 12731 → 44 matches, WC 2007 905 → 51 matches).",
  },
  "series.pointsTable": {
    id: "series.pointsTable",
    upstreamPath: "/series/points-table",
    method: "GET",
    category: "series",
    requiredParams: ["series"],
    optionalParams: [],
    verified: "conditional",
    ttlMs: 2 * 60_000,
    staleExtraMs: 60 * 60_000,
    note: "Available only for tournaments/leagues with standings; bilateral series return 404/empty.",
  },
  "series.stats": {
    id: "series.stats",
    upstreamPath: "/series/stats",
    method: "GET",
    category: "series",
    requiredParams: ["series"],
    optionalParams: ["stats_type", "format", "team"],
    verified: "verified",
    ttlMs: 10 * 60_000,
    staleExtraMs: 60 * 60_000,
    note: "Verified HTTP 200; returns 15 batting/bowling stat leaderboards (e.g. BBL 12731).",
  },
  "series.squads": {
    id: "series.squads",
    upstreamPath: "/series/squads",
    method: "GET",
    category: "series",
    requiredParams: ["series"],
    optionalParams: [],
    verified: "verified",
    ttlMs: 60 * 60_000,
    staleExtraMs: 12 * 60 * 60_000,
    note: "Verified HTTP 200 (e.g. BBL 12731 returns squad IDs for all 8 teams).",
  },
  "series.squadPlayers": {
    id: "series.squadPlayers",
    upstreamPath: "/series/squad-players",
    method: "GET",
    category: "series",
    requiredParams: ["series", "squad"],
    optionalParams: [],
    verified: "verified",
    ttlMs: 60 * 60_000,
    staleExtraMs: 12 * 60 * 60_000,
    note: "Verified HTTP 200 (e.g. BBL 12731 squad 142487 returns grouped players list).",
  },
  "series.venues": {
    id: "series.venues",
    upstreamPath: "/series/venues",
    method: "GET",
    category: "series",
    requiredParams: ["series"],
    optionalParams: [],
    verified: "verified",
    ttlMs: 6 * 60 * 60_000,
    staleExtraMs: 24 * 60 * 60_000,
    note: "Verified HTTP 200; returns series venues list (e.g. BBL 12731 → 11 venues).",
  },
  "series.news": {
    id: "series.news",
    upstreamPath: "/series/news",
    method: "GET",
    category: "series",
    requiredParams: ["series"],
    optionalParams: ["before"],
    verified: "verified",
    ttlMs: 10 * 60_000,
    staleExtraMs: 60 * 60_000,
    note: "Verified HTTP 200; returns series-specific news stories.",
  },
  "teams.list": {
    id: "teams.list",
    upstreamPath: "/teams",
    method: "GET",
    category: "teams",
    requiredParams: [],
    optionalParams: ["type"],
    verified: "verified",
    ttlMs: 60 * 60_000,
    staleExtraMs: 12 * 60 * 60_000,
    note: "Verified for international, league, domestic, women.",
  },
  "teams.details": {
    id: "teams.details",
    upstreamPath: "/teams/details",
    method: "GET",
    category: "teams",
    requiredParams: ["team"],
    optionalParams: [],
    verified: "verified",
    ttlMs: 30 * 60_000,
    staleExtraMs: 6 * 60 * 60_000,
    note: "Verified; returns team info and team news.",
  },
  "teams.players": {
    id: "teams.players",
    upstreamPath: "/teams/players",
    method: "GET",
    category: "teams",
    requiredParams: ["team"],
    optionalParams: [],
    verified: "verified",
    ttlMs: 60 * 60_000,
    staleExtraMs: 6 * 60 * 60_000,
    note: "Verified HTTP 200; returns squad grouped by role (e.g. India → 38 players across 4 roles).",
  },
  "teams.news": {
    id: "teams.news",
    upstreamPath: "/teams/news",
    method: "GET",
    category: "teams",
    requiredParams: ["team"],
    optionalParams: ["before"],
    verified: "verified",
    ttlMs: 10 * 60_000,
    staleExtraMs: 60 * 60_000,
    note: "Verified HTTP 200; returns team-specific news stories.",
  },
  "teams.schedule": {
    id: "teams.schedule",
    upstreamPath: "/teams/schedule",
    method: "GET",
    category: "teams",
    requiredParams: ["team"],
    optionalParams: [],
    verified: "verified",
    ttlMs: 10 * 60_000,
    staleExtraMs: 60 * 60_000,
    note: "Verified HTTP 200; returns { days: [...] } shape.",
  },
  "teams.results": {
    id: "teams.results",
    upstreamPath: "/teams/results",
    method: "GET",
    category: "teams",
    requiredParams: ["team"],
    optionalParams: [],
    verified: "verified",
    ttlMs: 10 * 60_000,
    staleExtraMs: 60 * 60_000,
    note: "Verified HTTP 200; returns { days: [...] } capped at 10 recent matches and rejects page/before/after/cursor/year with HTTP 400. Enriched via /series/matches, /players/form, and /series/archive.",
  },
  "teams.stats": {
    id: "teams.stats",
    upstreamPath: "/teams/stats",
    method: "GET",
    category: "teams",
    requiredParams: ["team"],
    optionalParams: ["stats_type", "format", "year", "opponent"],
    verified: "verified",
    ttlMs: 60 * 60_000,
    staleExtraMs: 12 * 60 * 60_000,
    note: "Verified HTTP 200 with 91 dynamic year filters (all + 1937–2026).",
  },
  "players.trending": {
    id: "players.trending",
    upstreamPath: "/players/trending",
    method: "GET",
    category: "players",
    requiredParams: [],
    optionalParams: [],
    verified: "verified",
    ttlMs: 15 * 60_000,
    staleExtraMs: 6 * 60 * 60_000,
    note: "Verified HTTP 200.",
  },
  "players.search": {
    id: "players.search",
    upstreamPath: "/players/search",
    method: "GET",
    category: "players",
    requiredParams: ["query"],
    optionalParams: [],
    verified: "verified",
    ttlMs: 10 * 60_000,
    staleExtraMs: 60 * 60_000,
    note: "Verified HTTP 200.",
  },
  "players.details": {
    id: "players.details",
    upstreamPath: "/players/details",
    method: "GET",
    category: "players",
    requiredParams: ["player"],
    optionalParams: [],
    verified: "verified",
    ttlMs: 60 * 60_000,
    staleExtraMs: 12 * 60 * 60_000,
    note: "Verified HTTP 200.",
  },
  "players.matches": {
    id: "players.matches",
    upstreamPath: "/players/matches",
    method: "GET",
    category: "players",
    requiredParams: ["player"],
    optionalParams: ["type"],
    verified: "verified",
    ttlMs: 15 * 60_000,
    staleExtraMs: 6 * 60 * 60_000,
    note: "Verified HTTP 200; returns recent match-by-match batting/bowling innings (International/IPL/WPL scope).",
  },
  "players.news": {
    id: "players.news",
    upstreamPath: "/players/news",
    method: "GET",
    category: "players",
    requiredParams: ["player"],
    optionalParams: [],
    verified: "verified",
    ttlMs: 15 * 60_000,
    staleExtraMs: 6 * 60 * 60_000,
    note: "Verified HTTP 200; returns player-specific news stories.",
  },
  "players.form": {
    id: "players.form",
    upstreamPath: "/players/form",
    method: "GET",
    category: "players",
    requiredParams: ["player"],
    optionalParams: ["type"],
    verified: "verified",
    ttlMs: 15 * 60_000,
    staleExtraMs: 6 * 60 * 60_000,
    note: "Verified HTTP 200; International, IPL & WPL only (excludes BBL/SA20/PSL/CPL/BPL/LPL/Hundred/MLC). Returns at most 20 recent entries and rejects page, next_date, match_type, team, year, series_type with HTTP 400. A 404 for absent player/type data is handled via /players/matches.",
  },
  "stats.rankings": {
    id: "stats.rankings",
    upstreamPath: "/rankings",
    method: "GET",
    category: "stats",
    requiredParams: [],
    optionalParams: ["category", "gender"],
    verified: "verified",
    ttlMs: 6 * 60 * 60_000,
    staleExtraMs: 24 * 60 * 60_000,
    note: "Verified HTTP 200.",
  },
  "stats.standings": {
    id: "stats.standings",
    upstreamPath: "/standings",
    method: "GET",
    category: "stats",
    requiredParams: [],
    optionalParams: ["format", "season"],
    verified: "verified",
    ttlMs: 60 * 60_000,
    staleExtraMs: 12 * 60 * 60_000,
    note: "Verified HTTP 200; Test WTC (4 cycles: 2019–2027) and ODI Super League (2021–2023).",
  },
  "stats.recordTypes": {
    id: "stats.recordTypes",
    upstreamPath: "/records/types",
    method: "GET",
    category: "stats",
    requiredParams: [],
    optionalParams: [],
    verified: "verified",
    ttlMs: 24 * 60 * 60_000,
    staleExtraMs: 48 * 60 * 60_000,
    note: "Verified HTTP 200.",
  },
  "stats.records": {
    id: "stats.records",
    upstreamPath: "/records",
    method: "GET",
    category: "stats",
    requiredParams: [],
    optionalParams: ["stats_type", "format", "year", "team", "opponent"],
    verified: "verified",
    ttlMs: 60 * 60_000,
    staleExtraMs: 12 * 60 * 60_000,
    note: "Verified HTTP 200 with dynamic years 1937–2026 + all.",
  },
  "venues.details": {
    id: "venues.details",
    upstreamPath: "/venues/details",
    method: "GET",
    category: "venues",
    requiredParams: ["venue"],
    optionalParams: [],
    verified: "verified",
    ttlMs: 6 * 60 * 60_000,
    staleExtraMs: 24 * 60 * 60_000,
    note: "Verified HTTP 200.",
  },
  "media.news": {
    id: "media.news",
    upstreamPath: "/news",
    method: "GET",
    category: "media",
    requiredParams: [],
    optionalParams: [],
    verified: "verified",
    ttlMs: 5 * 60_000,
    staleExtraMs: 60 * 60_000,
    note: "Verified HTTP 200.",
  },
  "media.newsArticle": {
    id: "media.newsArticle",
    upstreamPath: "/news/article",
    method: "GET",
    category: "media",
    requiredParams: ["news"],
    optionalParams: [],
    verified: "verified",
    ttlMs: 30 * 60_000,
    staleExtraMs: 6 * 60 * 60_000,
    note: "Verified HTTP 200.",
  },
  "media.videos": {
    id: "media.videos",
    upstreamPath: "/videos",
    method: "GET",
    category: "media",
    requiredParams: [],
    optionalParams: [],
    verified: "verified",
    ttlMs: 15 * 60_000,
    staleExtraMs: 6 * 60 * 60_000,
    note: "Verified HTTP 200.",
  },
  "auctions.seasons": {
    id: "auctions.seasons",
    upstreamPath: "/auction/seasons",
    method: "GET",
    category: "auctions",
    requiredParams: [],
    optionalParams: [],
    verified: "unsupported",
    ttlMs: 0,
    staleExtraMs: 0,
    note: "Advertised in root but returned HTTP 404 (/api/ipl-auction/seasons not found) during live audit; disabled.",
  },
  "auctions.players": {
    id: "auctions.players",
    upstreamPath: "/auction/players",
    method: "GET",
    category: "auctions",
    requiredParams: [],
    optionalParams: [],
    verified: "unsupported",
    ttlMs: 0,
    staleExtraMs: 0,
    note: "Advertised in root but returned HTTP 404 (/api/ipl-auction/seasons not found) during live audit; disabled.",
  },
};

export interface EndpointRuntimeStats {
  endpointId: string;
  requestCount: number;
  errorCount: number;
  retryCount: number;
  lastStatus: number | null;
  lastSuccessAt: string | null;
  lastErrorAt: string | null;
  lastError: string | null;
  lastErrorCode: string | null;
  lastCacheState: "hit" | "miss" | "stale" | null;
  lastDurationMs: number | null;
}

const runtimeStats = new Map<string, EndpointRuntimeStats>();

function getOrCreateStats(endpointId: string): EndpointRuntimeStats {
  let entry = runtimeStats.get(endpointId);
  if (!entry) {
    entry = {
      endpointId,
      requestCount: 0,
      errorCount: 0,
      retryCount: 0,
      lastStatus: null,
      lastSuccessAt: null,
      lastErrorAt: null,
      lastError: null,
      lastErrorCode: null,
      lastCacheState: null,
      lastDurationMs: null,
    };
    runtimeStats.set(endpointId, entry);
  }
  return entry;
}

export function resolveEndpointIdFromPath(upstreamPath: string): string | null {
  for (const cap of Object.values(ENDPOINT_REGISTRY)) {
    if (cap.upstreamPath === upstreamPath) return cap.id;
  }
  return null;
}

export function isEndpointSupported(endpointId: string): boolean {
  const cap = ENDPOINT_REGISTRY[endpointId];
  return Boolean(cap && cap.verified !== "unsupported");
}

export function recordEndpointOutcome(
  endpointIdOrPath: string,
  outcome: {
    status: number;
    ok: boolean;
    durationMs: number;
    retries?: number;
    cacheState?: "hit" | "miss" | "stale" | null;
    errorMessage?: string;
    errorCode?: string;
  }
) {
  const id = ENDPOINT_REGISTRY[endpointIdOrPath]
    ? endpointIdOrPath
    : resolveEndpointIdFromPath(endpointIdOrPath) || endpointIdOrPath;
  const s = getOrCreateStats(id);
  s.requestCount += 1;
  s.retryCount += outcome.retries ?? 0;
  s.lastStatus = outcome.status;
  s.lastDurationMs = outcome.durationMs;
  if (outcome.cacheState !== undefined) s.lastCacheState = outcome.cacheState;
  if (outcome.ok) {
    s.lastSuccessAt = new Date().toISOString();
  } else {
    s.errorCount += 1;
    s.lastErrorAt = new Date().toISOString();
    s.lastError = outcome.errorMessage ?? null;
    s.lastErrorCode = outcome.errorCode ?? null;
  }
}

export function getEndpointDiagnosticsReport() {
  return Object.values(ENDPOINT_REGISTRY).map((cap) => {
    const rt = runtimeStats.get(cap.id);
    return {
      endpoint: cap.id,
      upstreamPath: cap.upstreamPath,
      method: cap.method,
      category: cap.category,
      requiredParams: cap.requiredParams,
      optionalParams: cap.optionalParams,
      verificationStatus: cap.verified,
      note: cap.note,
      httpStatus: rt?.lastStatus ?? null,
      lastSuccessAt: rt?.lastSuccessAt ?? null,
      lastErrorAt: rt?.lastErrorAt ?? null,
      lastError: rt?.lastError ?? null,
      lastErrorCode: rt?.lastErrorCode ?? null,
      requestCount: rt?.requestCount ?? 0,
      errorCount: rt?.errorCount ?? 0,
      retryCount: rt?.retryCount ?? 0,
      cacheStatus: rt?.lastCacheState ?? null,
      lastDurationMs: rt?.lastDurationMs ?? null,
    };
  });
}
