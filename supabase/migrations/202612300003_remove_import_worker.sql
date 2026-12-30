-- The import flow now executes bounded batches from authenticated admin requests.
-- Keep the per-job lock columns for concurrent request protection, but remove
-- the standalone worker heartbeat and global queue claim RPCs.
drop function if exists public.claim_next_import_job(text, integer);
drop function if exists public.heartbeat_import_job(uuid, text, integer);
drop table if exists public.import_worker_heartbeats;
