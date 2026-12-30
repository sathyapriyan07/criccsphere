import type {
  CommentaryCategory,
  CommentaryType,
  DeliveryItem,
  ExtraType,
} from "../src/types/cricket.js";

type AnyObj = Record<string, any>;

const asObj = (v: unknown): AnyObj =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as AnyObj) : {};

const asArr = (v: unknown): any[] => (Array.isArray(v) ? v : []);

const asStr = (v: unknown, fallback = ""): string =>
  v === null || v === undefined ? fallback : String(v);

const asFiniteNum = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

function formatBallOverStrict(val: unknown): string {
  const num = asFiniteNum(val);
  if (num === null || num < 0) return "";
  // Preserve exact ball-by-ball notation (e.g., 18.6 stays "18.6", never rolled to "19.0").
  const s = String(val).trim();
  if (/^\d+\.\d$/.test(s)) return s;
  const whole = Math.floor(num);
  const dec = Math.round((num - whole) * 10);
  return `${whole}.${dec}`;
}

function stableHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/**
 * Parses a standard Cricbuzz structured delivery line:
 * "<Bowler> to <Batter>, <outcome clause>, <rest of commentary>"
 *
 * Never inspects the free-form body prose for event keywords so phrases
 * like "great length on the wicket" or "nearly went for four" do not
 * trigger false WICKET / FOUR / SIX tags.
 */
function parseDeliveryText(rawText: string): {
  headerText: string | null;
  outcomeTokens: string[];
  bodyText: string;
} {
  const text = rawText.trim();
  const firstComma = text.indexOf(",");
  if (firstComma === -1) {
    return { headerText: null, outcomeTokens: [], bodyText: text };
  }

  const candidateHeader = text.slice(0, firstComma).trim();
  // Require "<Bowler> to <Batter>" pattern to treat as structured delivery header
  if (!/^.{2,45}\s+to\s+.{2,45}$/i.test(candidateHeader)) {
    return { headerText: null, outcomeTokens: [], bodyText: text };
  }

  const remainder = text.slice(firstComma + 1).trim();
  if (!remainder) {
    return { headerText: candidateHeader, outcomeTokens: [], bodyText: "" };
  }

  // Split up to first 3 comma-separated clauses to capture compound outcomes like:
  // "no ball, FOUR, <body...>"
  // "leg byes, 1 run, <body...>"
  // "out Bowled!! <body...>"
  const parts = remainder.split(",");
  const outcomeTokens: string[] = [];
  let consumedIdx = 0;

  for (let i = 0; i < Math.min(parts.length, 3); i += 1) {
    const token = parts[i].trim();
    const tLow = token.toLowerCase();

    // Handle "out Caught by X!! <commentary prose>" BEFORE generic /^out\b/ so prose stays in bodyText
    if (i === 0 && /^((?:out|run\s*out)\s+[^!]+?)(?:!!?)\s+([\s\S]+)$/i.test(token)) {
      const m = token.match(/^((?:out|run\s*out)\s+[^!]+?)(?:!!?)\s+([\s\S]+)$/i);
      if (m) {
        outcomeTokens.push(m[1].trim());
        parts[i] = m[2].trim();
        consumedIdx = i;
      }
      break;
    }

    const isOutcomeClause =
      /^(no run|dot|four|six|4|6|wide|wides|\d+\s*wides?|no[- ]?ball|nb|byes?|leg\s*byes?|\d+\s*runs?|1\s*run|penalty|\d+\s*penalty\s*runs?)$/i.test(
        token
      ) ||
      /^out\b/i.test(token) ||
      /^run\s*out\b/i.test(token) ||
      tLow.startsWith("that's out") ||
      tLow.startsWith("thats out");

    if (isOutcomeClause) {
      outcomeTokens.push(token);
      consumedIdx = i + 1;
      continue;
    }

    // Stop as soon as we hit commentary prose
    break;
  }

  const bodyText = parts.slice(consumedIdx).join(",").trim() || remainder;
  return {
    headerText: candidateHeader,
    outcomeTokens,
    bodyText,
  };
}

