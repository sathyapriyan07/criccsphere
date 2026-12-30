import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Info, MapPin, Star } from "lucide-react";
import {
  useFranchiseCoverage,
  useRecordYears,
  useSeriesArchive,
  useSeriesDetails,
  useSeriesList,
  useSeriesMatches,
  useSeriesNews,
  useSeriesPointsTable,
  useSeriesStats,
  useSeriesVenues,
} from "@/src/hooks/useCricket";
import type { CoverageStatus } from "@/src/types/cricket";
import {
  EmptyState,
  ErrorState,
  MatchCardSkeleton,
  ResponsiveTableWrap,
  TableSkeleton,
} from "@/src/components/ui/Feedback";
import { MatchCard } from "@/src/components/match/MatchCard";
import { TeamFlag } from "@/src/components/ui/Media";
import { usePreferences } from "@/src/stores/preferences";
import { formatNrr } from "@/src/utils/format";

function CoverageLabel({ status }: { status: CoverageStatus }) {
  const tone =
    status === "complete"
      ? "text-[#15803D] dark:text-emerald-400"
      : status === "partial"
        ? "text-amber-700 dark:text-amber-400"
        : "text-slate-500 dark:text-slate-400";
  const label =
    status === "complete"
      ? "Complete"
      : status === "partial"
        ? "Partial"
        : "Unavailable";
  return <span className={`font-semibold text-[11px] uppercase tracking-wide ${tone}`}>{label}</span>;
}

