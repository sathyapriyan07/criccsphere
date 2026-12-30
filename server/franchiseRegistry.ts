import type {
  CoverageStatus,
  FranchiseCompetitionCoverage,
  FranchiseCoverageResponse,
  FranchiseSeasonCoverage,
  PlayerFranchiseBattingStats,
  PlayerFranchiseBowlingStats,
  PlayerFranchiseCompetitionSummary,
  PlayerFranchiseSeasonRow,
  PlayerFranchiseStatsResponse,
  PlayerFranchiseTeamSummary,
} from "../src/types/cricket.js";
import { apiCache } from "./cache.js";
import { fetchCricbuzz } from "./cricbuzz.js";
import { adaptSeriesList, adaptTeamStats } from "./adapters.js";

export interface FranchiseTeamDef {
  id: string;
  name: string;
  shortName: string;
}

export interface FranchiseCompetitionDef {
  id: string;
  name: string;
  shortName: string;
  country: string;
  format: "T20" | "100-ball";
  inauguralYear: number;
  probeTeamId: string;
  seriesNamePattern: RegExp;
  teams: FranchiseTeamDef[];
  playerFormSupported: boolean;
  statsEndpointFormat: "t20";
  providerNotes?: string;
}

/**
 * Verified competition directory mapped strictly to real team IDs returned by
 * GET https://cricbuzz-scraper-3nwo.onrender.com/teams?type=league.
 * Zero fabricated stats or historical scores.
 */
