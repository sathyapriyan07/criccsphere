-- Durable worker state on the existing import tables.
alter table public.import_jobs
  drop constraint if exists import_jobs_status_check;
alter table public.import_jobs
  add constraint import_jobs_status_check check (status in (
    'pending', 'discovering', 'queued', 'running', 'paused',
    'completed', 'completed_with_errors', 'failed', 'cancelled'
  ));
alter table public.import_jobs
  add column if not exists current_operation text,
  add column if not exists current_endpoint text,
  add column if not exists current_record_id text,
  add column if not exists heartbeat_at timestamptz,
  add column if not exists locked_by text,
  add column if not exists lock_expires_at timestamptz,
  add column if not exists checkpoint jsonb not null default '{}'::jsonb;

create index if not exists import_jobs_worker_claim_idx
  on public.import_jobs(status, priority asc, created_at asc)
  where status in ('pending', 'queued', 'running');

create or replace function public.claim_next_import_job(p_worker_id text, p_lease_seconds integer default 90)
returns setof public.import_jobs
language plpgsql
security definer
set search_path = public
as $$
declare claimed_id uuid;
begin
  with candidate as (
    select id from public.import_jobs
    where status in ('pending', 'queued')
       or (status = 'running' and (lock_expires_at is null or lock_expires_at < now()))
    order by priority asc, created_at asc
    for update skip locked
    limit 1
  )
  update public.import_jobs j
     set status = 'running',
         locked_by = p_worker_id,
         lock_expires_at = now() + make_interval(secs => greatest(20, least(p_lease_seconds, 900))),
         heartbeat_at = now(),
         started_at = coalesce(started_at, now()),
         updated_at = now()
    from candidate c
   where j.id = c.id
  returning j.id into claimed_id;

  if claimed_id is not null then
    return query select * from public.import_jobs where id = claimed_id;
  end if;
end;
$$;

create or replace function public.heartbeat_import_job(p_job_id uuid, p_worker_id text, p_lease_seconds integer default 90)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.import_jobs
     set heartbeat_at = now(),
         lock_expires_at = now() + make_interval(secs => greatest(20, least(p_lease_seconds, 900))),
         updated_at = now()
   where id = p_job_id and locked_by = p_worker_id and status = 'running';
  return found;
end;
$$;

revoke all on function public.claim_next_import_job(text, integer) from public, anon, authenticated;
revoke all on function public.heartbeat_import_job(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.claim_next_import_job(text, integer) to service_role;
grant execute on function public.heartbeat_import_job(uuid, text, integer) to service_role;

create table if not exists public.import_worker_heartbeats (
  worker_id text primary key,
  current_job_id uuid references public.import_jobs(id) on delete set null,
  heartbeat_at timestamptz not null default now(),
  worker_version text,
  metadata jsonb not null default '{}'::jsonb
);
alter table public.import_worker_heartbeats enable row level security;
grant all privileges on table public.import_worker_heartbeats to service_role;
