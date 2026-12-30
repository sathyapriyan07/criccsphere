import type { InningsScoreSummary } from "../src/types/cricket.js";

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

/**
 * Formats cricket overs consistently.
 * Handles upstream scraper quirks like `2.6` -> `3.0` and `19.6` -> `20.0`.
 */
export function formatOvers(val: unknown): string {
  if (val === null || val === undefined || val === "") return "0.0";
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return String(val);
  const whole = Math.floor(num);
  const dec = Math.round((num - whole) * 10);
  if (dec >= 6) {
    const extraOvers = Math.floor(dec / 6);
    const remBalls = dec % 6;
    return `${whole + extraOvers}.${remBalls}`;
  }
  return `${whole}.${dec}`;
}

/**
 * Converts formatted overs (e.g. "2.5") into total legal deliveries for comparison.
 */
function oversToBalls(overs: string): number {
  const parts = String(overs || "0").split(".");
  const whole = Number(parts[0]) || 0;
  const balls = Number(parts[1]) || 0;
  return whole * 6 + balls;
}

/**
 * Normalizes a raw innings entry from `/matches/live`, `/matches/details`,
 * `/matches/live-score`, or `/matches/scorecard`.
 */
function normalizeInningsEntry(
  raw: unknown,
  fallbackTeamId?: string,
  fallbackInningsId?: number
): InningsScoreSummary | null {
  const obj = asObj(raw);
  if (Object.keys(obj).length === 0) return null;

  // Support both flat summary shape (`runs`, `wickets`, `overs`) and scorecard shape (`score: { ... }`)
  const scoreObj = obj.score && typeof obj.score === "object" ? asObj(obj.score) : obj;

  // Resolve batting team ID strictly from explicit fields
  const rawTeamId =
    obj.batting_team_id ??
    (obj.batting_team && typeof obj.batting_team === "object"
      ? asObj(obj.batting_team).id
      : undefined) ??
    obj.teamId ??
    fallbackTeamId;

  if (rawTeamId === null || rawTeamId === undefined || rawTeamId === "") {
    return null;
  }

  const rawInnId = obj.innings_id ?? obj.id ?? fallbackInningsId;
  const inningsId = asNum(rawInnId, 0);
  if (inningsId <= 0) return null;

  const hasRuns =
    scoreObj.runs !== undefined && scoreObj.runs !== null && scoreObj.runs !== "";
  const hasOvers =
    scoreObj.overs !== undefined && scoreObj.overs !== null && scoreObj.overs !== "";
  const hasTotalRuns =
    obj.totalRuns !== undefined && obj.totalRuns !== null;

  if (!hasRuns && !hasOvers && !hasTotalRuns) {
    return null;
  }

  const runs = hasTotalRuns ? asNum(obj.totalRuns) : asNum(scoreObj.runs);
  // Upstream `/matches/live` emits `wickets: null` when 0 wickets have fallen.
  const wickets =
    scoreObj.wickets !== null && scoreObj.wickets !== undefined && scoreObj.wickets !== ""
      ? asNum(scoreObj.wickets)
      : obj.wickets !== null && obj.wickets !== undefined && obj.wickets !== ""
        ? asNum(obj.wickets)
        : 0;
  const overs = formatOvers(scoreObj.overs ?? obj.overs);

  return {
    inningsId,
    teamId: asStr(rawTeamId),
    runs,
    wickets: Math.max(0, Math.min(10, wickets)),
    overs,
    isDeclared: Boolean(scoreObj.is_declared ?? obj.isDeclared),
    isFollowOn: Boolean(scoreObj.is_follow_on ?? obj.isFollowOn),
  };
}

/**
 * Returns true if candidate innings entry is strictly more complete or fresher
 * than the existing entry for the same `inningsId`.
 * Guarantees valid scores are never overwritten by incomplete/empty entries.
 */
function shouldReplaceInnings(
  existing: InningsScoreSummary,
  candidate: InningsScoreSummary
): boolean {
  const existingBalls = oversToBalls(existing.overs);
  const candidateBalls = oversToBalls(candidate.overs);

  // Prefer higher progress in the innings (more balls bowled or more runs/wickets)
  if (candidateBalls > existingBalls) return true;
  if (candidateBalls < existingBalls) return false;

  if (candidate.runs > existing.runs) return true;
  if (candidate.runs < existing.runs) return false;

  if (candidate.wickets > existing.wickets) return true;
  if (candidate.wickets < existing.wickets) return false;

  // Prefer declared/follow-on flags if newly populated
  if (!existing.isDeclared && candidate.isDeclared) return true;
  if (!existing.isFollowOn && candidate.isFollowOn) return true;

  return false;
}

export interface AssignInningsInput {
  team1Id: string;
  team2Id: string;
  /** Embedded `team1.innings` (from `/matches/live`, `/matches/recent`, etc.) */
  team1InningsRaw?: unknown;
  /** Embedded `team2.innings` (from `/matches/live`, `/matches/recent`, etc.) */
  team2InningsRaw?: unknown;
  /** Flat `m.live.innings[]` (from `/matches/details` and `/matches/live-score`) */
  liveInningsRaw?: unknown;
  /** Optional already-normalized fallback innings (e.g., from cached scorecard or match list) */
  fallbackInnings?: InningsScoreSummary[];
}

/**
 * Centralizes innings-to-team mapping across all Cricbuzz endpoints.
 *
 * - Always matches innings to `team1` or `team2` strictly by `teamId` (`batting_team_id`).
 * - Never assumes team order matches `/matches/live` vs `/matches/details`.
 * - Deduplicates by `inningsId` and keeps the most complete/up-to-date score.
 * - Sorts each team's innings chronologically ascending by `inningsId` (`1, 2, 3, 4`).
 */
