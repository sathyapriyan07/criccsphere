import type {
  MatchListResponse,
  MatchSummary,
  SeriesSummary,
  TeamResultsResponse,
} from "../src/types/cricket.js";
import { apiCache } from "./cache.js";
import { fetchCricbuzz } from "./cricbuzz.js";
import {
  adaptMatchList,
  adaptPlayerForm,
  adaptSeriesArchive,
  adaptSeriesList,
  adaptTeamPlayers,
} from "./adapters.js";
import { getFranchiseByTeamId } from "./franchiseRegistry.js";

/**
 * In-memory dynamic registry populated strictly from real upstream API responses.
 * Maps normalized base competition name (e.g. "indian premier league") -> Map<seriesId, seriesName>.
 * Zero hardcoded series IDs.
 */
const discoveredCompetitionSeries = new Map<string, Map<string, string>>();

/**
 * Request deduplication for concurrent team history loads.
 */
const inFlightLoads = new Map<string, Promise<TeamResultsResponse>>();

const PAST_SERIES_TTL_MS = 6 * 60 * 60_000;
const ACTIVE_SERIES_TTL_MS = 10 * 60_000;
const PLAYER_FORM_TTL_MS = 6 * 60 * 60_000;
const ARCHIVE_TTL_MS = 6 * 60 * 60_000;
const HISTORY_CACHE_TTL_MS = 60 * 60_000;
const HISTORY_PARTIAL_TTL_MS = 2 * 60_000;
const HISTORY_STALE_EXTRA_MS = 24 * 60 * 60_000;

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function seriesMentionsTeamName(seriesName: string, teamNameLower: string): boolean {
  if (!teamNameLower) return false;
  // Use word boundaries so "India" does not match "Indian Premier League"
  return new RegExp(`\\b${escapeRegex(teamNameLower)}\\b`, "i").test(seriesName);
}

export function normalizeCompetitionBase(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(19|20)\d{2}\s*[-–/]\s*(\d{2}|\d{4})\b/g, "")
    .replace(/\b(19|20)\d{2}\b/g, "")
    .replace(/[,]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function deriveSeasonLabel(
  seriesName?: string | null,
  startTime?: string | null
): string {
  if (seriesName) {
    const span = seriesName.match(/\b((?:19|20)\d{2})\s*[-–/]\s*(\d{2}|\d{4})\b/);
    if (span) {
      const y1 = span[1];
      const y2 = span[2].length === 4 ? span[2].slice(2) : span[2];
      return `${y1}–${y2}`;
    }
    const single = seriesName.match(/\b((?:19|20)\d{2})\b/);
    if (single) return single[1];
  }
  if (startTime) {
    const d = new Date(startTime);
    if (!Number.isNaN(d.getTime())) return String(d.getUTCFullYear());
  }
  return "Unknown";
}

function deriveYear(match: MatchSummary): string {
  if (match.startTime) {
    const d = new Date(match.startTime);
    if (!Number.isNaN(d.getTime())) return String(d.getUTCFullYear());
  }
  if (match.seriesName) {
    const y = match.seriesName.match(/\b((?:19|20)\d{2})\b/);
    if (y) return y[1];
  }
  return "";
}

function recordDiscoveredSeries(seriesId: string, seriesName: string) {
  if (!seriesId || !seriesName) return;
  const base = normalizeCompetitionBase(seriesName);
  if (!base || base.length < 4) return;
  let bucket = discoveredCompetitionSeries.get(base);
  if (!bucket) {
    bucket = new Map<string, string>();
    discoveredCompetitionSeries.set(base, bucket);
  }
  if (!bucket.has(seriesId)) {
    bucket.set(seriesId, seriesName);
  }
}

function isResultMatch(m: MatchSummary): boolean {
  if (m.status === "COMPLETED" || m.status === "ABANDONED") return true;
  const state = (m.stateText || "").toLowerCase();
  const statusText = (m.statusText || "").toLowerCase();
  return (
    state.includes("complete") ||
    state.includes("abandon") ||
    state.includes("no result") ||
    state.includes("cancel") ||
    statusText.includes("won by") ||
    statusText.includes("match drawn") ||
    statusText.includes("match tied") ||
    statusText.includes("no result") ||
    statusText.includes("abandoned")
  );
}

function isBetterMatchRecord(existing: MatchSummary, candidate: MatchSummary): boolean {
  const existingScore =
    existing.team1.innings.length +
    existing.team2.innings.length +
    (existing.result ? 1 : 0) +
    (existing.startTime ? 1 : 0) +
    (existing.team1.flag ? 0.5 : 0) +
    (existing.team2.flag ? 0.5 : 0);
  const candidateScore =
    candidate.team1.innings.length +
    candidate.team2.innings.length +
    (candidate.result ? 1 : 0) +
    (candidate.startTime ? 1 : 0) +
    (candidate.team1.flag ? 0.5 : 0) +
    (candidate.team2.flag ? 0.5 : 0);
  return candidateScore > existingScore;
}

function mergeMatch(target: Map<string, MatchSummary>, m: MatchSummary, teamId: string) {
  if (!m.id) return;
  if (m.team1.id !== teamId && m.team2.id !== teamId) return;
  if (!isResultMatch(m)) return;

  const prev = target.get(m.id);
  if (!prev) {
    target.set(m.id, m);
    return;
  }

  // Merge non-destructively so flags/series info/innings from either source survive
  const preferred = isBetterMatchRecord(prev, m) ? m : prev;
  const secondary = preferred === m ? prev : m;

  target.set(m.id, {
    ...preferred,
    seriesId: preferred.seriesId || secondary.seriesId,
    seriesName: preferred.seriesName || secondary.seriesName,
    startTime: preferred.startTime || secondary.startTime,
    result: preferred.result || secondary.result,
    venue: preferred.venue || secondary.venue,
    team1: {
      ...preferred.team1,
      flag: preferred.team1.flag || secondary.team1.flag,
      innings:
        preferred.team1.innings.length >= secondary.team1.innings.length
          ? preferred.team1.innings
          : secondary.team1.innings,
    },
    team2: {
      ...preferred.team2,
      flag: preferred.team2.flag || secondary.team2.flag,
      innings:
        preferred.team2.innings.length >= secondary.team2.innings.length
          ? preferred.team2.innings
          : secondary.team2.innings,
    },
  });
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>
): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = new Array(items.length);
  let nextIdx = 0;

  async function worker() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= items.length) return;
      try {
        results[idx] = { status: "fulfilled", value: await fn(items[idx]) };
      } catch (reason) {
        results[idx] = { status: "rejected", reason };
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => worker()
  );
  await Promise.all(workers);
  return results;
}

