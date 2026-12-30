import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, CirclePlay, Clock3, FileText, RotateCcw, Workflow } from "lucide-react";
import { useAdminAuth } from "./AdminAuth";
import { adminFetch, formatAdminDate } from "./adminApi";

type JobType = "competition_discovery" | "season_discovery" | "team_discovery" | "competition_import" | "season_import" | "match_import" | "scorecard_import" | "player_import" | "team_import" | "squad_import" | "commentary_import" | "ball_by_ball_import" | "complete_season_import" | "complete_competition_import";
interface ImportJob { id: string; job_type: JobType; entity_type: string; status: string; total_records: number; processed_records: number; successful_records: number; failed_records: number; skipped_records: number; progress_percentage: number; current_record: string | null; current_operation: string | null; current_endpoint: string | null; started_at: string | null; heartbeat_at: string | null; completed_at: string | null; error_summary: string | null; created_at: string; locked_by: string | null; }
interface JobList { jobs: ImportJob[] }
interface ImportApiHealth { available: boolean; mode: string; batchSize: number }
interface ImportSearchResults { players: Array<{ id: string; name: string; role?: string | null }>; teams: Array<{ id: string; name: string; shortName?: string }>; series: Array<{ id: string; name: string }>; matches: Array<{ id: string; description?: string; team1: { name: string }; team2: { name: string }; seriesName?: string }> }
const labels: Record<JobType, string> = {
  competition_discovery: "Discover competitions", season_discovery: "Discover historical competitions by year", team_discovery: "Discover teams", competition_import: "Import competition",
  season_import: "Import season matches", match_import: "Import match details", scorecard_import: "Import scorecards",
  player_import: "Import player profiles", team_import: "Import team profiles", squad_import: "Import match squads", commentary_import: "Import commentary",
  ball_by_ball_import: "Import ball by ball", complete_season_import: "Complete season (matches + scorecards)",
  complete_competition_import: "Complete competition (matches + scorecards)",
};
const terminal = new Set(["completed", "completed_with_errors", "failed", "cancelled"]);

