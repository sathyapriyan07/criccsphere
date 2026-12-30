import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { getSupabaseAdminClient } from "../database/supabase.js";
import { requireAdmin } from "../auth/admin.js";
import { getEndpointDiagnosticsReport } from "../endpointRegistry.js";

const router = Router();
const jobTypes = [
  "competition_discovery", "season_discovery", "team_discovery", "competition_import", "season_import", "match_import",
  "scorecard_import", "player_import", "team_import", "squad_import", "commentary_import", "ball_by_ball_import",
  "complete_season_import", "complete_competition_import",
] as const;
const idList = z.array(z.union([z.string(), z.number()]).transform(String).pipe(z.string().regex(/^\d{1,12}$/))).max(1000).optional();
const configSchema = z.object({
  providerType: z.enum(["all", "international", "league", "domestic", "women"]).optional(),
  competitionId: z.string().uuid().optional(),
  seasonId: z.string().uuid().optional(),
  seriesId: z.union([z.string(), z.number()]).transform(String).pipe(z.string().regex(/^\d{1,12}$/)).optional(),
  matchIds: idList, playerIds: idList, teamIds: idList,
  modules: z.array(z.enum(["matches", "scorecards", "players", "teams", "squads", "commentary", "deliveries", "statistics"])).max(8).optional(),
  historical: z.boolean().optional(), year: z.number().int().min(1900).max(2100).optional(),
}).strict();
const createSchema = z.object({ jobType: z.enum(jobTypes), config: configSchema.default({}), priority: z.number().int().min(1).max(10).default(5) }).strict();

function dbOr503(res: Response) {
  const db = getSupabaseAdminClient();
  if (!db) res.status(503).json({ error: "Import worker database access is not configured." });
  return db;
}

router.use(requireAdmin);

router.get("/worker/health", async (_req, res) => {
  const db = dbOr503(res); if (!db) return;
  const { data, error } = await db.from("import_worker_heartbeats").select("worker_id,current_job_id,heartbeat_at,worker_version").order("heartbeat_at", { ascending: false }).limit(20);
  if (error) return res.status(503).json({ error: "Worker health is unavailable. Apply the import worker migration and start the worker process." });
  const now = Date.now();
  const workers = (data || []).map((worker) => ({ ...worker, healthy: now - new Date(worker.heartbeat_at).getTime() < 60_000 }));
  return res.json({ available: workers.some((worker) => worker.healthy), workers, checkedAt: new Date().toISOString() });
});

router.get("/provider-capabilities", (_req, res) => {
  const report = getEndpointDiagnosticsReport();
  res.json(report);
});

router.post("/jobs", async (req, res) => {
  const db = dbOr503(res); if (!db) return;
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid import configuration.", issues: parsed.error.issues });
  const { jobType, config, priority } = parsed.data;
  const configError = validateConfig(jobType, config);
  if (configError) return res.status(400).json({ error: configError });
  const { data: workerRows, error: heartbeatError } = await db.from("import_worker_heartbeats").select("heartbeat_at").gte("heartbeat_at", new Date(Date.now() - 60_000).toISOString()).limit(1);
  if (heartbeatError || !workerRows?.length) return res.status(503).json({ error: "The import worker is offline. Start the worker process before queueing imports." });
  const { data, error } = await db.from("import_jobs").insert({
    job_type: jobType, entity_type: entityFor(jobType), competition_id: config.competitionId || null,
    season_id: config.seasonId || null, status: "queued", priority,
    metadata: { config, selectedModules: config.modules || [], requestedBy: res.locals.adminUser?.id },
    created_by: res.locals.adminUser?.id || null,
  }).select("*").single();
  if (error) return res.status(503).json({ error: `Could not create import job: ${error.message}` });
  res.status(202).json({ job: data, queued: true });
});

router.get("/jobs", async (req, res) => {
  const db = dbOr503(res); if (!db) return;
  const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 50));
  const { data, error } = await db.from("import_jobs").select("*").order("created_at", { ascending: false }).limit(limit);
  if (error) return res.status(503).json({ error: "Could not load import jobs." });
  res.json({ jobs: data || [] });
});

router.get("/jobs/:id", async (req, res) => {
  const db = dbOr503(res); if (!db) return;
  const { data, error } = await db.from("import_jobs").select("*").eq("id", req.params.id).maybeSingle();
  if (error) return res.status(503).json({ error: "Could not load import job." });
  if (!data) return res.status(404).json({ error: "Import job not found." });
  const { data: items, error: itemsError } = await db.from("import_job_items").select("*", { count: "exact" }).eq("job_id", data.id).order("created_at").limit(500);
  if (itemsError) return res.status(503).json({ error: "Could not load import items." });
  res.json({ job: data, items: items || [] });
});

router.get("/jobs/:id/logs", async (req, res) => {
  const db = dbOr503(res); if (!db) return;
  const limit = Math.max(1, Math.min(500, Number(req.query.limit) || 100));
  const { data, error } = await db.from("import_job_logs").select("*").eq("job_id", req.params.id).order("created_at", { ascending: false }).limit(limit);
  if (error) return res.status(503).json({ error: "Could not load import logs." });
  res.json({ logs: data || [] });
});

