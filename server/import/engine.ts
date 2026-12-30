import { createHash } from "node:crypto";
import { fetchCricbuzz } from "../cricbuzz.js";
import { getSupabaseAdminClient } from "../database/supabase.js";
import type { ImportConfig, ImportItem, ImportJobType } from "./types.js";

type Db = NonNullable<ReturnType<typeof getSupabaseAdminClient>>;
type Row = Record<string, any>;
const PROVIDER = "cricbuzz";

function requiredDb(): Db {
  const db = getSupabaseAdminClient();
  if (!db) throw new Error("Supabase service credentials are not configured for the import API.");
  return db;
}

function obj(value: unknown): Row { return value && typeof value === "object" && !Array.isArray(value) ? value as Row : {}; }
function arr(value: unknown): Row[] { return Array.isArray(value) ? value.map(obj) : []; }
function str(value: unknown): string { return value === null || value === undefined ? "" : String(value); }
function num(value: unknown): number | null { const n = Number(value); return Number.isFinite(n) ? n : null; }
function date(value: unknown): string | null { const s = str(value); return s && !Number.isNaN(Date.parse(s)) ? new Date(s).toISOString() : null; }

async function upsert<T extends Row>(table: string, row: T, onConflict: string): Promise<Row> {
  const { data, error } = await requiredDb().from(table).upsert(row, { onConflict }).select("*").single();
  if (error) throw new Error(`${table}: ${error.message}`);
  return data as Row;
}

async function saveRaw(entity: string, id: string, raw: unknown) {
  const json = JSON.stringify(raw);
  const responseHash = createHash("sha256").update(json).digest("hex");
  const { error } = await requiredDb().from("provider_raw_data").upsert({
    provider: PROVIDER, entity_type: entity, external_id: id, raw_json: raw,
    response_hash: responseHash, processing_status: "processed", processing_error: null,
  }, { onConflict: "provider,entity_type,external_id,response_hash", ignoreDuplicates: true });
  if (error) throw new Error(`Could not store provider response: ${error.message}`);
}

export async function logImport(jobId: string, level: "debug" | "info" | "warn" | "error", message: string, details?: Row, itemId?: string) {
  const { error } = await requiredDb().from("import_job_logs").insert({ job_id: jobId, item_id: itemId || null, level, message, details: details || null });
  if (error) console.error("Failed to persist import log", error.message);
}

function teamType(type: string): "international" | "franchise" | "domestic" | "other" {
  if (type.toLowerCase() === "international") return "international";
  if (type.toLowerCase() === "league") return "franchise";
  if (type.toLowerCase() === "domestic") return "domestic";
  return "other";
}

async function putTeam(team: Row): Promise<string | null> {
  const id = str(team.id);
  const name = str(team.name).trim();
  if (!id || !name) return null;
  const row = await upsert("teams", {
    provider: PROVIDER, provider_id: id, name,
    short_name: str(team.short_name) || null,
    logo_url: str(team.flag) || null,
    team_type: teamType(str(team.team_type || team.category || "other")),
    updated_at: new Date().toISOString(),
  }, "provider,provider_id");
  return row.id;
}

async function putPlayer(player: Row): Promise<string | null> {
  const id = str(player.id);
  const name = str(player.name || player.full_name).trim();
  if (!id || !name) return null;
  const row = await upsert("players", {
    provider: PROVIDER, provider_id: id, name,
    ...(str(player.full_name) ? { full_name: str(player.full_name) } : {}),
    ...(str(player.short_name) ? { short_name: str(player.short_name) } : {}),
    ...(str(player.image) ? { image_url: str(player.image) } : {}),
    ...(str(player.date_of_birth) ? { date_of_birth: str(player.date_of_birth) } : {}),
    ...(str(player.batting_style) ? { batting_style: str(player.batting_style) } : {}),
    ...(str(player.bowling_style) ? { bowling_style: str(player.bowling_style) } : {}),
    ...(str(player.role) ? { playing_role: str(player.role) } : {}),
    ...(str(player.biography || player.bio) ? { biography: str(player.biography || player.bio) } : {}),
    updated_at: new Date().toISOString(),
  }, "provider,provider_id");
  return row.id;
}

async function putSeries(series: Row): Promise<string | null> {
  const id = str(series.id);
  const name = str(series.name).trim();
  if (!id || !name) return null;
  const row = await upsert("series", {
    provider: PROVIDER, provider_id: id, name,
    short_name: str(series.short_name) || null,
    competition_type: str(series.category) || null,
    description: str(series.description) || null,
    logo_url: str(series.image || series.logo) || null,
    updated_at: new Date().toISOString(),
  }, "provider,provider_id");
  return row.id;
}

async function putSeason(series: Row, seriesId: string): Promise<string | null> {
  const providerId = str(series.id);
  const name = str(series.name).trim();
  if (!providerId || !name) return null;
  const startDate = str(series.start_date) || null;
  const endDate = str(series.end_date) || null;
  const yearFromDate = startDate?.match(/^(\d{4})/)?.[1];
  const yearFromName = name.match(/\b(19\d{2}|20\d{2})\b/)?.[1];
  const matchCounts = obj(series.match_counts);
  const totalMatches = Object.values(matchCounts).reduce<number>((total, value) => total + (num(value) || 0), 0) || num(series.total_matches);
  const row = await upsert("series_seasons", {
    provider: PROVIDER, provider_id: providerId, series_id: seriesId, season_name: name,
    season_year: yearFromDate ? Number(yearFromDate) : yearFromName ? Number(yearFromName) : null,
    start_date: startDate, end_date: endDate, total_matches: totalMatches,
    updated_at: new Date().toISOString(),
  }, "provider,provider_id");
  return row.id;
}

