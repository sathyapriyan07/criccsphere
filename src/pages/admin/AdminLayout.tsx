import { useMemo, useState, type KeyboardEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  Bell,
  ChevronDown,
  Database,
  FileClock,
  Flag,
  Gauge,
  LayoutDashboard,
  LogOut,
  Menu,
  Newspaper,
  Search,
  Settings,
  Shield,
  Trophy,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAdminAuth } from "./AdminAuth";
import { adminFetch } from "./adminApi";

const NAV_ITEMS = [
  { label: "Overview", path: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Data import", path: "/admin/import", icon: Activity },
  { label: "Competitions", path: "/admin/competitions", icon: Trophy },
  { label: "Seasons", path: "/admin/seasons", icon: Flag },
  { label: "Matches", path: "/admin/matches", icon: Activity },
  { label: "Players", path: "/admin/players", icon: Users },
  { label: "Teams", path: "/admin/teams", icon: Shield },
  { label: "Venues", path: "/admin/venues", icon: Flag },
  { label: "Statistics", path: "/admin/statistics", icon: BarChart3 },
  { label: "Rankings", path: "/admin/rankings", icon: BarChart3 },
  { label: "Records", path: "/admin/records", icon: Trophy },
  { label: "Media", path: "/admin/media", icon: Newspaper },
  { label: "Import history", path: "/admin/import-history", icon: FileClock },
  { label: "API health", path: "/admin/api-health", icon: Gauge },
  { label: "Database health", path: "/admin/database-health", icon: Database },
  { label: "Settings", path: "/admin/settings", icon: Settings },
];

export function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { admin, session, logout } = useAdminAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const overview = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: () => adminFetch<{ failedImports: number }>("/overview", session!.access_token),
    enabled: Boolean(session),
    staleTime: 30_000,
  });

  const currentItem = NAV_ITEMS.find((item) => item.path === location.pathname) || NAV_ITEMS[0];
  const searchResults = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query ? NAV_ITEMS.filter((item) => item.label.toLowerCase().includes(query)).slice(0, 5) : [];
  }, [search]);

  function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" && searchResults[0]) {
      navigate(searchResults[0].path);
      setSearch("");
    }
    if (event.key === "Escape") setSearch("");
  }

  async function onLogout() {
    setProfileOpen(false);
    await logout();
    navigate("/admin/login", { replace: true });
  }

  return (
    <div className="min-h-screen bg-[#f3f5f8] text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col bg-[#0B2545] text-white lg:flex">
        <Brand />
        <nav aria-label="Admin navigation" className="flex-1 space-y-1 overflow-y-auto px-3 pb-5">
          <p className="mb-3 mt-5 px-3 text-[11px] font-medium text-slate-400">WORKSPACE</p>
          {NAV_ITEMS.map((item) => <AdminNavLink key={item.path} item={item} />)}
        </nav>
        <div className="border-t border-white/10 px-5 py-4 text-xs text-slate-400">CricPulse data administration</div>
      </aside>

      {mobileNavOpen && <button className="fixed inset-0 z-40 bg-black/50 lg:hidden" aria-label="Close admin navigation" onClick={() => setMobileNavOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-[280px] flex-col bg-[#0B2545] text-white transition-transform lg:hidden ${mobileNavOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center justify-between pr-3"><Brand /><button onClick={() => setMobileNavOpen(false)} aria-label="Close navigation" className="grid size-10 place-items-center rounded-lg hover:bg-white/10"><X className="size-5" /></button></div>
        <nav aria-label="Admin navigation" className="flex-1 space-y-1 overflow-y-auto px-3 pb-5">
          {NAV_ITEMS.map((item) => <AdminNavLink key={item.path} item={item} onClick={() => setMobileNavOpen(false)} />)}
        </nav>
      </aside>

      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <button onClick={() => setMobileNavOpen(true)} aria-label="Open admin navigation" className="grid size-10 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden"><Menu className="size-5" /></button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-slate-500">CricPulse Admin <span className="px-1.5">/</span> {currentItem.label}</p>
            <h1 className="truncate text-sm font-semibold text-slate-900">{currentItem.label}</h1>
          </div>
          <div className="relative hidden w-60 md:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={onSearchKeyDown} placeholder="Find a section" aria-label="Find an admin section" className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15" />
            {searchResults.length > 0 && <div className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-lg border border-slate-200 bg-white p-1 shadow-lg">{searchResults.map((item) => <button key={item.path} onClick={() => { navigate(item.path); setSearch(""); }} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"><item.icon className="size-4 text-slate-400" />{item.label}</button>)}</div>}
          </div>
          <div className="relative">
            <button onClick={() => setNotificationsOpen((open) => !open)} aria-label="Notifications" aria-expanded={notificationsOpen} className="relative grid size-10 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><Bell className="size-4" />{(overview.data?.failedImports || 0) > 0 && <span className="absolute right-2 top-2 size-2 rounded-full bg-rose-500" />}</button>
            {notificationsOpen && <div className="absolute right-0 top-11 w-64 rounded-xl border border-slate-200 bg-white p-4 shadow-lg"><p className="text-sm font-medium text-slate-900">Import alerts</p><p className="mt-1 text-xs leading-5 text-slate-500">{overview.data ? `${overview.data.failedImports} import jobs have errors.` : "Import status is not available."}</p><Link to="/admin/import-history" onClick={() => setNotificationsOpen(false)} className="mt-3 inline-flex text-xs font-medium text-[#0373B7]">View import history</Link></div>}
          </div>
          <div className="relative">
            <button onClick={() => setProfileOpen((open) => !open)} aria-expanded={profileOpen} className="flex h-10 items-center gap-2 rounded-lg px-2 hover:bg-slate-100">
              <span className="grid size-8 place-items-center rounded-full bg-[#0B2545] text-xs font-semibold text-white">{admin?.name.slice(0, 1).toUpperCase() || "A"}</span>
              <span className="hidden max-w-32 text-left sm:block"><span className="block truncate text-xs font-medium text-slate-800">{admin?.name}</span><span className="block text-[11px] text-slate-500">{admin?.role}</span></span>
              <ChevronDown className="hidden size-3.5 text-slate-400 sm:block" />
            </button>
            {profileOpen && <div className="absolute right-0 top-11 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"><Link to="/admin/settings" onClick={() => setProfileOpen(false)} className="block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">Account settings</Link><button onClick={() => void onLogout()} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-rose-700 hover:bg-rose-50"><LogOut className="size-4" />Sign out</button></div>}
          </div>
        </header>

        <main className="mx-auto max-w-[1480px] px-4 py-6 sm:px-6 lg:px-8">
          <div className="mb-5"><p className="text-xs font-medium text-[#0373B7]">CRICPULSE ADMIN</p><h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">{currentItem.label}</h2></div>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function Brand() {
  return <Link to="/admin/dashboard" className="flex h-16 items-center gap-3 border-b border-white/10 px-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400"><span className="grid size-9 place-items-center rounded-lg bg-[#0373B7] font-semibold">C</span><span><span className="block text-sm font-semibold">CricPulse</span><span className="block text-[11px] text-slate-400">Admin console</span></span></Link>;
}

function AdminNavLink({ item, onClick }: { item: (typeof NAV_ITEMS)[number]; onClick?: () => void }) {
  const Icon = item.icon;
  return <NavLink to={item.path} onClick={onClick} className={({ isActive }) => `flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors ${isActive ? "bg-white/12 text-white" : "text-slate-300 hover:bg-white/7 hover:text-white"}`}><Icon className="size-4 shrink-0" /><span>{item.label}</span></NavLink>;
}
