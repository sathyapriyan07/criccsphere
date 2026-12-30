import type {
  CommentaryInningsMeta,
  CommentaryResponse,
  DeliveryItem,
  InningsCardData,
  MatchDetailsResponse,
  MatchFormat,
  MatchGraphsResponse,
  MatchGroup,
  MatchListResponse,
  MatchPartnershipsResponse,
  MatchStatus,
  MatchSummary,
  NewsArticleResponse,
  NewsSummary,
  PlayerFormatStats,
  PlayerFormResponse,
  PlayerProfileResponse,
  PlayerSearchResult,
  PointsTableResponse,
  RankingsResponse,
  RecordsFilters,
  RecordsResponse,
  RecordTypeItem,
  ScorecardResponse,
  SeriesArchiveResponse,
  SeriesDetailsResponse,
  SeriesStatsResponse,
  SeriesSummary,
  SeriesVenueItem,
  SquadPlayer,
  SquadsResponse,
  StandingsResponse,
  TeamDirectoryGroup,
  TeamPlayersResponse,
  TeamRef,
  TeamStatsResponse,
  VenueDetailsResponse,
  VideoCollection,
} from "../src/types/cricket.js";
import {
  classifyCommentaryEntry,
  deduplicateCommentary,
  sortByTime,
  sortDeliveries,
} from "./commentaryClassifier.js";
import { partitionBattingEntries } from "./scorecardUtils.js";
import {
  assignInningsToTeams,
  formatMatchResult,
  formatOvers,
  formatTossText,
  resolveBattingTeamId,
} from "./matchScoreUtils.js";
import type { InningsScoreSummary } from "../src/types/cricket.js";

// Helpers for safe extraction from untyped scraper JSON
type AnyObj = Record<string, any>;

const asObj = (v: unknown): AnyObj =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as AnyObj) : {};

const asArr = (v: unknown): any[] => (Array.isArray(v) ? v : []);

const asStr = (v: unknown, fallback = ""): string =>
  v === null || v === undefined ? fallback : String(v);

const asNum = (v: unknown, fallback = 0): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const safeUrl = (v: unknown): string | null => {
  if (typeof v !== "string" || !v.trim()) return null;
  try {
    const u = new URL(v);
    if (u.protocol === "https:" || u.protocol === "http:") return u.toString();
    return null;
  } catch {
    return null;
  }
};

function normalizeFormat(raw: unknown): MatchFormat {
  const s = asStr(raw).toUpperCase();
  if (s.includes("TEST")) return "TEST";
  if (s.includes("ODI") || s.includes("ONE DAY")) return "ODI";
  if (s.includes("T10")) return "T10";
  if (s.includes("T20")) return "T20";
  return "OTHER";
}

function normalizeStatus(cat: unknown, state: unknown): MatchStatus {
  const c = asStr(cat).toLowerCase();
  const s = asStr(state).toLowerCase();
  if (c === "live" || s.includes("in progress") || s.includes("stumps") || s.includes("lunch") || s.includes("tea") || s.includes("innings break")) {
    return "LIVE";
  }
  if (c === "completed" || s.includes("complete")) return "COMPLETED";
  if (s.includes("abandon") || s.includes("no result")) return "ABANDONED";
  if (s.includes("delay") || s.includes("rain")) return "DELAYED";
  return "UPCOMING";
}

// formatOvers is centralized in ./matchScoreUtils.js

function deriveShortName(name: string, shortName?: unknown): string {
  if (shortName && String(shortName).trim()) return String(shortName).trim().toUpperCase();
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.map((w) => w[0]).join("").slice(0, 4).toUpperCase();
}

export function adaptTeamRef(raw: unknown): TeamRef {
  const t = asObj(raw);
  const name = asStr(t.name, "TBD");
  return {
    id: asStr(t.id, "0"),
    name,
    shortName: deriveShortName(name, t.short_name),
    flag: safeUrl(t.flag),
    color: typeof t.color === "string" ? t.color : null,
  };
}

export interface MatchSummaryContext {
  teamFlags?: Record<string, string | null>;
  fallbackInnings?: InningsScoreSummary[];
  extraLiveInningsRaw?: unknown;
}

function adaptMatchSummary(
  raw: unknown,
  fallbackCategory?: string,
  context?: MatchSummaryContext
): MatchSummary {
  const m = asObj(raw);
  const t1 = asObj(m.team1);
  const t2 = asObj(m.team2);
  const series = asObj(m.series);
  const venue = m.venue ? asObj(m.venue) : null;
  const liveRaw = m.live ? asObj(m.live) : null;

  const t1Base = adaptTeamRef(t1);
  const t2Base = adaptTeamRef(t2);

  const t1Ref: TeamRef = {
    ...t1Base,
    flag: t1Base.flag ?? context?.teamFlags?.[t1Base.id] ?? null,
  };
  const t2Ref: TeamRef = {
    ...t2Base,
    flag: t2Base.flag ?? context?.teamFlags?.[t2Base.id] ?? null,
  };

  const status = normalizeStatus(m.status_category, m.state);

  const { team1Innings, team2Innings, allInnings } = assignInningsToTeams({
    team1Id: t1Ref.id,
    team2Id: t2Ref.id,
    team1InningsRaw: t1.innings,
    team2InningsRaw: t2.innings,
    liveInningsRaw: liveRaw?.innings ?? context?.extraLiveInningsRaw,
    fallbackInnings: context?.fallbackInnings,
  });

  const battingTeamId = resolveBattingTeamId(
    m,
    liveRaw,
    allInnings,
    status,
    t1Ref.id,
    t2Ref.id
  );

  const resultText = formatMatchResult(m.result);
  const statusText = asStr(m.status || m.short_status || resultText || m.state, "Scheduled");

  return {
    id: asStr(m.id),
    description: asStr(m.description) || undefined,
    seriesId: series.id ? asStr(series.id) : undefined,
    seriesName: series.name ? asStr(series.name) : undefined,
    category: fallbackCategory || (series.category ? asStr(series.category) : undefined),
    format: normalizeFormat(m.format),
    status,
    stateText: asStr(m.state, ""),
    statusText,
    startTime: m.start_time ? asStr(m.start_time) : null,
    endTime: m.end_time ? asStr(m.end_time) : null,
    battingTeamId,
    team1: {
      ...t1Ref,
      innings: team1Innings,
    },
    team2: {
      ...t2Ref,
      innings: team2Innings,
    },
    venue: venue
      ? {
          id: asStr(venue.id),
          name: asStr(venue.name, "TBD Venue"),
          city: venue.city ? asStr(venue.city) : null,
          country: venue.country ? asStr(venue.country) : null,
          timezone: venue.timezone ? asStr(venue.timezone) : null,
        }
      : null,
    result: resultText,
    toss: formatTossText(m.toss),
  };
}