async function putSeriesBatch(seriesList: Row[]) {
  const uniqueSeries = new Map(seriesList.map((series) => [str(series.id), series]));
  const rows = [...uniqueSeries.values()].flatMap((series) => {
    const id = str(series.id); const name = str(series.name).trim();
    return id && name ? [{ provider: PROVIDER, provider_id: id, name, short_name: str(series.short_name) || null, competition_type: str(series.category) || null, description: str(series.description) || null, logo_url: str(series.image || series.logo) || null, updated_at: new Date().toISOString() }] : [];
  });
  if (!rows.length) return;
  const { error } = await requiredDb().from("series").upsert(rows, { onConflict: "provider,provider_id" });
  if (error) throw new Error(`Could not save discovered competitions: ${error.message}`);
}

async function putSeasonBatch(seriesList: Row[]) {
  const uniqueSeries = [...new Map(seriesList.map((series) => [str(series.id), series])).values()];
  const ids = [...new Set(uniqueSeries.map((series) => str(series.id)).filter(Boolean))];
  if (!ids.length) return;
  const { data: parents, error: parentError } = await requiredDb().from("series").select("id,provider_id").eq("provider", PROVIDER).in("provider_id", ids);
  if (parentError) throw new Error(`Could not resolve discovered competitions: ${parentError.message}`);
  const localIds = new Map((parents || []).map((parent) => [String(parent.provider_id), String(parent.id)]));
  const rows = uniqueSeries.flatMap((series) => {
    const providerId = str(series.id); const name = str(series.name).trim(); const seriesId = localIds.get(providerId);
    if (!providerId || !name || !seriesId) return [];
    const startDate = str(series.start_date) || null; const endDate = str(series.end_date) || null;
    const year = startDate?.match(/^(\d{4})/)?.[1] || name.match(/\b(19\d{2}|20\d{2})\b/)?.[1];
    return [{ provider: PROVIDER, provider_id: providerId, series_id: seriesId, season_name: name, season_year: year ? Number(year) : null,
      start_date: startDate, end_date: endDate, updated_at: new Date().toISOString() }];
  });
  if (!rows.length) return;
  const { error } = await requiredDb().from("series_seasons").upsert(rows, { onConflict: "provider,provider_id" });
  if (error) throw new Error(`Could not save discovered seasons: ${error.message}`);
}

async function markDiscoveredItems(jobId: string, entityType: string) {
  const { error } = await requiredDb().from("import_job_items").update({ status: "succeeded", completed_at: new Date().toISOString() }).eq("job_id", jobId).eq("entity_type", entityType);
  if (error) throw new Error(`Could not checkpoint discovered ${entityType} records: ${error.message}`);
}

async function putMatch(match: Row, fallbackSeriesId?: string): Promise<string | null> {
  const id = str(match.id);
  if (!id) return null;
  const team1Id = await putTeam(obj(match.team1));
  const team2Id = await putTeam(obj(match.team2));
  const venue = obj(match.venue);
  let venueId: string | null = null;
  if (str(venue.id) && str(venue.name)) {
    const savedVenue = await upsert("venues", {
      provider: PROVIDER, provider_id: str(venue.id), name: str(venue.name),
      city: str(venue.city) || null, timezone: str(venue.timezone) || null,
      updated_at: new Date().toISOString(),
    }, "provider,provider_id");
    venueId = savedVenue.id;
  }
  const seriesRef = obj(match.series);
  const seriesId = str(seriesRef.id || fallbackSeriesId);
  const localSeriesId = seriesId ? await putSeries({ ...seriesRef, id: seriesId, name: seriesRef.name || match.series_name }) : null;
  const localSeasonId = localSeriesId && seriesRef.name ? await putSeason(seriesRef, localSeriesId) : null;
  const result = obj(match.result);
  const toss = obj(match.toss);
  const statusValue = str(match.status_category || match.state || match.status).toLowerCase();
  const status = statusValue.includes("live") || statusValue.includes("progress") ? "live"
    : statusValue.includes("complete") || statusValue.includes("result") ? "completed"
    : statusValue.includes("abandon") ? "abandoned" : statusValue.includes("delay") ? "delayed" : "upcoming";
  const formatRaw = str(match.format).toLowerCase();
  const format = formatRaw.includes("test") ? "test" : formatRaw.includes("odi") ? "odi" : formatRaw.includes("t10") ? "t10" : formatRaw.includes("t20") ? "t20" : "other";
  const row = await upsert("matches", {
    provider: PROVIDER, provider_id: id,
    match_name: str(match.description || match.name) || `Match ${id}`,
    match_number: str(match.match_number) || null, match_format: format,
    match_type: str(match.type) || null,
    series_season_id: localSeasonId,
    team1_id: team1Id, team2_id: team2Id, venue_id: venueId,
    start_time: date(match.start_time), end_time: date(match.end_time), match_status: status,
    toss_winner_id: await findTeamId(toss.winner_team_id),
    toss_decision: str(toss.decision) || null,
    winner_team_id: await findTeamId(result.winning_team_id),
    result: typeof match.result === "string" ? match.result : [result.winning_team, result.margin ? `${result.margin} ${result.is_by_runs ? "runs" : "wickets"}` : ""].filter(Boolean).join(" won by ") || str(match.status) || null,
    result_type: str(result.type) || null,
    is_published: false, last_synced_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  }, "provider,provider_id");
  if (localSeasonId) {
    const seasonTeams = [...new Set([team1Id, team2Id].filter((id): id is string => Boolean(id)))].map((team_id) => ({ series_season_id: localSeasonId, team_id }));
    if (seasonTeams.length) {
      const { error } = await requiredDb().from("series_teams").upsert(seasonTeams, { onConflict: "series_season_id,team_id" });
      if (error) throw new Error(`Could not save season teams: ${error.message}`);
    }
  }
  return row.id;
}

