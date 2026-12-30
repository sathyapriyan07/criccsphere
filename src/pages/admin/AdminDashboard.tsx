import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  CircleHelp,
  Database,
  Layers3,
  Radio,
  RefreshCw,
  UsersRound,
} from "lucide-react";
import { useAdminAuth } from "./AdminAuth";
import { adminFetch, formatAdminDate } from "./adminApi";

interface Overview {
  metrics: {
    competitions: number;
    seasons: number;
    matches: number;
    liveMatches: number;
    completedMatches: number;
    upcomingMatches: number;
    players: number;
    teams: number;
    venues: number;
    scorecards: number;
    deliveries: number;
    playerMatchRows: number;
  };
  failedImports: number;
  recentImports: Array<Record<string, unknown>>;
  providerHealth: Array<Record<string, unknown>>;
  database: { status: string; checkedAt: string };
  lastSuccessfulSync: string | null;
  coverage: Record<string, number>;
}

const metricCards = [
  ["Competitions", "competitions", Layers3],
  ["Seasons", "seasons", Layers3],
  ["Matches", "matches", Activity],
  ["Live matches", "liveMatches", Activity],
  ["Completed matches", "completedMatches", CheckCircle2],
  ["Upcoming matches", "upcomingMatches", CalendarDays],
  ["Players", "players", UsersRound],
  ["Teams", "teams", UsersRound],
  ["Venues", "venues", Database],
  ["Scorecards", "scorecards", Database],
  ["Deliveries", "deliveries", Activity],
  ["Player match records", "playerMatchRows", UsersRound],
] as const;

function number(value: unknown) {
  return typeof value === "number" ? new Intl.NumberFormat().format(value) : "—";
}

export function AdminDashboard() {
  const { session } = useAdminAuth();
  const query = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: () => adminFetch<Overview>("/overview", session!.access_token),
    enabled: Boolean(session),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  if (query.isLoading) return <section className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Loading database overview…</section>;
  if (query.error || !query.data) {
    return (
      <section className="rounded-xl border border-rose-200 bg-white p-6">
        <h2 className="font-semibold text-slate-900">Dashboard data is unavailable</h2>
        <p className="mt-2 text-sm text-slate-600">{query.error instanceof Error ? query.error.message : "Could not load database metrics."}</p>
        <button onClick={() => void query.refetch()} className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><RefreshCw className="size-4" />Retry</button>
      </section>
    );
  }

  const data = query.data;
  return (
    <div className="space-y-6">
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {metricCards.map(([label, key, Icon]) => (
          <article key={key} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-slate-500">{label}</p>
              <Icon className="size-4 text-slate-400" />
            </div>
            <p className="mt-3 text-2xl font-semibold tabular-nums text-slate-950">{number(data.metrics[key])}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <article className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div><h2 className="font-semibold text-slate-900">Recent import jobs</h2><p className="mt-1 text-xs text-slate-500">Latest jobs recorded in Supabase</p></div>
            <span className="text-xs text-slate-500">{data.failedImports} with errors</span>
          </div>
          {data.recentImports.length ? (
            <div className="divide-y divide-slate-100">
              {data.recentImports.map((job) => (
                <div key={String(job.id)} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0"><p className="truncate text-sm font-medium text-slate-800">{String(job.job_type || job.entity_type || "Import job")}</p><p className="mt-1 text-xs text-slate-500">{formatAdminDate(job.created_at)}</p></div>
                  <span className={`rounded-md px-2 py-1 text-xs font-medium ${job.status === "completed" ? "bg-emerald-50 text-emerald-700" : job.status === "failed" || job.status === "completed_with_errors" ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600"}`}>{String(job.status || "unknown")}</span>
                </div>
              ))}
            </div>
          ) : <p className="px-5 py-8 text-sm text-slate-500">No import jobs have been recorded yet.</p>}
        </article>

        <article className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">System health</h2><p className="mt-1 text-xs text-slate-500">Current database and provider signals</p></div>
          <div className="space-y-4 p-5">
            <HealthRow icon={Database} title="Supabase database" value={data.database.status} positive={data.database.status === "operational"} />
            <HealthRow icon={Radio} title="Provider checks" value={data.providerHealth.length ? `${data.providerHealth.length} recent checks` : "No checks recorded"} positive={data.providerHealth.length > 0 && data.providerHealth.every((item) => item.status === "operational")} />
            <HealthRow icon={CheckCircle2} title="Last successful sync" value={data.lastSuccessfulSync ? formatAdminDate(data.lastSuccessfulSync) : "No sync recorded"} positive={Boolean(data.lastSuccessfulSync)} />
            <HealthRow icon={AlertTriangle} title="Live / upcoming" value={`${number(data.metrics.liveMatches)} live · ${number(data.metrics.upcomingMatches)} upcoming`} positive />
            <HealthRow icon={CircleHelp} title="Historical data" value={`${number(data.coverage.seasons)} seasons · ${number(data.coverage.matches)} matches`} positive={data.coverage.seasons > 0 || data.coverage.matches > 0} />
          </div>
        </article>
      </section>
    </div>
  );
}

function HealthRow({ icon: Icon, title, value, positive }: { icon: typeof Database; title: string; value: string; positive: boolean }) {
  return <div className="flex items-start gap-3"><Icon className={`mt-0.5 size-4 ${positive ? "text-emerald-600" : "text-amber-600"}`} /><div className="min-w-0"><p className="text-sm font-medium text-slate-800">{title}</p><p className="mt-1 text-xs text-slate-500">{value}</p></div></div>;
}