export function adaptMatchList(raw: unknown): MatchListResponse {
  const root = asObj(raw);
  const allMatches: MatchSummary[] = [];
  const groups: MatchGroup[] = asArr(root.groups).map((g) => {
    const type = asStr(g.type, "Other");
    const series = asArr(g.series).map((s) => {
      const matches = asArr(s.matches).map((m) => {
        const adapted = adaptMatchSummary(m, type);
        allMatches.push(adapted);
        return adapted;
      });
      return {
        id: asStr(s.id),
        name: asStr(s.name, "Series"),
        matchCount: asNum(s.match_count, matches.length),
        matches,
      };
    });
    return { type, series };
  });

  // Handle `days` shape returned by /series/matches, /teams/schedule, and /teams/results
  if (groups.length === 0 && asArr(root.days).length > 0) {
    const daySeries = asArr(root.days).map((day, idx) => {
      const label = asStr(day.label || day.date, `Group ${idx + 1}`);
      const matches = asArr(day.matches).map((m) => {
        const adapted = adaptMatchSummary(m);
        allMatches.push(adapted);
        return adapted;
      });
      return {
        id: asStr(day.date || idx),
        name: label,
        matchCount: asNum(day.match_count, matches.length),
        matches,
      };
    });
    groups.push({ type: "Matches", series: daySeries });
  }

  // Fallback for flat `matches` list if endpoint returns it
  if (allMatches.length === 0 && asArr(root.matches).length > 0) {
    const flat = asArr(root.matches).map((m) => adaptMatchSummary(m));
    allMatches.push(...flat);
  }

  return {
    kind: asStr(root.kind, "matches"),
    matchCount: asNum(root.match_count, allMatches.length),
    typesAvailable: asArr(root.types_available).map((t) => asStr(t)),
    groups,
    matches: allMatches,
    updatedAt: new Date().toISOString(),
  };
}

export function adaptMatchDetails(
  raw: unknown,
  context?: MatchSummaryContext
): MatchDetailsResponse {
  const m = asObj(raw);
  const base = adaptMatchSummary(m, undefined, context);
  const liveRaw = m.live ? asObj(m.live) : null;

  const adaptLivePlayer = (p: unknown) => {
    if (!p || typeof p !== "object") return null;
    const obj = asObj(p);
    if (!obj.name && !obj.id) return null;
    return {
      id: asStr(obj.id),
      name: asStr(obj.name),
      runs: obj.runs !== undefined ? asNum(obj.runs) : undefined,
      balls: obj.balls !== undefined ? asNum(obj.balls) : undefined,
      fours: obj.fours !== undefined ? asNum(obj.fours) : undefined,
      sixes: obj.sixes !== undefined ? asNum(obj.sixes) : undefined,
      strikeRate: obj.strike_rate !== undefined ? asNum(obj.strike_rate) : undefined,
      overs: obj.overs !== undefined ? formatOvers(obj.overs) : undefined,
      maidens: obj.maidens !== undefined ? asNum(obj.maidens) : undefined,
      wickets: obj.wickets !== undefined ? asNum(obj.wickets) : undefined,
      economy: obj.economy !== undefined ? asNum(obj.economy) : undefined,
    };
  };

  return {
    match: {
      ...base,
      isDayNight: Boolean(m.is_day_night),
      umpires: asArr(m.umpires).map((u) =>
        typeof u === "string" ? u : asStr(asObj(u).name)
      ).filter(Boolean),
      thirdUmpire: m.third_umpire
        ? typeof m.third_umpire === "string"
          ? m.third_umpire
          : asStr(asObj(m.third_umpire).name) || null
        : null,
      referee: m.referee
        ? typeof m.referee === "string"
          ? m.referee
          : asStr(asObj(m.referee).name) || null
        : null,
      playersOfTheMatch: asArr(m.players_of_the_match).map((p) => ({
        id: asStr(asObj(p).id),
        name: asStr(asObj(p).name),
        image: safeUrl(asObj(p).image),
      })),
      playersOfTheSeries: asArr(m.players_of_the_series).map((p) => ({
        id: asStr(asObj(p).id),
        name: asStr(asObj(p).name),
        image: safeUrl(asObj(p).image),
      })),
      inningsOrder: asArr(m.innings_order).map((io) => ({
        battingTeamId: asStr(io.batting_team_id),
        battingTeam: asStr(io.batting_team),
        bowlingTeam: asStr(io.bowling_team),
      })),
    },
    live: liveRaw
      ? {
          inningsId: liveRaw.innings_id !== undefined ? asNum(liveRaw.innings_id) : undefined,
          target: liveRaw.target !== null && liveRaw.target !== undefined ? asNum(liveRaw.target) : null,
          runsToWin:
            liveRaw.runs_to_win !== null && liveRaw.runs_to_win !== undefined
              ? asNum(liveRaw.runs_to_win)
              : null,
          oversRemaining:
            liveRaw.overs_remaining !== null && liveRaw.overs_remaining !== undefined
              ? asNum(liveRaw.overs_remaining)
              : null,
          currentRunRate:
            liveRaw.current_run_rate !== null && liveRaw.current_run_rate !== undefined
              ? asNum(liveRaw.current_run_rate)
              : null,
          requiredRunRate:
            liveRaw.required_run_rate !== null && liveRaw.required_run_rate !== undefined
              ? asNum(liveRaw.required_run_rate)
              : null,
          overs: liveRaw.overs !== null && liveRaw.overs !== undefined ? formatOvers(liveRaw.overs) : null,
          partnership: liveRaw.partnership
            ? {
                runs: asNum(asObj(liveRaw.partnership).runs),
                balls: asNum(asObj(liveRaw.partnership).balls),
              }
            : null,
          lastWicket: liveRaw.last_wicket ? asStr(liveRaw.last_wicket) : null,
          recentBalls: liveRaw.recent_balls ? asStr(liveRaw.recent_balls) : null,
          recentPerformance: asArr(liveRaw.recent_performance).map((rp) => ({
            label: asStr(rp.label),
            runs: asNum(rp.runs),
            wickets: asNum(rp.wickets),
          })),
          striker: adaptLivePlayer(liveRaw.striker),
          nonStriker: adaptLivePlayer(liveRaw.non_striker),
          bowler: adaptLivePlayer(liveRaw.bowler),
        }
      : null,
    updatedAt: asStr(m.updated_at, new Date().toISOString()),
  };
}