async function findTeamId(providerId: unknown): Promise<string | null> {
  const id = str(providerId);
  if (!id) return null;
  const { data, error } = await requiredDb().from("teams").select("id").eq("provider", PROVIDER).eq("provider_id", id).maybeSingle();
  if (error) throw new Error(`Could not resolve team relationship: ${error.message}`);
  return data?.id || null;
}

function flattenMatches(response: Row): Row[] {
  const matches = arr(response.matches);
  for (const day of arr(response.days)) matches.push(...arr(day.matches));
  for (const group of arr(response.groups)) for (const series of arr(group.series)) matches.push(...arr(series.matches));
  for (const series of arr(response.series)) matches.push(...arr(series.matches));
  const seen = new Set<string>();
  return matches.filter((match) => { const id = str(match.id); if (!id || seen.has(id)) return false; seen.add(id); return true; });
}

async function recordDiscovered(jobId: string, kind: string, ids: string[], endpoint: string) {
  const uniqueIds = [...new Set(ids.filter(Boolean))];
  if (!uniqueIds.length) return;
  const rows = uniqueIds.map((external_id) => ({ job_id: jobId, entity_type: kind, external_id, status: "pending", provider_endpoint: endpoint }));
  const { error } = await requiredDb().from("import_job_items").upsert(rows, { onConflict: "job_id,entity_type,external_id", ignoreDuplicates: true });
  if (error) throw new Error(`Could not persist discovered records: ${error.message}`);
}

export interface JobContext {
  jobId: string;
  jobType: ImportJobType;
  config: ImportConfig;
  executionId: string;
  item: ImportItem;
}

export async function discoverJob(jobId: string, jobType: ImportJobType, config: ImportConfig) {
  const db = requiredDb();
  let endpoint = "";
  let ids: string[] = [];
  let entity = "";
  if (jobType === "competition_discovery") {
    endpoint = "/series"; entity = "competition";
    const raw = await fetchCricbuzz<Row>(endpoint, { type: config.providerType || "all" });
    const series = arr(raw.series);
    await putSeriesBatch(series);
    ids = series.map((item) => str(item.id)).filter(Boolean);
    await recordDiscovered(jobId, entity, ids, endpoint);
    await markDiscoveredItems(jobId, entity);
    await saveRaw(entity, `list:${config.providerType || "all"}`, raw);
  } else if (jobType === "team_discovery") {
    endpoint = "/teams"; entity = "team";
    const raw = await fetchCricbuzz<Row>(endpoint, { type: config.providerType || "international" });
    const teams = arr(raw.teams);
    for (const group of arr(raw.groups)) teams.push(...arr(group.teams));
    for (const team of teams) await putTeam(team);
    ids = teams.map((team) => str(team.id)).filter(Boolean);
    await recordDiscovered(jobId, entity, ids, endpoint);
    await requiredDb().from("import_job_items").update({ status: "succeeded", completed_at: new Date().toISOString() }).eq("job_id", jobId).eq("entity_type", entity);
    await saveRaw(entity, `list:${config.providerType || "international"}`, raw);
  } else if (jobType === "season_discovery") {
    if (!config.year) throw new Error("A year is required for historical season discovery.");
    endpoint = "/series/archive"; entity = "competition";
    const raw = await fetchCricbuzz<Row>(endpoint, { year: config.year });
    const archived: Row[] = [];
    for (const yearGroup of arr(raw.years)) archived.push(...arr(yearGroup.series));
    await putSeriesBatch(archived);
    await putSeasonBatch(archived);
    ids = archived.map((item) => str(item.id)).filter(Boolean);
    await recordDiscovered(jobId, entity, ids, endpoint);
    await markDiscoveredItems(jobId, entity);
    await saveRaw(entity, `archive:${config.year}`, raw);
  } else if (["season_import", "complete_season_import", "complete_competition_import"].includes(jobType)) {
    const seriesId = await resolveSeriesProviderId(config);
    if (!seriesId) throw new Error("A valid competitionId or seriesId is required for season imports.");
    const details = await fetchCricbuzz<Row>("/series/details", { series: seriesId });
    if (!str(details.id) || !str(details.name)) throw new Error("Provider returned invalid competition or season details.");
    const localSeriesId = await putSeries(details);
    if (localSeriesId) await putSeason(details, localSeriesId);
    endpoint = "/series/matches"; entity = "match";
    const raw = await fetchCricbuzz<Row>(endpoint, { series: seriesId });
    const matches = flattenMatches(raw);
    await putSeries({ id: seriesId, name: str(obj(raw.series).name || obj(matches[0]?.series).name) || `Series ${seriesId}` });
    ids = matches.map((match) => str(match.id));
    await recordDiscovered(jobId, entity, ids, endpoint);
    await saveRaw("series_matches", seriesId, raw);
  } else if (jobType === "match_import" || jobType === "scorecard_import" || jobType === "squad_import" || jobType === "commentary_import" || jobType === "ball_by_ball_import") {
    entity = "match";
    ids = normalizeIds(config.matchIds);
    if (!ids.length) throw new Error("At least one match ID is required.");
    endpoint = jobType === "scorecard_import" ? "/matches/scorecard" : jobType === "squad_import" ? "/matches/squads" : jobType === "commentary_import" ? "/matches/commentary" : jobType === "ball_by_ball_import" ? "/matches/ball-by-ball" : "/matches/details";
  } else if (jobType === "player_import") {
    entity = "player"; endpoint = "/players/details"; ids = normalizeIds(config.playerIds);
    if (!ids.length) throw new Error("At least one player ID is required.");
  } else if (jobType === "team_import") {
    entity = "team"; endpoint = "/teams/details"; ids = normalizeIds(config.teamIds);
    if (!ids.length) throw new Error("At least one team ID is required.");
  } else if (jobType === "competition_import") {
    entity = "competition"; endpoint = "/series/details";
    const id = config.seriesId || await resolveSeriesProviderId(config);
    if (!id) throw new Error("A valid seriesId or competitionId is required.");
    ids = [id];
  } else {
    throw new Error(`Unsupported import job type: ${jobType}`);
  }
  if (["match_import", "scorecard_import", "squad_import", "commentary_import", "ball_by_ball_import", "player_import", "team_import", "competition_import"].includes(jobType)) {
    await recordDiscovered(jobId, entity, ids, endpoint);
  }
  const { count, error: countError } = await db.from("import_job_items").select("id", { count: "exact", head: true }).eq("job_id", jobId);
  if (countError) throw new Error(`Could not count imported records: ${countError.message}`);
  const { error } = await db.from("import_jobs").update({ status: "running", total_records: count || ids.length, current_operation: "queued", current_endpoint: endpoint, checkpoint: { discoveryComplete: true, discoveredAt: new Date().toISOString(), endpoint }, updated_at: new Date().toISOString() }).eq("id", jobId);
  if (error) throw new Error(`Could not queue import items: ${error.message}`);
}