export const FRANCHISE_COMPETITIONS: FranchiseCompetitionDef[] = [
  {
    id: "bbl",
    name: "Big Bash League",
    shortName: "BBL",
    country: "Australia",
    format: "T20",
    inauguralYear: 2011,
    probeTeamId: "192",
    seriesNamePattern: /\bbig bash league\b|\bbbl\b/i,
    playerFormSupported: false,
    statsEndpointFormat: "t20",
    teams: [
      { id: "192", name: "Sydney Thunder", shortName: "SYT" },
      { id: "198", name: "Sydney Sixers", shortName: "SYS" },
      { id: "197", name: "Perth Scorchers", shortName: "PRS" },
      { id: "196", name: "Melbourne Stars", shortName: "MLS" },
      { id: "195", name: "Melbourne Renegades", shortName: "MLR" },
      { id: "193", name: "Brisbane Heat", shortName: "BRH" },
      { id: "199", name: "Adelaide Strikers", shortName: "ADS" },
      { id: "194", name: "Hobart Hurricanes", shortName: "HBH" },
    ],
  },
  {
    id: "ipl",
    name: "Indian Premier League",
    shortName: "IPL",
    country: "India",
    format: "T20",
    inauguralYear: 2008,
    probeTeamId: "62",
    seriesNamePattern: /\bindian premier league\b|\bipl\b/i,
    playerFormSupported: true,
    statsEndpointFormat: "t20",
    providerNotes:
      "/teams/stats exposes 2026 only for IPL clubs; earlier IPL series IDs & match scorecards are discoverable through /players/form, /series/matches, and /series/stats.",
    teams: [
      { id: "58", name: "Chennai Super Kings", shortName: "CSK" },
      { id: "61", name: "Delhi Capitals", shortName: "DC" },
      { id: "971", name: "Gujarat Titans", shortName: "GT" },
      { id: "63", name: "Kolkata Knight Riders", shortName: "KKR" },
      { id: "966", name: "Lucknow Super Giants", shortName: "LSG" },
      { id: "62", name: "Mumbai Indians", shortName: "MI" },
      { id: "65", name: "Punjab Kings", shortName: "PBKS" },
      { id: "64", name: "Rajasthan Royals", shortName: "RR" },
      { id: "59", name: "Royal Challengers Bengaluru", shortName: "RCB" },
      { id: "255", name: "Sunrisers Hyderabad", shortName: "SRH" },
    ],
  },
  {
    id: "sa20",
    name: "SA20",
    shortName: "SA20",
    country: "South Africa",
    format: "T20",
    inauguralYear: 2023,
    probeTeamId: "1228",
    seriesNamePattern: /\bsa20\b/i,
    playerFormSupported: false,
    statsEndpointFormat: "t20",
    teams: [
      { id: "1242", name: "Durbans Super Giants", shortName: "DSG" },
      { id: "1249", name: "Joburg Super Kings", shortName: "JSK" },
      { id: "1228", name: "MI Cape Town", shortName: "MICT" },
      { id: "1235", name: "Paarl Royals", shortName: "PR" },
      { id: "1263", name: "Pretoria Capitals", shortName: "PC" },
      { id: "1256", name: "Sunrisers Eastern Cape", shortName: "SEC" },
    ],
  },
  {
    id: "psl",
    name: "Pakistan Super League",
    shortName: "PSL",
    country: "Pakistan",
    format: "T20",
    inauguralYear: 2016,
    probeTeamId: "333",
    seriesNamePattern: /\bpakistan super league\b|\bpsl\b/i,
    playerFormSupported: false,
    statsEndpointFormat: "t20",
    teams: [
      { id: "330", name: "Islamabad United", shortName: "ISU" },
      { id: "332", name: "Karachi Kings", shortName: "KK" },
      { id: "333", name: "Lahore Qalandars", shortName: "LQ" },
      { id: "437", name: "Multan Sultans", shortName: "MS" },
      { id: "334", name: "Peshawar Zalmi", shortName: "PZ" },
      { id: "331", name: "Quetta Gladiators", shortName: "QG" },
    ],
  },
  {
    id: "cpl",
    name: "Caribbean Premier League",
    shortName: "CPL",
    country: "West Indies",
    format: "T20",
    inauguralYear: 2013,
    probeTeamId: "159",
    seriesNamePattern: /\bcaribbean premier league\b|\bcpl\b/i,
    playerFormSupported: false,
    statsEndpointFormat: "t20",
    teams: [
      { id: "1978", name: "Antigua and Barbuda Falcons", shortName: "ABF" },
      { id: "159", name: "Guyana Amazon Warriors", shortName: "GAW" },
      { id: "264", name: "Jamaica Tallawahs", shortName: "JT" },
      { id: "263", name: "Saint Lucia Kings", shortName: "SLK" },
      { id: "302", name: "St Kitts and Nevis Patriots", shortName: "SNP" },
      { id: "271", name: "Trinbago Knight Riders", shortName: "TKR" },
    ],
  },
  {
    id: "bpl",
    name: "Bangladesh Premier League",
    shortName: "BPL",
    country: "Bangladesh",
    format: "T20",
    inauguralYear: 2012,
    probeTeamId: "319",
    seriesNamePattern: /\bbangladesh premier league\b|\bbpl\b/i,
    playerFormSupported: false,
    statsEndpointFormat: "t20",
    providerNotes:
      "Franchise renames across seasons split historical stats across separate team IDs (e.g. Comilla Victorians, Dhaka Dynamites/Capitals, Sylhet Strikers).",
    teams: [
      { id: "319", name: "Comilla Victorians", shortName: "CV" },
      { id: "2237", name: "Dhaka Capitals", shortName: "DC" },
      { id: "318", name: "Dhaka Dominators / Dynamites", shortName: "DD" },
      { id: "807", name: "Fortune Barishal", shortName: "FB" },
      { id: "627", name: "Khulna Tigers", shortName: "KT" },
      { id: "256", name: "Rangpur Riders", shortName: "RR" },
      { id: "1412", name: "Sylhet Strikers", shortName: "SYS" },
    ],
  },
  {
    id: "lpl",
    name: "Lanka Premier League",
    shortName: "LPL",
    country: "Sri Lanka",
    format: "T20",
    inauguralYear: 2020,
    probeTeamId: "946",
    seriesNamePattern: /\blanka premier league\b|\blpl\b/i,
    playerFormSupported: false,
    statsEndpointFormat: "t20",
    providerNotes:
      "Frequent franchise renames mean individual team IDs cover only the years operated under that ID (e.g. Dambulla Sixers covers 2021–2026).",
    teams: [
      { id: "789", name: "Colombo Kings", shortName: "CK" },
      { id: "946", name: "Dambulla Sixers", shortName: "DS" },
      { id: "948", name: "Jaffna Kings", shortName: "JK" },
      { id: "800", name: "Jaffna Stallions", shortName: "JS" },
      { id: "1116", name: "Kandy Falcons", shortName: "KF" },
    ],
  },
  {
    id: "the-hundred",
    name: "The Hundred",
    shortName: "The Hundred",
    country: "England",
    format: "100-ball",
    inauguralYear: 2021,
    probeTeamId: "606",
    seriesNamePattern: /\bthe hundred\b/i,
    playerFormSupported: false,
    statsEndpointFormat: "t20",
    providerNotes:
      "The upstream provider does not index 100-ball statistics under /teams/stats (returns 0 rows). Recent match lists are available via /teams/results (capped at 10).",
    teams: [
      { id: "607", name: "Birmingham Phoenix", shortName: "BPH" },
      { id: "608", name: "London Spirit", shortName: "LNS" },
      { id: "609", name: "Manchester Super Giants", shortName: "MSG" },
      { id: "611", name: "Southern Brave", shortName: "SOB" },
      { id: "612", name: "Trent Rockets", shortName: "TRT" },
      { id: "606", name: "Welsh Fire", shortName: "WEF" },
    ],
  },
  {
    id: "mlc",
    name: "Major League Cricket",
    shortName: "MLC",
    country: "United States",
    format: "T20",
    inauguralYear: 2023,
    probeTeamId: "1584",
    seriesNamePattern: /\bmajor league cricket\b|\bmlc\b/i,
    playerFormSupported: false,
    statsEndpointFormat: "t20",
    teams: [
      { id: "1570", name: "Los Angeles Knight Riders", shortName: "LAKR" },
      { id: "1573", name: "MI New York", shortName: "MINY" },
      { id: "1584", name: "San Francisco Unicorns", shortName: "SFU" },
      { id: "1594", name: "Seattle Orcas", shortName: "SO" },
      { id: "1577", name: "Texas Super Kings", shortName: "TSK" },
      { id: "1591", name: "Washington Freedom", shortName: "WF" },
    ],
  },
];