export function adaptScorecard(
  raw: unknown,
  matchId: string,
  liveContext?: { inningsId?: number; activeBatterIds?: Set<string> }
): ScorecardResponse {
  const root = asObj(raw);
  const isMatchComplete = Boolean(root.is_complete);
  const rawInnings = asArr(root.innings);

  const innings: InningsCardData[] = rawInnings.map((inn, idx) => {
    const score = asObj(inn.score);
    const extras = asObj(inn.extras);
    const inningsId = asNum(inn.innings_id, idx + 1);
    const isDeclared = Boolean(score.is_declared);
    const isSubsequentStarted = idx < rawInnings.length - 1;
    const overs = formatOvers(score.overs);
    const totalRuns = asNum(score.runs);
    const rawWickets = score.wickets !== undefined && score.wickets !== null ? asNum(score.wickets) : null;

    const fallOfWickets = asArr(inn.fall_of_wickets).map((f, fIdx) => {
      const p = asObj(f.player);
      return {
        wicket: asNum(f.wicket_number || f.wicket, fIdx + 1),
        score: asNum(f.score || f.runs),
        player: typeof f.player === "string" ? f.player : asStr(p.name, "Batter"),
        playerId: p.id ? asStr(p.id) : undefined,
        overs: formatOvers(f.overs || f.over),
      };
    });

    const fowIds = new Set(
      fallOfWickets.map((f) => f.playerId).filter((id): id is string => Boolean(id))
    );

    const activeBatterIds =
      liveContext?.activeBatterIds &&
      (!liveContext.inningsId || liveContext.inningsId === inningsId)
        ? liveContext.activeBatterIds
        : undefined;

    const isInningsComplete =
      isMatchComplete || isDeclared || isSubsequentStarted || (rawWickets !== null && rawWickets >= 10);

    const { batting, didNotBat, dismissalWicketsCount } = partitionBattingEntries(
      asArr(inn.batting),
      {
        activeBatterIds,
        fallOfWicketsPlayerIds: fowIds,
        isInningsComplete,
      }
    );

    const wickets = rawWickets !== null ? rawWickets : dismissalWicketsCount;
    const hasStarted =
      batting.length > 0 ||
      totalRuns > 0 ||
      wickets > 0 ||
      (overs !== "0.0" && overs !== "0" && overs !== "");

    return {
      id: inningsId,
      battingTeam: adaptTeamRef(inn.batting_team),
      bowlingTeam: adaptTeamRef(inn.bowling_team),
      totalRuns,
      wickets,
      overs,
      runRate: asNum(score.run_rate),
      isDeclared,
      isFollowOn: Boolean(score.is_follow_on),
      isComplete: isInningsComplete,
      hasStarted,
      batting,
      didNotBat,
      bowling: asArr(inn.bowling).map((bw) => {
        const player = asObj(bw.player);
        return {
          playerId: asStr(player.id),
          name: asStr(player.name, "Bowler"),
          overs: formatOvers(bw.overs),
          maidens: asNum(bw.maidens),
          runs: asNum(bw.runs),
          wickets: asNum(bw.wickets),
          economy: asNum(bw.economy),
          wides: bw.wides !== undefined ? asNum(bw.wides) : undefined,
          noBalls: bw.no_balls !== undefined ? asNum(bw.no_balls) : undefined,
        };
      }),
      extras: {
        byes: asNum(extras.byes),
        legByes: asNum(extras.leg_byes),
        wides: asNum(extras.wides),
        noBalls: asNum(extras.no_balls),
        penalty: asNum(extras.penalty),
        total: asNum(extras.total),
      },
      fallOfWickets,
      partnerships: asArr(inn.partnerships).map((pt) => {
        const b1 = asObj(pt.batter1);
        const b2 = asObj(pt.batter2);
        return {
          player1: asStr(b1.name, "Batter 1"),
          player1Id: b1.id ? asStr(b1.id) : undefined,
          player1Runs: b1.runs !== undefined ? asNum(b1.runs) : undefined,
          player1Balls: b1.balls !== undefined ? asNum(b1.balls) : undefined,
          player2: asStr(b2.name, "Batter 2"),
          player2Id: b2.id ? asStr(b2.id) : undefined,
          player2Runs: b2.runs !== undefined ? asNum(b2.runs) : undefined,
          player2Balls: b2.balls !== undefined ? asNum(b2.balls) : undefined,
          runs: asNum(pt.runs),
          balls: asNum(pt.balls),
        };
      }),
      powerplays: asArr(inn.powerplays).map((pp) => ({
        label: asStr(pp.label || pp.type || "Powerplay"),
        overs: `${asStr(pp.from || pp.start_over, "")}-${asStr(pp.to || pp.end_over, "")}`,
        runs: asNum(pp.runs),
      })),
    };
  });

  return {
    matchId,
    statusText: asStr(root.status, ""),
    isComplete: isMatchComplete,
    innings,
    updatedAt: asStr(root.updated_at, new Date().toISOString()),
  };
}

function partitionCommentary(
  rawList: unknown[],
  matchId: string,
  fallbackInningsId?: number | null
): {
  deliveries: DeliveryItem[];
  matchUpdates: DeliveryItem[];
  preMatch: DeliveryItem[];
} {
  const deliveries: DeliveryItem[] = [];
  const matchUpdates: DeliveryItem[] = [];
  const preMatch: DeliveryItem[] = [];

  for (const item of rawList) {
    const classified = classifyCommentaryEntry(item, matchId, fallbackInningsId);
    if (!classified) continue;
    if (classified.category === "DELIVERY") {
      deliveries.push(classified);
    } else if (classified.category === "MATCH_UPDATE") {
      matchUpdates.push(classified);
    } else if (classified.category === "PRE_MATCH") {
      preMatch.push(classified);
    }
    // OTHER (unrecognized broadcast chatter / duplicate pre-wicket teasers)
    // is intentionally excluded from All Balls and Match Updates.
  }

  return {
    deliveries: sortDeliveries(deduplicateCommentary(deliveries), "desc"),
    matchUpdates: sortByTime(deduplicateCommentary(matchUpdates), "desc"),
    preMatch: sortByTime(deduplicateCommentary(preMatch), "desc"),
  };
}

