import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useAdminAuth } from "./AdminAuth";
import { adminFetch, formatAdminDate, formatAdminValue } from "./adminApi";

interface ResourceResult {
  rows: Array<Record<string, unknown>>;
  total: number;
  page: number;
  pageSize: number;
}

const preferredColumns: Record<string, string[]> = {
  competitions: ["name", "short_name", "competition_type", "format", "is_published", "provider_id"],
  seasons: ["season_name", "season_year", "status", "total_matches", "is_published", "provider_id"],
  matches: ["match_name", "match_format", "match_status", "start_time", "is_published", "provider_id"],
  players: ["name", "full_name", "playing_role", "is_published", "provider_id"],
  teams: ["name", "short_name", "team_type", "is_published", "provider_id"],
  venues: ["name", "city", "timezone", "is_published", "provider_id"],
  statistics: ["format", "matches", "innings", "runs", "wickets", "updated_at"],
  rankings: ["category", "format", "position", "rating", "ranking_date", "provider_id"],
  records: ["category", "record_type", "format", "record_value", "record_date", "provider_id"],
  "api-health": ["provider", "endpoint", "status", "http_status", "duration_ms", "checked_at"],
  media: ["provider", "entity_type", "external_id", "processing_status", "retrieved_at"],
  imports: ["job_type", "entity_type", "status", "progress_percentage", "created_at", "completed_at"],
};

export function AdminResourcePage({ resource, title, description }: { resource: string; title: string; description: string }) {
  const { session } = useAdminAuth();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const query = useQuery({
    queryKey: ["admin", "resource", resource, search],
    queryFn: () => adminFetch<ResourceResult>(`/resources/${resource}?page=1&pageSize=50&q=${encodeURIComponent(search)}`, session!.access_token),
    enabled: Boolean(session),
    staleTime: 30_000,
  });
  const columns = useMemo(() => {
    const rows = query.data?.rows || [];
    const available = new Set(rows.flatMap((row) => Object.keys(row)));
    return (preferredColumns[resource] || []).filter((column) => available.has(column));
  }, [query.data?.rows, resource]);

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-col gap-4 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div><h2 className="font-semibold text-slate-900">{title}</h2><p className="mt-1 text-xs text-slate-500">{description}</p></div>
        <form onSubmit={(event) => { event.preventDefault(); setSearch(searchInput.trim()); }} className="flex gap-2">
          <label className="relative block min-w-0 flex-1 sm:w-64">
            <span className="sr-only">Search {title.toLowerCase()}</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder={`Search ${title.toLowerCase()}`} className="h-10 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15" />
          </label>
          <button className="h-10 rounded-lg bg-[#0B2545] px-3 text-sm font-medium text-white hover:bg-[#133B6B]">Search</button>
        </form>
      </div>
      {query.isLoading ? <p className="p-6 text-sm text-slate-500">Loading records…</p> : query.error ? <p role="alert" className="p-6 text-sm text-rose-700">{query.error instanceof Error ? query.error.message : "Could not load records."}</p> : query.data?.rows.length ? (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                <tr>{columns.map((column) => <th key={column} className="px-4 py-3 first:pl-5">{column.replaceAll("_", " ")}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {query.data.rows.map((row, index) => (
                  <tr key={String(row.id || row.user_id || `${resource}-${index}`)} className="hover:bg-slate-50/70">
                    {columns.map((column) => <td key={column} className="max-w-64 truncate px-4 py-3 text-slate-700 first:pl-5" title={formatAdminValue(row[column])}>{formatAdminValue(row[column])}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">Showing {query.data.rows.length} of {new Intl.NumberFormat().format(query.data.total)} records</div>
        </>
      ) : <div className="px-5 py-12 text-center"><p className="text-sm font-medium text-slate-700">No {title.toLowerCase()} found</p><p className="mt-1 text-xs text-slate-500">The database currently has no matching records.</p></div>}
    </section>
  );
}

export function AdminApiHealthPage() {
  return <AdminResourcePage resource="api-health" title="Provider health" description="Recent endpoint checks stored in the database" />;
}

export function AdminDatabaseHealthPage() {
  const { session } = useAdminAuth();
  const query = useQuery({
    queryKey: ["admin", "database-health"],
    queryFn: () => adminFetch<{ status: string; databaseConfigured: boolean; checkedAt?: string }>("/health", session!.access_token),
    enabled: Boolean(session),
    refetchInterval: 30_000,
  });
  return (
    <section className="max-w-2xl rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold text-slate-900">Supabase connection</h2>
      {query.isLoading ? <p className="mt-3 text-sm text-slate-500">Checking database…</p> : query.error ? <p className="mt-3 text-sm text-rose-700">{query.error instanceof Error ? query.error.message : "Database check failed."}</p> : <><p className={`mt-3 text-sm font-medium ${query.data?.status === "operational" ? "text-emerald-700" : "text-amber-700"}`}>{query.data?.status === "operational" ? "Operational" : "Degraded or not configured"}</p><p className="mt-2 text-xs text-slate-500">Checked {formatAdminDate(query.data?.checkedAt)}</p></>}
    </section>
  );
}

export function AdminSettingsPage() {
  const { session, admin } = useAdminAuth();
  const query = useQuery({
    queryKey: ["admin", "administrators"],
    queryFn: () => adminFetch<Array<Record<string, unknown>>>("/administrators", session!.access_token),
    enabled: Boolean(session),
    staleTime: 60_000,
  });
  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-slate-900">Signed-in administrator</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <Setting label="Name" value={admin?.name} /><Setting label="Email" value={admin?.email} /><Setting label="Role" value={admin?.role} /><Setting label="User ID" value={admin?.id} /><Setting label="Created" value={formatAdminDate(admin?.createdAt)} /><Setting label="Last sign in" value={formatAdminDate(admin?.lastSignInAt)} />
        </dl>
      </section>
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">Administrator accounts</h2><p className="mt-1 text-xs text-slate-500">Role assignments from admin_users and account details from Supabase Auth</p></div>
        {query.isLoading ? <p className="p-5 text-sm text-slate-500">Loading administrator accounts…</p> : query.error ? <p className="p-5 text-sm text-rose-700">{query.error instanceof Error ? query.error.message : "Could not load administrator accounts."}</p> : query.data?.length ? <div className="divide-y divide-slate-100">{query.data.map((user) => <div key={String(user.id)} className="grid gap-1 px-5 py-3 sm:grid-cols-[1fr_1fr_auto] sm:items-center"><div><p className="text-sm font-medium text-slate-800">{String(user.name)}</p><p className="text-xs text-slate-500">{String(user.email || "Email unavailable")}</p></div><p className="text-xs text-slate-500">{String(user.id)}</p><span className={`w-fit rounded-md px-2 py-1 text-xs ${user.active ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{String(user.role)} · {user.active ? "Active" : "Disabled"}</span></div>)}</div> : <p className="p-5 text-sm text-slate-500">No administrator assignments found.</p>}
      </section>
    </div>
  );
}

function Setting({ label, value }: { label: string; value?: string | null }) {
  return <div><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-1 break-all text-sm text-slate-800">{value || "—"}</dd></div>;
}