router.post("/jobs/:id/start", async (req, res) => {
  const db = dbOr503(res); if (!db) return;
  const { data, error } = await db.from("import_jobs").update({ status: "queued", locked_by: null, lock_expires_at: null, completed_at: null, updated_at: new Date().toISOString() }).eq("id", req.params.id).in("status", ["pending", "failed"]).select("id,status").maybeSingle();
  if (error) return res.status(503).json({ error: "Could not start import job." });
  if (!data) return res.status(409).json({ error: "Only pending or failed jobs can be started." });
  res.json({ job: data });
});

router.post("/jobs/:id/pause", async (req, res) => updateState(req, res, "running", "paused"));
router.post("/jobs/:id/resume", async (req, res) => updateState(req, res, "paused", "queued"));
router.post("/jobs/:id/cancel", async (req, res) => {
  const db = dbOr503(res); if (!db) return;
  const { data, error } = await db.from("import_jobs").update({ status: "cancelled", completed_at: new Date().toISOString(), current_operation: "cancelled", locked_by: null, lock_expires_at: null, updated_at: new Date().toISOString() }).eq("id", req.params.id).in("status", ["pending", "queued", "discovering", "running", "paused"]).select("id,status").maybeSingle();
  if (error) return res.status(503).json({ error: "Could not cancel import job." });
  if (!data) return res.status(409).json({ error: "This import job can no longer be cancelled." });
  res.json({ job: data });
});

router.post("/jobs/:id/retry", async (req, res) => {
  const db = dbOr503(res); if (!db) return;
  const { data: failed, error: readError } = await db.from("import_job_items").select("id,error_code").eq("job_id", req.params.id).eq("status", "failed");
  if (readError) return res.status(503).json({ error: "Could not inspect failed import items." });
  const retryable = (failed || []).filter((item) => !["UPSTREAM_NOT_FOUND", "ENDPOINT_UNSUPPORTED"].includes(String(item.error_code)));
  if (!retryable.length) return res.status(409).json({ error: "There are no retryable failed records." });
  const { error: updateItemsError } = await db.from("import_job_items").update({ status: "pending", attempts: 0, completed_at: null, error_code: null, error_detail: null, updated_at: new Date().toISOString() }).in("id", retryable.map((item) => item.id));
  if (updateItemsError) return res.status(503).json({ error: "Could not reset failed records for retry." });
  const { data, error } = await db.from("import_jobs").update({ status: "queued", total_records: retryable.length, processed_records: 0, successful_records: 0, failed_records: 0, skipped_records: 0, progress_percentage: 0, completed_at: null, error_summary: null, locked_by: null, lock_expires_at: null, current_operation: "retry queued", updated_at: new Date().toISOString() }).eq("id", req.params.id).select("id,status").single();
  if (error) return res.status(503).json({ error: "Could not queue import retry." });
  res.json({ job: data, retryItems: retryable.length });
});

async function updateState(req: Request, res: Response, from: string, to: string) {
  const db = dbOr503(res); if (!db) return;
  const { data, error } = await db.from("import_jobs").update({ status: to, locked_by: null, lock_expires_at: null, current_operation: to, updated_at: new Date().toISOString() }).eq("id", req.params.id).eq("status", from).select("id,status").maybeSingle();
  if (error) return res.status(503).json({ error: `Could not ${to} import job.` });
  if (!data) return res.status(409).json({ error: `Only ${from} import jobs can be ${to}.` });
  res.json({ job: data });
}

function entityFor(jobType: typeof jobTypes[number]) {
  if (jobType === "season_discovery") return "competition";
  if (jobType.includes("competition")) return "competition";
  if (jobType.includes("season")) return "match";
  if (jobType.includes("scorecard")) return "scorecard";
  if (jobType.includes("player")) return "player";
  if (jobType.includes("team")) return "team";
  if (jobType.includes("commentary")) return "commentary";
  if (jobType.includes("ball_by_ball")) return "delivery";
  return "match";
}

function validateConfig(jobType: typeof jobTypes[number], config: z.infer<typeof configSchema>): string | null {
  if (["season_import", "complete_season_import", "complete_competition_import", "competition_import"].includes(jobType) && !config.competitionId && !config.seasonId && !config.seriesId) return "A competitionId, seasonId, or provider seriesId is required.";
  if (["match_import", "scorecard_import", "squad_import", "commentary_import", "ball_by_ball_import"].includes(jobType) && !config.matchIds?.length) return "At least one provider match ID is required.";
  if (jobType === "player_import" && !config.playerIds?.length) return "At least one provider player ID is required.";
  if (jobType === "team_import" && !config.teamIds?.length) return "At least one provider team ID is required.";
  if (["complete_season_import", "complete_competition_import"].includes(jobType) && config.modules?.some((module) => !["matches", "scorecards"].includes(module))) return "Complete imports currently support matches and scorecards only.";
  if (jobType === "season_discovery" && !config.year) return "A year is required for historical season discovery.";
  return null;
}

export default router;