// Fast lookup maps
const teamToCompetition = new Map<
  string,
  { competition: FranchiseCompetitionDef; team: FranchiseTeamDef }
>();
for (const comp of FRANCHISE_COMPETITIONS) {
  for (const team of comp.teams) {
    teamToCompetition.set(team.id, { competition: comp, team });
  }
}

export function getFranchiseByTeamId(teamId: string) {
  return teamToCompetition.get(String(teamId)) ?? null;
}

export function getCompetitionById(competitionId: string) {
  const norm = competitionId.toLowerCase().trim();
  return FRANCHISE_COMPETITIONS.find((c) => c.id === norm) ?? null;
}

const HISTORICAL_STATS_TTL_MS = 24 * 60 * 60_000;
const CURRENT_STATS_TTL_MS = 30 * 60_000;
const HISTORICAL_STALE_EXTRA_MS = 7 * 24 * 60 * 60_000;
const COVERAGE_TTL_MS = 12 * 60 * 60_000;
const PLAYER_FRANCHISE_TTL_MS = 60 * 60_000;

function toNum(v: unknown): number | undefined {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function oversToBalls(overs: number): number {
  const whole = Math.floor(overs);
  const rem = Math.round((overs - whole) * 10);
  return whole * 6 + Math.min(5, Math.max(0, rem));
}

function ballsToOvers(balls: number): string {
  const whole = Math.floor(balls / 6);
  const rem = balls % 6;
  return `${whole}.${rem}`;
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

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker())
  );
  return results;
}

/**
 * Fetches and caches a single team/year leaderboard from /teams/stats.
 * Historical years are cached for 24h (7d stale fallback).
 */
export async function getCachedTeamYearStats(
  teamId: string,
  statsType: "most-runs" | "most-wickets",
  year: string
) {
  const currentYear = String(new Date().getUTCFullYear());
  const isHistorical = year !== "all" && Number(year) < Number(currentYear);
  const ttl = isHistorical ? HISTORICAL_STATS_TTL_MS : CURRENT_STATS_TTL_MS;
  const cacheKey = `team:stats:${teamId}:${statsType}:t20:${year}:all`;
  return apiCache.getOrLoad(
    cacheKey,
    ttl,
    async () =>
      adaptTeamStats(
        await fetchCricbuzz("/teams/stats", {
          team: teamId,
          stats_type: statsType,
          format: "t20",
          year,
          opponent: "all",
        }),
        teamId
      ),
    HISTORICAL_STALE_EXTRA_MS
  );
}

/**
 * Probes a single franchise competition independently so missing data in one
 * league (e.g. The Hundred or BPL renames) never affects other competitions.
 */