function assertMatchingId(root: AnyObj, requestedMatchId: string): boolean {
  const rawMatchId = root.match?.id ?? root.match_id;
  if (rawMatchId === null || rawMatchId === undefined || rawMatchId === "") {
    return true;
  }
  return String(rawMatchId) === String(requestedMatchId);
}

export function adaptCommentary(raw: unknown, matchId: string): CommentaryResponse {
  const root = asObj(raw);
  if (!assertMatchingId(root, matchId)) {
    return {
      matchId,
      source: "commentary",
      activeInningsId: null,
      availableInnings: [],
      entries: [],
      deliveries: [],
      matchUpdates: [],
      preMatch: [],
      nextBefore: null,
      updatedAt: new Date().toISOString(),
    };
  }

  const rawItems = asArr(root.commentary);
  const { deliveries, matchUpdates, preMatch } = partitionCommentary(rawItems, matchId);

  const inningsMap = new Map<number, CommentaryInningsMeta>();
  for (const c of rawItems) {
    const obj = asObj(c);
    const innId = asNum(obj.innings_id, 0);
    if (innId <= 0) continue;
    const prev = inningsMap.get(innId) ?? { inningsId: innId, entryCount: 0, deliveryCount: 0 };
    prev.entryCount += 1;
    if (obj.over !== null && obj.over !== undefined && Number.isFinite(Number(obj.over))) {
      prev.deliveryCount += 1;
    }
    inningsMap.set(innId, prev);
  }

  const liveInn = asNum(asObj(root.live).innings_id, 0);
  const availableInnings = Array.from(inningsMap.values()).sort((a, b) => a.inningsId - b.inningsId);

  return {
    matchId,
    source: "commentary",
    activeInningsId: liveInn > 0 ? liveInn : availableInnings.at(-1)?.inningsId ?? null,
    availableInnings,
    // Keep entries strictly limited to real deliveries so no consumer leaks editorial text into All Balls.
    entries: deliveries,
    deliveries,
    matchUpdates,
    preMatch,
    nextBefore: root.next_before ?? null,
    updatedAt: asStr(root.updated_at, new Date().toISOString()),
  };
}

export function adaptFullCommentary(
  raw: unknown,
  matchId: string,
  requestedInningsId: number,
  knownInningsIds?: number[]
): CommentaryResponse {
  const root = asObj(raw);
  if (!assertMatchingId(root, matchId)) {
    return {
      matchId,
      source: "full-commentary",
      activeInningsId: requestedInningsId,
      availableInnings: [],
      entries: [],
      deliveries: [],
      matchUpdates: [],
      preMatch: [],
      nextBefore: null,
      updatedAt: new Date().toISOString(),
    };
  }

  const inningsList = asArr(root.innings);
  const selected =
    inningsList.find((inn) => asNum(asObj(inn).innings_id) === requestedInningsId) ??
    inningsList[0];

  const rawItems = selected ? asArr(asObj(selected).commentary) : [];
  const activeInnId = selected
    ? asNum(asObj(selected).innings_id, requestedInningsId)
    : requestedInningsId;

  const { deliveries, matchUpdates, preMatch } = partitionCommentary(
    rawItems,
    matchId,
    activeInnId
  );

  const metaMap = new Map<number, CommentaryInningsMeta>();
  for (const id of knownInningsIds ?? []) {
    if (id > 0) metaMap.set(id, { inningsId: id, entryCount: 0, deliveryCount: 0 });
  }
  for (const inn of inningsList) {
    const obj = asObj(inn);
    const id = asNum(obj.innings_id, 0);
    if (id <= 0) continue;
    const comm = asArr(obj.commentary);
    const deliveryCount = comm.filter(
      (c) => asObj(c).over !== null && asObj(c).over !== undefined && Number.isFinite(Number(asObj(c).over))
    ).length;
    metaMap.set(id, {
      inningsId: id,
      entryCount: asNum(obj.entry_count, comm.length),
      deliveryCount,
    });
  }
  const availableInnings = Array.from(metaMap.values()).sort((a, b) => a.inningsId - b.inningsId);

  return {
    matchId,
    source: "full-commentary",
    activeInningsId: activeInnId,
    availableInnings,
    entries: deliveries,
    deliveries,
    matchUpdates,
    preMatch,
    nextBefore: null,
    updatedAt: asStr(root.updated_at || asObj(root.live).updated_at, new Date().toISOString()),
  };
}

export function adaptSquads(raw: unknown): SquadsResponse {
  const root = asObj(raw);
  const mapTeam = (obj: AnyObj) => {
    const mapPlayer = (p: AnyObj): SquadPlayer => ({
      id: asStr(p.id),
      name: asStr(p.name || p.full_name, "Player"),
      role: asStr(p.role, "Player"),
      image: safeUrl(p.image),
      isCaptain: Boolean(p.is_captain),
      isKeeper: Boolean(p.is_keeper),
      isSubstitute: Boolean(p.is_substitute),
      battingStyle: p.batting_style ? asStr(p.batting_style) : null,
      bowlingStyle: p.bowling_style ? asStr(p.bowling_style) : null,
    });
    return {
      team: adaptTeamRef(obj),
      playingXi: asArr(obj.playing_xi).map(mapPlayer),
      bench: asArr(obj.bench).map(mapPlayer),
    };
  };

  return {
    team1: mapTeam(asObj(root.team1)),
    team2: mapTeam(asObj(root.team2)),
  };
}

export function adaptGraphs(raw: unknown): MatchGraphsResponse {
  const root = asObj(raw);
  return {
    team1: adaptTeamRef(root.team1),
    team2: adaptTeamRef(root.team2),
    innings: asArr(root.innings).map((inn, i) => ({
      inningsId: asNum(inn.innings_id, i + 1),
      team: adaptTeamRef(inn.team),
      label: asStr(inn.label, `Inn ${i + 1}`),
      color: i === 0 ? "#0373B7" : "#D97706",
    })),
    runs: asArr(root.runs).map((r) => ({
      over: asNum(r.over),
      team1: r.team1 !== null && r.team1 !== undefined ? asNum(r.team1) : null,
      team2: r.team2 !== null && r.team2 !== undefined ? asNum(r.team2) : null,
      isTeam1Wicket: Boolean(r.is_team1_wicket),
      isTeam2Wicket: Boolean(r.is_team2_wicket),
    })),
    runsPerOver: asArr(root.runs_per_over).map((r) => ({
      over: asNum(r.over),
      team1: r.team1 !== null && r.team1 !== undefined ? asNum(r.team1) : null,
      team2: r.team2 !== null && r.team2 !== undefined ? asNum(r.team2) : null,
    })),
    runRate: asArr(root.run_rate).map((r) => ({
      over: asNum(r.over),
      team1: r.team1 !== null && r.team1 !== undefined ? asNum(r.team1) : null,
      team2: r.team2 !== null && r.team2 !== undefined ? asNum(r.team2) : null,
    })),
    winProbability: asArr(root.win_probability).map((r) => ({
      over: asNum(r.over),
      team1: r.team1 !== null && r.team1 !== undefined ? asNum(r.team1) : null,
      team2: r.team2 !== null && r.team2 !== undefined ? asNum(r.team2) : null,
    })),
  };
}