async function resolveSeriesProviderId(config: ImportConfig): Promise<string | null> {
  if (config.seriesId) return str(config.seriesId);
  if (config.seasonId) {
    const { data, error } = await requiredDb().from("series_seasons").select("provider_id").eq("id", config.seasonId).maybeSingle();
    if (error) throw new Error(`Could not resolve season: ${error.message}`);
    if (data?.provider_id) return str(data.provider_id);
  }
  if (!config.competitionId) return null;
  const { data, error } = await requiredDb().from("series").select("provider_id").eq("id", config.competitionId).maybeSingle();
  if (error) throw new Error(`Could not resolve competition: ${error.message}`);
  return data?.provider_id || null;
}

function normalizeIds(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.map((id) => str(id).trim()).filter((id) => /^\d{1,12}$/.test(id)))].slice(0, 1000) : [];
}

export async function processImportItem(context: JobContext): Promise<"succeeded" | "skipped"> {
  const { jobType, item, config } = context;
  if (jobType === "match_import" || jobType === "season_import" || jobType === "complete_season_import" || jobType === "complete_competition_import") {
    const raw = await fetchCricbuzz<Row>("/matches/details", { match: item.external_id });
    if (!raw || !str(raw.id)) throw new Error("Provider returned an invalid match details response.");
    await putMatch(raw);
    await saveRaw("match", item.external_id, raw);
    if ((jobType === "complete_season_import" || jobType === "complete_competition_import") && (!config.modules?.length || config.modules.includes("scorecards"))) await importScorecard(item.external_id);
    return "succeeded";
  }
  if (jobType === "scorecard_import") {
    await importScorecard(item.external_id);
    return "succeeded";
  }
  if (jobType === "squad_import") {
    await importMatchSquads(item.external_id);
    return "succeeded";
  }
  if (jobType === "player_import") {
    const raw = await fetchCricbuzz<Row>("/players/details", { player: item.external_id });
    if (!str(raw.id) || !str(raw.name)) throw new Error("Provider returned an invalid player profile.");
    await putPlayer(raw); await saveRaw("player", item.external_id, raw);
    return "succeeded";
  }
  if (jobType === "team_import") {
    const raw = await fetchCricbuzz<Row>("/teams/details", { team: item.external_id });
    const team = obj(raw.team || raw);
    if (!str(team.id) || !str(team.name)) throw new Error("Provider returned an invalid team profile.");
    await putTeam(team); await saveRaw("team", item.external_id, raw);
    return "succeeded";
  }
  if (jobType === "commentary_import") {
    const raw = await fetchCricbuzz<Row>("/matches/commentary", { match: item.external_id });
    const match = await ensureMatch(item.external_id);
    const entries = arr(raw.commentary);
    if (!entries.length) return "skipped";
    const rows = entries.map((entry, index) => ({
      provider: PROVIDER, provider_id: str(entry.id || `${item.external_id}:${str(entry.innings_id)}:${str(entry.over)}:${index}`),
      match_id: match, event_type: "ball_by_ball", over_number: num(entry.over),
      commentary_text: str(entry.text), event_timestamp: date(entry.time),
    })).filter((entry) => entry.commentary_text);
    if (rows.length) {
      const { error } = await requiredDb().from("match_commentary").upsert(rows, { onConflict: "provider,provider_id" });
      if (error) throw new Error(`Could not save commentary: ${error.message}`);
    }
    await saveRaw("commentary", item.external_id, raw);
    return rows.length ? "succeeded" : "skipped";
  }
  if (jobType === "ball_by_ball_import") {
    const raw = await fetchCricbuzz<Row>("/matches/ball-by-ball", { match: item.external_id });
    const deliveries = arr(raw.balls);
    if (!deliveries.length) return "skipped";
    const matchId = await ensureMatch(item.external_id);
    const scorecard = await fetchCricbuzz<Row>("/matches/scorecard", { match: item.external_id });
    const inningsIds = new Map<number, string>();
    for (const [index, innings] of arr(scorecard.innings).entries()) {
      const inningsRow = await upsert("match_innings", {
        provider: PROVIDER, provider_id: `${item.external_id}:${str(innings.innings_id || index + 1)}`,
        match_id: matchId, innings_number: num(innings.innings_id) || index + 1,
        total_runs: num(obj(innings.score).runs), wickets: num(obj(innings.score).wickets),
        overs: num(obj(innings.score).overs), balls: num(obj(innings.score).balls),
        extras: num(obj(innings.extras).total), run_rate: num(obj(innings.score).run_rate),
      }, "provider,provider_id");
      inningsIds.set(Number(innings.innings_id || index + 1), inningsRow.id);
    }
    const rows: Row[] = [];
    for (const ball of deliveries) {
      const inningsId = inningsIds.get(Number(ball.innings_id));
      if (!inningsId) continue;
      const overs = Number(ball.over);
      const legalBall = Number(ball.ball_number);
      if (!Number.isFinite(overs) || !Number.isFinite(legalBall)) continue;
      const overNumber = Math.floor(overs);
      const ballInOver = legalBall - overNumber * 6;
      if (ballInOver < 1 || ballInOver > 6) continue;
      const batterId = await ensurePlayer({ id: ball.batter_id, name: `Player ${str(ball.batter_id)}` });
      const bowlerId = await ensurePlayer({ id: ball.bowler_id, name: `Player ${str(ball.bowler_id)}` });
      const events = Array.isArray(ball.events) ? ball.events.map((event: unknown) => str(event).toLowerCase()) : [];
      rows.push({ provider: PROVIDER, provider_id: `${item.external_id}:${str(ball.innings_id)}:${legalBall}`,
        match_id: matchId, innings_id: inningsId, over_number: overNumber, ball_number: ballInOver,
        provider_ball_label: str(ball.label) || null, batter_id: batterId, bowler_id: bowlerId,
        batter_runs: null, extra_runs: null, total_runs: num(ball.runs) ?? 0,
        is_wicket: events.includes("wicket") || str(ball.label).toLowerCase() === "w",
        source_updated_at: date(ball.time),
      });
    }
    if (rows.length) {
      const { error } = await requiredDb().from("match_deliveries").upsert(rows, { onConflict: "provider,provider_id" });
      if (error) throw new Error(`Could not save ball-by-ball records: ${error.message}`);
    }
    await saveRaw("ball_by_ball", item.external_id, raw);
    return rows.length ? "succeeded" : "skipped";
  }
  if (jobType === "competition_import") {
    const seriesId = config.seriesId || (await resolveSeriesProviderId(config));
    if (!seriesId) throw new Error("A valid seriesId or competitionId is required.");
    const raw = await fetchCricbuzz<Row>("/series/details", { series: seriesId });
    if (!str(raw.id) || !str(raw.name)) throw new Error("Provider returned an invalid competition response.");
    await putSeries(raw); await saveRaw("competition", seriesId, raw);
    return "succeeded";
  }
  if (jobType === "team_discovery" || jobType === "competition_discovery" || jobType === "season_discovery") return "skipped";
  throw new Error(`No item processor exists for ${jobType}.`);
}