async function buildCompetitionCoverage(
  comp: FranchiseCompetitionDef,
  activeLeagueSeries: { id: string; name: string; dateRange?: string | null }[]
): Promise<{ competition: FranchiseCompetitionCoverage; hadTransientError: boolean }> {
  const currentYear = new Date().getUTCFullYear();
  const years: string[] = [];
  for (let y = currentYear; y >= comp.inauguralYear; y--) {
    years.push(String(y));
  }

  const probeSettled = await mapWithConcurrency(years, 2, async (yr) => {
    const res = await getCachedTeamYearStats(comp.probeTeamId, "most-runs", yr);
    return { year: yr, rowCount: res.data.rows.length };
  });

  const seasons: FranchiseSeasonCoverage[] = [];
  const verifiedYears: string[] = [];
  const missingYears: string[] = [];
  let hadTransientError = false;

  for (let i = 0; i < years.length; i++) {
    const yr = years[i];
    const settled = probeSettled[i];
    if (settled.status === "rejected") {
      hadTransientError = true;
    }
    const rowCount =
      settled.status === "fulfilled" ? settled.value.rowCount : 0;
    const hasStats = rowCount > 0;
    if (hasStats) verifiedYears.push(yr);
    else if (settled.status === "fulfilled") missingYears.push(yr);

    const status: CoverageStatus = hasStats ? "complete" : "unavailable";

    seasons.push({
      year: yr,
      statsAvailable: hasStats,
      statsRowCount: rowCount,
      status,
    });
  }

  const activeSeries = activeLeagueSeries.filter((s) =>
    comp.seriesNamePattern.test(s.name)
  );

  // Determine honest overall status (never mark complete merely because a series name exists)
  const expectedCount = years.length;
  const teamStatsCoverage: CoverageStatus =
    verifiedYears.length === 0
      ? "unavailable"
      : verifiedYears.length >= expectedCount && !comp.providerNotes?.includes("rename")
        ? "complete"
        : "partial";

  const matchHistoryCoverage: CoverageStatus =
    comp.playerFormSupported || activeSeries.length > 0 ? "partial" : "partial";

  const scorecardsCoverage: CoverageStatus =
    activeSeries.length > 0 || comp.playerFormSupported ? "partial" : "unavailable";

  const playerStatsCoverage: CoverageStatus =
    verifiedYears.length > 0
      ? teamStatsCoverage === "complete" && !comp.playerFormSupported
        ? "partial"
        : teamStatsCoverage
      : comp.playerFormSupported
        ? "partial"
        : "unavailable";

  // Overall competition status reflects real multi-category completeness:
  // No league has full historical match-by-match scorecards from this provider.
  let overallStatus: CoverageStatus = "unavailable";
  if (verifiedYears.length > 0 || comp.playerFormSupported || activeSeries.length > 0) {
    overallStatus = "partial";
  }

  const endpointsUsed: string[] = [];
  if (verifiedYears.length > 0) endpointsUsed.push("/teams/stats");
  endpointsUsed.push("/teams/results");
  if (activeSeries.length > 0) endpointsUsed.push("/series", "/series/matches");
  if (comp.playerFormSupported) endpointsUsed.push("/players/form");

  return {
    competition: {
      id: comp.id,
      name: comp.name,
      shortName: comp.shortName,
      country: comp.country,
      format: comp.format,
      inauguralYear: comp.inauguralYear,
      latestYear: currentYear,
      provider: "cricbuzz-scraper",
      status: overallStatus,
      categories: {
        seriesArchive: "unavailable",
        matchHistory: matchHistoryCoverage,
        scorecards: scorecardsCoverage,
        teamSeasonStats: teamStatsCoverage,
        playerStats: playerStatsCoverage,
        squads: activeSeries.length > 0 ? "complete" : "partial",
      },
      teams: comp.teams,
      activeSeries,
      verifiedStatsYears: verifiedYears,
      missingStatsYears: missingYears,
      seasons,
      endpointsUsed,
      note:
        comp.providerNotes ||
        (verifiedYears.length > 0
          ? `Calendar-year batting & bowling stats verified for ${verifiedYears[verifiedYears.length - 1]}–${verifiedYears[0]} (${verifiedYears.length}/${expectedCount} years) via /teams/stats. Match-level archive is excluded from /series/archive and /teams/results is capped at 10 recent matches.`
          : "No historical stats or archive series returned by the current provider."),
    },
    hadTransientError,
  };
}

/**
 * Returns the full Historical Data Coverage Registry for all 9 franchise leagues.
 */