function isLikelyPastSeries(seriesName: string): boolean {
  const currentYear = new Date().getUTCFullYear();
  const years = Array.from(seriesName.matchAll(/\b((?:19|20)\d{2})\b/g)).map((m) =>
    Number(m[1])
  );
  if (years.length === 0) return false;
  const maxYear = Math.max(...years);
  // Treat series ending before current year as historical (e.g. 2025 in 2026)
  return maxYear < currentYear && !seriesName.includes(`${currentYear - 1}-${String(currentYear).slice(2)}`);
}

function isMajorLeagueOrTournament(name: string): boolean {
  return /\b(premier league|big bash|bbl|ipl|super smash|sa20|psl|pakistan super|cpl|caribbean premier|the hundred|mlc|ilt20|world cup|champions trophy|asia cup|world test championship|t20 blast)\b/i.test(
    name
  );
}

/**
 * Discovers and aggregates all available historical results for a team using ONLY
 * verified Cricbuzz Scraper endpoints:
 * - /teams/results (direct, capped at 10 by provider)
 * - /teams/schedule (discover active/upcoming series IDs)
 * - /teams/players -> /players/form (discover historical franchise/international series IDs)
 * - /series/archive (discover historical domestic/U19/A-tour seasons)
 * - /series/matches (fetch complete match lists for each discovered series)
 */