async function ensureMatch(providerId: string): Promise<string> {
  const { data: existing, error } = await requiredDb().from("matches").select("id").eq("provider", PROVIDER).eq("provider_id", providerId).maybeSingle();
  if (error) throw new Error(`Could not resolve match: ${error.message}`);
  if (existing?.id) return existing.id;
  const raw = await fetchCricbuzz<Row>("/matches/details", { match: providerId });
  const id = await putMatch(raw);
  if (!id) throw new Error("Could not create the match dependency.");
  return id;
}

async function ensurePlayer(providerPlayer: Row): Promise<string | null> {
  const id = str(providerPlayer.id);
  if (!id) return null;
  const { data, error } = await requiredDb().from("players").select("id,name").eq("provider", PROVIDER).eq("provider_id", id).maybeSingle();
  if (error) throw new Error(`Could not resolve player: ${error.message}`);
  if (data?.id) {
    if (data.name.startsWith("Player ") && str(providerPlayer.name) && !str(providerPlayer.name).startsWith("Player ")) await putPlayer(providerPlayer);
    return data.id;
  }
  return putPlayer(providerPlayer);
}

async function importScorecard(providerId: string) {
  const raw = await fetchCricbuzz<Row>("/matches/scorecard", { match: providerId });
  const matchRaw = obj(raw.match);
  const matchId = await ensureMatch(providerId);
  const innings = arr(raw.innings);
  if (!innings.length) throw new Error("Scorecard has no innings to import.");
  for (let index = 0; index < innings.length; index += 1) {
    const inning = innings[index]; const score = obj(inning.score); const extras = obj(inning.extras);
    const battingTeamId = await putTeam(obj(inning.batting_team));
    const bowlingTeamId = await putTeam(obj(inning.bowling_team));
    const inningsRow = await upsert("match_innings", {
      provider: PROVIDER, provider_id: `${providerId}:${str(inning.innings_id || index + 1)}`,
      match_id: matchId, innings_number: num(inning.innings_id) || index + 1,
      batting_team_id: battingTeamId, bowling_team_id: bowlingTeamId,
      total_runs: num(score.runs), wickets: num(score.wickets), overs: num(score.overs), balls: num(score.balls),
      extras: num(extras.total), run_rate: num(score.run_rate), innings_status: str(matchRaw.status_category) || null,
      updated_at: new Date().toISOString(),
    }, "provider,provider_id");
    const batterRows: Row[] = [];
    for (let position = 0; position < arr(inning.batting).length; position += 1) {
      const entry = arr(inning.batting)[position]; const player = obj(entry.player); const playerId = await ensurePlayer(player);
      if (!playerId) continue;
      const dismissal = obj(entry.dismissal);
      batterRows.push({ provider: PROVIDER, provider_id: `${providerId}:${index + 1}:bat:${str(player.id)}`, innings_id: inningsRow.id, player_id: playerId,
        batting_position: position + 1, runs: num(entry.runs), balls: num(entry.balls), fours: num(entry.fours), sixes: num(entry.sixes),
        strike_rate: num(entry.strike_rate), dismissal_type: str(dismissal.type) || null, dismissal_text: str(dismissal.text) || null,
        dismissed_by_player_id: await ensurePlayer({ id: dismissal.bowler_id, name: `Player ${str(dismissal.bowler_id)}` }), is_out: Boolean(dismissal.type), batting_status: dismissal.type ? "out" : "not_out" });
    }
    if (batterRows.length) {
      const { error } = await requiredDb().from("batting_scorecards").upsert(batterRows, { onConflict: "provider,provider_id" });
      if (error) throw new Error(`Could not save batting scorecard: ${error.message}`);
    }
    const bowlingRows: Row[] = [];
    for (const entry of arr(inning.bowling)) {
      const player = obj(entry.player); const playerId = await ensurePlayer(player); if (!playerId) continue;
      bowlingRows.push({ provider: PROVIDER, provider_id: `${providerId}:${index + 1}:bowl:${str(player.id)}`, innings_id: inningsRow.id, player_id: playerId,
        overs: num(entry.overs), balls: num(entry.balls), maidens: num(entry.maidens), runs_conceded: num(entry.runs), wickets: num(entry.wickets),
        wides: num(entry.wides), no_balls: num(entry.no_balls), economy: num(entry.economy) });
    }
    if (bowlingRows.length) {
      const { error } = await requiredDb().from("bowling_scorecards").upsert(bowlingRows, { onConflict: "provider,provider_id" });
      if (error) throw new Error(`Could not save bowling scorecard: ${error.message}`);
    }
    const battingEntries = arr(inning.batting);
    const bowlingEntries = arr(inning.bowling);
    const performanceRows: Row[] = [];
    for (const batting of battingEntries) {
      const player = obj(batting.player); const playerId = await ensurePlayer(player);
      if (!playerId) continue;
      const bowling = bowlingEntries.find((entry) => str(obj(entry.player).id) === str(player.id));
      performanceRows.push({
        player_id: playerId, match_id: matchId, batting_innings: num(inning.innings_id) || index + 1,
        team_id: battingTeamId, batting_runs: num(batting.runs), batting_balls: num(batting.balls),
        batting_fours: num(batting.fours), batting_sixes: num(batting.sixes), batting_strike_rate: num(batting.strike_rate),
        dismissal: str(obj(batting.dismissal).text) || null,
        bowling_overs: bowling ? num(bowling.overs) : null, bowling_maidens: bowling ? num(bowling.maidens) : null,
        bowling_runs: bowling ? num(bowling.runs) : null, bowling_wickets: bowling ? num(bowling.wickets) : null,
        bowling_economy: bowling ? num(bowling.economy) : null, source_updated_at: date(inning.updated_at), updated_at: new Date().toISOString(),
      });
    }
    for (const bowling of bowlingEntries) {
      const player = obj(bowling.player); const playerId = await ensurePlayer(player);
      if (!playerId || performanceRows.some((row) => row.player_id === playerId)) continue;
      performanceRows.push({ player_id: playerId, match_id: matchId, batting_innings: num(inning.innings_id) || index + 1,
        batting_runs: null, batting_balls: null, bowling_overs: num(bowling.overs), bowling_maidens: num(bowling.maidens),
        bowling_runs: num(bowling.runs), bowling_wickets: num(bowling.wickets), bowling_economy: num(bowling.economy),
        source_updated_at: date(inning.updated_at), updated_at: new Date().toISOString() });
    }
    if (performanceRows.length) {
      const { error } = await requiredDb().from("player_match_statistics").upsert(performanceRows, { onConflict: "player_id,match_id,batting_innings" });
      if (error) throw new Error(`Could not save player match performances: ${error.message}`);
    }
    const extrasRow = { innings_id: inningsRow.id, byes: num(extras.byes), leg_byes: num(extras.leg_byes), wides: num(extras.wides), no_balls: num(extras.no_balls), penalty: num(extras.penalty), total: num(extras.total) };
    const { error: extrasError } = await requiredDb().from("match_extras").upsert(extrasRow, { onConflict: "innings_id" });
    if (extrasError) throw new Error(`Could not save innings extras: ${extrasError.message}`);
    await saveRaw("scorecard_innings", `${providerId}:${index + 1}`, inning);
    const fow = await Promise.all(arr(inning.fall_of_wickets).map(async (entry) => ({
      provider: PROVIDER, provider_id: `${providerId}:${index + 1}:fow:${str(entry.wicket_number)}`,
      innings_id: inningsRow.id, wicket_number: num(entry.wicket_number), score: num(entry.score),
      player_id: await ensurePlayer(obj(entry.player)), overs: num(entry.over),
    }))).then((rows) => rows.filter((entry) => entry.wicket_number !== null));
    if (fow.length) {
      const { error } = await requiredDb().from("fall_of_wickets").upsert(fow, { onConflict: "provider,provider_id" });
      if (error) throw new Error(`Could not save fall of wickets: ${error.message}`);
    }
    const partnerships = arr(inning.partnerships).map(async (entry, partnershipIndex) => ({
      provider: PROVIDER, provider_id: `${providerId}:${index + 1}:partnership:${partnershipIndex + 1}`,
      innings_id: inningsRow.id, player1_id: await ensurePlayer(obj(entry.batter1)), player2_id: await ensurePlayer(obj(entry.batter2)),
      runs: num(entry.runs), balls: num(entry.balls), start_over: null, end_over: null,
    }));
    const partnershipRows = await Promise.all(partnerships);
    if (partnershipRows.length) {
      const { error } = await requiredDb().from("partnerships").upsert(partnershipRows, { onConflict: "provider,provider_id" });
      if (error) throw new Error(`Could not save partnerships: ${error.message}`);
    }
  }
  await saveRaw("scorecard", providerId, raw);
}