export async function getFranchiseCoverageRegistry(options?: {
  competitionId?: string;
  forceRefresh?: boolean;
}): Promise<{
  data: FranchiseCoverageResponse;
  cached: boolean;
  stale: boolean;
  cachedAt: string;
}> {
  const targetComps = options?.competitionId
    ? FRANCHISE_COMPETITIONS.filter(
        (c) => c.id === options.competitionId!.toLowerCase().trim()
      )
    : FRANCHISE_COMPETITIONS;

  const cacheKey = `franchise:coverage:${options?.competitionId || "all"}`;
  const existing = apiCache.get<FranchiseCoverageResponse>(cacheKey);
  if (!options?.forceRefresh && existing?.isFresh) {
    return {
      data: existing.value,
      cached: true,
      stale: false,
      cachedAt: existing.cachedAt,
    };
  }

  try {
    const seriesRes = await apiCache.getOrLoad(
      "series:league",
      15 * 60_000,
      async () => adaptSeriesList(await fetchCricbuzz("/series", { type: "league" }), "league"),
      6 * 60 * 60_000
    );
    const activeLeagueSeries = seriesRes.data.map((s) => ({
      id: s.id,
      name: s.name,
      dateRange: s.dateRange ?? null,
    }));

    // Run competitions with bounded concurrency so each stays completely independent
    const settled = await mapWithConcurrency(targetComps, 2, async (comp) =>
      buildCompetitionCoverage(comp, activeLeagueSeries)
    );

    const competitions: FranchiseCompetitionCoverage[] = [];
    let anyTransientError = false;
    for (const s of settled) {
      if (s.status === "fulfilled") {
        competitions.push(s.value.competition);
        if (s.value.hadTransientError) anyTransientError = true;
      } else {
        anyTransientError = true;
      }
    }

    const data: FranchiseCoverageResponse = {
      provider: "cricbuzz-scraper",
      generatedAt: new Date().toISOString(),
      seriesArchiveIncludesFranchises: false,
      alternativeEndpointsVerified: [
        "/teams/stats",
        "/teams/results",
        "/teams/schedule",
        "/series",
        "/series/matches",
        "/series/stats",
        "/series/squads",
        "/series/squad-players",
        "/players/form",
        "/players/matches",
        "/matches/player-performance",
      ],
      providerLimitations: [
        "/series/archive excludes franchise T20 leagues (BBL, IPL, SA20, PSL, CPL, BPL, LPL, The Hundred, MLC) across 2008–2026.",
        "/teams/results is capped at the 10 most recent matches per team and rejects pagination/year parameters.",
        "/players/form and /players/matches cover International, IPL, and WPL only — they exclude BBL and other franchise leagues.",
        "/teams/stats returns genuine year-by-year franchise batting/bowling totals (e.g. BBL 2011–2026, CPL 2013–2026, PSL 2016–2026, SA20 & MLC 2023–2026), but reflects calendar-year aggregates rather than full match-by-match scorecards.",
      ],
      competitions,
    };

    // Do not replace a richer snapshot with an empty result
    if (competitions.length === 0 && existing?.value) {
      return {
        data: existing.value,
        cached: true,
        stale: true,
        cachedAt: existing.cachedAt,
      };
    }

    // Use a short TTL if any probe hit a transient upstream error
    apiCache.set(
      cacheKey,
      data,
      anyTransientError ? 60_000 : COVERAGE_TTL_MS,
      HISTORICAL_STALE_EXTRA_MS
    );
    return {
      data,
      cached: false,
      stale: false,
      cachedAt: data.generatedAt,
    };
  } catch (err) {
    if (existing?.value) {
      return {
        data: existing.value,
        cached: true,
        stale: true,
        cachedAt: existing.cachedAt,
      };
    }
    throw err;
  }
}

function extractBattingFromRow(row: Record<string, unknown>): PlayerFranchiseBattingStats | null {
  const matches = toNum(row.matches);
  const innings = toNum(row.innings);
  const runs = toNum(row.runs);
  if (matches === undefined && runs === undefined) return null;
  return {
    matches: matches ?? 0,
    innings: innings ?? 0,
    runs: runs ?? 0,
    average: toNum(row.average),
    strikeRate: toNum(row.strike_rate),
    fours: toNum(row.fours),
    sixes: toNum(row.sixes),
  };
}

