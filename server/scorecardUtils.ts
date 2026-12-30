import type { BattingScore } from "../src/types/cricket.js";

export interface NormalizedDismissal {
  text: string;
  type: string | null;
  isNotOut: boolean;
  isActiveBatter: boolean;
  isDismissed: boolean;
  countsAsWicket: boolean;
  hasRawStatus: boolean;
}

export interface DidNotBatPlayer {
  playerId: string;
  name: string;
  isCaptain?: boolean;
  isKeeper?: boolean;
}

const ACTIVE_INTERNAL_STATUSES = new Set([
  "batting",
  "active",
  "playing",
  "in_progress",
  "in progress",
  "at crease",
  "striker",
  "non_striker",
  "non-striker",
]);

const NOT_OUT_STATUSES = new Set(["not out", "notout", "not_out"]);

const NON_WICKET_DISMISSAL_PATTERNS = [
  /\bretired\s+hurt\b/i,
  /\bretired\s+not\s+out\b/i,
  /\babsent\s+hurt\b/i,
  /\babsent\b/i,
];

function asNum(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function asStr(v: unknown, fallback = ""): string {
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return fallback;
}

function asObj(v: unknown): Record<string, any> {
  return v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, any>)
    : {};
}

function mapDismissalType(rawType: string | null, text: string): string | null {
  const t = (rawType || "").toUpperCase().replace(/[\s-]+/g, "_");
  const lower = text.toLowerCase();

  if (t === "BOWLED" || /^b\s+\S/.test(lower)) return "bowled";
  if (t === "CAUGHT_BOWLED" || t === "CAUGHT_AND_BOWLED" || /^c\s*&\s*b\b/.test(lower)) {
    return "caught and bowled";
  }
  if (t === "CAUGHT" || /^c\s+.+\sb\s+/.test(lower)) return "caught";
  if (t === "LBW" || /^lbw\b/.test(lower)) return "lbw";
  if (t === "RUNOUT" || t === "RUN_OUT" || /\brun\s+out\b/.test(lower)) return "run out";
  if (t === "STUMPED" || /^st\s+.+\sb\s+/.test(lower)) return "stumped";
  if (t === "HIT_WICKET" || /\bhit\s+wicket\b/.test(lower)) return "hit wicket";
  if (t === "RETIRED_HURT" || /\bretired\s+hurt\b/.test(lower)) return "retired hurt";
  if (t === "RETIRED_OUT" || /\bretired\s+out\b/.test(lower)) return "retired out";
  if (t === "OBSTRUCTING_FIELD" || t === "OBSTRUCTING_THE_FIELD" || /\bobstruct/.test(lower)) {
    return "obstructing the field";
  }
  if (t === "TIMED_OUT" || /\btimed\s+out\b/.test(lower)) return "timed out";
  if (t === "HANDLED_BALL" || /\bhandled\s+the\s+ball\b/.test(lower)) return "handled the ball";
  if (t === "ABSENT_HURT" || /\babsent\s+hurt\b/.test(lower)) return "absent hurt";

  return rawType ? rawType.toLowerCase().replace(/_/g, " ") : null;
}

/**
 * Normalizes upstream Cricbuzz dismissal objects into display-safe cricket status text.
 * Never exposes internal values like "batting", "active", "playing", or "in_progress".
 */
export function normalizeDismissal(rawDismissal: unknown): NormalizedDismissal {
  if (!rawDismissal || typeof rawDismissal !== "object") {
    return {
      text: "",
      type: null,
      isNotOut: false,
      isActiveBatter: false,
      isDismissed: false,
      countsAsWicket: false,
      hasRawStatus: false,
    };
  }

  const dis = asObj(rawDismissal);
  const rawText = asStr(dis.text || dis.status);
  const rawType = dis.type ? asStr(dis.type) : null;
  const lower = rawText.toLowerCase().replace(/\s+/g, " ").trim();

  if (!rawText && !rawType) {
    return {
      text: "",
      type: null,
      isNotOut: false,
      isActiveBatter: false,
      isDismissed: false,
      countsAsWicket: false,
      hasRawStatus: false,
    };
  }

  if (ACTIVE_INTERNAL_STATUSES.has(lower)) {
    return {
      text: "not out",
      type: null,
      isNotOut: true,
      isActiveBatter: true,
      isDismissed: false,
      countsAsWicket: false,
      hasRawStatus: true,
    };
  }

  if (NOT_OUT_STATUSES.has(lower)) {
    return {
      text: "not out",
      type: null,
      isNotOut: true,
      isActiveBatter: false,
      isDismissed: false,
      countsAsWicket: false,
      hasRawStatus: true,
    };
  }

  const mappedType = mapDismissalType(rawType, rawText);
  const isNonWicket =
    mappedType === "retired hurt" ||
    mappedType === "absent hurt" ||
    NON_WICKET_DISMISSAL_PATTERNS.some((rx) => rx.test(rawText));

  const displayText = rawText || mappedType || "";

  return {
    text: displayText,
    type: mappedType,
    isNotOut: isNonWicket,
    isActiveBatter: false,
    isDismissed: !isNonWicket,
    countsAsWicket: !isNonWicket,
    hasRawStatus: true,
  };
}