async function importMatchSquads(providerId: string) {
  const raw = await fetchCricbuzz<Row>("/matches/squads", { match: providerId });
  const matchId = await ensureMatch(providerId);
  const rows: Row[] = [];
  for (const team of [obj(raw.team1), obj(raw.team2)]) {
    const teamId = await putTeam(team);
    if (!teamId) continue;
    for (const [field, isPlayingXi] of [["playing_xi", true], ["bench", false]] as const) {
      for (const player of arr(team[field])) {
        const playerId = await ensurePlayer(player);
        if (!playerId) continue;
        rows.push({ provider: PROVIDER, provider_id: `${providerId}:${str(team.id)}:${str(player.id)}`,
          match_id: matchId, team_id: teamId, player_id: playerId, squad_role: str(player.role) || null,
          is_playing_xi: isPlayingXi, source_updated_at: new Date().toISOString() });
      }
    }
  }
  if (rows.length) {
    const { error } = await requiredDb().from("match_squads").upsert(rows, { onConflict: "match_id,team_id,player_id" });
    if (error) throw new Error(`Could not save match squads: ${error.message}`);
  }
  await saveRaw("match_squads", providerId, raw);
}

export async function setJobProgress(jobId: string, fields: Row) {
  const { error } = await requiredDb().from("import_jobs").update({ ...fields, updated_at: new Date().toISOString() }).eq("id", jobId);
  if (error) throw new Error(`Could not persist import progress: ${error.message}`);
}