function extractBowlingFromRow(row: Record<string, unknown>): PlayerFranchiseBowlingStats | null {
  const matches = toNum(row.matches);
  const wickets = toNum(row.wickets);
  const overs = toNum(row.overs);
  const balls = toNum(row.balls);
  const runs = toNum(row.runs);
  if (matches === undefined && wickets === undefined) return null;
  const effectiveBalls = balls ?? (overs !== undefined ? oversToBalls(overs) : undefined);
  const economy =
    runs !== undefined && effectiveBalls && effectiveBalls > 0
      ? Number(((runs / effectiveBalls) * 6).toFixed(2))
      : undefined;
  return {
    matches: matches ?? 0,
    overs: overs !== undefined ? String(overs) : undefined,
    balls: effectiveBalls,
    runs,
    wickets: wickets ?? 0,
    average: toNum(row.average),
    economy,
    fourWickets: toNum(row.four_wicket_hauls),
    fiveWickets: toNum(row.five_wicket_hauls),
  };
}

function findPlayerRow(rows: Record<string, unknown>[], playerId: string) {
  return (
    rows.find((r) => {
      const p = r.player as Record<string, unknown> | undefined;
      return p && String(p.id) === playerId;
    }) ?? null
  );
}

/**
 * Builds genuine franchise-specific player batting, bowling, team-wise,
 * tournament-wise, and calendar-year progression stats directly from /teams/stats,
 * strictly separate from International/IPL /players/form data.
 */