function inferCompetitionType(name: string, explicitCategory?: string | null): string {
  if (explicitCategory && explicitCategory.trim()) return explicitCategory;
  const n = name.toLowerCase();
  if (/\bwomen|women's|wbbl|wpl|wcpl\b/.test(n)) return "Women";
  if (/\b(indian premier league|ipl|big bash|bbl|psl|pakistan super league|sa20|cpl|caribbean premier|the hundred|ilt20|major league cricket|mlc|lpl|bpl|super smash|t20 blast|vitality blast|global t20|abu dhabi t10)\b/.test(n)) {
    return "League";
  }
  if (/\b(ranji|vijay hazare|syed mushtaq|sheffield shield|plunket shield|county championship|ford trophy|marsh cup|csa |irani|duleep|deodhar|a tour|lions|under 19|u19|emerging|plate|elite|warm[- ]?up|practice)\b/.test(n)) {
    return "Domestic";
  }
  return "International";
}

function inferFormatHint(name: string): MatchFormat | null {
  const n = name.toLowerCase();
  if (/\bt10\b/.test(n)) return "T10";
  if (/\bt20|t20i|twenty20|big bash|ipl|premier league|super smash|blast|sa20|hundred\b/.test(n)) return "T20";
  if (/\bodi|one[- ]day|vijay hazare|ford trophy|world cup league two|challenge league\b/.test(n)) return "ODI";
  if (/\btest|ranji|sheffield shield|plunket shield|four-day|county championship|irani|duleep\b/.test(n)) return "TEST";
  return null;
}

export function adaptSeriesList(raw: unknown, explicitType?: string): SeriesSummary[] {
  const root = asObj(raw);
  const typeLabel =
    explicitType && explicitType !== "all"
      ? explicitType.charAt(0).toUpperCase() + explicitType.slice(1)
      : undefined;
  return asArr(root.series).map((s) => {
    const name = asStr(s.name, "Series");
    const yearMatch = name.match(/\b(19\d{2}|20\d{2})\b/);
    return {
      id: asStr(s.id),
      name,
      dateRange: s.date_range ? asStr(s.date_range) : null,
      category: s.category ? asStr(s.category) : typeLabel || null,
      startDate: s.start_date ? asStr(s.start_date) : null,
      endDate: s.end_date ? asStr(s.end_date) : null,
      year: yearMatch ? yearMatch[1] : null,
      competitionType: inferCompetitionType(name, s.category ? asStr(s.category) : typeLabel),
      formatHint: inferFormatHint(name),
      source: "cricbuzz-series",
    };
  });
}

export function adaptSeriesArchive(raw: unknown, requestedYear: string): SeriesArchiveResponse {
  const root = asObj(raw);
  const seen = new Set<string>();
  const series: SeriesSummary[] = [];

  for (const yearGroup of asArr(root.years)) {
    const yStr = asStr(yearGroup.year, requestedYear);
    for (const s of asArr(yearGroup.series)) {
      const id = asStr(s.id);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const name = asStr(s.name, "Series");
      const startDate = s.start_date ? asStr(s.start_date) : null;
      const endDate = s.end_date ? asStr(s.end_date) : null;
      const dateRange =
        startDate && endDate ? `${startDate} to ${endDate}` : startDate || endDate || null;
      series.push({
        id,
        name,
        dateRange,
        category: inferCompetitionType(name),
        startDate,
        endDate,
        year: yStr,
        competitionType: inferCompetitionType(name),
        formatHint: inferFormatHint(name),
        source: "cricbuzz-archive",
      });
    }
  }

  return {
    year: asStr(root.year, requestedYear),
    totalCount: series.length,
    series,
    source: "cricbuzz-archive",
  };
}

export function adaptSeriesDetails(raw: unknown): SeriesDetailsResponse {
  const root = asObj(raw);
  const mc: Record<string, number> = {};
  if (root.match_counts && typeof root.match_counts === "object") {
    for (const [k, v] of Object.entries(root.match_counts as AnyObj)) {
      mc[k] = asNum(v);
    }
  }
  return {
    id: asStr(root.id),
    name: asStr(root.name),
    shortName: root.short_name ? asStr(root.short_name) : null,
    category: root.category ? asStr(root.category) : null,
    startDate: root.start_date ? asStr(root.start_date) : null,
    endDate: root.end_date ? asStr(root.end_date) : null,
    matchCounts: mc,
    squads: asArr(root.squads).map((sq) => ({
      format: asStr(sq.format, "General"),
      teams: asArr(sq.squads).map((tm) => ({
        squadId: asStr(tm.squad_id),
        team: adaptTeamRef(tm.team),
      })),
    })),
  };
}

export function adaptPointsTable(raw: unknown, seriesId: string): PointsTableResponse {
  const root = asObj(raw);
  const series = asObj(root.series);
  return {
    seriesId: series.id ? asStr(series.id) : seriesId,
    seriesName: asStr(series.name, "Series Standings"),
    format: root.format ? asStr(root.format) : undefined,
    legend: asObj(root.legend) as Record<string, string>,
    groups: asArr(root.groups).map((g) => ({
      name: asStr(g.name, "Standings"),
      qualifyingSpots: asNum(g.qualifying_spots),
      teams: asArr(g.teams).map((t) => ({
        team: adaptTeamRef(t.team),
        played: asNum(t.played),
        won: asNum(t.won),
        lost: asNum(t.lost),
        tied: asNum(t.tied),
        drawn: asNum(t.drawn),
        noResult: asNum(t.no_result),
        points: asNum(t.points),
        netRunRate: asNum(t.net_run_rate),
        form: asArr(t.form).map((f) => asStr(f)),
        qualifyStatus: t.qualify_status ? asStr(t.qualify_status) : null,
      })),
    })),
  };
}

export function adaptTeamsDirectory(raw: unknown): TeamDirectoryGroup[] {
  const root = asObj(raw);
  return asArr(root.groups).map((g) => ({
    group: asStr(g.group, "Teams"),
    teams: asArr(g.teams).map(adaptTeamRef),
  }));
}

export function adaptPlayerSearch(raw: unknown): PlayerSearchResult[] {
  const root = asObj(raw);
  return asArr(root.players).map((p) => ({
    id: asStr(p.id),
    name: asStr(p.name, "Player"),
    image: safeUrl(p.image),
    country: p.team || p.country ? asStr(p.team || p.country) : null,
    dateOfBirth: p.date_of_birth ? asStr(p.date_of_birth) : null,
  }));
}

function adaptStatsMap(raw: unknown): Record<string, PlayerFormatStats> {
  const obj = asObj(raw);
  const out: Record<string, PlayerFormatStats> = {};
  for (const [format, data] of Object.entries(obj)) {
    if (!data || typeof data !== "object") continue;
    const d = asObj(data);
    out[format] = {
      matches: d.matches !== undefined ? asNum(d.matches) : undefined,
      innings: d.innings !== undefined ? asNum(d.innings) : undefined,
      runs: d.runs !== undefined ? asNum(d.runs) : undefined,
      balls: d.balls !== undefined ? asNum(d.balls) : undefined,
      highestScore: d.highest_score ?? undefined,
      average: d.average !== undefined ? asNum(d.average) : undefined,
      strikeRate: d.strike_rate !== undefined ? asNum(d.strike_rate) : undefined,
      notOuts: d.not_outs !== undefined ? asNum(d.not_outs) : undefined,
      fours: d.fours !== undefined ? asNum(d.fours) : undefined,
      sixes: d.sixes !== undefined ? asNum(d.sixes) : undefined,
      fifties: d.fifties !== undefined ? asNum(d.fifties) : undefined,
      hundreds: d.hundreds !== undefined ? asNum(d.hundreds) : undefined,
      doubleHundreds: d.double_hundreds !== undefined ? asNum(d.double_hundreds) : undefined,
      wickets: d.wickets !== undefined ? asNum(d.wickets) : undefined,
      economy: d.economy !== undefined ? asNum(d.economy) : undefined,
      bestBowling: d.best_bowling ? asStr(d.best_bowling) : undefined,
      fiveWickets: d.five_wickets !== undefined ? asNum(d.five_wickets) : undefined,
      maidens: d.maidens !== undefined ? asNum(d.maidens) : undefined,
    };
  }
  return out;
}

export function adaptNewsItem(raw: unknown): NewsSummary {
  const n = asObj(raw);
  return {
    id: asStr(n.id),
    headline: asStr(n.headline, "Cricket News"),
    intro: n.intro ? asStr(n.intro) : null,
    category: n.category || n.context ? asStr(n.category || n.context) : null,
    image: safeUrl(n.image || asObj(n.cover_image).image),
    publishedAt: n.published_at ? asStr(n.published_at) : null,
    publishedAgo: n.published_ago ? asStr(n.published_ago) : null,
    source: n.source ? asStr(n.source) : null,
  };
}

export function adaptPlayerProfile(raw: unknown): PlayerProfileResponse {
  const p = asObj(raw);
  const intl = asObj(p.international_team);
  const bioRaw = p.bio;
  const bio = Array.isArray(bioRaw)
    ? bioRaw.map((b) => asStr(b)).filter(Boolean)
    : typeof bioRaw === "string" && bioRaw.trim()
      ? bioRaw.split(/\n+/).filter(Boolean)
      : [];

  return {
    id: asStr(p.id),
    name: asStr(p.name, "Player"),
    fullName: asStr(p.full_name || p.name, "Player"),
    image: safeUrl(p.image),
    role: p.role ? asStr(p.role) : null,
    battingStyle: p.batting_style ? asStr(p.batting_style) : null,
    bowlingStyle: p.bowling_style ? asStr(p.bowling_style) : null,
    height: p.height ? asStr(p.height) : null,
    birthPlace: p.birth_place ? asStr(p.birth_place) : null,
    dateOfBirth: p.date_of_birth ? asStr(p.date_of_birth) : null,
    age: p.age !== undefined ? asNum(p.age) : null,
    country: intl.name ? asStr(intl.name) : null,
    countryFlag: safeUrl(intl.flag),
    teams: asArr(p.teams).map(adaptTeamRef),
    battingStats: adaptStatsMap(p.batting_stats),
    bowlingStats: adaptStatsMap(p.bowling_stats),
    rankings: asObj(p.rankings),
    bio,
    recentBatting: asArr(p.recent_batting),
    recentBowling: asArr(p.recent_bowling),
    news: asArr(p.news).map(adaptNewsItem),
  };
}

export function adaptRankings(raw: unknown): RankingsResponse {
  const root = asObj(raw);
  const rObj = asObj(root.rankings);
  const out: RankingsResponse["rankings"] = {};
  for (const [fmt, rows] of Object.entries(rObj)) {
    out[fmt] = asArr(rows).map((r) => ({
      rank: asNum(r.rank),
      id: asStr(r.id),
      name: asStr(r.name),
      country: r.country ? asStr(r.country) : null,
      rating: asNum(r.rating || r.points),
      points: r.points !== undefined ? asNum(r.points) : undefined,
      trend: r.trend ? asStr(r.trend) : null,
      image: safeUrl(r.image),
    }));
  }
  return {
    category: asStr(root.category, "batting"),
    gender: asStr(root.gender, "men"),
    rankings: out,
  };
}

export function adaptRecordTypes(raw: unknown): RecordTypeItem[] {
  const root = asObj(raw);
  return asArr(root.types).map((t) => ({
    statsType: asStr(t.stats_type),
    name: asStr(t.name),
    category: asStr(t.category, "Batting"),
  }));
}

function adaptRecordsFilters(raw: unknown): RecordsFilters | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const f = asObj(raw);
  return {
    formats: asArr(f.formats).map((x) => ({
      id: asStr(asObj(x).id),
      name: asStr(asObj(x).name),
    })),
    teams: asArr(f.teams).map((x) => ({
      id: asStr(asObj(x).id),
      shortName: asStr(asObj(x).short_name),
    })),
    opponents: asArr(f.opponents).map((x) => ({
      id: asStr(asObj(x).id),
      shortName: asStr(asObj(x).short_name),
    })),
    years: asArr(f.years).map((y) => (typeof y === "object" ? asStr(asObj(y).id || asObj(y).name) : asStr(y))),
  };
}

