import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Search, Star } from "lucide-react";
import {
  usePlayerForm,
  usePlayerFranchiseStats,
  usePlayerProfile,
  usePlayerSearch,
  useTrendingPlayers,
} from "@/src/hooks/useCricket";
import { PlayerAvatar } from "@/src/components/ui/Media";
import {
  EmptyState,
  ErrorState,
  ResponsiveTableWrap,
  StaleNotice,
  TableSkeleton,
} from "@/src/components/ui/Feedback";
import { getDataFreshness } from "@/src/services/client";
import { usePreferences } from "@/src/stores/preferences";
import type { PlayerFormatStats } from "@/src/types/cricket";

export function PlayersDirectoryPage() {
  const [input, setInput] = useState("");
  const [debounced, setDebounced] = useState("");
  const trending = useTrendingPlayers();
  const search = usePlayerSearch(debounced);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(input.trim()), 300);
    return () => clearTimeout(t);
  }, [input]);

  const list = debounced.length >= 2 ? search.data ?? [] : trending.data ?? [];
  const loading = debounced.length >= 2 ? search.isLoading : trending.isLoading;

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Players Directory
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Search profiles, career averages, strike rates, and match-by-match history across formats.
        </p>
        <div className="mt-4 relative w-full sm:max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Search players by name (e.g. Kohli, Root, Tendulkar)..."
            aria-label="Search players"
            className="w-full min-h-[44px] pl-10 pr-4 py-2.5 text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0373B7]"
          />
        </div>
      </div>

      <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
        {debounced.length >= 2 ? `Search results for "${debounced}"` : "Trending Players"}
      </h2>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : list.length === 0 ? (
        <EmptyState
          title="No players found"
          description="Try searching with a different spelling or last name."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {list.map((p) => (
            <Link
              key={p.id}
              to={`/player/${p.id}`}
              className="flex items-center gap-3.5 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] hover:border-[#0373B7]/60 transition-colors"
            >
              <PlayerAvatar name={p.name} image={p.image} size="md" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {p.name}
                </p>
                {p.country && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {p.country}
                  </p>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function StatsTable({
  title,
  stats,
  mode,
}: {
  title: string;
  stats: Record<string, PlayerFormatStats>;
  mode: "batting" | "bowling";
}) {
  const entries = Object.entries(stats).filter(
    ([, d]) => d && (d.matches ?? 0) > 0
  );
  if (entries.length === 0) return null;

  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] overflow-hidden min-w-0">
      <div className="px-3.5 sm:px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
        <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
          {title}
        </h2>
      </div>
      <ResponsiveTableWrap>
        <table className="w-full text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <th className="sticky left-0 z-10 bg-white dark:bg-[#131B29] text-left px-3 sm:px-4 py-2.5 shadow-[1px_0_0_0_rgba(226,232,240,0.7)] dark:shadow-[1px_0_0_0_rgba(30,41,59,0.9)] sm:shadow-none">
                Format
              </th>
              <th className="text-right px-2.5 sm:px-3 py-2.5 whitespace-nowrap">Mat</th>
              <th className="text-right px-2.5 sm:px-3 py-2.5 whitespace-nowrap">Inn</th>
              {mode === "batting" ? (
                <>
                  <th className="text-right px-2.5 sm:px-3 py-2.5 whitespace-nowrap">Runs</th>
                  <th className="text-right px-2.5 sm:px-3 py-2.5 whitespace-nowrap">NO</th>
                  <th className="text-right px-2.5 sm:px-3 py-2.5 whitespace-nowrap">HS</th>
                  <th className="text-right px-2.5 sm:px-3 py-2.5 whitespace-nowrap">Avg</th>
                  <th className="text-right px-2.5 sm:px-3 py-2.5 whitespace-nowrap">SR</th>
                  <th className="text-right px-2.5 sm:px-3 py-2.5 whitespace-nowrap">100s</th>
                  <th className="text-right px-2.5 sm:px-3 py-2.5 whitespace-nowrap">50s</th>
                  <th className="text-right px-2.5 sm:px-3 py-2.5 whitespace-nowrap">4s</th>
                  <th className="text-right px-3 sm:px-4 py-2.5 whitespace-nowrap">6s</th>
                </>
              ) : (
                <>
                  <th className="text-right px-2.5 sm:px-3 py-2.5 whitespace-nowrap">Wkts</th>
                  <th className="text-right px-2.5 sm:px-3 py-2.5 whitespace-nowrap">BBI</th>
                  <th className="text-right px-2.5 sm:px-3 py-2.5 whitespace-nowrap">Avg</th>
                  <th className="text-right px-2.5 sm:px-3 py-2.5 whitespace-nowrap">Econ</th>
                  <th className="text-right px-2.5 sm:px-3 py-2.5 whitespace-nowrap">SR</th>
                  <th className="text-right px-3 sm:px-4 py-2.5 whitespace-nowrap">5W</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {entries.map(([fmt, d]) => (
              <tr key={fmt} className="group hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                <td className="sticky left-0 z-10 bg-white dark:bg-[#131B29] group-hover:bg-slate-50/90 dark:group-hover:bg-[#192334] px-3 sm:px-4 py-2.5 font-semibold text-slate-900 dark:text-slate-100 uppercase whitespace-nowrap shadow-[1px_0_0_0_rgba(226,232,240,0.7)] dark:shadow-[1px_0_0_0_rgba(30,41,59,0.9)] sm:shadow-none">
                  {fmt}
                </td>
                <td className="px-2.5 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">{d.matches ?? "—"}</td>
                <td className="px-2.5 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">{d.innings ?? "—"}</td>
                {mode === "batting" ? (
                  <>
                    <td className="px-2.5 sm:px-3 py-2.5 text-right font-bold text-slate-900 dark:text-white">{d.runs ?? "—"}</td>
                    <td className="px-2.5 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">{d.notOuts ?? "—"}</td>
                    <td className="px-2.5 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">{d.highestScore ?? "—"}</td>
                    <td className="px-2.5 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">{d.average !== undefined ? d.average.toFixed(2) : "—"}</td>
                    <td className="px-2.5 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">{d.strikeRate !== undefined ? d.strikeRate.toFixed(2) : "—"}</td>
                    <td className="px-2.5 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">{d.hundreds ?? "—"}</td>
                    <td className="px-2.5 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">{d.fifties ?? "—"}</td>
                    <td className="px-2.5 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">{d.fours ?? "—"}</td>
                    <td className="px-3 sm:px-4 py-2.5 text-right text-slate-600 dark:text-slate-300">{d.sixes ?? "—"}</td>
                  </>
                ) : (
                  <>
                    <td className="px-2.5 sm:px-3 py-2.5 text-right font-bold text-slate-900 dark:text-white">{d.wickets ?? "—"}</td>
                    <td className="px-2.5 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">{d.bestBowling ?? "—"}</td>
                    <td className="px-2.5 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">{d.average !== undefined ? d.average.toFixed(2) : "—"}</td>
                    <td className="px-2.5 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">{d.economy !== undefined ? d.economy.toFixed(2) : "—"}</td>
                    <td className="px-2.5 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">{d.strikeRate !== undefined ? d.strikeRate.toFixed(1) : "—"}</td>
                    <td className="px-3 sm:px-4 py-2.5 text-right text-slate-600 dark:text-slate-300">{d.fiveWickets ?? "—"}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </ResponsiveTableWrap>
    </div>
  );
}

function PlayerFranchiseSection({ playerId }: { playerId: string }) {
  const [selectedComp, setSelectedComp] = useState("all");
  const [mode, setMode] = useState<"batting" | "bowling">("batting");
  const franchise = usePlayerFranchiseStats(playerId);

  useEffect(() => {
    setSelectedComp("all");
    setMode("batting");
  }, [playerId]);

  if (franchise.isLoading) {
    return (
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-4 sm:p-5 space-y-3">
        <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
          Franchise League Career &amp; Year-by-Year History
        </h2>
        <TableSkeleton rows={4} />
      </section>
    );
  }

  if (franchise.isError || !franchise.data) {
    return null;
  }

  const d = franchise.data;
  if (d.teams.length === 0) {
    return null;
  }

  const hasAnyStats =
    d.competitions.length > 0 ||
    d.teams.some((t) => Boolean(t.batting || t.bowling));

  const filteredSeasons = d.seasons.filter((s) => {
    if (selectedComp !== "all" && s.competitionId !== selectedComp) return false;
    return mode === "batting" ? Boolean(s.batting) : Boolean(s.bowling);
  });

  const filteredTeams = d.teams.filter(
    (t) => selectedComp === "all" || t.competitionId === selectedComp
  );

  return (
    <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] overflow-hidden min-w-0">
      <div className="px-3.5 sm:px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            Franchise League History (Verified)
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Separate from International &amp; IPL match-log totals — sourced from franchise team stats.
          </p>
        </div>

        {hasAnyStats && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800">
              {(["batting", "bowling"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setMode(t)}
                  className={`min-h-[36px] px-3 py-1 text-xs font-medium rounded capitalize cursor-pointer ${
                    mode === t
                      ? "bg-white dark:bg-[#131B29] text-slate-900 dark:text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            {d.competitions.length > 1 && (
              <select
                value={selectedComp}
                onChange={(e) => setSelectedComp(e.target.value)}
                aria-label="Filter franchise stats by league"
                className="min-h-[38px] px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100"
              >
                <option value="all">All Leagues</option>
                {d.competitions.map((c) => (
                  <option key={c.competitionId} value={c.competitionId}>
                    {c.competitionShortName}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      <div className="p-3.5 sm:p-4 space-y-5">
        {!hasAnyStats ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No franchise-level batting or bowling records were returned on /teams/stats for this player&apos;s listed franchise clubs.
          </p>
        ) : (
          <>
            {/* Tournament-wise Summary */}
            {d.competitions.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {d.competitions.map((c) => {
                  const yrSpan =
                    c.yearsFound.length > 0
                      ? `${c.yearsFound[c.yearsFound.length - 1]}–${c.yearsFound[0]}`
                      : "All-time";
                  return (
                    <button
                      key={c.competitionId}
                      type="button"
                      onClick={() =>
                        setSelectedComp((prev) =>
                          prev === c.competitionId ? "all" : c.competitionId
                        )
                      }
                      className={`text-left rounded-lg border p-3.5 transition-colors cursor-pointer ${
                        selectedComp === c.competitionId
                          ? "border-[#0373B7] bg-[#0373B7]/5 dark:bg-sky-500/10"
                          : "border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0F172A] hover:border-[#0373B7]/60"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                          {c.competitionShortName}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {yrSpan}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {c.teams.join(", ")}
                      </p>
                      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 mt-2.5 text-xs text-slate-700 dark:text-slate-300">
                        <span>
                          <strong className="text-slate-900 dark:text-white">{c.matches}</strong> mat
                        </span>
                        {c.battingRuns > 0 && (
                          <span>
                            <strong className="text-slate-900 dark:text-white">{c.battingRuns}</strong> runs
                          </span>
                        )}
                        {c.bowlingWickets > 0 && (
                          <span>
                            <strong className="text-slate-900 dark:text-white">{c.bowlingWickets}</strong> wkts
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Team-wise Summary Table */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                By Franchise Club
              </h3>
              <ResponsiveTableWrap>
                <table className="w-full min-w-[440px] sm:min-w-0 text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <th className="sticky left-0 z-10 bg-white dark:bg-[#131B29] text-left px-3 py-2">Team</th>
                      <th className="text-left px-2.5 py-2">League</th>
                      <th className="text-right px-2.5 py-2">Mat</th>
                      {mode === "batting" ? (
                        <>
                          <th className="text-right px-2.5 py-2">Inn</th>
                          <th className="text-right px-2.5 py-2">Runs</th>
                          <th className="text-right px-2.5 py-2">Avg</th>
                          <th className="text-right px-2.5 py-2">SR</th>
                          <th className="text-right px-2.5 py-2">4s</th>
                          <th className="text-right px-3 py-2">6s</th>
                        </>
                      ) : (
                        <>
                          <th className="text-right px-2.5 py-2">Overs</th>
                          <th className="text-right px-2.5 py-2">Runs</th>
                          <th className="text-right px-2.5 py-2">Wkts</th>
                          <th className="text-right px-2.5 py-2">Avg</th>
                          <th className="text-right px-3 py-2">Econ</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredTeams.map((tm) => {
                      const b = tm.batting;
                      const w = tm.bowling;
                      return (
                        <tr key={tm.teamId} className="group hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                          <td className="sticky left-0 z-10 bg-white dark:bg-[#131B29] group-hover:bg-slate-50/90 dark:group-hover:bg-[#192334] px-3 py-2 font-medium whitespace-nowrap">
                            <Link
                              to={`/team/${tm.teamId}`}
                              className="text-[#0373B7] dark:text-sky-400 hover:underline"
                            >
                              {tm.teamName}
                            </Link>
                          </td>
                          <td className="px-2.5 py-2 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {tm.competitionShortName}
                          </td>
                          <td className="px-2.5 py-2 text-right text-slate-600 dark:text-slate-300">
                            {mode === "batting" ? b?.matches ?? "—" : w?.matches ?? "—"}
                          </td>
                          {mode === "batting" ? (
                            <>
                              <td className="px-2.5 py-2 text-right text-slate-600 dark:text-slate-300">{b?.innings ?? "—"}</td>
                              <td className="px-2.5 py-2 text-right font-bold text-slate-900 dark:text-white">{b?.runs ?? "—"}</td>
                              <td className="px-2.5 py-2 text-right text-slate-600 dark:text-slate-300">{b?.average !== undefined ? b.average.toFixed(2) : "—"}</td>
                              <td className="px-2.5 py-2 text-right text-slate-600 dark:text-slate-300">{b?.strikeRate !== undefined ? b.strikeRate.toFixed(2) : "—"}</td>
                              <td className="px-2.5 py-2 text-right text-slate-600 dark:text-slate-300">{b?.fours ?? "—"}</td>
                              <td className="px-3 py-2 text-right text-slate-600 dark:text-slate-300">{b?.sixes ?? "—"}</td>
                            </>
                          ) : (
                            <>
                              <td className="px-2.5 py-2 text-right text-slate-600 dark:text-slate-300">{w?.overs ?? "—"}</td>
                              <td className="px-2.5 py-2 text-right text-slate-600 dark:text-slate-300">{w?.runs ?? "—"}</td>
                              <td className="px-2.5 py-2 text-right font-bold text-slate-900 dark:text-white">{w?.wickets ?? "—"}</td>
                              <td className="px-2.5 py-2 text-right text-slate-600 dark:text-slate-300">{w?.average !== undefined ? w.average.toFixed(2) : "—"}</td>
                              <td className="px-3 py-2 text-right text-slate-600 dark:text-slate-300">{w?.economy !== undefined ? w.economy.toFixed(2) : "—"}</td>
                            </>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </ResponsiveTableWrap>
            </div>

            {/* Calendar-Year Career Progression */}
            {filteredSeasons.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Year-by-Year Progression (Calendar Year)
                </h3>
                <ResponsiveTableWrap>
                  <table className="w-full min-w-[440px] sm:min-w-0 text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        <th className="sticky left-0 z-10 bg-white dark:bg-[#131B29] text-left px-3 py-2">Year</th>
                        <th className="text-left px-2.5 py-2">League</th>
                        <th className="text-left px-2.5 py-2">Team</th>
                        <th className="text-right px-2.5 py-2">Mat</th>
                        {mode === "batting" ? (
                          <>
                            <th className="text-right px-2.5 py-2">Runs</th>
                            <th className="text-right px-2.5 py-2">Avg</th>
                            <th className="text-right px-2.5 py-2">SR</th>
                            <th className="text-right px-3 py-2">4s/6s</th>
                          </>
                        ) : (
                          <>
                            <th className="text-right px-2.5 py-2">Overs</th>
                            <th className="text-right px-2.5 py-2">Wkts</th>
                            <th className="text-right px-2.5 py-2">Avg</th>
                            <th className="text-right px-3 py-2">Econ</th>
                          </>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredSeasons.map((row) => (
                        <tr
                          key={`${row.teamId}-${row.year}`}
                          className="group hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                        >
                          <td className="sticky left-0 z-10 bg-white dark:bg-[#131B29] group-hover:bg-slate-50/90 dark:group-hover:bg-[#192334] px-3 py-2 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                            {row.year}
                          </td>
                          <td className="px-2.5 py-2 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {row.competitionShortName}
                          </td>
                          <td className="px-2.5 py-2 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {row.teamName}
                          </td>
                          {mode === "batting" ? (
                            <>
                              <td className="px-2.5 py-2 text-right text-slate-600 dark:text-slate-300">{row.batting?.matches ?? "—"}</td>
                              <td className="px-2.5 py-2 text-right font-bold text-slate-900 dark:text-white">{row.batting?.runs ?? "—"}</td>
                              <td className="px-2.5 py-2 text-right text-slate-600 dark:text-slate-300">{row.batting?.average !== undefined ? row.batting.average.toFixed(2) : "—"}</td>
                              <td className="px-2.5 py-2 text-right text-slate-600 dark:text-slate-300">{row.batting?.strikeRate !== undefined ? row.batting.strikeRate.toFixed(2) : "—"}</td>
                              <td className="px-3 py-2 text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                {row.batting?.fours ?? 0}/{row.batting?.sixes ?? 0}
                              </td>
                            </>
                          ) : (
                            <>
                              <td className="px-2.5 py-2 text-right text-slate-600 dark:text-slate-300">{row.bowling?.matches ?? "—"}</td>
                              <td className="px-2.5 py-2 text-right text-slate-600 dark:text-slate-300">{row.bowling?.overs ?? "—"}</td>
                              <td className="px-2.5 py-2 text-right font-bold text-slate-900 dark:text-white">{row.bowling?.wickets ?? "—"}</td>
                              <td className="px-2.5 py-2 text-right text-slate-600 dark:text-slate-300">{row.bowling?.average !== undefined ? row.bowling.average.toFixed(2) : "—"}</td>
                              <td className="px-3 py-2 text-right text-slate-600 dark:text-slate-300">{row.bowling?.economy !== undefined ? row.bowling.economy.toFixed(2) : "—"}</td>
                            </>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </ResponsiveTableWrap>
              </div>
            )}
          </>
        )}

        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed border-t border-slate-100 dark:border-slate-800 pt-3">
          {d.providerLimitations[0]} {d.providerLimitations[2]}
        </p>
      </div>
    </section>
  );
}

type HistoryCategory = "international" | "franchise" | "domestic";

function getHistoryCategory(format?: string | null, seriesName?: string | null): HistoryCategory {
  const normalizedFormat = (format || "").toLowerCase();
  if (["test", "odi", "t20i"].includes(normalizedFormat)) return "international";
  if (
    /\bipl\b|\bindian premier league\b|\bwpl\b|women's premier league|\bbbl\b|big bash league|\bsa20\b|\bpsl\b|pakistan super league|\bcpl\b|caribbean premier league|\bbpl\b|bangladesh premier league|\blpl\b|lanka premier league|\bthe hundred\b|\bmlc\b|major league cricket/i.test(
      seriesName || ""
    )
  ) {
    return "franchise";
  }
  return "domestic";
}

function PlayerHistorySection({ playerId }: { playerId: string }) {
  const [formType, setFormType] = useState<"batting" | "bowling">("batting");
  const [category, setCategory] = useState("all");
  const [competition, setCompetition] = useState("all");
  const [season, setSeason] = useState("all");
  const [format, setFormat] = useState("all");

  const form = usePlayerForm({
    playerId,
    type: formType,
  });
  const freshness = getDataFreshness("/players/form", {
    playerId,
    type: formType,
  });

  const allInnings = form.data?.innings ?? [];
  const competitions = [...new Set(allInnings.map((inn) => inn.seriesName).filter((value): value is string => Boolean(value)))].sort();
  const seasons = [...new Set(allInnings.map((inn) => inn.date?.slice(0, 4)).filter((value): value is string => Boolean(value)))].sort().reverse();
  const formats = [...new Set(allInnings.map((inn) => inn.format).filter((value): value is string => Boolean(value)))].sort();
  const supportedCompetitions = [
    { name: "International", available: allInnings.some((inn) => getHistoryCategory(inn.format, inn.seriesName) === "international") },
    { name: "IPL", available: allInnings.some((inn) => /\bipl\b|indian premier league/i.test(inn.seriesName || "")) },
    { name: "WPL", available: allInnings.some((inn) => /\bwpl\b|women's premier league/i.test(inn.seriesName || "")) },
  ];
  const unavailableCompetitions = ["BBL", "SA20", "PSL", "CPL", "BPL", "LPL", "The Hundred", "MLC"];
  const filteredInnings = allInnings
    .filter((inn) => category === "all" || getHistoryCategory(inn.format, inn.seriesName) === category)
    .filter((inn) => competition === "all" || inn.seriesName === competition)
    .filter((inn) => season === "all" || inn.date?.slice(0, 4) === season)
    .filter((inn) => format === "all" || inn.format === format)
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const hasHistory = allInnings.length > 0;
  const requestError = form.error instanceof Error ? form.error.message : "Player history request failed.";

  return (
    <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] overflow-hidden">
      <div className="px-3.5 sm:px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <div>
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            Player Match-by-Match Log
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {form.data?.note || "History is limited to matches exposed by the cricket data provider."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800">
            {(["batting", "bowling"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFormType(t)}
                className={`min-h-[36px] px-3 py-1 text-xs font-medium rounded capitalize cursor-pointer ${
 formType === t
 ? "bg-white dark:bg-[#131B29] text-slate-900 dark:text-white shadow-sm"
 : "text-slate-600 dark:text-slate-300"
 }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="px-3.5 sm:px-4 py-3 border-b border-slate-100 dark:border-slate-800 space-y-2">
        <div className="flex flex-wrap gap-1.5 text-[10px]">
          {supportedCompetitions.map((item) => (
            <span
              key={item.name}
              className={`rounded-full border px-2 py-1 ${
                item.available
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-300"
                  : "border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-400"
              }`}
            >
              {item.name}: {item.available ? "partial history" : "no matching recent records"}
            </span>
          ))}
          {unavailableCompetitions.map((name) => (
            <span
              key={name}
              className="rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-300"
            >
              {name}: unavailable
            </span>
          ))}
        </div>
        <p className="text-[10px] text-slate-500 dark:text-slate-400">
          The provider exposes at most 20 recent records per mode and has no history pagination. “No matching recent records” is not a complete-career zero.
        </p>
        <div className="flex flex-wrap gap-2">
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            aria-label="Filter player match history by competition category"
            className="min-h-[36px] px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100"
          >
            <option value="all">All Competitions</option>
            <option value="international">International</option>
            <option value="franchise">Franchise</option>
            <option value="domestic">Domestic</option>
          </select>
          <select
            value={competition}
            onChange={(event) => setCompetition(event.target.value)}
            aria-label="Filter player match history by tournament"
            className="min-h-[36px] max-w-full px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100"
          >
            <option value="all">All Tournaments</option>
            {competitions.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
          <select
            value={season}
            onChange={(event) => setSeason(event.target.value)}
            aria-label="Filter player match history by year"
            className="min-h-[36px] px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100"
          >
            <option value="all">All Years</option>
            {seasons.map((year) => <option key={year} value={year}>{year}</option>)}
          </select>
          <select
            value={format}
            onChange={(event) => setFormat(event.target.value)}
            aria-label="Filter player match history by format"
            className="min-h-[36px] px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100"
          >
            <option value="all">All Formats</option>
            {formats.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
      </div>

      {form.isLoading ? (
        <TableSkeleton rows={6} />
      ) : form.isError && !form.data ? (
        <div className="p-4">
          <ErrorState message={requestError} onRetry={() => form.refetch()} />
        </div>
      ) : (
        <>
          {freshness?.stale && (
            <div className="px-3.5 sm:px-4 pt-3">
              <StaleNotice cachedAt={freshness.cachedAt} label="Showing cached player match history." />
            </div>
          )}
          {form.isError && form.data && (
            <div className="px-3.5 sm:px-4 pt-3">
              <StaleNotice label={`${requestError} Showing the previously loaded match history.`} />
              <button
                type="button"
                onClick={() => form.refetch()}
                className="mb-2 text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline"
              >
                Retry history request
              </button>
            </div>
          )}
          {form.data?.coverage === "no-recorded-performance" ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No performance was returned by the provider for this player and mode. This does not establish a complete-career zero.
            </div>
          ) : form.data?.coverage === "unavailable" ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              The provider returned history, but the available scorecards could not verify the player entries. No unverified rows are shown.
              <button
                type="button"
                onClick={() => form.refetch()}
                className="ml-1 font-medium text-[#0373B7] dark:text-sky-400 hover:underline"
              >
                Retry
              </button>
            </div>
          ) : !hasHistory ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No history records are available from the provider for this player.
            </div>
          ) : filteredInnings.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No matches in the returned history match these filters.
            </div>
          ) : (
          <ResponsiveTableWrap>
            <table className="w-full min-w-[900px] text-xs md:text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="text-left px-3 py-2.5">Date</th>
                  <th className="text-left px-2.5 py-2.5">Opposition</th>
                  <th className="text-left px-2.5 py-2.5">Team</th>
                  <th className="text-left px-2.5 py-2.5">Tournament</th>
                  <th className="text-left px-2.5 py-2.5">Year</th>
                  <th className="text-left px-2.5 py-2.5">Format</th>
                  {formType === "batting" ? (
                    <>
                      <th className="text-right px-2.5 py-2.5">Runs</th>
                      <th className="text-right px-2.5 py-2.5">Balls</th>
                      <th className="text-right px-2.5 py-2.5">4s</th>
                      <th className="text-right px-2.5 py-2.5">6s</th>
                      <th className="text-right px-2.5 py-2.5">SR</th>
                      <th className="text-left px-3 py-2.5">Dismissal</th>
                    </>
                  ) : (
                    <>
                      <th className="text-right px-2.5 py-2.5">Overs</th>
                      <th className="text-right px-2.5 py-2.5">M</th>
                      <th className="text-right px-2.5 py-2.5">Runs</th>
                      <th className="text-right px-2.5 py-2.5">Wkts</th>
                      <th className="text-right px-2.5 py-2.5">Econ</th>
                      <th className="text-left px-3 py-2.5">Best</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredInnings.map((inn, idx) => (
                  <tr
                    key={`${inn.matchId || idx}-${inn.date || idx}`}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                  >
                    <td className="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {inn.date || "—"}
                    </td>
                    <td className="px-2.5 py-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {inn.opponent || "—"}
                    </td>
                    <td className="px-2.5 py-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {inn.team || "—"}
                    </td>
                    <td className="px-2.5 py-2.5 min-w-[150px]">
                      {inn.matchId ? (
                        <Link
                          to={`/live-scores/${inn.matchId}`}
                          className="font-medium text-[#0373B7] dark:text-sky-400 hover:underline line-clamp-1"
                        >
                          {inn.seriesName || `Match ${inn.matchId}`}
                        </Link>
                      ) : (
                        <span className="font-medium text-slate-900 dark:text-slate-100 line-clamp-1">
                          {inn.seriesName || "—"}
                        </span>
                      )}
                    </td>
                    <td className="px-2.5 py-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {inn.date?.slice(0, 4) || "—"}
                    </td>
                    <td className="px-2.5 py-2.5 text-slate-600 dark:text-slate-300 uppercase whitespace-nowrap">
                      {inn.format || "—"}
                    </td>
                    {formType === "batting" ? (
                      <>
                        <td className="px-2.5 py-2.5 text-right font-bold text-slate-900 dark:text-white">{inn.runs ?? "—"}</td>
                        <td className="px-2.5 py-2.5 text-right text-slate-600 dark:text-slate-300">{inn.balls ?? "—"}</td>
                        <td className="px-2.5 py-2.5 text-right text-slate-600 dark:text-slate-300">{inn.fours ?? "—"}</td>
                        <td className="px-2.5 py-2.5 text-right text-slate-600 dark:text-slate-300">{inn.sixes ?? "—"}</td>
                        <td className="px-2.5 py-2.5 text-right text-slate-600 dark:text-slate-300">{inn.strikeRate ?? "—"}</td>
                        <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">{inn.dismissal || "—"}</td>
                      </>
                    ) : (
                      <>
                        <td className="px-2.5 py-2.5 text-right text-slate-600 dark:text-slate-300">{inn.overs ?? "—"}</td>
                        <td className="px-2.5 py-2.5 text-right text-slate-600 dark:text-slate-300">{inn.maidens ?? "—"}</td>
                        <td className="px-2.5 py-2.5 text-right text-slate-600 dark:text-slate-300">{inn.runsConceded ?? "—"}</td>
                        <td className="px-2.5 py-2.5 text-right font-bold text-slate-900 dark:text-white">{inn.wickets ?? "—"}</td>
                        <td className="px-2.5 py-2.5 text-right text-slate-600 dark:text-slate-300">{inn.economy ?? "—"}</td>
                        <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">{inn.bestBowling || "—"}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </ResponsiveTableWrap>

          )}
          {hasHistory && (
            <div className="px-3.5 sm:px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
              Showing {filteredInnings.length} of {allInnings.length} returned match records, sorted newest first.
              {form.data?.scorecardFailures ? ` ${form.data.scorecardFailures} scorecard${form.data.scorecardFailures === 1 ? "" : "s"} could not be verified; those rows may have incomplete team or performance details.` : ""}
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function PlayerProfilePage() {
  const { playerId = "" } = useParams();
  const profile = usePlayerProfile(playerId);
  const { favouritePlayerIds, toggleFavouritePlayer } = usePreferences();

  const isFav = favouritePlayerIds.includes(playerId);

  if (profile.isLoading) return <TableSkeleton rows={10} />;
  if (profile.isError || !profile.data) return <ErrorState onRetry={() => profile.refetch()} />;

  const p = profile.data;

  return (
    <div className="space-y-6">
      <Link
        to="/players"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#0373B7]"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        Players directory
      </Link>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-5">
          <div className="flex items-start sm:items-center gap-3.5 sm:gap-5 min-w-0">
            <PlayerAvatar name={p.name} image={p.image} size="lg" />
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl md:text-3xl font-bold text-slate-900 dark:text-white break-words leading-tight">
                {p.fullName}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                {[p.country, p.role].filter(Boolean).join(" · ")}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {[
                  p.battingStyle ? `Bat: ${p.battingStyle}` : "",
                  p.bowlingStyle ? `Bowl: ${p.bowlingStyle}` : "",
                  p.age ? `Age ${p.age}` : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => toggleFavouritePlayer(playerId)}
            className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 min-h-[44px] py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap sm:self-start shrink-0 ${
 isFav
 ? "bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/40"
 : "bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50"
 }`}
          >
            <Star className="w-3.5 h-3.5" fill={isFav ? "currentColor" : "none"} aria-hidden="true" />
            {isFav ? "Favourite player" : "Follow player"}
          </button>
        </div>

        {(p.birthPlace || p.dateOfBirth || p.height) && (
          <dl className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            {p.dateOfBirth && (
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Born</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                  {p.dateOfBirth}
                </dd>
              </div>
            )}
            {p.birthPlace && (
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Birthplace</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                  {p.birthPlace}
                </dd>
              </div>
            )}
            {p.height && (
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Height</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                  {p.height}
                </dd>
              </div>
            )}
            {p.teams.length > 0 && (
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Teams</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                  {p.teams.slice(0, 3).map((t) => t.name).join(", ")}
                </dd>
              </div>
            )}
          </dl>
        )}
      </section>

      <StatsTable title="Batting Career Summary" stats={p.battingStats} mode="batting" />
      <StatsTable title="Bowling Career Summary" stats={p.bowlingStats} mode="bowling" />

      <PlayerFranchiseSection playerId={playerId} />

      <PlayerHistorySection playerId={playerId} />

      {p.bio.length > 0 && (
        <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-4 sm:p-6">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 mb-3">
            Biography
          </h2>
          <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed max-w-3xl break-words">
            {p.bio.map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>
        </section>
      )}

      {p.news.length > 0 && (
        <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Related News
            </h2>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {p.news.slice(0, 6).map((n) => (
              <Link
                key={n.id}
                to={`/news/${n.id}`}
                className="block p-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
              >
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-[#0373B7]">
                  {n.headline}
                </p>
                {n.intro && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                    {n.intro}
                  </p>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
