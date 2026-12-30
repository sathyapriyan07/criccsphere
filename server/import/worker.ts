import "dotenv/config";
import os from "node:os";
import { getSupabaseAdminClient } from "../database/supabase.js";
import {
  discoverJob,
  finishJob,
  getJobControl,
  getRunnableItems,
  jobConfig,
  logImport,
  processImportItem,
  setJobProgress,
  updateItem,
} from "./engine.js";
import type { ClaimedImportJob, ImportItem } from "./types.js";

function requiredWorkerDb() {
  const client = getSupabaseAdminClient();
  if (!client) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required to run the import worker.");
  return client;
}
const db = requiredWorkerDb();

const workerId = `${os.hostname()}:${process.pid}`;
const pollMs = Math.max(1_000, Number(process.env.IMPORT_WORKER_POLL_MS) || 3_000);
const leaseSeconds = Math.max(60, Number(process.env.IMPORT_WORKER_LEASE_SECONDS) || 120);
let stopping = false;
let currentJobId: string | null = null;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function pulseWorker() {
  const { error } = await db.from("import_worker_heartbeats").upsert({
    worker_id: workerId,
    current_job_id: currentJobId,
    heartbeat_at: new Date().toISOString(),
    worker_version: "1",
    metadata: { pid: process.pid, hostname: os.hostname() },
  }, { onConflict: "worker_id" });
  if (error) throw new Error(`Could not persist worker heartbeat: ${error.message}`);
}

async function persistCounts(jobId: string) {
  const { data, error } = await db.from("import_job_items").select("status").eq("job_id", jobId);
  if (error) throw new Error(error.message);
  const items = data || [];
  const successful = items.filter((item) => item.status === "succeeded").length;
  const failed = items.filter((item) => item.status === "failed").length;
  const skipped = items.filter((item) => item.status === "skipped").length;
  const processed = successful + failed + skipped;
  await setJobProgress(jobId, {
    total_records: items.length,
    processed_records: processed,
    successful_records: successful,
    failed_records: failed,
    skipped_records: skipped,
    progress_percentage: items.length ? Math.min(100, (processed / items.length) * 100) : 0,
    heartbeat_at: new Date().toISOString(),
  });
}

async function handleItem(job: ClaimedImportJob, item: ImportItem, config: Awaited<ReturnType<typeof jobConfig>>) {
  const endpoint = item.provider_endpoint || "";
  const { error: startError } = await db.from("import_job_items").update({ status: "running", attempts: item.attempts + 1, started_at: new Date().toISOString(), completed_at: null, error_code: null, error_detail: null, updated_at: new Date().toISOString() }).eq("id", item.id);
  if (startError) throw new Error(startError.message);
  await setJobProgress(job.id, {
    current_record: `${item.entity_type} ${item.external_id}`,
    current_record_id: item.external_id,
    current_operation: job.job_type,
    current_endpoint: endpoint,
    heartbeat_at: new Date().toISOString(),
    checkpoint: { lastStartedItem: item.external_id, lastStartedAt: new Date().toISOString() },
  });
  await logImport(job.id, "info", `Importing ${item.entity_type} ${item.external_id}`, { endpoint }, item.id);
  try {
    const result = await processImportItem({ jobId: job.id, jobType: job.job_type, config, workerId, item });
    await updateItem(item, { status: result, completed_at: new Date().toISOString(), error_code: null, error_detail: null });
    await logImport(job.id, result === "skipped" ? "warn" : "info", `${item.entity_type} ${item.external_id} ${result}`, undefined, item.id);
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : String(cause);
    const code = cause && typeof cause === "object" && "code" in cause ? String((cause as { code: unknown }).code) : "IMPORT_ITEM_FAILED";
    await updateItem(item, { status: "failed", completed_at: new Date().toISOString(), error_code: code, error_detail: message.slice(0, 2_000) });
    await logImport(job.id, "error", `Failed ${item.entity_type} ${item.external_id}`, { code, message }, item.id);
  }
  await persistCounts(job.id);
  const heartbeat = await db.rpc("heartbeat_import_job", { p_job_id: job.id, p_worker_id: workerId, p_lease_seconds: leaseSeconds });
  if (heartbeat.error) throw new Error(`Import worker lease heartbeat failed: ${heartbeat.error.message}`);
}

async function executeJob(job: ClaimedImportJob) {
  currentJobId = job.id;
  await logImport(job.id, "info", `Worker ${workerId} claimed job`);
  try {
    const { error: resetError } = await db.from("import_job_items").update({ status: "pending", updated_at: new Date().toISOString() }).eq("job_id", job.id).eq("status", "running");
    if (resetError) throw new Error(`Could not recover interrupted item: ${resetError.message}`);
    const config = await jobConfig(job.id);
    const state = await db.from("import_jobs").select("checkpoint").eq("id", job.id).single();
    if (state.error) throw new Error(state.error.message);
    if (!(state.data?.checkpoint as Record<string, unknown> | null)?.discoveryComplete) {
      await setJobProgress(job.id, { status: "discovering", current_operation: "discovering", current_endpoint: null });
      await logImport(job.id, "info", "Discovering records for import job");
      await discoverJob(job.id, job.job_type, config);
    }

    const items = await getRunnableItems(job.id);
    for (const item of items) {
      if (stopping) break;
      const control = await getJobControl(job.id);
      if (control.status === "paused" || control.status === "cancelled") return;
      if (control.locked_by !== workerId) return;
      await handleItem(job, item, config);
    }
    if (stopping) return;
    const control = await getJobControl(job.id);
    if (control.status === "paused" || control.status === "cancelled" || control.locked_by !== workerId) return;
    await finishJob(job.id, workerId);
    await logImport(job.id, "info", "Import job finished");
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : String(cause);
    await logImport(job.id, "error", "Import job failed", { message });
    await db.from("import_jobs").update({ status: "failed", error_summary: message.slice(0, 2_000), completed_at: new Date().toISOString(), current_operation: "failed", locked_by: null, lock_expires_at: null, updated_at: new Date().toISOString() }).eq("id", job.id).eq("locked_by", workerId);
  } finally {
    currentJobId = null;
  }
}

async function claimJob(): Promise<ClaimedImportJob | null> {
  const { data, error } = await db.rpc("claim_next_import_job", { p_worker_id: workerId, p_lease_seconds: leaseSeconds });
  if (error) {
    if (error.code === "PGRST202" || error.code === "42883") throw new Error("Worker SQL migration is not applied: claim_next_import_job is missing.");
    throw new Error(`Could not claim an import job: ${error.message}`);
  }
  const row = Array.isArray(data) ? data[0] : data;
  return (row || null) as ClaimedImportJob | null;
}

async function run() {
  console.log(JSON.stringify({ scope: "import-worker", event: "started", workerId, pollMs, leaseSeconds }));
  await pulseWorker();
  while (!stopping) {
    try {
      const job = await claimJob();
      if (job) await executeJob(job);
      else await wait(pollMs);
      await pulseWorker();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      console.error(JSON.stringify({ scope: "import-worker", event: "worker-error", workerId, message }));
      await wait(Math.min(30_000, pollMs * 3));
    }
  }
  console.log(JSON.stringify({ scope: "import-worker", event: "stopped", workerId, currentJobId }));
}

function stop(signal: string) {
  console.log(JSON.stringify({ scope: "import-worker", event: "shutdown-requested", signal, currentJobId }));
  stopping = true;
}
process.on("SIGINT", () => stop("SIGINT"));
process.on("SIGTERM", () => stop("SIGTERM"));

void run();