export function assignInningsToTeams(input: AssignInningsInput): {
  team1Innings: InningsScoreSummary[];
  team2Innings: InningsScoreSummary[];
  allInnings: InningsScoreSummary[];
} {
  const { team1Id, team2Id } = input;
  const byInningsId = new Map<number, InningsScoreSummary>();

  const upsert = (entry: InningsScoreSummary | null) => {
    if (!entry) return;
    // Ignore entries that belong to neither team (when both valid team IDs are known)
    if (
      team1Id &&
      team2Id &&
      team1Id !== "0" &&
      team2Id !== "0" &&
      entry.teamId !== team1Id &&
      entry.teamId !== team2Id
    ) {
      return;
    }
    const existing = byInningsId.get(entry.inningsId);
    if (!existing || shouldReplaceInnings(existing, entry)) {
      byInningsId.set(entry.inningsId, entry);
    }
  };

  // 1. Optional cached fallback innings (lowest priority on tie)
  for (const fb of input.fallbackInnings ?? []) {
    if (fb && typeof fb === "object") {
      upsert({
        inningsId: asNum(fb.inningsId),
        teamId: asStr(fb.teamId),
        runs: asNum(fb.runs),
        wickets: asNum(fb.wickets),
        overs: formatOvers(fb.overs),
        isDeclared: Boolean(fb.isDeclared),
        isFollowOn: Boolean(fb.isFollowOn),
      });
    }
  }

  // 2. Embedded team1/team2 innings (`/matches/live`, `/matches/recent`, etc.)
  for (const raw of asArr(input.team1InningsRaw)) {
    upsert(normalizeInningsEntry(raw, team1Id));
  }
  for (const raw of asArr(input.team2InningsRaw)) {
    upsert(normalizeInningsEntry(raw, team2Id));
  }

  // 3. Flat `live.innings[]` (`/matches/details` and `/matches/live-score`)
  // Note: `/matches/details` returns this array in reverse chronological order.
  for (const raw of asArr(input.liveInningsRaw)) {
    upsert(normalizeInningsEntry(raw));
  }

  const allInnings = Array.from(byInningsId.values()).sort(
    (a, b) => a.inningsId - b.inningsId
  );

  const team1Innings = allInnings.filter((inn) => inn.teamId === team1Id);
  const team2Innings = allInnings.filter((inn) => inn.teamId === team2Id);

  return { team1Innings, team2Innings, allInnings };
}

/**
 * Resolves the active batting team ID across endpoint shapes:
 * - `/matches/live`: `m.batting_team_id`
 * - `/matches/details` & `/matches/live-score`: `m.live.batting_team.id`
 * - Fallback: highest-inningsId entry when match is LIVE
 */
export function resolveBattingTeamId(
  matchRaw: unknown,
  liveRaw: unknown,
  allInnings: InningsScoreSummary[],
  status: string,
  team1Id: string,
  team2Id: string
): string | null {
  const m = asObj(matchRaw);
  const live = asObj(liveRaw);

  const candidates = [
    m.batting_team_id,
    asObj(live.batting_team).id,
    status === "LIVE" && allInnings.length > 0
      ? allInnings[allInnings.length - 1].teamId
      : null,
  ];

  for (const c of candidates) {
    if (c === null || c === undefined || c === "") continue;
    const s = asStr(c);
    if (s === "0") continue;
    if (!team1Id || !team2Id || s === team1Id || s === team2Id) {
      return s;
    }
  }

  return null;
}

/**
 * Safely formats upstream `result` which is a string in some endpoints and an
 * object `{ type, winning_team, margin, is_by_runs, is_by_innings }` in `/matches/details`.
 */
export function formatMatchResult(rawResult: unknown): string | null {
  if (rawResult === null || rawResult === undefined || rawResult === "") {
    return null;
  }
  if (typeof rawResult === "string") {
    return rawResult.trim() || null;
  }
  if (typeof rawResult !== "object") {
    return null;
  }

  const r = asObj(rawResult);
  const type = asStr(r.type).toLowerCase();
  const winner = asStr(r.winning_team).trim();
  const margin = r.margin !== null && r.margin !== undefined ? asNum(r.margin, 0) : 0;

  if (type === "draw") return "Match drawn";
  if (type === "tie" || type === "tied") return "Match tied";
  if (type === "no_result" || type === "no result") return "No result";
  if (type === "abandoned") return "Match abandoned";

  if (type === "win" && winner) {
    if (r.is_by_innings && margin > 0) {
      return `${winner} won by an innings and ${margin} ${margin === 1 ? "run" : "runs"}`;
    }
    if (margin > 0) {
      if (r.is_by_runs) {
        return `${winner} won by ${margin} ${margin === 1 ? "run" : "runs"}`;
      }
      return `${winner} won by ${margin} ${margin === 1 ? "wicket" : "wickets"}`;
    }
    return `${winner} won`;
  }

  return null;
}

/**
 * Normalizes upstream toss object into natural cricket phrasing.
 * Handles `"Bowling"` -> `"bowl"` and `"Batting"` -> `"bat"`.
 */
export function formatTossText(rawToss: unknown): string | null {
  if (!rawToss || typeof rawToss !== "object") return null;
  const tossObj = asObj(rawToss);
  const winner = asStr(tossObj.winner_team).trim();
  if (!winner) return null;

  const rawDec = asStr(tossObj.decision, "bat").trim().toLowerCase();
  const decision =
    rawDec.startsWith("bowl") || rawDec.startsWith("field")
      ? "bowl"
      : rawDec.startsWith("bat")
        ? "bat"
        : rawDec;

  return `${winner} won the toss and opted to ${decision}`;
}