export function adaptRecords(raw: unknown): RecordsResponse {
  const root = asObj(raw);
  return {
    statsType: asStr(root.stats_type),
    name: asStr(root.name),
    format: asStr(root.format),
    year: asStr(root.year, "all"),
    team: root.team ? asStr(root.team) : "all",
    opponent: root.opponent ? asStr(root.opponent) : "all",
    headers: asArr(root.headers).map((h) => asStr(h)),
    rows: asArr(root.rows),
    filters: adaptRecordsFilters(root.filters),
  };
}

export function adaptTeamStats(raw: unknown, teamId: string): TeamStatsResponse {
  const base = adaptRecords(raw);
  return {
    ...base,
    teamId,
  };
}

export function adaptPlayerForm(raw: unknown, playerId: string): PlayerFormResponse {
  const root = asObj(raw);
  const type = asStr(root.type, "batting").toLowerCase() === "bowling" ? "bowling" : "batting";
  return {
    playerId,
    type,
    innings: asArr(root.innings).map((inn) => {
      const i = asObj(inn);
      const ser = asObj(i.series);
      const score = asStr(i.score || i.figures || i.wickets, "—");
      const battingScore = /^(\d+)(\*)?\((\d+)\)$/.exec(score.replace(/\s+/g, ""));
      const bowlingFigures = /^(\d+)\s*[-/]\s*(\d+)$/.exec(
        asStr(i.wickets || i.figures || i.score)
      );
      return {
        matchId: i.match_id ? asStr(i.match_id) : null,
        seriesId: ser.id ? asStr(ser.id) : null,
        seriesName: ser.name ? asStr(ser.name) : typeof i.series === "string" ? i.series : null,
        score,
        team: i.team ? asStr(asObj(i.team).name || i.team) : null,
        runs: i.runs !== undefined && i.runs !== null
          ? asNum(i.runs)
          : type === "batting" && battingScore
            ? Number(battingScore[1])
            : type === "bowling" && bowlingFigures
              ? Number(bowlingFigures[2])
              : null,
        balls: i.balls !== undefined && i.balls !== null
          ? asNum(i.balls)
          : battingScore
            ? Number(battingScore[3])
            : null,
        overs: i.overs !== undefined && i.overs !== null ? asStr(i.overs) : null,
        maidens: i.maidens !== undefined && i.maidens !== null ? asNum(i.maidens) : null,
        opponent: i.opponent ? asStr(i.opponent) : null,
        format: i.format ? asStr(i.format) : null,
        venue: i.venue ? asStr(i.venue) : null,
        date: i.date ? asStr(i.date) : null,
        dismissal: i.dismissal ? asStr(i.dismissal) : null,
        strikeRate: i.strike_rate !== undefined && i.strike_rate !== null ? asNum(i.strike_rate) : null,
        fours: i.fours !== undefined && i.fours !== null ? asNum(i.fours) : null,
        sixes: i.sixes !== undefined && i.sixes !== null ? asNum(i.sixes) : null,
        wickets: i.wickets !== undefined && i.wickets !== null
          ? Number.isFinite(Number(i.wickets))
            ? asNum(i.wickets)
            : bowlingFigures
              ? Number(bowlingFigures[1])
              : null
          : bowlingFigures
            ? Number(bowlingFigures[1])
            : null,
        economy: i.economy !== undefined && i.economy !== null ? asNum(i.economy) : null,
        runsConceded: i.runs_conceded !== undefined && i.runs_conceded !== null
          ? asNum(i.runs_conceded)
          : i.runs !== undefined && i.runs !== null && type === "bowling"
            ? asNum(i.runs)
            : type === "bowling" && bowlingFigures
              ? Number(bowlingFigures[2])
              : null,
        bestBowling: type === "bowling" && bowlingFigures
          ? `${bowlingFigures[1]}-${bowlingFigures[2]}`
          : null,
      };
    }),
    series: asArr(root.series).map((s) => ({
      id: asStr(asObj(s).id),
      name: asStr(asObj(s).name),
      source: "cricbuzz-player-form",
    })),
    filters: asArr(root.filters).map((fg) => ({
      key: asStr(asObj(fg).key),
      label: asStr(asObj(fg).label),
      options: asArr(asObj(fg).options).map((o) => ({
        value: asStr(asObj(o).value),
        label: asStr(asObj(o).label),
        shortName: asObj(o).short_name ? asStr(asObj(o).short_name) : null,
      })),
    })),
    nextDate: root.next_date ? asStr(root.next_date) : null,
    page: root.page !== undefined && root.page !== null ? asNum(root.page) : null,
    note: root.note ? asStr(root.note) : null,
  };
}

