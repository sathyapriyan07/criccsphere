import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  useLiveMatches,
  useRecentMatches,
  useRecordYears,
  useSeriesArchive,
  useSeriesMatches,
  useUpcomingMatches,
} from "@/src/hooks/useCricket";
import { MatchCard } from "@/src/components/match/MatchCard";
import {
  EmptyState,
  ErrorState,
  MatchCardSkeleton,
} from "@/src/components/ui/Feedback";

type Mode = "live" | "recent" | "upcoming" | "archive";

function HistoricalArchiveBrowser() {
  const yearsQuery = useRecordYears();
  const years = yearsQuery.data?.years ?? [];
  const defaultYear = years[1] || years[0] || String(new Date().getFullYear() - 1);

  const [selectedYear, setSelectedYear] = useState<string>(defaultYear);
  const [selectedSeriesId, setSelectedSeriesId] = useState<string>("");
  const [formatFilter, setFormatFilter] = useState<string>("ALL");
  const [matchSearch, setMatchSearch] = useState<string>("");

  const archiveQuery = useSeriesArchive(selectedYear, Boolean(selectedYear));
  const seriesOptions = archiveQuery.data?.series ?? [];
  const activeSeriesId =
    selectedSeriesId && seriesOptions.some((s) => s.id === selectedSeriesId)
      ? selectedSeriesId
      : seriesOptions[0]?.id || "";

  const matchesQuery = useSeriesMatches(activeSeriesId);
  const rawMatches = matchesQuery.data?.matches ?? [];

  const filteredMatches = useMemo(() => {
    const q = matchSearch.trim().toLowerCase();
    return rawMatches.filter((m) => {
      if (formatFilter !== "ALL" && m.format !== formatFilter) return false;
      if (
        q &&
        !m.team1.name.toLowerCase().includes(q) &&
        !m.team2.name.toLowerCase().includes(q) &&
        !(m.venue?.name || "").toLowerCase().includes(q) &&
        !(m.venue?.city || "").toLowerCase().includes(q) &&
        !(m.description || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [rawMatches, formatFilter, matchSearch]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center gap-2.5 sm:gap-3 p-3 sm:p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29]">
        <select
          value={selectedYear}
          onChange={(e) => {
            setSelectedYear(e.target.value);
            setSelectedSeriesId("");
          }}
          aria-label="Select historical year"
          className="w-full lg:w-auto min-h-[42px] px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100"
        >
          {years.length === 0 ? (
            <option value={selectedYear}>{selectedYear}</option>
          ) : (
            years.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))
          )}
        </select>

        <select
          value={activeSeriesId}
          onChange={(e) => setSelectedSeriesId(e.target.value)}
          disabled={archiveQuery.isLoading || seriesOptions.length === 0}
          aria-label="Select series from year"
          className="w-full sm:col-span-2 lg:col-span-1 lg:flex-1 lg:min-w-[220px] lg:max-w-md min-h-[42px] px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100"
        >
          {archiveQuery.isLoading ? (
            <option>Loading series...</option>
          ) : seriesOptions.length === 0 ? (
            <option>No archived series</option>
          ) : (
            seriesOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))
          )}
        </select>

        <select
          value={formatFilter}
          onChange={(e) => setFormatFilter(e.target.value)}
          aria-label="Filter archive matches by format"
          className="w-full lg:w-auto min-h-[42px] px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100"
        >
          <option value="ALL">All Formats</option>
          <option value="TEST">Test</option>
          <option value="ODI">ODI</option>
          <option value="T20">T20</option>
          <option value="T10">T10</option>
        </select>

        <input
          type="search"
          value={matchSearch}
          onChange={(e) => setMatchSearch(e.target.value)}
          placeholder="Filter by team or venue..."
          aria-label="Filter matches by team or venue"
          className="w-full lg:w-auto lg:min-w-[180px] min-h-[42px] px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100"
        />
      </div>

      {archiveQuery.isError ? (
        <ErrorState onRetry={() => archiveQuery.refetch()} />
      ) : matchesQuery.isLoading || archiveQuery.isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <MatchCardSkeleton key={i} />
          ))}
        </div>
      ) : matchesQuery.isError ? (
        <ErrorState onRetry={() => matchesQuery.refetch()} />
      ) : filteredMatches.length === 0 ? (
        <EmptyState
          title="No archived matches found"
          description="Try selecting another series or clearing the team/format filter."
        />
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Showing {filteredMatches.length} of {rawMatches.length} archived matches
            </span>
            {activeSeriesId && (
              <Link
                to={`/series/${activeSeriesId}`}
                className="text-[#0373B7] dark:text-sky-400 hover:underline font-medium whitespace-nowrap"
              >
                Open series page →
              </Link>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredMatches.map((m) => (
              <MatchCard key={m.id} match={m} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function MatchesListPage({ mode }: { mode: Mode }) {
  const [selectedType, setSelectedType] = useState<string>("All");
  const live = useLiveMatches();
  const recent = useRecentMatches();
  const upcoming = useUpcomingMatches();

  const activeQuery = mode === "live" ? live : mode === "recent" ? recent : upcoming;
  const groups = activeQuery.data?.groups ?? [];
  const availableTypes = ["All", ...(activeQuery.data?.typesAvailable ?? [])];

  const filteredGroups =
    selectedType === "All"
      ? groups
      : groups.filter((g) => g.type.toLowerCase() === selectedType.toLowerCase());

  const title =
    mode === "live"
      ? "Live Cricket Scores"
      : mode === "recent"
        ? "Recent Match Results"
        : mode === "archive"
          ? "Historical Match Archive"
          : "Upcoming Fixtures";

  const subtitle =
    mode === "live"
      ? "Automatically refreshes every 20 seconds while matches are in progress."
      : mode === "recent"
        ? "Completed international, league, domestic, and women's matches."
        : mode === "archive"
          ? "Browse past tournaments, series, and historical match scorecards by year."
          : "Scheduled upcoming matches across all circuits.";

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {subtitle}
          </p>
        </div>

        {/* Route switch tabs */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 self-start max-w-full w-full sm:w-auto scroll-rail no-scrollbar snap-x">
          {[
            { to: "/live-scores", label: "Live", key: "live" },
            { to: "/matches", label: "Results", key: "recent" },
            { to: "/fixtures", label: "Fixtures", key: "upcoming" },
            { to: "/matches/archive", label: "Archive", key: "archive" },
          ].map((tab) => (
            <Link
              key={tab.key}
              to={tab.to}
              className={`snap-start inline-flex items-center justify-center flex-1 sm:flex-initial min-h-[40px] px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
 mode === tab.key
 ? "bg-white dark:bg-[#131B29] text-slate-900 dark:text-white shadow-sm"
 : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
 }`}
            >
              {tab.label}
            </Link>
          ))}
        </div>
      </div>

      {mode === "archive" ? (
        <HistoricalArchiveBrowser />
      ) : (
        <>
          {availableTypes.length > 1 && (
            <div className="flex items-center gap-2 scroll-rail no-scrollbar snap-x pb-1">
              {availableTypes.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setSelectedType(type)}
                  className={`snap-start min-h-[40px] px-3.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
 selectedType === type
 ? "bg-[#0B2545] text-white border-[#0B2545] dark:bg-sky-500 dark:border-sky-500"
 : "bg-white dark:bg-[#131B29] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400"
 }`}
                >
                  {type}
                </button>
              ))}
            </div>
          )}

          {activeQuery.isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <MatchCardSkeleton key={i} />
              ))}
            </div>
          ) : activeQuery.isError ? (
            <ErrorState
              message={activeQuery.error.message}
              onRetry={() => activeQuery.refetch()}
            />
          ) : filteredGroups.length === 0 ? (
            <EmptyState
              title="No matches found"
              description="There are no matches matching your selected category right now."
              action={
                selectedType !== "All" ? (
                  <button
                    type="button"
                    onClick={() => setSelectedType("All")}
                    className="px-4 py-2 text-xs font-medium rounded-md bg-[#0373B7] text-white cursor-pointer"
                  >
                    Show all categories
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="space-y-8">
              {filteredGroups.map((group) => (
                <div key={group.type} className="space-y-5">
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-2">
                    {group.type}
                  </h2>
                  {group.series.map((ser) => (
                    <div key={ser.id} className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          to={`/series/${ser.id}`}
                          className="text-sm font-semibold text-[#0373B7] dark:text-sky-400 hover:underline truncate"
                        >
                          {ser.name}
                        </Link>
                        <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                          {ser.matches.length}{" "}
                          {ser.matches.length === 1 ? "match" : "matches"}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {ser.matches.map((match) => (
                          <MatchCard key={match.id} match={match} />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