export async function getRunnableItems(jobId: string, limit = 2): Promise<ImportItem[]> {
  const { data, error } = await requiredDb().from("import_job_items").select("id,entity_type,external_id,status,attempts,provider_endpoint").eq("job_id", jobId).eq("status", "pending").lt("attempts", 4).order("created_at").limit(Math.max(1, Math.min(limit, 10)));
  if (error) throw new Error(`Could not read import items: ${error.message}`);
  return (data || []) as ImportItem[];
}

export async function updateItem(item: ImportItem, fields: Row) {
  const { error } = await requiredDb().from("import_job_items").update({ ...fields, updated_at: new Date().toISOString() }).eq("id", item.id);
  if (error) throw new Error(`Could not update import item: ${error.message}`);
}

export async function getJobControl(jobId: string): Promise<{ status: string; locked_by: string | null }> {
  const { data, error } = await requiredDb().from("import_jobs").select("status,locked_by").eq("id", jobId).single();
  if (error) throw new Error(`Could not check import job: ${error.message}`);
  return data as { status: string; locked_by: string | null };
}

export async function finishJob(jobId: string, executionId: string) {
  const db = requiredDb();
  const { data: items, error: itemError } = await db.from("import_job_items").select("status").eq("job_id", jobId);
  if (itemError) throw itemError;
  const list = items || [];
  const successful = list.filter((item) => item.status === "succeeded").length;
  const failed = list.filter((item) => item.status === "failed").length;
  const skipped = list.filter((item) => item.status === "skipped").length;
  const processed = successful + failed + skipped;
  const status = failed ? "completed_with_errors" : "completed";
  const { error } = await db.from("import_jobs").update({ status, total_records: list.length, processed_records: processed, successful_records: successful, failed_records: failed, skipped_records: skipped, progress_percentage: list.length ? 100 : 100, completed_at: new Date().toISOString(), current_operation: status, current_record: null, current_record_id: null, current_endpoint: null, locked_by: null, lock_expires_at: null, error_summary: failed ? `${failed} item(s) failed.` : null, updated_at: new Date().toISOString() }).eq("id", jobId).eq("locked_by", executionId);
  if (error) throw new Error(`Could not finish import job: ${error.message}`);
}