export function adaptNewsList(raw: unknown): NewsSummary[] {
  const root = asObj(raw);
  return asArr(root.stories || root.news).map(adaptNewsItem);
}

export function adaptNewsArticle(raw: unknown): NewsArticleResponse {
  const a = asObj(raw);
  const cov = a.cover_image ? asObj(a.cover_image) : null;
  const auth = a.author ? asObj(a.author) : null;
  return {
    id: asStr(a.id),
    headline: asStr(a.headline),
    context: a.context ? asStr(a.context) : null,
    intro: a.intro ? asStr(a.intro) : null,
    author: auth?.name ? asStr(auth.name) : typeof a.author === "string" ? a.author : null,
    publishedAt: a.published_at ? asStr(a.published_at) : null,
    modifiedAt: a.modified_at ? asStr(a.modified_at) : null,
    coverImage: cov
      ? {
          image: safeUrl(cov.image),
          caption: cov.caption ? asStr(cov.caption) : null,
          credit: cov.credit ? asStr(cov.credit) : null,
        }
      : null,
    body: asArr(a.body).map((p) => asStr(p)).filter(Boolean),
  };
}

export function adaptVideos(raw: unknown): VideoCollection[] {
  const root = asObj(raw);
  return asArr(root.collections).map((c) => ({
    id: asStr(c.id),
    name: asStr(c.name, "Videos"),
    videos: asArr(c.videos).map((v) => ({
      id: asStr(v.id),
      title: asStr(v.title),
      image: safeUrl(v.image),
      duration: v.duration ? asStr(v.duration) : null,
      publishedAgo: v.published_ago ? asStr(v.published_ago) : null,
      isPremium: Boolean(v.is_premium),
      isLive: Boolean(v.is_live),
      link: safeUrl(v.link),
    })),
  }));
}