export interface PartitionBattingOptions {
  activeBatterIds?: Set<string>;
  fallOfWicketsPlayerIds?: Set<string>;
  isInningsComplete?: boolean;
}

/**
 * Separates genuine batting participants from yet-to-bat / did-not-bat Playing XI entries.
 * Uses dismissal metadata, live striker/non-striker IDs, fall-of-wickets IDs, and
 * recorded batting stats (runs, balls, boundaries, dots, minutes) rather than runs alone.
 */
export function partitionBattingEntries(
  rawBatting: unknown[],
  options: PartitionBattingOptions = {}
): {
  batting: BattingScore[];
  didNotBat: DidNotBatPlayer[];
  dismissalWicketsCount: number;
} {
  const activeIds = options.activeBatterIds ?? new Set<string>();
  const fowIds = options.fallOfWicketsPlayerIds ?? new Set<string>();
  const seenKeys = new Set<string>();

  const batting: BattingScore[] = [];
  const didNotBat: DidNotBatPlayer[] = [];
  let dismissalWicketsCount = 0;

  for (const raw of rawBatting) {
    const b = asObj(raw);
    const player = asObj(b.player);
    const playerId = asStr(player.id);
    const name = asStr(player.name, "Batter");
    const dedupeKey = playerId ? `id:${playerId}` : `name:${name.toLowerCase()}`;

    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const runs = asNum(b.runs);
    const balls = asNum(b.balls);
    const fours = asNum(b.fours);
    const sixes = asNum(b.sixes);
    const dots = b.dots !== undefined && b.dots !== null ? asNum(b.dots) : undefined;
    const minutes = b.minutes !== undefined && b.minutes !== null ? asNum(b.minutes) : undefined;
    const strikeRate =
      b.strike_rate !== undefined && b.strike_rate !== null
        ? asNum(b.strike_rate)
        : balls > 0
          ? Number(((runs / balls) * 100).toFixed(2))
          : 0;

    const dis = normalizeDismissal(b.dismissal);
    const isConfirmedActiveByLive = Boolean(playerId && activeIds.has(playerId));
    const isInFallOfWickets = Boolean(playerId && fowIds.has(playerId));

    const hasRecordedStats =
      runs > 0 ||
      balls > 0 ||
      fours > 0 ||
      sixes > 0 ||
      (dots ?? 0) > 0 ||
      (minutes ?? 0) > 0;

    const participated =
      dis.hasRawStatus ||
      isConfirmedActiveByLive ||
      isInFallOfWickets ||
      hasRecordedStats;

    if (!participated) {
      didNotBat.push({
        playerId,
        name,
        isCaptain: Boolean(b.is_captain),
        isKeeper: Boolean(b.is_keeper),
      });
      continue;
    }

    const dismissalText = dis.hasRawStatus ? dis.text : "not out";
    const isNotOut = dis.hasRawStatus ? dis.isNotOut : true;
    const isActiveBatter =
      !options.isInningsComplete && (dis.isActiveBatter || isConfirmedActiveByLive);
    const countsAsWicket = dis.hasRawStatus ? dis.countsAsWicket : false;
    if (countsAsWicket) dismissalWicketsCount += 1;

    batting.push({
      playerId,
      name,
      dismissal: dismissalText,
      dismissalType: dis.type,
      isCaptain: Boolean(b.is_captain),
      isKeeper: Boolean(b.is_keeper),
      isNotOut,
      isActiveBatter,
      isDismissed: dis.isDismissed,
      countsAsWicket,
      runs,
      balls,
      fours,
      sixes,
      strikeRate,
      dots,
      minutes,
    });
  }

  return { batting, didNotBat, dismissalWicketsCount };
}