export async function executeImportBatch(jobId: string, batchSize = 2): Promise<Row> {
  const db = requiredDb();
  const runId = `direct:${process.pid}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date().toISOString();
  const { data: before, error: beforeError } = await db.from("import_jobs").select("started_at").eq("id", jobId).maybeSingle();
  if (beforeError) throw new Error(`Could not read import job: ${beforeError.message}`);
  if (!before) throw new Error("Import job not found.");
  const { data: claimed, error: claimError } = await db.from("import_jobs").update({
    locked_by: runId, lock_expires_at: new Date(Date.now() + 180_000).toISOString(), heartbeat_at: now,
    status: "running", started_at: before.started_at || now, updated_at: now,
  }).eq("id", jobId).in("status", ["pending", "queued", "running"]).or(`locked_by.is.null,lock_expires_at.lt.${now}`).select("*").maybeSingle();
  if (claimError) throw new Error(`Could not claim import job: ${claimError.message}`);
  if (!claimed) throw new Error("This import job is already being processed or cannot be started.");

  try {
    const job = claimed as Row;
    const { error: recoveryError } = await db.from("import_job_items").update({ status: "pending", updated_at: new Date().toISOString() }).eq("job_id", jobId).eq("status", "running").lt("attempts", 4);
    if (recoveryError) throw new Error(`Could not recover interrupted import items: ${recoveryError.message}`);
    const { error: exhaustedError } = await db.from("import_job_items").update({ status: "failed", error_code: "ATTEMPTS_EXHAUSTED", error_detail: "The import request ended after the maximum retry count.", completed_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("job_id", jobId).eq("status", "running").gte("attempts", 4);
    if (exhaustedError) throw new Error(`Could not finalize exhausted import items: ${exhaustedError.message}`);
    const config = await jobConfig(jobId);
    let checkpoint = obj(job.checkpoint);
    if (!checkpoint.discoveryComplete) {
      await setJobProgress(jobId, { status: "discovering", current_operation: "discovering", current_record: null, current_record_id: null });
      await logImport(jobId, "info", "Discovering import records");
      await discoverJob(jobId, job.job_type, config);
      checkpoint = { discoveryComplete: true };
    }

    const items = await getRunnableItems(jobId, batchSize);
    for (const item of items) {
      const { error: itemStartError } = await db.from("import_job_items").update({ status: "running", attempts: item.attempts + 1, started_at: new Date().toISOString(), completed_at: null, error_code: null, error_detail: null, updated_at: new Date().toISOString() }).eq("id", item.id);
      if (itemStartError) throw new Error(`Could not start import item: ${itemStartError.message}`);
      await setJobProgress(jobId, { status: "running", current_record: `${item.entity_type} ${item.external_id}`, current_record_id: item.external_id, current_operation: job.job_type, current_endpoint: item.provider_endpoint || null, heartbeat_at: new Date().toISOString(), checkpoint: { ...checkpoint, discoveryComplete: true, lastStartedItem: item.external_id, lastStartedAt: new Date().toISOString() } });
      await logImport(jobId, "info", `Importing ${item.entity_type} ${item.external_id}`, { endpoint: item.provider_endpoint || null }, item.id);
      try {
        const result = await processImportItem({ jobId, jobType: job.job_type, config, executionId: runId, item });
        await updateItem(item, { status: result, completed_at: new Date().toISOString(), error_code: null, error_detail: null });
        await logImport(jobId, result === "skipped" ? "warn" : "info", `${item.entity_type} ${item.external_id} ${result}`, undefined, item.id);
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : String(cause);
        const code = cause && typeof cause === "object" && "code" in cause ? String((cause as { code: unknown }).code) : "IMPORT_ITEM_FAILED";
        await updateItem(item, { status: "failed", completed_at: new Date().toISOString(), error_code: code, error_detail: message.slice(0, 2_000) });
        await logImport(jobId, "error", `Failed ${item.entity_type} ${item.external_id}`, { code, message }, item.id);
      }
      const { data: statuses, error: statusError } = await db.from("import_job_items").select("status").eq("job_id", jobId);
      if (statusError) throw new Error(statusError.message);
      const list = statuses || [];
      const succeeded = list.filter((item) => item.status === "succeeded").length;
      const failed = list.filter((item) => item.status === "failed").length;
      const skipped = list.filter((item) => item.status === "skipped").length;
      const processed = succeeded + failed + skipped;
      await setJobProgress(jobId, { total_records: list.length, processed_records: processed, successful_records: succeeded, failed_records: failed, skipped_records: skipped, progress_percentage: list.length ? (processed / list.length) * 100 : 0, heartbeat_at: new Date().toISOString() });
    }

    const { data: allItems, error: allError } = await db.from("import_job_items").select("status").eq("job_id", jobId);
    if (allError) throw new Error(allError.message);
    const pending = (allItems || []).some((item) => item.status === "pending");
    if (!pending) {
      await finishJob(jobId, runId);
      await logImport(jobId, "info", "Import job finished");
    } else {
      const { error } = await db.from("import_jobs").update({ status: "running", current_operation: "waiting for next import batch", current_record: null, current_record_id: null, current_endpoint: null, locked_by: null, lock_expires_at: null, heartbeat_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", jobId).eq("locked_by", runId);
      if (error) throw new Error(`Could not checkpoint import batch: ${error.message}`);
    }
    const { data: finalJob, error: finalError } = await db.from("import_jobs").select("*").eq("id", jobId).single();
    if (finalError) throw new Error(finalError.message);
    return finalJob as Row;
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : String(cause);
    await db.from("import_jobs").update({ status: "failed", error_summary: message.slice(0, 2_000), completed_at: new Date().toISOString(), current_operation: "failed", locked_by: null, lock_expires_at: null, updated_at: new Date().toISOString() }).eq("id", jobId).eq("locked_by", runId);
    await logImport(jobId, "error", "Import batch failed", { message });
    throw cause;
  }
}

export async function jobConfig(jobId: string): Promise<ImportConfig> {
  const { data, error } = await requiredDb().from("import_jobs").select("metadata").eq("id", jobId).single();
  if (error) throw new Error(`Could not read import configuration: ${error.message}`);
  return obj(data?.metadata).config as ImportConfig || {};
}
