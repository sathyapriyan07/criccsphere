import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  Award,
  BarChart3,
  Calendar,
  ChevronDown,
  History,
  Home,
  LayoutGrid,
  Menu,
  Moon,
  Newspaper,
  Search,
  Shield,
  Sun,
  Trophy,
  Users,
  Video,
  X,
} from "lucide-react";
import { useLiveMatches, useRecentMatches } from "@/src/hooks/useCricket";
import { usePreferences } from "@/src/stores/preferences";
import { formatInningsLine } from "@/src/utils/format";

const NAV_LINKS = [
  { to: "/live-scores", label: "Live" },
  { to: "/series", label: "Series" },
  { to: "/teams", label: "Teams" },
  { to: "/rankings", label: "Stats" },
  { to: "/news", label: "News" },
];

const DRAWER_SECTIONS = [
  {
    title: "Matches",
    items: [
      { to: "/", label: "Home", icon: Home, end: true },
      { to: "/live-scores", label: "Live Scores", icon: Activity },
      { to: "/fixtures", label: "Upcoming Fixtures", icon: Calendar },
      { to: "/matches", label: "Recent Results", icon: Trophy },
      { to: "/matches/archive", label: "Match Archive", icon: History },
    ],
  },
  {
    title: "Database",
    items: [
      { to: "/series", label: "Series & Tournaments", icon: Trophy },
      { to: "/teams", label: "Teams", icon: Shield },
      { to: "/players", label: "Players", icon: Users },
      { to: "/rankings", label: "ICC Rankings", icon: BarChart3 },
      { to: "/standings", label: "Standings", icon: Award },
      { to: "/records", label: "Cricket Records", icon: Award },
    ],
  },
  {
    title: "Media & Tools",
    items: [
      { to: "/news", label: "Cricket News", icon: Newspaper },
      { to: "/videos", label: "Videos & Highlights", icon: Video },
      { to: "/search", label: "Global Search", icon: Search },
    ],
  },
];

function MobileMoreDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { theme, toggleTheme } = usePreferences();

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="md:hidden fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="All CricPulse sections"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close navigation menu"
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px] cursor-pointer"
      />

      {/* Drawer panel */}
      <div className="relative z-10 w-[min(320px,88vw)] h-full bg-white dark:bg-[#0F172A] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-4 h-14 bg-[#0B2545] text-white shrink-0">
          <span className="font-display text-lg font-bold tracking-tight">
            CricPulse Menu
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="w-11 h-11 inline-flex items-center justify-center rounded-md hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-4 space-y-5 pb-safe">
          {DRAWER_SECTIONS.map((section) => (
            <div key={section.title}>
              <p className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {section.title}
              </p>
              <nav aria-label={section.title} className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={onClose}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-3 min-h-[44px] rounded-lg text-sm font-medium transition-colors ${
                          isActive
                            ? "bg-[#0373B7]/10 text-[#0373B7] dark:bg-sky-500/15 dark:text-sky-400"
                            : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
            </div>
          ))}

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 px-1">
            <button
              type="button"
              onClick={toggleTheme}
              className="w-full flex items-center justify-between px-3 min-h-[44px] rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2.5">
                {theme === "light" ? (
                  <Moon className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Sun className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{theme === "light" ? "Dark theme" : "Light theme"}</span>
              </span>
              <span className="text-xs text-slate-400">
                {theme === "light" ? "Off" : "On"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AppHeader({
  onOpenMenu,
  menuOpen,
}: {
  onOpenMenu: () => void;
  menuOpen: boolean;
}) {
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-40 bg-[#0B2545] text-white border-b border-white/10">
      <div className="max-w-[1280px] mx-auto px-3 sm:px-4 md:px-6 h-14 flex items-center justify-between gap-3 md:gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <Link
          to="/"
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded py-1"
        >
          CricPulse
        </Link>

        {/* Zone 2: 5 concise single-line nav links (desktop/tablet landscape) */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 lg:gap-7 text-sm font-medium"
        >
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? "text-white border-sky-400"
                    : "text-slate-300 border-transparent hover:text-white"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Zone 3: Search + mobile menu toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate("/search")}
            aria-label="Search players, teams, series, and matches"
            className="inline-flex items-center justify-center gap-2 w-11 h-11 sm:w-auto sm:h-auto sm:px-3.5 sm:py-2 text-xs font-medium rounded-md bg-white/10 hover:bg-white/20 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Search</span>
          </button>

          <button
            type="button"
            onClick={onOpenMenu}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-md hover:bg-white/10 transition-colors cursor-pointer"
          >
            {menuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

export function MobileBottomNav({
  onOpenMore,
  moreOpen,
}: {
  onOpenMore: () => void;
  moreOpen: boolean;
}) {
  const location = useLocation();
  const isMoreActive =
    moreOpen ||
    [
      "/players",
      "/player/",
      "/rankings",
      "/standings",
      "/records",
      "/stats",
      "/news",
      "/videos",
      "/fixtures",
      "/matches",
      "/search",
      "/venue/",
    ].some((prefix) => location.pathname.startsWith(prefix));

  const itemClass = (active: boolean) =>
    `flex flex-col items-center justify-center gap-0.5 min-h-[56px] px-1 text-[11px] font-medium transition-colors ${
      active
        ? "text-[#0373B7] dark:text-sky-400"
        : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
    }`;

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
    >
      <div className="grid grid-cols-5">
        <NavLink to="/" end className={({ isActive }) => itemClass(isActive)}>
          <Home className="w-5 h-5" aria-hidden="true" />
          <span>Home</span>
        </NavLink>
        <NavLink
          to="/live-scores"
          className={({ isActive }) => itemClass(isActive)}
        >
          <Activity className="w-5 h-5" aria-hidden="true" />
          <span>Live</span>
        </NavLink>
        <NavLink
          to="/series"
          className={({ isActive }) => itemClass(isActive)}
        >
          <Trophy className="w-5 h-5" aria-hidden="true" />
          <span>Series</span>
        </NavLink>
        <NavLink
          to="/teams"
          className={({ isActive }) =>
            itemClass(isActive || location.pathname.startsWith("/team/"))
          }
        >
          <Shield className="w-5 h-5" aria-hidden="true" />
          <span>Teams</span>
        </NavLink>
        <button
          type="button"
          onClick={onOpenMore}
          aria-expanded={moreOpen}
          className={`${itemClass(isMoreActive)} cursor-pointer`}
        >
          <LayoutGrid className="w-5 h-5" aria-hidden="true" />
          <span>More</span>
        </button>
      </div>
    </nav>
  );
}

export function LiveMatchTicker() {
  const { data: liveData } = useLiveMatches();
  const { data: recentData } = useRecentMatches();

  const matches = [
    ...(liveData?.matches ?? []),
    ...(recentData?.matches?.slice(0, 6) ?? []),
  ];

  // Deduplicate by match ID
  const seen = new Set<string>();
  const uniqueMatches = matches
    .filter((m) => {
      if (seen.has(m.id)) return false;
      seen.add(m.id);
      return true;
    })
    .slice(0, 10);

  if (uniqueMatches.length === 0) return null;

  return (
    <div className="bg-white dark:bg-[#131B29] border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-[1280px] mx-auto px-3 sm:px-4 md:px-6 flex items-stretch gap-2.5 sm:gap-3 scroll-rail no-scrollbar snap-x snap-mandatory py-2 sm:py-2.5">
        {uniqueMatches.map((m) => {
          const isLive = m.status === "LIVE";
          const s1 = formatInningsLine(m.team1.innings);
          const s2 = formatInningsLine(m.team2.innings);
          const started =
            isLive || m.status === "DELAYED" || Boolean(s1) || Boolean(s2);
          const b1 = isLive && m.battingTeamId === m.team1.id;
          const b2 = isLive && m.battingTeamId === m.team2.id;
          return (
            <Link
              key={m.id}
              to={`/live-scores/${m.id}`}
              className="shrink-0 snap-start w-[184px] sm:w-[210px] rounded-md border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0F172A] px-2.5 sm:px-3 py-2 hover:border-[#0373B7]/60 transition-colors"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
                <span
                  className={
                    isLive ? "text-[#C81E1E] dark:text-red-400 font-semibold" : ""
                  }
                >
                  {isLive ? "Live" : m.stateText || m.status}
                </span>
                <span className="truncate ml-2">{m.format}</span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-900 dark:text-slate-100 leading-snug">
                <span className="truncate">{m.team1.shortName}</span>
                {s1 ? (
                  <span
                    className={`shrink-0 ${
                      b1 ? "font-bold text-slate-900 dark:text-white" : ""
                    }`}
                  >
                    {s1}
                    {b1 && (
                      <span className="text-[#C81E1E] dark:text-red-400 ml-0.5">
                        *
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="shrink-0 text-[11px] font-normal text-slate-400 dark:text-slate-500">
                    {started ? "Yet to bat" : "—"}
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-900 dark:text-slate-100 leading-snug mt-0.5">
                <span className="truncate">{m.team2.shortName}</span>
                {s2 ? (
                  <span
                    className={`shrink-0 ${
                      b2 ? "font-bold text-slate-900 dark:text-white" : ""
                    }`}
                  >
                    {s2}
                    {b2 && (
                      <span className="text-[#C81E1E] dark:text-red-400 ml-0.5">
                        *
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="shrink-0 text-[11px] font-normal text-slate-400 dark:text-slate-500">
                    {started ? "Yet to bat" : "—"}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-1.5">
                {m.statusText}
              </p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function FooterLinkGroup({
  title,
  links,
}: {
  title: string;
  links: { to: string; label: string }[];
}) {
  return (
    <>
      {/* Collapsible accordion on small mobile */}
      <details className="sm:hidden border-b border-slate-100 dark:border-slate-800 pb-2 group">
        <summary className="list-none flex items-center justify-between min-h-[44px] font-display text-sm font-semibold text-slate-900 dark:text-slate-100 cursor-pointer">
          <span>{title}</span>
          <ChevronDown
            className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <ul className="space-y-0.5 pb-2 text-xs text-slate-600 dark:text-slate-400">
          {links.map((item) => (
            <li key={item.to}>
              <Link
                to={item.to}
                className="flex items-center min-h-[40px] hover:text-[#0373B7]"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </details>

      {/* Always-open column on tablet/desktop */}
      <div className="hidden sm:block">
        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
          {title}
        </h3>
        <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
          {links.map((item) => (
            <li key={item.to}>
              <Link to={item.to} className="hover:text-[#0373B7]">
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

export function AppFooter() {
  const { theme, toggleTheme } = usePreferences();

  return (
    <footer className="mt-10 md:mt-16 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] pb-20 md:pb-0">
      <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-8 md:py-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-5 sm:gap-8">
          <div className="pb-2 sm:pb-0">
            <p className="font-display text-lg font-bold text-[#0B2545] dark:text-white">
              CricPulse
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed max-w-[260px]">
              Independent cricket scores, ball-by-ball commentary, series
              tables, and historical statistics.
            </p>
          </div>

          <FooterLinkGroup
            title="Matches"
            links={[
              { to: "/live-scores", label: "Live Scores" },
              { to: "/matches", label: "Recent Results" },
              { to: "/fixtures", label: "Upcoming Fixtures" },
              { to: "/series", label: "Series Directory" },
            ]}
          />

          <FooterLinkGroup
            title="Stats & Players"
            links={[
              { to: "/teams", label: "Teams" },
              { to: "/players", label: "Players" },
              { to: "/rankings", label: "Rankings" },
              { to: "/records", label: "Records" },
            ]}
          />

          <div>
            <FooterLinkGroup
              title="Media & Display"
              links={[
                { to: "/news", label: "Latest News" },
                { to: "/videos", label: "Videos" },
                { to: "/search", label: "Global Search" },
              ]}
            />
            <button
              type="button"
              onClick={toggleTheme}
              className="mt-4 inline-flex items-center justify-center gap-2 px-3.5 min-h-[40px] py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {theme === "light" ? (
                <>
                  <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Dark theme</span>
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Light theme</span>
                </>
              )}
            </button>
          </div>
        </div>
        <div className="mt-6 md:mt-8 pt-5 md:pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <span>© 2026 CricPulse</span>
          <span>Preferences saved locally in your browser</span>
        </div>
      </div>
    </footer>
  );
}

export function PageShell({ children }: { children: React.ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip">
      <AppHeader
        menuOpen={drawerOpen}
        onOpenMenu={() => setDrawerOpen((v) => !v)}
      />
      <LiveMatchTicker />
      <main className="flex-1 w-full min-w-0 max-w-[1280px] mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6 md:py-8">
        {children}
      </main>
      <AppFooter />
      <MobileBottomNav
        moreOpen={drawerOpen}
        onOpenMore={() => setDrawerOpen(true)}
      />
      <MobileMoreDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}