function detectExtraFromTokens(tokens: string[]): {
  extraType: ExtraType | null;
  tokenExtraRuns: number | null;
} {
  for (const tok of tokens) {
    const low = tok.toLowerCase().trim();
    const wideMatch = low.match(/^(\d+)?\s*wides?$/);
    if (wideMatch) {
      return {
        extraType: "WIDE",
        tokenExtraRuns: wideMatch[1] ? Number(wideMatch[1]) : 1,
      };
    }
    if (/^no[- ]?ball$|^nb$/.test(low)) {
      return { extraType: "NO_BALL", tokenExtraRuns: 1 };
    }
    if (/^leg\s*byes?$/.test(low)) {
      return { extraType: "LEG_BYE", tokenExtraRuns: null };
    }
    if (/^byes?$/.test(low)) {
      return { extraType: "BYE", tokenExtraRuns: null };
    }
    const penMatch = low.match(/^(\d+)?\s*penalty(?:\s*runs?)?$/);
    if (penMatch) {
      return {
        extraType: "PENALTY",
        tokenExtraRuns: penMatch[1] ? Number(penMatch[1]) : 5,
      };
    }
  }
  return { extraType: null, tokenExtraRuns: null };
}

function detectRunsFromTokens(tokens: string[]): number | null {
  for (const tok of tokens) {
    const low = tok.toLowerCase().trim();
    if (low === "no run" || low === "dot") return 0;
    if (low === "four" || low === "4") return 4;
    if (low === "six" || low === "6") return 6;
    const m = low.match(/^(\d+)\s*runs?$/);
    if (m) return Number(m[1]);
  }
  return null;
}

function extractDismissalFromTokens(tokens: string[], rawText: string): string | null {
  for (const tok of tokens) {
    if (/^out\b/i.test(tok) || /^run\s*out\b/i.test(tok)) {
      const head = tok.split(/!!?/)[0];
      return head.replace(/^out\s+/i, "").trim() || "Out";
    }
  }
  // Fallback strictly against the structured clause immediately after "<Bowler> to <Batter>, "
  const afterComma = rawText.split(",").slice(1).join(",").trim();
  const m = afterComma.match(/^out\s+([^!.]+?)(?:!!?|\.|,|$)/i);
  if (m && m[1].trim().length <= 60) {
    return m[1].trim();
  }
  return null;
}

/**
 * Classifies non-delivery entries (over === null) into:
 * - PRE_MATCH (pitch reports, weather, Playing XI, Teams, interviews, predictions, editorial/stat notes)
 * - MATCH_UPDATE (toss, breaks, rain/interruptions, resumption, innings milestones, official results)
 * - OTHER (unrecognized non-delivery prose — never included in All Balls)
 */