async function discoverTeamResultsHistory(teamId: string): Promise<TeamResultsResponse> {
  const sourcesUsed = new Set<string>();
  const matchesById = new Map<string, MatchSummary>();
  const candidateSeries = new Map<string, string>(); // seriesId -> seriesName
  const teamCompetitionBases = new Set<string>();
  let partial = false;

  // Step 1: Fetch team details, direct /teams/results, /teams/schedule, /teams/players, and /series in parallel
  const [detailsSettled, resultsSettled, scheduleSettled, playersSettled, seriesListSettled] =
    await Promise.allSettled([
      apiCache.getOrLoad(
        `team:details:${teamId}`,
        30 * 60_000,
        async () => {
          const raw = (await fetchCricbuzz("/teams/details", { team: teamId })) as Record<
            string,
            any
          >;
          return {
            id: String(raw.id ?? teamId),
            name: String(raw.name ?? "Team"),
            shortName: String(raw.short_name ?? ""),
            flag: typeof raw.flag === "string" ? raw.flag : null,
            isFullMember: Boolean(raw.is_full_member),
            news: [],
          };
        },
        6 * 60 * 60_000
      ),
      apiCache.getOrLoad(
        `team:results-raw:${teamId}`,
        10 * 60_000,
        async () => adaptMatchList(await fetchCricbuzz("/teams/results", { team: teamId })),
        60 * 60_000
      ),
      apiCache.getOrLoad(
        `team:schedule:${teamId}`,
        10 * 60_000,
        async () => adaptMatchList(await fetchCricbuzz("/teams/schedule", { team: teamId })),
        60 * 60_000
      ),
      apiCache.getOrLoad(
        `team:players:${teamId}`,
        60 * 60_000,
        async () => adaptTeamPlayers(await fetchCricbuzz("/teams/players", { team: teamId }), teamId),
        12 * 60 * 60_000
      ),
      apiCache.getOrLoad(
        "series:all",
        15 * 60_000,
        async () => adaptSeriesList(await fetchCricbuzz("/series", { type: "all" }), "all"),
        6 * 60 * 60_000
      ),
    ]);

  const teamDetails = detailsSettled.status === "fulfilled" ? detailsSettled.value.data : null;
  const teamNameLower = (teamDetails?.name || "").toLowerCase().trim();
  const isInternationalTeam = Boolean(teamDetails?.isFullMember);

  let directResultsCount = 0;
  if (resultsSettled.status === "fulfilled") {
    sourcesUsed.add("/teams/results");
    directResultsCount = resultsSettled.value.data.matches.length;
    for (const m of resultsSettled.value.data.matches) {
      mergeMatch(matchesById, m, teamId);
      if (m.seriesId && m.seriesName) {
        candidateSeries.set(m.seriesId, m.seriesName);
        recordDiscoveredSeries(m.seriesId, m.seriesName);
        const base = normalizeCompetitionBase(m.seriesName);
        if (base.length >= 4) teamCompetitionBases.add(base);
      }
    }
  } else {
    partial = true;
  }

  if (scheduleSettled.status === "fulfilled") {
    sourcesUsed.add("/teams/schedule");
    for (const m of scheduleSettled.value.data.matches) {
      if (m.seriesId && m.seriesName) {
        candidateSeries.set(m.seriesId, m.seriesName);
        recordDiscoveredSeries(m.seriesId, m.seriesName);
        const base = normalizeCompetitionBase(m.seriesName);
        if (base.length >= 4) teamCompetitionBases.add(base);
      }
    }
  }

  // Also absorb any cached live/recent matches involving this team (zero extra upstream calls)
  for (const cacheKey of ["matches:live", "matches:recent"]) {
    const cached = apiCache.get<MatchListResponse>(cacheKey)?.value;
    if (!cached?.matches) continue;
    for (const m of cached.matches) {
      if (m.team1.id !== teamId && m.team2.id !== teamId) continue;
      mergeMatch(matchesById, m, teamId);
      if (m.seriesId && m.seriesName) {
        candidateSeries.set(m.seriesId, m.seriesName);
        recordDiscoveredSeries(m.seriesId, m.seriesName);
        const base = normalizeCompetitionBase(m.seriesName);
        if (base.length >= 4) teamCompetitionBases.add(base);
      }
    }
  }

  // Check active /series?type=all for series matching this team's known competition bases
  if (seriesListSettled.status === "fulfilled") {
    sourcesUsed.add("/series");
    for (const s of seriesListSettled.value.data) {
      recordDiscoveredSeries(s.id, s.name);
      const base = normalizeCompetitionBase(s.name);
      if (
        (base && teamCompetitionBases.has(base)) ||
        (isInternationalTeam && seriesMentionsTeamName(s.name, teamNameLower))
      ) {
        candidateSeries.set(s.id, s.name);
      }
    }
  }

  // Step 2: Dynamically discover historical series IDs from squad players via /players/form
  // (e.g. discovers past IPL seasons 2020–2025, ICC tournaments, bilateral international tours)
  if (playersSettled.status === "fulfilled") {
    const allPlayers = playersSettled.value.data.groups.flatMap((g) => g.players);
    // Deduplicate and spread selection across the roster to cover multiple career eras
    const uniquePlayers = Array.from(
      new Map(allPlayers.filter((p) => p.id).map((p) => [p.id, p])).values()
    );
    const maxSample = Math.min(12, uniquePlayers.length);
    const step = Math.max(1, uniquePlayers.length / Math.max(1, maxSample));
    const sampled: typeof uniquePlayers = [];
    const pickedIds = new Set<string>();
    for (let i = 0; i < maxSample; i++) {
      const p = uniquePlayers[Math.min(uniquePlayers.length - 1, Math.floor(i * step))];
      if (p && !pickedIds.has(p.id)) {
        pickedIds.add(p.id);
        sampled.push(p);
      }
    }

    if (sampled.length > 0) {
      const formResults = await mapWithConcurrency(sampled, 4, async (p) =>
        apiCache.getOrLoad(
          `player:form:${p.id}:batting:1::::`,
          PLAYER_FORM_TTL_MS,
          async () =>
            adaptPlayerForm(
              await fetchCricbuzz("/players/form", { player: p.id, type: "batting" }),
              p.id
            ),
          24 * 60 * 60_000
        )
      );

      let foundAnyFormSeries = false;
      for (const fr of formResults) {
        if (fr.status !== "fulfilled") continue;
        for (const s of fr.value.data.series) {
          if (!s.id || !s.name) continue;
          recordDiscoveredSeries(s.id, s.name);
          const base = normalizeCompetitionBase(s.name);

          const matchesKnownComp = base && teamCompetitionBases.has(base);
          const matchesIntlTeam =
            isInternationalTeam &&
            (seriesMentionsTeamName(s.name, teamNameLower) ||
              /\b(world cup|champions trophy|asia cup|world test championship)\b/i.test(s.name));
          const matchesLeague =
            !isInternationalTeam &&
            isMajorLeagueOrTournament(s.name) &&
            matchesKnownComp;

          if (matchesKnownComp || matchesIntlTeam || matchesLeague) {
            foundAnyFormSeries = true;
            candidateSeries.set(s.id, s.name);
          }
        }
      }
      if (foundAnyFormSeries) {
        sourcesUsed.add("/players/form");
      }
    }
  }

  // Step 3: Pull any previously discovered series IDs for matching competition bases
  // (populated dynamically by earlier API sweeps — zero hardcoded IDs).
  for (const base of teamCompetitionBases) {
    const bucket = discoveredCompetitionSeries.get(base);
    if (!bucket) continue;
    for (const [sid, sname] of bucket.entries()) {
      if (!candidateSeries.has(sid)) {
        candidateSeries.set(sid, sname);
      }
    }
  }

  // Step 4: Check /series/archive across the last 4 years for domestic/U19/A-tour competitions
  const currentYear = new Date().getUTCFullYear();
  const archiveYears = [currentYear, currentYear - 1, currentYear - 2, currentYear - 3];
  let archiveYearsChecked = 0;

  if (teamCompetitionBases.size > 0) {
    const archiveResults = await mapWithConcurrency(archiveYears, 4, async (y) => {
      const yStr = String(y);
      return apiCache.getOrLoad(
        `series:archive:${yStr}`,
        ARCHIVE_TTL_MS,
        async () => adaptSeriesArchive(await fetchCricbuzz("/series/archive", { year: yStr }), yStr),
        24 * 60 * 60_000
      );
    });

    let archiveMatchedAny = false;
    for (const ar of archiveResults) {
      if (ar.status !== "fulfilled") continue;
      archiveYearsChecked += 1;
      for (const s of ar.value.data.series as SeriesSummary[]) {
        recordDiscoveredSeries(s.id, s.name);
        const base = normalizeCompetitionBase(s.name);
        if (base && teamCompetitionBases.has(base)) {
          archiveMatchedAny = true;
          candidateSeries.set(s.id, s.name);
        }
      }
    }
    if (archiveMatchedAny) {
      sourcesUsed.add("/series/archive");
    }
  }

  // Step 5: Fetch /series/matches for each discovered series (up to 25 newest/relevant series)
  // Sort newest season first so we always prioritize the most recent seasons if capped
  const seriesEntries = Array.from(candidateSeries.entries())
    .sort((a, b) => {
      const ya = Number((a[1].match(/\b((?:19|20)\d{2})\b/) || [])[1] || 0);
      const yb = Number((b[1].match(/\b((?:19|20)\d{2})\b/) || [])[1] || 0);
      return yb - ya || Number(b[0]) - Number(a[0]);
    })
    .slice(0, 25);

  let seriesCheckedCount = 0;
  if (seriesEntries.length > 0) {
    const seriesMatchesSettled = await mapWithConcurrency(
      seriesEntries,
      5,
      async ([sid, sname]) => {
        const ttl = isLikelyPastSeries(sname) ? PAST_SERIES_TTL_MS : ACTIVE_SERIES_TTL_MS;
        return {
          sid,
          sname,
          res: await apiCache.getOrLoad(
            `series:matches:${sid}`,
            ttl,
            async () =>
              adaptMatchList(await fetchCricbuzz("/series/matches", { series: sid })),
            24 * 60 * 60_000
          ),
        };
      }
    );

    let addedFromSeries = false;
    for (const sm of seriesMatchesSettled) {
      if (sm.status !== "fulfilled") {
        partial = true;
        continue;
      }
      seriesCheckedCount += 1;
      for (const m of sm.value.res.data.matches) {
        if (m.team1.id !== teamId && m.team2.id !== teamId) continue;
        // Preserve series metadata even when /series/matches omits nested m.series
        const enriched: MatchSummary = {
          ...m,
          seriesId: m.seriesId || sm.value.sid,
          seriesName: m.seriesName || sm.value.sname,
        };
        mergeMatch(matchesById, enriched, teamId);
        if (isResultMatch(enriched)) addedFromSeries = true;
      }
    }
    if (addedFromSeries) {
      sourcesUsed.add("/series/matches");
    }
  }

  // Step 6: Sort newest-first and build verified filter facets
  const matches = Array.from(matchesById.values()).sort((a, b) => {
    const ta = a.startTime ? new Date(a.startTime).getTime() : 0;
    const tb = b.startTime ? new Date(b.startTime).getTime() : 0;
    if (tb !== ta) return tb - ta;
    return Number(b.id) - Number(a.id);
  });

  const yearsSet = new Set<string>();
  const seasonsSet = new Set<string>();
  const formatsSet = new Set<string>();
  const statusesSet = new Set<string>();
  const tournamentsMap = new Map<string, { id: string; name: string; count: number }>();
  const opponentsMap = new Map<
    string,
    { id: string; name: string; shortName: string; count: number }
  >();

  for (const m of matches) {
    const yr = deriveYear(m);
    if (yr) yearsSet.add(yr);

    const season = deriveSeasonLabel(m.seriesName, m.startTime);
    if (season && season !== "Unknown") seasonsSet.add(season);

    if (m.format) formatsSet.add(m.format);
    if (m.status) statusesSet.add(m.status);

    if (m.seriesName) {
      const tKey = m.seriesId || m.seriesName;
      const existingT = tournamentsMap.get(tKey);
      if (existingT) {
        existingT.count += 1;
      } else {
        tournamentsMap.set(tKey, { id: tKey, name: m.seriesName, count: 1 });
      }
    }

    const opp = m.team1.id === teamId ? m.team2 : m.team1;
    if (opp.id && opp.name) {
      const existingO = opponentsMap.get(opp.id);
      if (existingO) {
        existingO.count += 1;
      } else {
        opponentsMap.set(opp.id, {
          id: opp.id,
          name: opp.name,
          shortName: opp.shortName,
          count: 1,
        });
      }
    }
  }

  const availableYears = Array.from(yearsSet).sort((a, b) => Number(b) - Number(a));
  const availableSeasons = Array.from(seasonsSet).sort((a, b) => {
    const ya = Number(a.slice(0, 4)) || 0;
    const yb = Number(b.slice(0, 4)) || 0;
    return yb - ya || b.localeCompare(a);
  });
  const availableTournaments = Array.from(tournamentsMap.values()).sort((a, b) => {
    const ya = Number((a.name.match(/\b((?:19|20)\d{2})\b/) || [])[1] || 0);
    const yb = Number((b.name.match(/\b((?:19|20)\d{2})\b/) || [])[1] || 0);
    return yb - ya || a.name.localeCompare(b.name);
  });
  const availableOpponents = Array.from(opponentsMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  // Honest provider limitation note (no fabricated history)
  const franchiseEntry = getFranchiseByTeamId(teamId);
  let providerNote: string | null = null;
  const basesArr = Array.from(teamCompetitionBases);
  const isNonIplFranchise =
    Boolean(franchiseEntry && franchiseEntry.competition.id !== "ipl") ||
    basesArr.some((b) =>
      /\b(big bash|sa20|psl|pakistan super|cpl|caribbean premier|the hundred|super smash|mlc|ilt20)\b/i.test(
        b
      )
    );
  if (franchiseEntry && franchiseEntry.competition.format === "100-ball") {
    providerNote = `${franchiseEntry.competition.name} match history is capped at the 10 most recent matches by the provider, and 100-ball historical stats are not indexed under /teams/stats.`;
  } else if (franchiseEntry && franchiseEntry.competition.id === "ipl" && availableSeasons.length <= 2) {
    providerNote =
      "All discoverable IPL match results are shown (deduplicated by match ID). The provider's /teams/results endpoint caps direct responses at 10 matches and /series/archive excludes IPL.";
  } else if (isNonIplFranchise && availableSeasons.length <= 2) {
    providerNote = franchiseEntry
      ? `Match-by-match results are capped at recent seasons by the provider (/teams/results returns 10 matches; /series/archive excludes ${franchiseEntry.competition.shortName}). Open the Historical Stats tab (T20) for verified calendar-year batting and bowling stats back to ${franchiseEntry.competition.inauguralYear}.`
      : "The upstream cricket data provider only exposes recent seasons for this league in its archive and player-form endpoints; all available matches are shown.";
  }

  return {
    kind: "team-results-history",
    matchCount: matches.length,
    typesAvailable: Array.from(formatsSet),
    groups: [
      {
        type: "Results",
        series: availableTournaments.map((t) => ({
          id: t.id,
          name: t.name,
          matchCount: t.count,
          matches: matches.filter(
            (m) => (m.seriesId || m.seriesName) === t.id
          ),
        })),
      },
    ],
    matches,
    updatedAt: new Date().toISOString(),
    meta: {
      teamId,
      totalMatches: matches.length,
      directResultsCount,
      seriesDiscoveredCount: candidateSeries.size,
      seriesCheckedCount,
      archiveYearsChecked,
      seasonsDiscovered: availableSeasons,
      tournamentsDiscovered: availableTournaments.map((t) => t.name),
      sourcesUsed: Array.from(sourcesUsed),
      partial,
      providerNote,
      franchiseCompetition: franchiseEntry
        ? {
            id: franchiseEntry.competition.id,
            name: franchiseEntry.competition.name,
            shortName: franchiseEntry.competition.shortName,
            format: franchiseEntry.competition.format,
            inauguralYear: franchiseEntry.competition.inauguralYear,
            statsAvailableInTeamStats: franchiseEntry.competition.format !== "100-ball",
          }
        : null,
    },
    availableYears,
    availableSeasons,
    availableTournaments,
    availableFormats: Array.from(formatsSet),
    availableOpponents,
    availableStatuses: Array.from(statusesSet),
  };
}

/**
 * Cached & request-deduplicated entry point for `/api/teams/results`.
 * - Full results are cached for 30 min (stale fallback 6 hr).
 * - Partial results are cached only 2 min and never overwrite a richer cached snapshot.
 * - Empty partial results (transient upstream outage) are never cached.
 */
export async function getTeamResultsHistory(
  teamId: string,
  options?: { forceRefresh?: boolean }
): Promise<{
  data: TeamResultsResponse;
  cached: boolean;
  stale: boolean;
  cachedAt: string;
}> {
  const cacheKey = `team:results-history:${teamId}`;
  const existingCache = apiCache.get<TeamResultsResponse>(cacheKey);

  if (!options?.forceRefresh && existingCache?.isFresh) {
    return {
      data: existingCache.value,
      cached: true,
      stale: false,
      cachedAt: existingCache.cachedAt,
    };
  }

  let promise = inFlightLoads.get(teamId);
  if (!promise) {
    promise = discoverTeamResultsHistory(teamId).finally(() => {
      inFlightLoads.delete(teamId);
    });
    inFlightLoads.set(teamId, promise);
  }

  const data = await promise;

  // Never overwrite a richer cached history with an empty/smaller partial response
  if (
    existingCache?.value &&
    data.meta.partial &&
    data.matchCount < existingCache.value.matchCount
  ) {
    return {
      data: existingCache.value,
      cached: true,
      stale: true,
      cachedAt: existingCache.cachedAt,
    };
  }

  if (data.matchCount === 0 && data.meta.partial) {
    return {
      data,
      cached: false,
      stale: false,
      cachedAt: data.updatedAt,
    };
  }

  const ttl = data.meta.partial ? HISTORY_PARTIAL_TTL_MS : HISTORY_CACHE_TTL_MS;
  apiCache.set(cacheKey, data, ttl, HISTORY_STALE_EXTRA_MS);
  return {
    data,
    cached: false,
    stale: false,
    cachedAt: data.updatedAt,
  };
}
