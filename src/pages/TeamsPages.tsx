import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowDownUp, ArrowLeft, Star } from "lucide-react";
import {
  useRecordTypes,
  useTeamDetails,
  useTeamPlayers,
  useTeamResults,
  useTeams,
  useTeamSchedule,
  useTeamStats,
} from "@/src/hooks/useCricket";
import {
  EmptyState,
  ErrorState,
  MatchCardSkeleton,
  ResponsiveTableWrap,
  TableSkeleton,
} from "@/src/components/ui/Feedback";
import { PlayerAvatar, TeamFlag } from "@/src/components/ui/Media";
import { MatchCard } from "@/src/components/match/MatchCard";
import { usePreferences } from "@/src/stores/preferences";
import type { MatchSummary, TeamResultsResponse } from "@/src/types/cricket";

export function TeamsDirectoryPage() {
  const [type, setType] = useState("international");
  const teams = useTeams(type);
  const { favouriteTeamIds } = usePreferences();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Cricket Teams
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Explore international sides, franchise clubs, domestic teams, and women&apos;s cricket.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 self-start max-w-full scroll-rail no-scrollbar snap-x">
          {[
            { key: "international", label: "International" },
            { key: "league", label: "League" },
            { key: "domestic", label: "Domestic" },
            { key: "women", label: "Women" },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setType(item.key)}
              className={`snap-start min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
 type === item.key
 ? "bg-white dark:bg-[#131B29] text-slate-900 dark:text-white shadow-sm"
 : "text-slate-600 dark:text-slate-300"
 }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {teams.isLoading ? (
        <TableSkeleton rows={8} />
      ) : teams.isError ? (
        <ErrorState onRetry={() => teams.refetch()} />
      ) : (
        <div className="space-y-8">
          {(teams.data ?? []).map((group) => (
            <section key={group.group}>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 mb-3">
                {group.group}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {group.teams.map((tm) => {
                  const isFav = favouriteTeamIds.includes(tm.id);
                  return (
                    <Link
                      key={tm.id}
                      to={`/team/${tm.id}`}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] hover:border-[#0373B7]/60 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <TeamFlag
                          name={tm.name}
                          shortName={tm.shortName}
                          flag={tm.flag}
                          size="md"
                        />
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {tm.name}
                        </span>
                      </div>
                      {isFav && (
                        <Star className="w-3.5 h-3.5 text-amber-500 shrink-0" fill="currentColor" aria-label="Favourite team" />
                      )}
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function TeamHistoricalStats({
  teamId,
  isFullMember,
}: {
  teamId: string;
  isFullMember: boolean;
}) {
  const defaultFormat = isFullMember ? "test" : "t20";
  const [statsType, setStatsType] = useState("most-runs");
  const [format, setFormat] = useState(defaultFormat);
  const [year, setYear] = useState("all");
  const [opponent, setOpponent] = useState("all");

  useEffect(() => {
    setFormat(isFullMember ? "test" : "t20");
    setYear("all");
    setOpponent("all");
    setStatsType("most-runs");
  }, [teamId, isFullMember]);

  const types = useRecordTypes();
  const stats = useTeamStats({ teamId, statsType, format, year, opponent });
  const filters = stats.data?.filters;

  const rowValue = (row: Record<string, unknown>, key: string): string => {
    const val = row[key];
    if (val === null || val === undefined) return "—";
    if (typeof val === "object") return String((val as Record<string, unknown>).name ?? "—");
    return String(val);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
        <select
          value={statsType}
          onChange={(e) => setStatsType(e.target.value)}
          aria-label="Select team stat type"
          className="col-span-2 sm:col-span-1 w-full sm:w-auto min-h-[42px] px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100"
        >
          {(types.data ?? [{ statsType: "most-runs", name: "Most Runs", category: "Batting" }]).map(
            (t) => (
              <option key={t.statsType} value={t.statsType}>
                {t.name} ({t.category})
              </option>
            )
          )}
        </select>

        <div className="col-span-2 sm:col-span-1 flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 w-fit max-w-full">
          {["test", "odi", "t20"].map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => setFormat(fmt)}
              className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md uppercase cursor-pointer ${
 format === fmt
 ? "bg-[#0B2545] text-white dark:bg-sky-500"
 : "text-slate-600 dark:text-slate-300"
 }`}
            >
              {fmt}
            </button>
          ))}
        </div>

        <select
          value={year}
          onChange={(e) => setYear(e.target.value)}
          aria-label="Filter team stats by year"
          className="w-full sm:w-auto min-h-[42px] px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100"
        >
          <option value="all">All Years</option>
          {(filters?.years ?? [])
            .filter((y) => y !== "all")
            .map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
        </select>

        {filters?.opponents && filters.opponents.length > 0 && (
          <select
            value={opponent}
            onChange={(e) => setOpponent(e.target.value)}
            aria-label="Filter team stats by opponent"
            className="w-full sm:w-auto min-h-[42px] px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100"
          >
            {filters.opponents.map((o) => (
              <option key={o.id} value={o.id}>
                {o.id === "all" ? "vs All Opponents" : `vs ${o.shortName}`}
              </option>
            ))}
          </select>
        )}
      </div>

      {stats.isLoading ? (
        <TableSkeleton rows={8} />
      ) : stats.isError ? (
        <ErrorState onRetry={() => stats.refetch()} />
      ) : !stats.data || stats.data.rows.length === 0 ? (
        <EmptyState
          title="No historical stats available"
          description={
            format !== "t20" && !isFullMember
              ? "Franchise league clubs only publish T20 historical records. Switch format to T20 to inspect available years."
              : "No historical records were returned for this team, format, and year combination (for example, 100-ball leagues are not indexed under T20 team stats)."
          }
        />
      ) : (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] overflow-hidden min-w-0">
          <div className="px-3.5 sm:px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              {stats.data.name} — {format.toUpperCase()}
              {year !== "all" ? ` · ${year}` : " · All Time"}
            </h2>
            <span className="text-xs text-slate-500">
              {stats.data.rows.length} entries
            </span>
          </div>
          <ResponsiveTableWrap>
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {Object.keys(stats.data.rows[0]).map((key, idx) => (
                    <th
                      key={key}
                      className={`px-3 sm:px-4 py-2.5 whitespace-nowrap capitalize ${
 idx === 0
 ? "sticky left-0 z-10 bg-white dark:bg-[#131B29] text-left shadow-[1px_0_0_0_rgba(226,232,240,0.7)] dark:shadow-[1px_0_0_0_rgba(30,41,59,0.9)] sm:shadow-none"
 : "text-right"
 }`}
                    >
                      {key.replace(/_/g, " ")}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {stats.data.rows.map((row, rIdx) => {
                  const keys = Object.keys(row);
                  const playerObj = row.player as Record<string, unknown> | undefined;
                  return (
                    <tr key={rIdx} className="group hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      {keys.map((k, kIdx) => (
                        <td
                          key={k}
                          className={`px-3 sm:px-4 py-2.5 whitespace-nowrap ${
 kIdx === 0
 ? "sticky left-0 z-10 bg-white dark:bg-[#131B29] group-hover:bg-slate-50/90 dark:group-hover:bg-[#192334] text-left font-medium shadow-[1px_0_0_0_rgba(226,232,240,0.7)] dark:shadow-[1px_0_0_0_rgba(30,41,59,0.9)] sm:shadow-none"
 : "text-right text-slate-700 dark:text-slate-300"
 }`}
                        >
                          {k === "player" && playerObj?.id ? (
                            <Link
                              to={`/player/${String(playerObj.id)}`}
                              className="text-[#0373B7] dark:text-sky-400 hover:underline font-medium"
                            >
                              {String(playerObj.name ?? "Player")}
                            </Link>
                          ) : (
                            rowValue(row, k)
                          )}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </ResponsiveTableWrap>
        </div>
      )}
    </div>
  );
}

function deriveClientSeason(match: MatchSummary): string {
  const sName = match.seriesName || "";
  const span = sName.match(/\b((?:19|20)\d{2})\s*[-–/]\s*(\d{2}|\d{4})\b/);
  if (span) {
    const y2 = span[2].length === 4 ? span[2].slice(2) : span[2];
    return `${span[1]}–${y2}`;
  }
  const single = sName.match(/\b((?:19|20)\d{2})\b/);
  if (single) return single[1];
  if (match.startTime) {
    const d = new Date(match.startTime);
    if (!Number.isNaN(d.getTime())) return String(d.getUTCFullYear());
  }
  return "Other";
}

function deriveClientYear(match: MatchSummary): string {
  if (match.startTime) {
    const d = new Date(match.startTime);
    if (!Number.isNaN(d.getTime())) return String(d.getUTCFullYear());
  }
  const y = (match.seriesName || "").match(/\b((?:19|20)\d{2})\b/);
  return y ? y[1] : "";
}

const RESULTS_PAGE_SIZE = 24;

function TeamResultsView({
  teamId,
  data,
  isLoading,
  isError,
  onRetry,
  onOpenHistoricalStats,
}: {
  teamId: string;
  data?: TeamResultsResponse;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onOpenHistoricalStats: () => void;
}) {
  const [season, setSeason] = useState("all");
  const [year, setYear] = useState("all");
  const [tournament, setTournament] = useState("all");
  const [format, setFormat] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [opponent, setOpponent] = useState("all");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [visibleCount, setVisibleCount] = useState(RESULTS_PAGE_SIZE);

  useEffect(() => {
    setSeason("all");
    setYear("all");
    setTournament("all");
    setFormat("all");
    setStatusFilter("all");
    setOpponent("all");
    setSortOrder("newest");
    setVisibleCount(RESULTS_PAGE_SIZE);
  }, [teamId]);

  useEffect(() => {
    setVisibleCount(RESULTS_PAGE_SIZE);
  }, [season, year, tournament, format, statusFilter, opponent, sortOrder]);

  const allMatches = data?.matches ?? [];
  const availableSeasons = data?.availableSeasons ?? [];
  const availableYears = data?.availableYears ?? [];
  const availableTournaments = data?.availableTournaments ?? [];
  const availableFormats = data?.availableFormats ?? [];
  const availableOpponents = data?.availableOpponents ?? [];

  const filteredMatches = useMemo(() => {
    const list = allMatches.filter((m) => {
      if (season !== "all" && deriveClientSeason(m) !== season) return false;
      if (year !== "all" && deriveClientYear(m) !== year) return false;
      if (tournament !== "all" && (m.seriesId || m.seriesName) !== tournament) return false;
      if (format !== "all" && m.format !== format) return false;
      if (statusFilter === "COMPLETED" && m.status !== "COMPLETED") return false;
      if (statusFilter === "ABANDONED" && m.status !== "ABANDONED") return false;
      if (opponent !== "all") {
        const opp = m.team1.id === teamId ? m.team2 : m.team1;
        if (opp.id !== opponent) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      const ta = a.startTime ? new Date(a.startTime).getTime() : 0;
      const tb = b.startTime ? new Date(b.startTime).getTime() : 0;
      const diff = ta !== tb ? ta - tb : Number(a.id) - Number(b.id);
      return sortOrder === "newest" ? -diff : diff;
    });

    return list;
  }, [allMatches, season, year, tournament, format, statusFilter, opponent, sortOrder, teamId]);

  const visibleMatches = useMemo(
    () => filteredMatches.slice(0, visibleCount),
    [filteredMatches, visibleCount]
  );

  // Group visible matches chronologically by season + tournament heading
  const groupedSections = useMemo(() => {
    const groups: { key: string; title: string; season: string; matches: MatchSummary[]; totalInGroup: number }[] = [];
    const totalCounts = new Map<string, number>();

    for (const m of filteredMatches) {
      const sLabel = deriveClientSeason(m);
      const tName = m.seriesName || sLabel;
      const key = `${sLabel}::${tName}`;
      totalCounts.set(key, (totalCounts.get(key) ?? 0) + 1);
    }

    const indexByKey = new Map<string, number>();
    for (const m of visibleMatches) {
      const sLabel = deriveClientSeason(m);
      const tName = m.seriesName || sLabel;
      const key = `${sLabel}::${tName}`;
      const existingIdx = indexByKey.get(key);
      if (existingIdx !== undefined) {
        groups[existingIdx].matches.push(m);
      } else {
        indexByKey.set(key, groups.length);
        groups.push({
          key,
          title: tName,
          season: sLabel,
          matches: [m],
          totalInGroup: totalCounts.get(key) ?? 1,
        });
      }
    }

    return groups;
  }, [filteredMatches, visibleMatches]);

  const hasActiveFilters =
    season !== "all" ||
    year !== "all" ||
    tournament !== "all" ||
    format !== "all" ||
    statusFilter !== "all" ||
    opponent !== "all";

  const clearFilters = () => {
    setSeason("all");
    setYear("all");
    setTournament("all");
    setFormat("all");
    setStatusFilter("all");
    setOpponent("all");
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-10 rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <MatchCardSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        message="Unable to load historical match results for this team."
        onRetry={onRetry}
      />
    );
  }

  if (allMatches.length === 0) {
    return (
      <EmptyState
        title="No match results available"
        description="No completed or abandoned matches were returned by the cricket data provider for this team."
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Season quick-selector strip */}
      {availableSeasons.length > 0 && (
        <div className="flex items-center gap-1.5 scroll-rail no-scrollbar snap-x pb-1">
          <button
            type="button"
            onClick={() => setSeason("all")}
            className={`snap-start min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              season === "all"
                ? "bg-[#0B2545] text-white border-[#0B2545] dark:bg-sky-500 dark:border-sky-500"
                : "bg-white dark:bg-[#131B29] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0373B7]/60"
            }`}
          >
            All Seasons
          </button>
          {availableSeasons.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSeason(s)}
              className={`snap-start min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                season === s
                  ? "bg-[#0B2545] text-white border-[#0B2545] dark:bg-sky-500 dark:border-sky-500"
                  : "bg-white dark:bg-[#131B29] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0373B7]/60"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Filter bar */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2 sm:gap-2.5">
        {availableYears.length > 1 && (
          <select
            value={year}
            onChange={(e) => setYear(e.target.value)}
            aria-label="Filter results by year"
            className="w-full sm:w-auto min-h-[42px] px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100"
          >
            <option value="all">All Years</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        )}

        {availableTournaments.length > 1 && (
          <select
            value={tournament}
            onChange={(e) => setTournament(e.target.value)}
            aria-label="Filter results by tournament"
            className="w-full sm:w-auto sm:max-w-[240px] min-h-[42px] px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100"
          >
            <option value="all">All Tournaments</option>
            {availableTournaments.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.count})
              </option>
            ))}
          </select>
        )}

        {availableFormats.length > 1 && (
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value)}
            aria-label="Filter results by format"
            className="w-full sm:w-auto min-h-[42px] px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100"
          >
            <option value="all">All Formats</option>
            {availableFormats.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        )}

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter results by match status"
          className="w-full sm:w-auto min-h-[42px] px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100"
        >
          <option value="all">All Results</option>
          <option value="COMPLETED">Completed</option>
          <option value="ABANDONED">Abandoned / NR</option>
        </select>

        {availableOpponents.length > 0 && (
          <select
            value={opponent}
            onChange={(e) => setOpponent(e.target.value)}
            aria-label="Filter results by opponent"
            className="w-full sm:w-auto sm:max-w-[200px] min-h-[42px] px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100"
          >
            <option value="all">All Opponents</option>
            {availableOpponents.map((o) => (
              <option key={o.id} value={o.id}>
                vs {o.name} ({o.count})
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          onClick={() => setSortOrder((prev) => (prev === "newest" ? "oldest" : "newest"))}
          className="col-span-2 sm:col-span-1 sm:ml-auto inline-flex items-center justify-center gap-1.5 px-3 min-h-[42px] py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-700 dark:text-slate-200 hover:border-[#0373B7]/60 cursor-pointer"
        >
          <ArrowDownUp className="w-3.5 h-3.5" aria-hidden="true" />
          {sortOrder === "newest" ? "Newest first" : "Oldest first"}
        </button>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="col-span-2 sm:col-span-1 text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline cursor-pointer px-1 min-h-[36px] text-center sm:text-left"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Results count summary & honest provider note */}
      <div className="space-y-1">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Showing {filteredMatches.length} of {allMatches.length}{" "}
          {allMatches.length === 1 ? "match" : "matches"}
          {availableSeasons.length > 0 && (
            <>
              {" "}
              across {availableSeasons.length}{" "}
              {availableSeasons.length === 1 ? "season" : "seasons"}
            </>
          )}
        </p>
        {data?.meta?.providerNote && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
            <span>{data.meta.providerNote}</span>
            {data.meta.franchiseCompetition?.statsAvailableInTeamStats && (
              <button
                type="button"
                onClick={onOpenHistoricalStats}
                className="font-semibold text-[#0373B7] dark:text-sky-400 hover:underline cursor-pointer"
              >
                View Historical Stats →
              </button>
            )}
          </div>
        )}
      </div>

      {/* Chronologically grouped season/tournament sections */}
      {filteredMatches.length === 0 ? (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-8 text-center">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            No matches match the selected filters
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-3 px-4 py-2 text-xs font-medium rounded-md bg-[#0B2545] text-white dark:bg-sky-500 cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="space-y-7">
          {groupedSections.map((section) => (
            <section key={section.key} className="space-y-3">
              <div className="flex items-baseline justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-2">
                <h2 className="font-display text-base md:text-lg font-bold text-slate-900 dark:text-slate-100">
                  {section.title}
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                  {section.totalInGroup}{" "}
                  {section.totalInGroup === 1 ? "match" : "matches"}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {section.matches.map((m) => (
                  <MatchCard key={m.id} match={m} />
                ))}
              </div>
            </section>
          ))}

          {visibleMatches.length < filteredMatches.length && (
            <div className="flex flex-col items-center gap-2 pt-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Showing {visibleMatches.length} of {filteredMatches.length} matches
              </p>
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + RESULTS_PAGE_SIZE)}
                className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 text-xs font-semibold rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100 hover:border-[#0373B7] transition-colors cursor-pointer"
              >
                Load more matches
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function TeamProfilePage() {
  const { teamId = "" } = useParams();
  const [tab, setTab] = useState<"schedule" | "results" | "squad" | "stats" | "news">("schedule");
  const details = useTeamDetails(teamId);
  const schedule = useTeamSchedule(teamId);
  const results = useTeamResults(teamId, tab === "results");
  const players = useTeamPlayers(teamId, tab === "squad");
  const { favouriteTeamIds, toggleFavouriteTeam } = usePreferences();

  const isFav = favouriteTeamIds.includes(teamId);

  if (details.isLoading) return <TableSkeleton rows={6} />;
  if (details.isError || !details.data) return <ErrorState onRetry={() => details.refetch()} />;

  const t = details.data;

  return (
    <div className="space-y-6">
      <Link
        to="/teams"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#0373B7]"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        All teams
      </Link>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            <TeamFlag name={t.name} shortName={t.shortName} flag={t.flag} size="lg" />
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl md:text-3xl font-bold text-slate-900 dark:text-white break-words leading-tight">
                {t.name}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t.shortName ? `${t.shortName} · ` : ""}
                {t.isFullMember ? "Full Member" : "Cricket Team"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => toggleFavouriteTeam(teamId)}
            className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 min-h-[44px] py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
 isFav
 ? "bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/40"
 : "bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50"
 }`}
          >
            <Star className="w-3.5 h-3.5" fill={isFav ? "currentColor" : "none"} aria-hidden="true" />
            {isFav ? "Favourite team" : "Add to favourites"}
          </button>
        </div>

        <div className="flex items-center gap-1 mt-5 sm:mt-6 pt-3 border-t border-slate-100 dark:border-slate-800 scroll-rail no-scrollbar snap-x">
          {[
            { key: "schedule", label: "Schedule" },
            { key: "results", label: "Results" },
            { key: "squad", label: "Squad" },
            { key: "stats", label: "Historical Stats" },
            { key: "news", label: "News" },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as typeof tab)}
              className={`snap-start min-h-[44px] px-3.5 py-2 text-xs md:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
 tab === item.key
 ? "bg-[#0B2545] text-white dark:bg-sky-500"
 : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
 }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === "schedule" &&
        (schedule.isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <MatchCardSkeleton key={i} />
            ))}
          </div>
        ) : (schedule.data?.matches?.length ?? 0) === 0 ? (
          <EmptyState title="No upcoming matches scheduled" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {schedule.data!.matches.map((m) => (
              <MatchCard key={m.id} match={m} />
            ))}
          </div>
        ))}

      {tab === "results" && (
        <TeamResultsView
          teamId={teamId}
          data={results.data}
          isLoading={results.isLoading}
          isError={results.isError}
          onRetry={() => results.refetch()}
          onOpenHistoricalStats={() => setTab("stats")}
        />
      )}

      {tab === "squad" &&
        (players.isLoading ? (
          <TableSkeleton rows={8} />
        ) : players.isError ? (
          <ErrorState onRetry={() => players.refetch()} />
        ) : !players.data || players.data.groups.length === 0 ? (
          <EmptyState title="No squad roster available" />
        ) : (
          <div className="space-y-6">
            {players.data.groups.map((grp) => (
              <section key={grp.title}>
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wide mb-3">
                  {grp.title} ({grp.players.length})
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                  {grp.players.map((pl) => (
                    <Link
                      key={pl.id}
                      to={`/player/${pl.id}`}
                      className="flex items-center gap-3 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] hover:border-[#0373B7]/60 transition-colors"
                    >
                      <PlayerAvatar name={pl.name} image={pl.image} size="md" />
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {pl.name}
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            ))}
          </div>
        ))}

      {tab === "stats" && (
        <TeamHistoricalStats teamId={teamId} isFullMember={t.isFullMember} />
      )}

      {tab === "news" &&
        (t.news.length === 0 ? (
          <EmptyState title="No recent team news" />
        ) : (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] divide-y divide-slate-100 dark:divide-slate-800">
            {t.news.map((n) => (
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
        ))}
    </div>
  );
}