function FranchiseCoverageView() {
  const coverage = useFranchiseCoverage();

  if (coverage.isLoading) {
    return <TableSkeleton rows={8} />;
  }
  if (coverage.isError || !coverage.data) {
    return <ErrorState onRetry={() => coverage.refetch()} />;
  }

  const d = coverage.data;
  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-4 space-y-2">
        <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
          Historical Data Coverage Registry
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          Independent verification across 9 franchise competitions using real provider responses.{" "}
          <span className="font-medium">/series/archive</span> currently excludes franchise T20
          leagues, so historical seasons are discovered via{" "}
          <span className="font-medium">/teams/stats</span>,{" "}
          <span className="font-medium">/teams/results</span>,{" "}
          <span className="font-medium">/series/matches</span>, and{" "}
          <span className="font-medium">/players/form</span>.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {d.competitions.map((comp) => {
          const verifiedRange =
            comp.verifiedStatsYears.length > 0
              ? `${comp.verifiedStatsYears[comp.verifiedStatsYears.length - 1]}–${comp.verifiedStatsYears[0]} (${comp.verifiedStatsYears.length} yrs)`
              : "None";
          return (
            <section
              key={comp.id}
              className="min-w-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="min-w-0">
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white break-words">
                    {comp.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {comp.country} · {comp.format} · Since {comp.inauguralYear}
                  </p>
                </div>
                <CoverageLabel status={comp.status} />
              </div>

              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-2 text-xs">
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Season Stats</dt>
                  <dd className="mt-0.5">
                    <CoverageLabel status={comp.categories.teamSeasonStats} />
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Match History</dt>
                  <dd className="mt-0.5">
                    <CoverageLabel status={comp.categories.matchHistory} />
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Scorecards</dt>
                  <dd className="mt-0.5">
                    <CoverageLabel status={comp.categories.scorecards} />
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Player Stats</dt>
                  <dd className="mt-0.5">
                    <CoverageLabel status={comp.categories.playerStats} />
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Squads</dt>
                  <dd className="mt-0.5">
                    <CoverageLabel status={comp.categories.squads} />
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Series Archive</dt>
                  <dd className="mt-0.5">
                    <CoverageLabel status={comp.categories.seriesArchive} />
                  </dd>
                </div>
              </dl>

              <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800 pt-3">
                <p>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Verified stats years:
                  </span>{" "}
                  {verifiedRange}
                </p>
                {comp.missingStatsYears.length > 0 && (
                  <p className="text-slate-500 dark:text-slate-400 break-words">
                    Missing stats years: {comp.missingStatsYears.slice(0, 10).join(", ")}
                    {comp.missingStatsYears.length > 10 ? "…" : ""}
                  </p>
                )}
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
                  {comp.note}
                </p>
              </div>

              {comp.activeSeries.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Active / Upcoming Series
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {comp.activeSeries.map((s) => (
                      <Link
                        key={s.id}
                        to={`/series/${s.id}`}
                        className="inline-flex items-center min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-md border border-[#0373B7]/30 bg-[#0373B7]/5 text-[#0373B7] dark:text-sky-400 hover:bg-[#0373B7]/10"
                      >
                        {s.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Franchise Clubs (open for Results &amp; Historical Stats)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {comp.teams.map((tm) => (
                    <Link
                      key={tm.id}
                      to={`/team/${tm.id}`}
                      className="inline-flex items-center min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A] text-slate-800 dark:text-slate-200 hover:border-[#0373B7] hover:text-[#0373B7]"
                    >
                      {tm.name}
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export function SeriesDirectoryPage() {
  const [selectedYear, setSelectedYear] = useState<string>("current");
  const [compType, setCompType] = useState<string>("all");
  const [formatFilter, setFormatFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"default" | "newest" | "oldest" | "az">("default");

  const yearsQuery = useRecordYears();
  const availableYears = yearsQuery.data?.years ?? [];
  const quickYears = availableYears.slice(0, 6);

  const isFranchiseRegistry = selectedYear === "franchises";
  const isArchive = selectedYear !== "current" && !isFranchiseRegistry;
  const currentSeries = useSeriesList(compType);
  const archiveSeries = useSeriesArchive(selectedYear, isArchive);

  const { followedSeriesIds, toggleFollowedSeries } = usePreferences();

  const rawItems = isArchive
    ? archiveSeries.data?.series ?? []
    : currentSeries.data ?? [];

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = rawItems.filter((s) => {
      if (isArchive && compType !== "all") {
        if ((s.competitionType || "").toLowerCase() !== compType.toLowerCase()) {
          return false;
        }
      }
      if (formatFilter !== "ALL") {
        if (s.formatHint !== formatFilter) return false;
      }
      if (q && !s.name.toLowerCase().includes(q)) return false;
      return true;
    });

    const sorted = [...filtered];
    if (sortBy === "az") {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === "newest") {
      sorted.sort((a, b) => (b.startDate || "").localeCompare(a.startDate || ""));
    } else if (sortBy === "oldest") {
      sorted.sort((a, b) => (a.startDate || "").localeCompare(b.startDate || ""));
    }
    return sorted;
  }, [rawItems, isArchive, compType, formatFilter, search, sortBy]);

  const isLoading = isArchive ? archiveSeries.isLoading : currentSeries.isLoading;
  const isError = isArchive ? archiveSeries.isError : currentSeries.isError;
  const refetch = () => (isArchive ? archiveSeries.refetch() : currentSeries.refetch());

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4 space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Series &amp; Tournament Archive
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Browse ongoing competitions and historical series going back decades.
            </p>
          </div>
          <Link
            to="/matches/archive"
            className="text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline whitespace-nowrap"
          >
            Browse Historical Matches →
          </Link>
        </div>

        {/* Dynamic Year Selector */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 scroll-rail no-scrollbar snap-x max-w-full">
            <button
              type="button"
              onClick={() => setSelectedYear("current")}
              className={`snap-start min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
 selectedYear === "current"
 ? "bg-white dark:bg-[#131B29] text-slate-900 dark:text-white shadow-sm"
 : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
 }`}
            >
              Current
            </button>
            <button
              type="button"
              onClick={() => setSelectedYear("franchises")}
              className={`snap-start min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
 isFranchiseRegistry
 ? "bg-[#0B2545] text-white dark:bg-sky-500 shadow-sm"
 : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
 }`}
            >
              Franchise Leagues
            </button>
            {quickYears.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedYear(yr)}
                className={`snap-start min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
 selectedYear === yr
 ? "bg-[#0B2545] text-white dark:bg-sky-500 shadow-sm"
 : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
 }`}
              >
                {yr}
              </button>
            ))}
          </div>

          {availableYears.length > 0 && (
            <select
              value={isArchive ? selectedYear : ""}
              onChange={(e) => setSelectedYear(e.target.value || "current")}
              aria-label="Select archive year"
              className="w-full sm:w-auto min-h-[42px] px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0373B7]"
            >
              <option value="">All Archive Years...</option>
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Competition Type, Format, Search & Sort Controls */}
        {!isFranchiseRegistry && (
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
          <div className="col-span-2 sm:col-span-1 flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 scroll-rail no-scrollbar snap-x max-w-full">
            {[
              { key: "all", label: "All Types" },
              { key: "international", label: "International" },
              { key: "league", label: "Leagues" },
              { key: "domestic", label: "Domestic" },
              { key: "women", label: "Women" },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setCompType(t.key)}
                className={`snap-start min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
 compType === t.key
 ? "bg-white dark:bg-[#131B29] text-slate-900 dark:text-white shadow-sm"
 : "text-slate-600 dark:text-slate-300"
 }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <select
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value)}
            aria-label="Filter by format"
            className="w-full sm:w-auto min-h-[42px] px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100"
          >
            <option value="ALL">All Formats</option>
            <option value="TEST">Test</option>
            <option value="ODI">ODI</option>
            <option value="T20">T20</option>
            <option value="T10">T10</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort series"
            className="w-full sm:w-auto min-h-[42px] px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100"
          >
            <option value="default">Sort: Provider order</option>
            <option value="newest">Sort: Newest start date</option>
            <option value="oldest">Sort: Oldest start date</option>
            <option value="az">Sort: A–Z</option>
          </select>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search series, tour, World Cup..."
            aria-label="Search series"
            className="col-span-2 sm:col-span-1 w-full sm:flex-1 sm:min-w-[200px] min-h-[42px] px-3.5 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0373B7]"
          />
        </div>
        )}
      </div>

      {/* Transparent coverage notice when browsing archive */}
      {isArchive && (
        <div className="flex items-start gap-2.5 px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] text-xs text-slate-600 dark:text-slate-300">
          <Info className="w-4 h-4 text-[#0373B7] dark:text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            Showing archived series returned by the provider for{" "}
            <strong>{selectedYear}</strong>
            {archiveSeries.data ? ` (${archiveSeries.data.totalCount} total)` : ""}.
            The provider&apos;s archive feed excludes franchise T20 leagues (BBL, IPL, SA20, PSL, CPL, BPL, LPL, The Hundred, MLC).{" "}
            <button
              type="button"
              onClick={() => setSelectedYear("franchises")}
              className="font-semibold text-[#0373B7] dark:text-sky-400 hover:underline cursor-pointer"
            >
              Open Franchise Leagues coverage →
            </button>
          </p>
        </div>
      )}

      {isFranchiseRegistry ? (
        <FranchiseCoverageView />
      ) : isLoading ? (
        <TableSkeleton rows={10} />
      ) : isError ? (
        <ErrorState onRetry={refetch} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No matching series in this view"
          description={
            isArchive
              ? `No archived competitions matched your filters for ${selectedYear}. Try clearing the competition type or format filter.`
              : "Try another search term or competition type."
          }
          action={
            <button
              type="button"
              onClick={() => {
                setCompType("all");
                setFormatFilter("ALL");
                setSearch("");
              }}
              className="px-4 py-2 text-xs font-medium rounded-md bg-[#0373B7] text-white cursor-pointer"
            >
              Reset filters
            </button>
          }
        />
      ) : (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((s) => {
            const followed = followedSeriesIds.includes(s.id);
            return (
              <div
                key={`${s.source || "s"}-${s.id}`}
                className="flex items-center justify-between gap-3 px-3.5 sm:px-5 py-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
              >
                <Link to={`/series/${s.id}`} className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-[#0373B7] line-clamp-2 sm:truncate leading-snug">
                    {s.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {[
                      s.competitionType,
                      s.formatHint,
                      s.dateRange || (s.year ? `Season ${s.year}` : null),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </Link>
                <button
                  type="button"
                  onClick={() => toggleFollowedSeries(s.id)}
                  aria-label={followed ? `Unfollow ${s.name}` : `Follow ${s.name}`}
                  className={`w-11 h-11 inline-flex items-center justify-center rounded-md border transition-colors cursor-pointer shrink-0 ${
 followed
 ? "text-amber-500 border-amber-300 bg-amber-50 dark:bg-amber-500/10 dark:border-amber-500/40"
 : "text-slate-400 border-slate-200 dark:border-slate-700 hover:text-slate-700 dark:hover:text-slate-200"
 }`}
                >
                  <Star className="w-4 h-4" fill={followed ? "currentColor" : "none"} aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function SeriesDetailPage() {
  const { seriesId = "" } = useParams();
  const [tab, setTab] = useState<"matches" | "table" | "stats" | "squads" | "venues" | "news">("matches");
  const [statsType, setStatsType] = useState("most-runs");
  const [statsTypeOptions, setStatsTypeOptions] = useState<
    { statsType: string; name: string; category: string }[]
  >([]);
  const [statusFilter, setStatusFilter] = useState<"ALL" | "LIVE" | "UPCOMING" | "COMPLETED">("ALL");
  const details = useSeriesDetails(seriesId);
  const matches = useSeriesMatches(seriesId);
  const points = useSeriesPointsTable(seriesId);
  const seriesStats = useSeriesStats(seriesId, statsType, tab === "stats");
  const seriesVenues = useSeriesVenues(seriesId, tab === "venues");
  const seriesNews = useSeriesNews(seriesId, tab === "news");
  const { followedSeriesIds, toggleFollowedSeries } = usePreferences();

  useEffect(() => {
    setStatsTypeOptions([]);
    setStatsType("most-runs");
  }, [seriesId]);

  useEffect(() => {
    if (seriesStats.data?.availableTypes && seriesStats.data.availableTypes.length > 0) {
      setStatsTypeOptions(seriesStats.data.availableTypes);
    }
  }, [seriesStats.data?.availableTypes]);

  const availableStatTypes =
    seriesStats.data?.availableTypes && seriesStats.data.availableTypes.length > 0
      ? seriesStats.data.availableTypes
      : statsTypeOptions;

  const followed = followedSeriesIds.includes(seriesId);

  if (details.isLoading) {
    return <TableSkeleton rows={8} />;
  }

  if (details.isError || !details.data) {
    return <ErrorState onRetry={() => details.refetch()} />;
  }

  const s = details.data;
  const allSeriesMatches = matches.data?.matches ?? [];
  const filteredSeriesMatches =
    statusFilter === "ALL"
      ? allSeriesMatches
      : allSeriesMatches.filter((m) => m.status === statusFilter);

  return (
    <div className="space-y-6">
      <Link
        to="/series"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#0373B7]"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        All series
      </Link>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3.5 sm:gap-4">
          <div className="min-w-0">
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
              {s.category || "Series"}
              {s.startDate && s.endDate ? ` · ${s.startDate} to ${s.endDate}` : ""}
            </p>
            <h1 className="font-display text-xl sm:text-2xl md:text-3xl font-bold text-slate-900 dark:text-white break-words leading-tight">
              {s.name}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => toggleFollowedSeries(seriesId)}
            className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 min-h-[44px] py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
 followed
 ? "bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/40"
 : "bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50"
 }`}
          >
            <Star className="w-3.5 h-3.5" fill={followed ? "currentColor" : "none"} aria-hidden="true" />
            {followed ? "Following" : "Follow series"}
          </button>
        </div>

        <div className="flex items-center gap-1 mt-5 sm:mt-6 border-t border-slate-100 dark:border-slate-800 pt-3 scroll-rail no-scrollbar snap-x">
          {[
            { key: "matches", label: "Matches & Results" },
            { key: "table", label: "Points Table" },
            { key: "stats", label: "Stats" },
            { key: "squads", label: "Teams & Squads" },
            { key: "venues", label: "Venues" },
            { key: "news", label: "News" },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key as typeof tab)}
              className={`snap-start min-h-[44px] px-3.5 py-2 text-xs md:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === t.key
                  ? "bg-[#0B2545] text-white dark:bg-sky-500"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === "matches" &&
        (matches.isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <MatchCardSkeleton key={i} />
            ))}
          </div>
        ) : matches.isError ? (
          <ErrorState onRetry={() => matches.refetch()} />
        ) : allSeriesMatches.length === 0 ? (
          <EmptyState title="No matches listed yet" />
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 w-fit max-w-full scroll-rail no-scrollbar snap-x">
              {(["ALL", "LIVE", "UPCOMING", "COMPLETED"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`snap-start min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
 statusFilter === st
 ? "bg-white dark:bg-[#131B29] text-slate-900 dark:text-white shadow-sm"
 : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
 }`}
                >
                  {st === "ALL"
                    ? `All (${allSeriesMatches.length})`
                    : st === "LIVE"
                      ? "Live"
                      : st === "UPCOMING"
                        ? "Upcoming"
                        : "Results"}
                </button>
              ))}
            </div>
            {filteredSeriesMatches.length === 0 ? (
              <EmptyState title="No matches in this filter" />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredSeriesMatches.map((m) => (
                  <MatchCard key={m.id} match={m} />
                ))}
              </div>
            )}
          </div>
        ))}

      {tab === "table" &&
        (points.isLoading ? (
          <TableSkeleton rows={6} />
        ) : points.isError || !points.data || points.data.groups.length === 0 ? (
          <EmptyState
            title="No points table available"
            description="Points standings are shown for leagues and tournament formats."
          />
        ) : (
          <div className="space-y-6">
            {points.data.groups.map((grp) => (
              <div
                key={grp.name}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] overflow-hidden"
              >
                <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                  <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    {grp.name}
                  </h2>
                </div>
                <ResponsiveTableWrap>
                  <table className="w-full min-w-[440px] sm:min-w-0 text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        <th className="sticky left-0 z-10 bg-white dark:bg-[#131B29] text-left px-3 sm:px-4 py-2.5 shadow-[1px_0_0_0_rgba(226,232,240,0.7)] dark:shadow-[1px_0_0_0_rgba(30,41,59,0.9)] sm:shadow-none">
                          Team
                        </th>
                        <th className="text-right px-2 sm:px-3 py-2.5 w-10 sm:w-12">P</th>
                        <th className="text-right px-2 sm:px-3 py-2.5 w-10 sm:w-12">W</th>
                        <th className="text-right px-2 sm:px-3 py-2.5 w-10 sm:w-12">L</th>
                        <th className="text-right px-2 sm:px-3 py-2.5 w-10 sm:w-12">NR</th>
                        <th className="text-right px-2 sm:px-3 py-2.5 w-11 sm:w-14">Pts</th>
                        <th className="text-right px-3 sm:px-4 py-2.5 w-16 sm:w-20">NRR</th>
                        <th className="text-right px-4 py-2.5 hidden sm:table-cell">Form</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {grp.teams.map((row) => (
                        <tr
                          key={row.team.id}
                          className="group hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                        >
                          <td className="sticky left-0 z-10 bg-white dark:bg-[#131B29] group-hover:bg-slate-50/90 dark:group-hover:bg-[#192334] px-3 sm:px-4 py-2.5 shadow-[1px_0_0_0_rgba(226,232,240,0.7)] dark:shadow-[1px_0_0_0_rgba(30,41,59,0.9)] sm:shadow-none max-w-[165px] sm:max-w-none">
                            <Link
                              to={`/team/${row.team.id}`}
                              className="flex items-center gap-2 sm:gap-2.5 font-medium text-slate-900 dark:text-slate-100 hover:text-[#0373B7]"
                            >
                              <TeamFlag
                                name={row.team.name}
                                shortName={row.team.shortName}
                                flag={row.team.flag}
                                size="sm"
                              />
                              <span className="truncate">{row.team.name}</span>
                            </Link>
                          </td>
                          <td className="px-2 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">{row.played}</td>
                          <td className="px-2 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">{row.won}</td>
                          <td className="px-2 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">{row.lost}</td>
                          <td className="px-2 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">{row.noResult}</td>
                          <td className="px-2 sm:px-3 py-2.5 text-right font-bold text-slate-900 dark:text-white">{row.points}</td>
                          <td className="px-3 sm:px-4 py-2.5 text-right text-slate-600 dark:text-slate-300">{formatNrr(row.netRunRate)}</td>
                          <td className="px-4 py-2.5 text-right hidden sm:table-cell text-xs">
                            {row.form.slice(-5).map((f, idx) => (
                              <span
                                key={idx}
                                className={`ml-1.5 font-semibold ${
 f === "W"
 ? "text-[#15803D] dark:text-emerald-400"
 : f === "L"
 ? "text-[#C81E1E] dark:text-red-400"
 : "text-slate-500"
 }`}
                              >
                                {f}
                              </span>
                            ))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </ResponsiveTableWrap>
              </div>
            ))}
          </div>
        ))}

      {tab === "squads" &&
        (s.squads.length === 0 ? (
          <EmptyState title="No squads listed yet" />
        ) : (
          <div className="space-y-6">
            {s.squads.map((sq) => (
              <div key={sq.format}>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 mb-3">
                  {sq.format} Teams
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {sq.teams.map((tm) => (
                    <Link
                      key={tm.squadId}
                      to={`/team/${tm.team.id}`}
                      className="flex items-center gap-3 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] hover:border-[#0373B7]/60 transition-colors"
                    >
                      <TeamFlag
                        name={tm.team.name}
                        shortName={tm.team.shortName}
                        flag={tm.team.flag}
                        size="md"
                      />
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {tm.team.name}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ))}

      {tab === "stats" && (
        <div className="space-y-4">
          {availableStatTypes.length > 0 && (
            <select
              value={statsType}
              onChange={(e) => setStatsType(e.target.value)}
              aria-label="Select series leaderboard"
              className="w-full sm:w-auto min-h-[42px] px-3.5 py-2 text-xs md:text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100"
            >
              {availableStatTypes.map((st) => (
                <option key={st.statsType} value={st.statsType}>
                  {st.name} ({st.category})
                </option>
              ))}
            </select>
          )}
          {seriesStats.isLoading ? (
            <TableSkeleton rows={8} />
          ) : seriesStats.isError ? (
            <ErrorState onRetry={() => seriesStats.refetch()} />
          ) : !seriesStats.data || seriesStats.data.rows.length === 0 ? (
            <EmptyState
              title="No series statistics available"
              description="Leaderboards are published once matches are completed in this series."
            />
          ) : (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] overflow-hidden min-w-0">
              <div className="px-3.5 sm:px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  {seriesStats.data.name}
                </h2>
                <span className="text-xs text-slate-500">
                  {seriesStats.data.rows.length} players
                </span>
              </div>
              <ResponsiveTableWrap>
                <table className="w-full text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {Object.keys(seriesStats.data.rows[0]).map((key, idx) => (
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
                    {seriesStats.data.rows.map((row, rIdx) => {
                      const keys = Object.keys(row);
                      const playerObj = row.player as Record<string, unknown> | undefined;
                      return (
                        <tr key={rIdx} className="group hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                          {keys.map((k, kIdx) => {
                            const val = row[k];
                            const display =
                              val === null || val === undefined
                                ? "—"
                                : typeof val === "object"
                                  ? String((val as Record<string, unknown>).name ?? "—")
                                  : String(val);
                            return (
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
                                  display
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </ResponsiveTableWrap>
            </div>
          )}
        </div>
      )}

      {tab === "venues" &&
        (seriesVenues.isLoading ? (
          <TableSkeleton rows={6} />
        ) : seriesVenues.isError ? (
          <ErrorState onRetry={() => seriesVenues.refetch()} />
        ) : !seriesVenues.data || seriesVenues.data.length === 0 ? (
          <EmptyState title="No venues listed for this series" />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {seriesVenues.data.map((v) => (
              <Link
                key={v.id}
                to={`/venue/${v.id}`}
                className="flex items-start gap-3 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] hover:border-[#0373B7]/60 transition-colors"
              >
                <MapPin className="w-4 h-4 text-[#0373B7] dark:text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {v.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {[v.city, v.country].filter(Boolean).join(", ") || "Ground details"}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        ))}

      {tab === "news" &&
        (seriesNews.isLoading ? (
          <TableSkeleton rows={6} />
        ) : seriesNews.isError ? (
          <ErrorState onRetry={() => seriesNews.refetch()} />
        ) : !seriesNews.data || seriesNews.data.length === 0 ? (
          <EmptyState title="No recent news for this series" />
        ) : (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] divide-y divide-slate-100 dark:divide-slate-800">
            {seriesNews.data.map((n) => (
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