export function adaptVenueDetails(raw: unknown): VenueDetailsResponse {
  const v = asObj(raw);
  const statsOut: VenueDetailsResponse["stats"] = {};
  const rawStats = asObj(v.stats);
  for (const [fmt, obj] of Object.entries(rawStats)) {
    const s = asObj(obj);
    statsOut[fmt] = {
      matches: s.matches !== undefined ? asNum(s.matches) : undefined,
      wonBattingFirst: s.won_batting_first !== undefined ? asNum(s.won_batting_first) : undefined,
      wonBowlingFirst: s.won_bowling_first !== undefined ? asNum(s.won_bowling_first) : undefined,
      averageScores: s.average_scores ? (s.average_scores as Record<string, number>) : undefined,
      highestTotals: asArr(s.highest_totals).map((t) => ({
        team: asStr(asObj(t.team).name),
        opponent: asStr(asObj(t.opponent).name),
        runs: asNum(t.runs),
        wickets: asNum(t.wickets),
        overs: asNum(t.overs),
        date: t.date ? asStr(t.date) : undefined,
      })),
      lowestTotals: asArr(s.lowest_totals).map((t) => ({
        team: asStr(asObj(t.team).name),
        opponent: asStr(asObj(t.opponent).name),
        runs: asNum(t.runs),
        wickets: asNum(t.wickets),
        overs: asNum(t.overs),
        date: t.date ? asStr(t.date) : undefined,
      })),
    };
  }
  return {
    id: asStr(v.id),
    name: asStr(v.name),
    city: v.city ? asStr(v.city) : null,
    country: v.country ? asStr(v.country) : null,
    timezone: v.timezone ? asStr(v.timezone) : null,
    image: safeUrl(v.image),
    capacity: v.capacity ?? null,
    knownAs: v.known_as ? asStr(v.known_as) : null,
    ends: asArr(v.ends).map((e) => asStr(e)).filter(Boolean),
    homeTeams: asArr(v.home_teams).map((e) => asStr(e)).filter(Boolean),
    hasFloodlights: Boolean(v.has_floodlights),
    stats: statsOut,
  };
}

export function adaptStandings(raw: unknown): StandingsResponse {
  const root = asObj(raw);
  return {
    format: asStr(root.format, "test"),
    seasonId: root.season_id !== undefined && root.season_id !== null ? asStr(root.season_id) : null,
    note: root.note ? asStr(root.note) : null,
    seasons: asArr(root.seasons).map((s) => ({
      id: asStr(s.id),
      name: asStr(s.name),
      startYear: s.start_year !== undefined && s.start_year !== null ? asNum(s.start_year) : null,
      endYear: s.end_year !== undefined && s.end_year !== null ? asNum(s.end_year) : null,
      isActive: Boolean(s.is_active),
    })),
    teams: asArr(root.teams).map((t) => ({
      rank: asNum(t.rank),
      team: adaptTeamRef(t.team),
      played: asNum(t.played),
      won: asNum(t.won),
      lost: asNum(t.lost),
      drawn: asNum(t.drawn),
      tied: asNum(t.tied),
      noResult: asNum(t.no_result ?? t.nr),
      seriesPlayed: t.series_played !== undefined && t.series_played !== null ? asNum(t.series_played) : null,
      points: asNum(t.points),
      percentage: t.percentage !== undefined && t.percentage !== null ? asNum(t.percentage) : null,
      netRunRate: t.net_run_rate !== undefined && t.net_run_rate !== null ? asNum(t.net_run_rate) : null,
      isCurrentlyPlaying: Boolean(t.is_currently_playing),
    })),
  };
}

export function adaptSeriesStats(raw: unknown, seriesId: string): SeriesStatsResponse {
  const root = asObj(raw);
  return {
    seriesId: asStr(root.series_id, seriesId),
    statsType: asStr(root.stats_type, "most-runs"),
    name: asStr(root.name, "Most Runs"),
    format: asStr(root.format, ""),
    headers: asArr(root.headers).map((h) => asStr(h)),
    rows: asArr(root.rows),
    availableTypes: asArr(root.stats_types_available).map((t) => ({
      statsType: asStr(t.stats_type),
      name: asStr(t.name),
      category: asStr(t.category, "Batting"),
    })),
  };
}

export function adaptSeriesVenues(raw: unknown): SeriesVenueItem[] {
  const root = asObj(raw);
  return asArr(root.venues).map((v) => ({
    id: asStr(v.id),
    name: asStr(v.name, "Venue"),
    city: v.city ? asStr(v.city) : null,
    country: v.country ? asStr(v.country) : null,
    timezone: v.timezone ? asStr(v.timezone) : null,
    image: safeUrl(v.image),
  }));
}

export function adaptTeamPlayers(raw: unknown, teamId: string): TeamPlayersResponse {
  const root = asObj(raw);
  return {
    teamId: asStr(root.team_id, teamId),
    playerCount: asNum(root.player_count),
    groups: asArr(root.groups).map((g) => ({
      title: asStr(g.title || g.name || g.role, "Players"),
      players: asArr(g.players).map((p) => ({
        id: asStr(p.id),
        name: asStr(p.name, "Player"),
        image: safeUrl(p.image),
      })),
    })),
  };
}

export function adaptMatchPartnerships(raw: unknown, matchId: string): MatchPartnershipsResponse {
  const root = asObj(raw);
  return {
    matchId,
    innings: asArr(root.innings).map((inn) => ({
      inningsId: asNum(inn.innings_id),
      battingTeam: adaptTeamRef(inn.batting_team),
      partnerships: asArr(inn.partnerships).map((p) => {
        const b1 = asObj(p.batter1);
        const b2 = asObj(p.batter2);
        return {
          player1: asStr(b1.name, "Batter 1"),
          player1Id: b1.id ? asStr(b1.id) : undefined,
          player1Runs: b1.runs !== undefined && b1.runs !== null ? asNum(b1.runs) : undefined,
          player1Balls: b1.balls !== undefined && b1.balls !== null ? asNum(b1.balls) : undefined,
          player2: asStr(b2.name, "Batter 2"),
          player2Id: b2.id ? asStr(b2.id) : undefined,
          player2Runs: b2.runs !== undefined && b2.runs !== null ? asNum(b2.runs) : undefined,
          player2Balls: b2.balls !== undefined && b2.balls !== null ? asNum(b2.balls) : undefined,
          runs: asNum(p.runs),
          balls: asNum(p.balls),
        };
      }),
    })),
  };
}