function classifyNonDelivery(text: string): {
  category: Exclude<CommentaryCategory, "DELIVERY">;
  type: CommentaryType;
  subLabel: string | null;
  outcomeLabel: string;
} {
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();

  // 1. Pre-match, Playing XI, Teams, Pitch/Weather reports, Interviews, Editorial/Stats
  if (/^pitch report\s*:/i.test(trimmed)) {
    return { category: "PRE_MATCH", type: "UNKNOWN", subLabel: "Pitch Report", outcomeLabel: "Pitch Report" };
  }
  if (/^weather report\s*:/i.test(trimmed)) {
    return { category: "PRE_MATCH", type: "UNKNOWN", subLabel: "Weather Report", outcomeLabel: "Weather Report" };
  }
  if (/\(playing xi\)\s*:/i.test(trimmed) || /^playing xi\s*:/i.test(trimmed)) {
    return { category: "PRE_MATCH", type: "UNKNOWN", subLabel: "Playing XI", outcomeLabel: "Playing XI" };
  }
  if (
    /^teams\s*:?\s*$/i.test(trimmed) ||
    /^teams\s*:/i.test(trimmed) ||
    /^bench\s*:/i.test(trimmed) ||
    /^impact (players?|subs?)\s*:/i.test(trimmed) ||
    /^squads?\s*:/i.test(trimmed) ||
    /\bsquad\s*:/i.test(trimmed)
  ) {
    return { category: "PRE_MATCH", type: "UNKNOWN", subLabel: "Teams", outcomeLabel: "Team News" };
  }

  // Player / captain / coach interviews & Q&A quotes:
  // e.g. "Iyer (2/2): [On ...] ...", "Matt Henry - [On ...] ...", "Ashton Turner: [Batting first?] ..."
  if (
    /\[on\s+[^\]]+\]/i.test(trimmed) ||
    /^[A-Za-z][A-Za-z .'-]{1,40}\s*:\s*\[[^\]]+\]/.test(trimmed) ||
    /^[A-Za-z][A-Za-z .'-]{1,40}\(\s*(?:(?:potm|pots|player of the match|player of the series)\s*[-–]?\s*)?\d+\/\d+\s*\)\s*:/i.test(trimmed) ||
    /^[A-Za-z][A-Za-z .'-]{1,35}\s*\|\s*[A-Za-z .'-]+\(\d+\/\d+\)\s*:/i.test(trimmed) ||
    /^[A-Za-z][A-Za-z .'-]{1,35}\s*\|\s*[A-Za-z .'-]+\s*:/i.test(trimmed) ||
    /^[A-Za-z][A-Za-z .'-]{1,30}\s*[-–]\s*\[/i.test(trimmed)
  ) {
    return { category: "PRE_MATCH", type: "UNKNOWN", subLabel: "Interview", outcomeLabel: "Interview" };
  }

  // Duplicate pre-wicket teaser emitted right before the real over delivery
  if (/\bthats?\s*out\s*!!/i.test(lower) || /\bthat's\s*out\s*!!/i.test(lower)) {
    return { category: "OTHER", type: "UNKNOWN", subLabel: "Editorial", outcomeLabel: "Update" };
  }

  // Historical stat tables / trivia lists / fantasy / predictions
  if (
    /^(most \d+|highest |lowest |best |fastest |slowest )/i.test(trimmed) &&
    trimmed.includes("\n")
  ) {
    return { category: "PRE_MATCH", type: "UNKNOWN", subLabel: "Stat Note", outcomeLabel: "Stat Note" };
  }
  if (
    /\b(prediction|fantasy tip|preview|head[- ]to[- ]head|key players|players to watch)\b/i.test(lower) &&
    !/(won the toss|rain|lunch|tea|stumps has been|stumps is|drinks!|won by)/i.test(lower)
  ) {
    return { category: "PRE_MATCH", type: "UNKNOWN", subLabel: "Preview", outcomeLabel: "Preview" };
  }
  // Minor in-play broadcast chatter / tactical / fielding lines
  if (
    /(comes to the crease|comes into the attack|keeper is up|upto the stumps|up to the stumps|at the stumps|changes ends|welcome back|hello and welcome|draw the curtains|false-shot percentage|innings today vs )/i.test(
      lower
    ) &&
    !/(welcome back after (lunch|tea|rain|drinks)|rain stops|covers are|lunch taken|tea has been|stumps has been|drinks!|innings break|won by|match drawn|match tied)/i.test(
      lower
    )
  ) {
    return { category: "OTHER", type: "UNKNOWN", subLabel: "Match Note", outcomeLabel: "Note" };
  }

  // 2. Official Match Updates (toss, breaks, rain/interruptions, innings transitions, match result)
  if (/(have won the toss|\bwon the toss\b|^toss\s*:|\bopt(?:ed)? to (?:bat|bowl|field)\b)/i.test(lower) && !/^day\s+\d+/i.test(trimmed)) {
    return { category: "MATCH_UPDATE", type: "MATCH_UPDATE", subLabel: "Toss", outcomeLabel: "Toss Update" };
  }
  if (
    /(rain stops play|rain has (definitely )?stopped|some drops of rain|covers (are|coming|staying|remain|off)|water off the sheets|play (is |has been )?(suspended|stopped|delayed|resumed|called off|abandoned)|wet outfield|bad light|umpire.*inspection|match abandoned|no result|dls|revised target|overs? (lost|reduced)|drizzle)/i.test(
      lower
    )
  ) {
    return { category: "MATCH_UPDATE", type: "MATCH_UPDATE", subLabel: "Weather / Delay", outcomeLabel: "Match Update" };
  }
  if (
    /(^drinks\s*!|\bdrinks break\b|\blunch\b.*(taken|break|called|early|session)|\bwelcome back after lunch\b|\btea\b.*(taken|break|called|early)|\bwelcome back after tea\b|\bstumps\s+(has been|is|called|on day|day)\b|\bday\s+\d+:\s*stumps\b|\bdinner break\b|\bstrategic timeout\b|\binnings break\b)/i.test(
      lower
    )
  ) {
    const subLabel = /drinks/i.test(lower)
      ? "Drinks Break"
      : /lunch/i.test(lower)
        ? "Lunch Break"
        : /tea/i.test(lower)
          ? "Tea Break"
          : /stumps/i.test(lower)
            ? "Stumps"
            : /timeout/i.test(lower)
              ? "Strategic Timeout"
              : "Innings Break";
    return { category: "MATCH_UPDATE", type: "MATCH_UPDATE", subLabel, outcomeLabel: subLabel };
  }
  if (
    /(won by \d+|match (drawn|tied)|super over|collect the trophy|post[- ]match presentation|player of the match|player of the series)/i.test(
      lower
    )
  ) {
    return { category: "MATCH_UPDATE", type: "MATCH_UPDATE", subLabel: "Result", outcomeLabel: "Match Result" };
  }
  if (
    /(have been (bundled|bowled) out|innings (is )?(over|complete)|end of (the )?innings|declare[sd]?|need \d+ runs? (to win|from)|target (is |of )\d+|back for the (second|third) session|piling up a|unleashed a stunning|all out for \d+)/i.test(
      lower
    )
  ) {
    return { category: "MATCH_UPDATE", type: "MATCH_UPDATE", subLabel: "Innings Update", outcomeLabel: "Innings Update" };
  }
  // Timestamped official local-time broadcast updates (unless caught as interview/pitch above)
  if (/^\d{1,2}:\d{2}\s+local time/i.test(trimmed)) {
    return { category: "MATCH_UPDATE", type: "MATCH_UPDATE", subLabel: "Update", outcomeLabel: "Match Update" };
  }

  return { category: "OTHER", type: "UNKNOWN", subLabel: "Note", outcomeLabel: "Editorial" };
}

/**
 * Classifies a single raw commentary record from Cricbuzz Scraper API.
 */
export function classifyCommentaryEntry(
  raw: unknown,
  matchId: string,
  fallbackInningsId?: number | null
): DeliveryItem | null {
  const c = asObj(raw);
  const text = asStr(c.text).trim();
  if (!text) return null;

  const inningsId =
    asFiniteNum(c.innings_id) !== null
      ? Number(c.innings_id)
      : fallbackInningsId !== undefined && fallbackInningsId !== null
        ? fallbackInningsId
        : null;
  const time = c.time ? asStr(c.time) : null;
  const events = asArr(c.events)
    .map((e) => asStr(e).trim())
    .filter(Boolean);
  const evLower = events.map((e) => e.toLowerCase());
  const isOverBreak = evLower.includes("over-break");

  const rawOver = asFiniteNum(c.over);
  const hasValidOver = rawOver !== null && rawOver >= 0;
  const overStr = hasValidOver ? formatBallOverStrict(c.over) : "";
  const ballNumber = asFiniteNum(c.ball_number);
  const teamScore = asFiniteNum(c.team_score);

  const battingTeam = c.batting_team ? asStr(c.batting_team) : null;
  const batter =
    c.batter && (c.batter.name || c.batter.id)
      ? { id: asStr(c.batter.id), name: asStr(c.batter.name) }
      : null;
  const bowler =
    c.bowler && (c.bowler.name || c.bowler.id)
      ? { id: asStr(c.bowler.id), name: asStr(c.bowler.name) }
      : null;

  const id = `${matchId}:${inningsId ?? 0}:${overStr || "meta"}:${time || ""}:${stableHash(text.slice(0, 120))}`;

  // Non-delivery entry (no valid over number) -> route to MATCH_UPDATE, PRE_MATCH, or OTHER
  if (!hasValidOver) {
    const meta = classifyNonDelivery(text);
    return {
      id,
      matchId,
      time,
      inningsId,
      over: "",
      ballNumber: null,
      type: meta.type,
      category: meta.category,
      subLabel: meta.subLabel,
      text,
      headerText: null,
      bodyText: text,
      events,
      battingTeam,
      batter: null,
      bowler: null,
      runs: null,
      batRuns: null,
      extraType: null,
      extraRuns: null,
      dismissal: null,
      teamScore,
      isWicket: false,
      isFour: false,
      isSix: false,
      isExtra: false,
      isDot: false,
      isOverBreak: false,
      runsLabel: meta.category === "MATCH_UPDATE" ? "•" : "",
      outcomeLabel: meta.outcomeLabel,
    };
  }

  // Delivery entry: use structured API fields first, structured header tokens second
  const parsed = parseDeliveryText(text);
  const headerText =
    bowler?.name && batter?.name
      ? `${bowler.name} to ${batter.name}`
      : parsed.headerText;

  const apiRuns = asFiniteNum(c.runs);
  const apiBatRuns = asFiniteNum(c.legal_runs);

  const { extraType, tokenExtraRuns } = detectExtraFromTokens(parsed.outcomeTokens);
  const tokenRuns = detectRunsFromTokens(parsed.outcomeTokens);

  const isWicket =
    evLower.includes("wicket") ||
    parsed.outcomeTokens.some((tok) => /^out\b|^run\s*out\b/i.test(tok));

  const isSix =
    !isWicket &&
    (evLower.includes("six") ||
      parsed.outcomeTokens.some((tok) => /^(six|6)$/i.test(tok.trim())) ||
      apiBatRuns === 6);

  const isFour =
    !isWicket &&
    !isSix &&
    (evLower.includes("four") ||
      parsed.outcomeTokens.some((tok) => /^(four|4)$/i.test(tok.trim())) ||
      apiBatRuns === 4);

  const isExtra = extraType !== null;
  const totalRuns = apiRuns !== null ? apiRuns : tokenRuns;

  let extraRuns: number | null = null;
  if (extraType === "WIDE" || extraType === "NO_BALL" || extraType === "PENALTY") {
    if (apiRuns !== null && apiBatRuns !== null && apiRuns > apiBatRuns) {
      extraRuns = apiRuns - apiBatRuns;
    } else if (tokenExtraRuns !== null) {
      extraRuns = tokenExtraRuns;
    } else {
      extraRuns = extraType === "PENALTY" ? 5 : 1;
    }
  } else if (extraType === "BYE" || extraType === "LEG_BYE") {
    extraRuns = totalRuns !== null ? totalRuns : 1;
  }

  const dismissal = isWicket ? extractDismissalFromTokens(parsed.outcomeTokens, text) : null;

  let type: CommentaryType = "BALL";
  let runsLabel = "•";
  let outcomeLabel = "no run";
  let isDot = false;

  if (isWicket) {
    type = "WICKET";
    runsLabel = "W";
    outcomeLabel = "WICKET!";
  } else if (isSix) {
    type = "SIX";
    runsLabel =
      extraType === "NO_BALL"
        ? "N6"
        : extraType === "LEG_BYE"
          ? "L6"
          : extraType === "BYE"
            ? "B6"
            : "6";
    outcomeLabel =
      extraType === "NO_BALL"
        ? "NO BALL · SIX!"
        : extraType === "LEG_BYE"
          ? "LEG BYE · SIX!"
          : extraType === "BYE"
            ? "BYE · SIX!"
            : "SIX!";
  } else if (isFour) {
    type = "BOUNDARY";
    runsLabel =
      extraType === "NO_BALL"
        ? "N4"
        : extraType === "LEG_BYE"
          ? "L4"
          : extraType === "BYE"
            ? "B4"
            : "4";
    outcomeLabel =
      extraType === "NO_BALL"
        ? "NO BALL · FOUR!"
        : extraType === "LEG_BYE"
          ? "LEG BYE · FOUR!"
          : extraType === "BYE"
            ? "BYE · FOUR!"
            : "FOUR!";
  } else if (isExtra) {
    type = "EXTRA";
    if (extraType === "WIDE") {
      runsLabel = extraRuns && extraRuns > 1 ? `${extraRuns}Wd` : "Wd";
      outcomeLabel = extraRuns && extraRuns > 1 ? `${extraRuns} wides` : "Wide";
    } else if (extraType === "NO_BALL") {
      const bat = apiBatRuns && apiBatRuns > 0 ? apiBatRuns : 0;
      runsLabel = bat > 0 ? `N${bat}` : "Nb";
      outcomeLabel = bat > 0 ? `No ball, ${bat} ${bat === 1 ? "run" : "runs"}` : "No ball";
    } else if (extraType === "LEG_BYE") {
      runsLabel = extraRuns && extraRuns > 0 ? `L${extraRuns}` : "Lb";
      outcomeLabel = extraRuns ? `Leg bye, ${extraRuns} ${extraRuns === 1 ? "run" : "runs"}` : "Leg bye";
    } else if (extraType === "BYE") {
      runsLabel = extraRuns && extraRuns > 0 ? `B${extraRuns}` : "B";
      outcomeLabel = extraRuns ? `Bye, ${extraRuns} ${extraRuns === 1 ? "run" : "runs"}` : "Bye";
    } else {
      runsLabel = extraRuns ? `P${extraRuns}` : "P";
      outcomeLabel = extraRuns ? `${extraRuns} penalty runs` : "Penalty runs";
    }
  } else {
    const r = totalRuns !== null ? totalRuns : evLower.includes("two") ? 2 : evLower.includes("one") ? 1 : null;
    if (r === null || r === 0) {
      isDot = true;
      runsLabel = "•";
      outcomeLabel = "no run";
    } else {
      runsLabel = String(r);
      outcomeLabel = `${r} ${r === 1 ? "run" : "runs"}`;
    }
  }

  return {
    id,
    matchId,
    time,
    inningsId,
    over: overStr,
    ballNumber,
    type,
    category: "DELIVERY",
    subLabel: isOverBreak ? "End of over" : null,
    text,
    headerText,
    bodyText: parsed.bodyText || text,
    events,
    battingTeam,
    batter,
    bowler,
    runs: totalRuns,
    batRuns: apiBatRuns,
    extraType,
    extraRuns,
    dismissal,
    teamScore,
    isWicket,
    isFour,
    isSix,
    isExtra,
    isDot,
    isOverBreak,
    runsLabel,
    outcomeLabel,
  };
}

export function deduplicateCommentary(entries: DeliveryItem[]): DeliveryItem[] {
  const seen = new Set<string>();
  const out: DeliveryItem[] = [];
  for (const item of entries) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

function overToSortValue(over: string): number {
  if (!over) return -1;
  const parts = over.split(".");
  const whole = Number(parts[0]);
  const ball = parts[1] ? Number(parts[1]) : 0;
  if (!Number.isFinite(whole)) return -1;
  return whole * 10 + (Number.isFinite(ball) ? ball : 0);
}

export function sortDeliveries(
  entries: DeliveryItem[],
  order: "desc" | "asc" = "desc"
): DeliveryItem[] {
  const dir = order === "desc" ? -1 : 1;
  return [...entries].sort((a, b) => {
    const innA = a.inningsId ?? 0;
    const innB = b.inningsId ?? 0;
    if (innA !== innB) return (innA - innB) * dir;

    const ovA = overToSortValue(a.over);
    const ovB = overToSortValue(b.over);
    if (ovA !== ovB) return (ovA - ovB) * dir;

    const tA = a.time ? Date.parse(a.time) : 0;
    const tB = b.time ? Date.parse(b.time) : 0;
    if (tA !== tB) return (tA - tB) * dir;

    return 0;
  });
}

export function sortByTime(
  entries: DeliveryItem[],
  order: "desc" | "asc" = "desc"
): DeliveryItem[] {
  const dir = order === "desc" ? -1 : 1;
  return [...entries].sort((a, b) => {
    const tA = a.time ? Date.parse(a.time) : 0;
    const tB = b.time ? Date.parse(b.time) : 0;
    return (tA - tB) * dir;
  });
}