export function AdminImportPage() {
  const { session } = useAdminAuth();
  const token = session!.access_token;
  const queryClient = useQueryClient();
  const [jobType, setJobType] = useState<JobType>("competition_discovery");
  const [providerType, setProviderType] = useState("all");
  const [ids, setIds] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [seriesId, setSeriesId] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [includeScorecards, setIncludeScorecards] = useState(true);
  const [detailsJob, setDetailsJob] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const pumping = useRef(new Set<string>());
  const health = useQuery({ queryKey: ["admin", "import-api-health"], queryFn: () => adminFetch<ImportApiHealth>("/import/health", token), refetchInterval: 5000 });
  const jobs = useQuery({ queryKey: ["admin", "import-jobs"], queryFn: () => adminFetch<JobList>("/import/jobs?limit=50", token), refetchInterval: 3000 });
  const apiAvailable = Boolean(health.data?.available);
  const parsedIds = useMemo(() => ids.split(/[\s,;]+/).map((id) => id.trim()).filter(Boolean), [ids]);
  const pumpJob = useCallback(async (jobId: string) => {
    if (pumping.current.has(jobId)) return;
    pumping.current.add(jobId);
    try {
      while (true) {
        const result = await adminFetch<{ job: ImportJob; hasMore: boolean }>(`/import/jobs/${jobId}/run`, token, { method: "POST" });
        void queryClient.invalidateQueries({ queryKey: ["admin", "import-jobs"] });
        if (result.job.status !== "running") break;
      }
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Import batch failed.");
    } finally {
      pumping.current.delete(jobId);
      void queryClient.invalidateQueries({ queryKey: ["admin", "import-jobs"] });
    }
  }, [queryClient, token]);
  const providerSearch = useQuery({
    queryKey: ["admin", "import-provider-search", searchTerm.trim()],
    queryFn: async () => {
      const response = await fetch(`/api/search?q=${encodeURIComponent(searchTerm.trim())}`, { headers: { Accept: "application/json" } });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof body.error === "string" ? body.error : "Provider search failed.");
      return body as ImportSearchResults;
    },
    enabled: searchTerm.trim().length >= 2,
    staleTime: 30_000,
  });
  const searchable = ["competition_import", "season_import", "complete_season_import", "complete_competition_import", "match_import", "scorecard_import", "squad_import", "commentary_import", "ball_by_ball_import", "player_import", "team_import"].includes(jobType);
  const addId = (id: string) => setIds((value) => [...new Set([...value.split(/[\s,;]+/).filter(Boolean), id])].join(", "));

  const createJob = useMutation({
    mutationFn: () => {
      const config: Record<string, unknown> = {};
      if (["competition_discovery", "team_discovery"].includes(jobType)) config.providerType = providerType;
      if (jobType === "season_discovery") config.year = Number(year);
      if (["competition_import", "season_import", "complete_season_import", "complete_competition_import"].includes(jobType)) config.seriesId = seriesId.trim();
      if (["match_import", "scorecard_import", "squad_import", "commentary_import", "ball_by_ball_import"].includes(jobType)) config.matchIds = parsedIds;
      if (jobType === "player_import") config.playerIds = parsedIds;
      if (jobType === "team_import") config.teamIds = parsedIds;
      if (["complete_season_import", "complete_competition_import"].includes(jobType)) config.modules = includeScorecards ? ["matches", "scorecards"] : ["matches"];
      return adminFetch<{ job: ImportJob }>("/import/jobs", token, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jobType, config }) });
    },
    onSuccess: (result) => { setActionError(null); setIds(""); void queryClient.invalidateQueries({ queryKey: ["admin", "import-jobs"] }); if (result.job.status === "running") void pumpJob(result.job.id); },
    onError: (error) => setActionError(error instanceof Error ? error.message : "Could not queue import."),
  });
  const act = useMutation({
    mutationFn: ({ id, action }: { id: string; action: string }) => adminFetch<{ job: ImportJob; hasMore?: boolean }>(`/import/jobs/${id}/${action}`, token, { method: "POST" }),
    onSuccess: (result) => { setActionError(null); void queryClient.invalidateQueries({ queryKey: ["admin", "import-jobs"] }); if (result.job.status === "running") void pumpJob(result.job.id); },
    onError: (error) => setActionError(error instanceof Error ? error.message : "Import action failed."),
  });

  useEffect(() => {
    const resumable = jobs.data?.jobs.find((job) => job.status === "running" && !job.locked_by && !pumping.current.has(job.id));
    if (resumable) void pumpJob(resumable.id);
  }, [jobs.data, pumpJob]);

  return <div className="space-y-5">
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="font-semibold text-slate-900">Cricket data imports</h2><p className="mt-1 text-sm text-slate-500">Start verified provider imports in small backend batches.</p></div>
        <div className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ${apiAvailable ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}><span className={`size-2 rounded-full ${apiAvailable ? "bg-emerald-500" : "bg-rose-500"}`} />{apiAvailable ? "Import API ready" : health.isLoading ? "Checking import API…" : "Import API unavailable"}</div>
      </div>
      {!apiAvailable && <p role="status" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">The backend cannot currently reach the import database. Imports will be available when the API is healthy.</p>}
      <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <label className="text-xs font-medium text-slate-600">Import operation<select value={jobType} onChange={(event) => setJobType(event.target.value as JobType)} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800">{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        {["competition_discovery", "team_discovery"].includes(jobType) && <label className="text-xs font-medium text-slate-600">Provider category<select value={providerType} onChange={(event) => setProviderType(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800">{(jobType === "team_discovery" ? ["international", "league", "domestic", "women"] : ["all", "international", "league", "domestic", "women"]).map((value) => <option key={value}>{value}</option>)}</select></label>}
        {jobType === "season_discovery" && <label className="text-xs font-medium text-slate-600">Archive year<input value={year} onChange={(event) => setYear(event.target.value)} type="number" min="1900" max="2100" className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-800" /></label>}
        {["competition_import", "season_import", "complete_season_import", "complete_competition_import"].includes(jobType) && <label className="text-xs font-medium text-slate-600">Provider series ID<input value={seriesId} onChange={(event) => setSeriesId(event.target.value)} inputMode="numeric" placeholder="e.g. 7572" className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-800" /></label>}
        {["complete_season_import", "complete_competition_import"].includes(jobType) && <label className="mt-5 flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={includeScorecards} onChange={(event) => setIncludeScorecards(event.target.checked)} className="size-4 accent-sky-600" />Import scorecards</label>}
        {["match_import", "scorecard_import", "squad_import", "commentary_import", "ball_by_ball_import", "player_import", "team_import"].includes(jobType) && <label className="text-xs font-medium text-slate-600 md:col-span-2">Provider IDs<input value={ids} onChange={(event) => setIds(event.target.value)} placeholder="One or more IDs, separated by commas" className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-800" /></label>}
      </div>
      {searchable && <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <label className="text-xs font-medium text-slate-600">Search provider records<input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Search players, teams, competitions, or recent matches" className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800" /></label>
        {searchTerm.trim().length >= 2 && <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {jobType.includes("competition") || jobType.includes("season") ? (providerSearch.data?.series || []).map((record) => <SearchResult key={`series-${record.id}`} title={record.name} kind="Competition" id={record.id} onSelect={() => setSeriesId(record.id)} />) : null}
          {jobType === "player_import" ? (providerSearch.data?.players || []).map((record) => <SearchResult key={`player-${record.id}`} title={record.name} kind="Player" id={record.id} onSelect={() => addId(record.id)} />) : null}
          {jobType === "team_import" ? (providerSearch.data?.teams || []).map((record) => <SearchResult key={`team-${record.id}`} title={record.name} kind="Team" id={record.id} onSelect={() => addId(record.id)} />) : null}
          {["match_import", "scorecard_import", "squad_import", "commentary_import", "ball_by_ball_import"].includes(jobType) ? (providerSearch.data?.matches || []).map((record) => <SearchResult key={`match-${record.id}`} title={`${record.team1.name} vs ${record.team2.name}${record.description ? ` · ${record.description}` : ""}`} kind={record.seriesName || "Match"} id={record.id} onSelect={() => addId(record.id)} />) : null}
          {providerSearch.isFetching && <p className="text-xs text-slate-500">Searching provider data…</p>}
          {providerSearch.error && <p role="alert" className="text-xs text-rose-700">{providerSearch.error instanceof Error ? providerSearch.error.message : "Search failed."}</p>}
          {providerSearch.data && !providerSearch.isFetching && !providerSearch.data.series.length && !providerSearch.data.players.length && !providerSearch.data.teams.length && !providerSearch.data.matches.length && <p className="text-xs text-slate-500">No provider records found.</p>}
        </div>}
      </div>}
      <div className="mt-4 flex flex-wrap items-center gap-3"><button disabled={!apiAvailable || createJob.isPending} onClick={() => createJob.mutate()} className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0373B7] px-4 text-sm font-semibold text-white hover:bg-[#05659f] disabled:cursor-not-allowed disabled:opacity-50"><Workflow className="size-4" />{createJob.isPending ? "Importing first batch…" : "Start import"}</button><span className="text-xs text-slate-500">Requests process batches of {health.data?.batchSize || 1} records.</span><button onClick={() => { void queryClient.invalidateQueries({ queryKey: ["admin", "import-jobs"] }); void health.refetch(); }} className="h-10 rounded-lg border border-slate-200 px-3 text-sm text-slate-600">Refresh</button></div>
      {actionError && <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{actionError}</p>}
    </section>

    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4"><Activity className="size-4 text-sky-700" /><div><h2 className="font-semibold text-slate-900">Import jobs</h2><p className="mt-0.5 text-xs text-slate-500">State, counts, and checkpoints are read from Supabase.</p></div></div>
      {jobs.isLoading ? <p className="p-6 text-sm text-slate-500">Loading jobs…</p> : jobs.error ? <p className="p-6 text-sm text-rose-700">{jobs.error instanceof Error ? jobs.error.message : "Could not load import jobs."}</p> : jobs.data?.jobs.length ? <div className="divide-y divide-slate-100">{jobs.data.jobs.map((job) => <article key={job.id} className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold text-slate-900">{labels[job.job_type] || job.job_type}</h3><Status status={job.status} /></div><p className="mt-1 break-all text-xs text-slate-500">{job.id} · {formatAdminDate(job.created_at)}</p></div><div className="flex flex-wrap gap-2">{job.status === "running" && !job.locked_by && <ActionButton title="Process next batch" icon={<CirclePlay className="size-4" />} onClick={() => act.mutate({ id: job.id, action: "run" })} />}{["failed", "completed_with_errors"].includes(job.status) && <ActionButton title="Retry failed" icon={<RotateCcw className="size-4" />} onClick={() => act.mutate({ id: job.id, action: "retry" })} />}{terminal.has(job.status) && <ActionButton title="View details and logs" icon={<FileText className="size-4" />} onClick={() => setDetailsJob(detailsJob === job.id ? null : job.id)} />}</div></div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-sky-600 transition-[width]" style={{ width: `${Math.max(0, Math.min(100, Number(job.progress_percentage) || 0))}%` }} /></div>
        <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-500 sm:grid-cols-4"><span>Progress: {Number(job.progress_percentage || 0).toFixed(0)}%</span><span>Processed: {job.processed_records}/{job.total_records}</span><span>Saved: {job.successful_records} · Skipped: {job.skipped_records}</span><span>Failed: {job.failed_records}</span></div>
        {(job.current_operation || job.current_record || job.current_endpoint) && <p className="mt-2 break-all text-xs text-slate-600">{job.current_operation || "Working"}{job.current_record ? ` · ${job.current_record}` : ""}{job.current_endpoint ? ` · ${job.current_endpoint}` : ""}</p>}
        <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-400"><Clock3 className="size-3" />Started {formatAdminDate(job.started_at)}{job.heartbeat_at ? ` · Updated ${formatAdminDate(job.heartbeat_at)}` : ""}{job.completed_at ? ` · Finished ${formatAdminDate(job.completed_at)}` : ""}</p>
        {job.error_summary && <p className="mt-2 rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-700">{job.error_summary}</p>}
        {detailsJob === job.id && <JobDetails jobId={job.id} token={token} />}
      </article>)}</div> : <p className="p-8 text-center text-sm text-slate-500">No import jobs have been queued.</p>}
    </section>
  </div>;
}

function Status({ status }: { status: string }) { const color = status === "completed" ? "bg-emerald-50 text-emerald-700" : status === "running" ? "bg-sky-50 text-sky-700" : status === "failed" || status === "completed_with_errors" ? "bg-rose-50 text-rose-700" : status === "paused" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"; return <span className={`rounded-full px-2 py-1 text-[10px] font-semibold uppercase tracking-wide ${color}`}>{status.replaceAll("_", " ")}</span>; }
function SearchResult({ title, kind, id, onSelect }: { title: string; kind: string; id: string; onSelect: () => void }) { return <button type="button" onClick={onSelect} className="flex min-w-0 items-center justify-between gap-3 rounded-md border border-slate-200 bg-white px-3 py-2 text-left hover:border-sky-300"><span className="min-w-0"><span className="block truncate text-xs font-medium text-slate-800">{title}</span><span className="mt-0.5 block truncate text-[10px] text-slate-500">{kind} · ID {id}</span></span><span className="shrink-0 text-xs font-semibold text-sky-700">Select</span></button>; }
function ActionButton({ title, icon, onClick }: { title: string; icon: React.ReactNode; onClick: () => void }) { return <button title={title} aria-label={title} onClick={onClick} className="inline-flex size-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-sky-300 hover:text-sky-700">{icon}</button>; }
function JobDetails({ jobId, token }: { jobId: string; token: string }) { const details = useQuery({ queryKey: ["admin", "import-job", jobId], queryFn: () => adminFetch<{ items: Array<Record<string, unknown>> }>(`/import/jobs/${jobId}`, token) }); const logs = useQuery({ queryKey: ["admin", "import-job-logs", jobId], queryFn: () => adminFetch<{ logs: Array<Record<string, unknown>> }>(`/import/jobs/${jobId}/logs`, token) }); return <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 lg:grid-cols-2"><div><h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Records</h4>{details.isLoading ? <p className="mt-2 text-xs text-slate-400">Loading…</p> : <div className="mt-2 max-h-48 space-y-2 overflow-auto">{details.data?.items.map((item) => <div key={String(item.id)} className="rounded-md bg-slate-50 px-3 py-2 text-xs"><span className="font-medium text-slate-700">{String(item.entity_type)} {String(item.external_id)}</span><span className="ml-2 text-slate-500">{String(item.status)}</span>{item.error_detail ? <p className="mt-1 text-rose-700">{String(item.error_detail)}</p> : null}</div>)}</div>}</div><div><h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Worker logs</h4>{logs.isLoading ? <p className="mt-2 text-xs text-slate-400">Loading…</p> : <div className="mt-2 max-h-48 space-y-2 overflow-auto">{logs.data?.logs.map((log) => <div key={String(log.id)} className="rounded-md bg-slate-50 px-3 py-2 text-xs"><span className="text-slate-400">{formatAdminDate(log.created_at)}</span><span className="ml-2 font-medium text-slate-600">{String(log.level)}</span><p className="mt-1 text-slate-700">{String(log.message)}</p></div>)}</div>}</div></div>; }