export async function getPlayerFranchiseStats(
  playerId: string,
  options?: { forceRefresh?: boolean }
): Promise<{
  data: PlayerFranchiseStatsResponse;
  cached: boolean;
  stale: boolean;
  cachedAt: string;
}> {
  const cacheKey = `player:franchise-stats:${playerId}`;
  const existing = apiCache.get<PlayerFranchiseStatsResponse>(cacheKey);
  if (!options?.forceRefresh && existing?.isFresh) {
    return {
      data: existing.value,
      cached: true,
      stale: false,
      cachedAt: existing.cachedAt,
    };
  }

  try {
    // Load player details strictly from verified upstream endpoint
    const detailsRaw = await apiCache.getOrLoad(
      `player:details-raw:${playerId}`,
      60 * 60_000,
      async () => fetchCricbuzz("/players/details", { player: playerId }),
      12 * 60 * 60_000
    );

    const rawTeams = Array.isArray((detailsRaw.data as Record<string, unknown>).teams)
      ? ((detailsRaw.data as Record<string, unknown>).teams as Record<string, unknown>[])
      : [];

    // Match player's verified teams against known franchise competitions
    const matchedFranchises: {
      competition: FranchiseCompetitionDef;
      team: FranchiseTeamDef;
    }[] = [];
    const seenTeamIds = new Set<string>();

    for (const rt of rawTeams) {
      const tid = String(rt.id ?? "");
      if (!tid || seenTeamIds.has(tid)) continue;
      const entry = getFranchiseByTeamId(tid);
      if (entry) {
        seenTeamIds.add(tid);
        matchedFranchises.push(entry);
      }
    }

    const currentYear = new Date().getUTCFullYear();
    const teamSummaries: PlayerFranchiseTeamSummary[] = [];
    const seasonRows: PlayerFranchiseSeasonRow[] = [];

    // Query each matched franchise team (prioritizing non-Hundred T20 leagues with /teams/stats)
    const teamResults = await mapWithConcurrency(
      matchedFranchises.slice(0, 8),
      3,
      async ({ competition, team }) => {
        if (competition.format === "100-ball") {
          return {
            summary: {
              competitionId: competition.id,
              competitionName: competition.name,
              competitionShortName: competition.shortName,
              teamId: team.id,
              teamName: team.name,
              teamShortName: team.shortName,
              batting: null,
              bowling: null,
              yearsFound: [],
              status: "unavailable" as CoverageStatus,
              source: "/teams/stats",
              note: "The Hundred (100-ball) statistics are not indexed under /teams/stats by the upstream provider.",
            },
            seasons: [] as PlayerFranchiseSeasonRow[],
          };
        }

        // Fetch all-time batting & bowling totals for this franchise team
        const [allBatSettled, allBowlSettled] = await Promise.allSettled([
          getCachedTeamYearStats(team.id, "most-runs", "all"),
          getCachedTeamYearStats(team.id, "most-wickets", "all"),
        ]);

        const allBatRow =
          allBatSettled.status === "fulfilled"
            ? findPlayerRow(allBatSettled.value.data.rows, playerId)
            : null;
        const allBowlRow =
          allBowlSettled.status === "fulfilled"
            ? findPlayerRow(allBowlSettled.value.data.rows, playerId)
            : null;

        let batting = allBatRow ? extractBattingFromRow(allBatRow) : null;
        let bowling = allBowlRow ? extractBowlingFromRow(allBowlRow) : null;

        // Fetch year-by-year rows (cached 24h for past years — instant on repeat visits!)
        const yearsToCheck: string[] = [];
        const startYear =
          competition.id === "ipl" ? currentYear : competition.inauguralYear;
        for (let y = currentYear; y >= startYear; y--) {
          yearsToCheck.push(String(y));
        }

        const yrSettled = await mapWithConcurrency(yearsToCheck, 4, async (yr) => {
          const [bRes, wRes] = await Promise.allSettled([
            getCachedTeamYearStats(team.id, "most-runs", yr),
            getCachedTeamYearStats(team.id, "most-wickets", yr),
          ]);
          const bRow =
            bRes.status === "fulfilled" ? findPlayerRow(bRes.value.data.rows, playerId) : null;
          const wRow =
            wRes.status === "fulfilled" ? findPlayerRow(wRes.value.data.rows, playerId) : null;
          const bStats = bRow ? extractBattingFromRow(bRow) : null;
          const wStats = wRow ? extractBowlingFromRow(wRow) : null;
          return { yr, bStats, wStats };
        });

        const teamSeasons: PlayerFranchiseSeasonRow[] = [];
        for (const ys of yrSettled) {
          if (ys.status !== "fulfilled") continue;
          const { yr, bStats, wStats } = ys.value;
          if (!bStats && !wStats) continue;
          teamSeasons.push({
            year: yr,
            competitionId: competition.id,
            competitionName: competition.name,
            competitionShortName: competition.shortName,
            teamId: team.id,
            teamName: team.name,
            batting: bStats,
            bowling: wStats,
            source: "/teams/stats",
          });
        }

        // If player fell outside the top-50 all-time leaderboard but appeared in individual years,
        // aggregate verified year-by-year stats honestly.
        if (!batting && teamSeasons.some((s) => s.batting)) {
          const batList = teamSeasons.map((s) => s.batting).filter(Boolean) as PlayerFranchiseBattingStats[];
          const matches = batList.reduce((sum, b) => sum + b.matches, 0);
          const innings = batList.reduce((sum, b) => sum + b.innings, 0);
          const runs = batList.reduce((sum, b) => sum + b.runs, 0);
          const fours = batList.reduce((sum, b) => sum + (b.fours ?? 0), 0);
          const sixes = batList.reduce((sum, b) => sum + (b.sixes ?? 0), 0);
          batting = { matches, innings, runs, fours, sixes };
        }
        if (!bowling && teamSeasons.some((s) => s.bowling)) {
          const bowlList = teamSeasons.map((s) => s.bowling).filter(Boolean) as PlayerFranchiseBowlingStats[];
          const matches = bowlList.reduce((sum, b) => sum + b.matches, 0);
          const balls = bowlList.reduce((sum, b) => sum + (b.balls ?? 0), 0);
          const runs = bowlList.reduce((sum, b) => sum + (b.runs ?? 0), 0);
          const wickets = bowlList.reduce((sum, b) => sum + b.wickets, 0);
          const fourWickets = bowlList.reduce((sum, b) => sum + (b.fourWickets ?? 0), 0);
          const fiveWickets = bowlList.reduce((sum, b) => sum + (b.fiveWickets ?? 0), 0);
          bowling = {
            matches,
            balls,
            overs: balls > 0 ? ballsToOvers(balls) : undefined,
            runs,
            wickets,
            average: wickets > 0 ? Number((runs / wickets).toFixed(2)) : undefined,
            economy: balls > 0 ? Number(((runs / balls) * 6).toFixed(2)) : undefined,
            fourWickets,
            fiveWickets,
          };
        }

        const status: CoverageStatus =
          batting || bowling
            ? competition.id === "ipl"
              ? "partial"
              : "complete"
            : "unavailable";

        return {
          summary: {
            competitionId: competition.id,
            competitionName: competition.name,
            competitionShortName: competition.shortName,
            teamId: team.id,
            teamName: team.name,
            teamShortName: team.shortName,
            batting,
            bowling,
            yearsFound: teamSeasons.map((s) => s.year).sort((a, b) => Number(b) - Number(a)),
            status,
            source: "/teams/stats",
            note:
              competition.id === "ipl"
                ? "IPL /teams/stats covers 2026 only; full IPL career totals appear in the career summary above."
                : !batting && !bowling
                  ? "No recorded entries found on /teams/stats for this player with this franchise."
                  : undefined,
          },
          seasons: teamSeasons,
        };
      }
    );

    for (const tr of teamResults) {
      if (tr.status !== "fulfilled") continue;
      teamSummaries.push(tr.value.summary);
      seasonRows.push(...tr.value.seasons);
    }

    // Build tournament-wise aggregates strictly separated per competition
    const compMap = new Map<string, PlayerFranchiseCompetitionSummary>();
    for (const ts of teamSummaries) {
      if (!ts.batting && !ts.bowling) continue;
      let agg = compMap.get(ts.competitionId);
      if (!agg) {
        agg = {
          competitionId: ts.competitionId,
          competitionName: ts.competitionName,
          competitionShortName: ts.competitionShortName,
          teams: [],
          yearsFound: [],
          matches: 0,
          battingRuns: 0,
          battingInnings: 0,
          battingFours: 0,
          battingSixes: 0,
          bowlingWickets: 0,
          bowlingRuns: 0,
          bowlingBalls: 0,
          status: ts.status,
        };
        compMap.set(ts.competitionId, agg);
      }
      if (!agg.teams.includes(ts.teamName)) agg.teams.push(ts.teamName);
      for (const yr of ts.yearsFound) {
        if (!agg.yearsFound.includes(yr)) agg.yearsFound.push(yr);
      }
      agg.matches += Math.max(ts.batting?.matches ?? 0, ts.bowling?.matches ?? 0);
      agg.battingRuns += ts.batting?.runs ?? 0;
      agg.battingInnings += ts.batting?.innings ?? 0;
      agg.battingFours += ts.batting?.fours ?? 0;
      agg.battingSixes += ts.batting?.sixes ?? 0;
      agg.bowlingWickets += ts.bowling?.wickets ?? 0;
      agg.bowlingRuns += ts.bowling?.runs ?? 0;
      agg.bowlingBalls += ts.bowling?.balls ?? 0;
      if (ts.status === "partial") agg.status = "partial";
    }

    const competitions = Array.from(compMap.values()).map((c) => ({
      ...c,
      yearsFound: c.yearsFound.sort((a, b) => Number(b) - Number(a)),
      bowlingOvers: c.bowlingBalls > 0 ? ballsToOvers(c.bowlingBalls) : undefined,
      bowlingEconomy:
        c.bowlingBalls > 0
          ? Number(((c.bowlingRuns / c.bowlingBalls) * 6).toFixed(2))
          : undefined,
    }));

    seasonRows.sort(
      (a, b) =>
        Number(b.year) - Number(a.year) ||
        a.competitionShortName.localeCompare(b.competitionShortName)
    );

    const data: PlayerFranchiseStatsResponse = {
      playerId,
      competitions,
      teams: teamSummaries,
      seasons: seasonRows,
      source: "/teams/stats",
      providerLimitations: [
        "Upstream /players/form covers International, IPL, and WPL only — it does not include BBL, SA20, PSL, CPL, BPL, LPL, The Hundred, or MLC.",
        "Franchise statistics below are aggregated directly from verified /teams/stats calendar-year leaderboards (separate from International and IPL totals).",
        "Cross-year tournaments like BBL are grouped by calendar year by the provider (e.g. 2026 combines the Jan 2026 conclusion of BBL 2025–26 with early BBL 2026–27).",
      ],
      generatedAt: new Date().toISOString(),
    };

    const hadTeamErrors =
      teamResults.some((tr) => tr.status === "rejected") ||
      (matchedFranchises.length > 0 && teamSummaries.every((t) => t.status === "unavailable") && seasonRows.length === 0);

    apiCache.set(
      cacheKey,
      data,
      hadTeamErrors ? 2 * 60_000 : PLAYER_FRANCHISE_TTL_MS,
      HISTORICAL_STALE_EXTRA_MS
    );
    return {
      data,
      cached: false,
      stale: false,
      cachedAt: data.generatedAt,
    };
  } catch (err) {
    if (existing?.value) {
      return {
        data: existing.value,
        cached: true,
        stale: true,
        cachedAt: existing.cachedAt,
      };
    }
    throw err;
  }
}
