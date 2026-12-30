import { Link } from "react-router-dom";
import { ArrowRight, ChevronRight } from "lucide-react";
import {
  useLiveMatches,
  useNews,
  useRankings,
  useRecentMatches,
  useSeriesList,
  useTrendingPlayers,
  useUpcomingMatches,
  useVideos,
} from "@/src/hooks/useCricket";
import { MatchCard } from "@/src/components/match/MatchCard";
import {
  CompactErrorState,
  ErrorState,
  MatchCardSkeleton,
  SectionHeading,
  StaleNotice,
  TableSkeleton,
} from "@/src/components/ui/Feedback";
import { PlayerAvatar, SafeImage } from "@/src/components/ui/Media";
import { EDITORIAL_ASSETS, pickEditorialFallback } from "@/src/constants/assets";
import { usePreferences } from "@/src/stores/preferences";
import { formatInningsLine } from "@/src/utils/format";
import { getDataFreshness } from "@/src/services/client";

export function HomePage() {
  const live = useLiveMatches();
  const recent = useRecentMatches();
  const upcoming = useUpcomingMatches();
  const news = useNews();
  const rankings = useRankings("batting", "men");
  const series = useSeriesList();
  const trending = useTrendingPlayers();
  const videos = useVideos();
  const { recentMatches } = usePreferences();

  const liveFreshness = getDataFreshness("/matches/live");
  const recentFreshness = getDataFreshness("/matches/recent");
  const newsFreshness = getDataFreshness("/news");
  const rankingsFreshness = getDataFreshness("/rankings", { category: "batting", gender: "men" });
  const seriesFreshness = getDataFreshness("/series", { type: "all" });
  const upcomingFreshness = getDataFreshness("/matches/upcoming");

  const liveMatches = live.data?.matches ?? [];
  const featuredLive =
    liveMatches.find((m) => m.status === "LIVE") ||
    liveMatches[0] ||
    recent.data?.matches?.[0];
  const isFeaturedLiveStale = Boolean(
    liveMatches.length > 0 ? liveFreshness?.stale : recentFreshness?.stale
  );

  const leadNews = news.data?.[0];
  const secondaryNews = news.data?.slice(1, 5) ?? [];
  const topOdiBatters = rankings.data?.rankings?.odi?.slice(0, 5) ?? [];
  const featuredVideos = videos.data?.[0]?.videos?.slice(0, 3) ?? [];

  return (
    <div className="space-y-6 md:space-y-8">
      {/* Editorial 70/30 Hero + Live Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 min-w-0 flex flex-col">
          {/* Dominant Focal Anchor */}
          <div className="relative rounded-xl overflow-hidden bg-[#0B2545] text-white flex-1 min-h-[260px] sm:min-h-[320px] md:min-h-[360px] flex flex-col justify-end border border-slate-200 dark:border-slate-800">
            <SafeImage
              src={EDITORIAL_ASSETS.heroStadium}
              alt="International cricket stadium at twilight under floodlights"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-[#071529]/95 via-[#071529]/55 to-[#071529]/15"
              aria-hidden="true"
            />
            <div className="relative z-10 p-4 sm:p-6 md:p-8 max-w-2xl">
              {featuredLive ? (
                <>
                  <p className="text-xs font-medium text-sky-200 mb-1.5 sm:mb-2">
                    {isFeaturedLiveStale
                      ? "Cached Match · "
                      : featuredLive.status === "LIVE"
                        ? "Live Match · "
                        : ""}
                    {featuredLive.seriesName || featuredLive.format}
                    {featuredLive.description ? ` · ${featuredLive.description}` : ""}
                  </p>
                  <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-semibold leading-tight [text-wrap:balance]">
                    {featuredLive.team1.name} vs {featuredLive.team2.name}
                  </h1>
                  {(() => {
                    const s1 = formatInningsLine(featuredLive.team1.innings);
                    const s2 = formatInningsLine(featuredLive.team2.innings);
                    const started =
                      featuredLive.status === "LIVE" ||
                      featuredLive.status === "DELAYED" ||
                      Boolean(s1) ||
                      Boolean(s2);
                    return (
                      <div className="mt-3 flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm sm:text-base md:text-lg text-white">
                        <span>
                          {featuredLive.team1.shortName}{" "}
                          <strong>{s1 || (started ? "Yet to bat" : "—")}</strong>
                        </span>
                        <span>
                          {featuredLive.team2.shortName}{" "}
                          <strong>{s2 || (started ? "Yet to bat" : "—")}</strong>
                        </span>
                      </div>
                    );
                  })()}
                  <p className="mt-2 text-xs sm:text-sm text-slate-200">
                    {featuredLive.statusText}
                  </p>
                  <div className="mt-4 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
                    <Link
                      to={`/live-scores/${featuredLive.id}`}
                      className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] py-2 rounded-md bg-[#0373B7] hover:bg-[#025E96] text-white text-sm font-medium transition-colors whitespace-nowrap"
                    >
                      Open match centre
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                    <Link
                      to={`/live-scores/${featuredLive.id}/scorecard`}
                      className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] py-2 rounded-md bg-white/15 hover:bg-white/25 text-white text-sm font-medium transition-colors whitespace-nowrap"
                    >
                      Full scorecard
                    </Link>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs font-medium text-sky-200 mb-2">
                    Live Scores · Ball-by-Ball · Stats
                  </p>
                  <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-semibold leading-tight [text-wrap:balance]">
                    Follow every over, scorecard, and series worldwide
                  </h1>
                  <div className="mt-4 sm:mt-5">
                    <Link
                      to="/live-scores"
                      className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] py-2 rounded-md bg-[#0373B7] hover:bg-[#025E96] text-white text-sm font-medium transition-colors whitespace-nowrap w-full sm:w-auto"
                    >
                      View live matches
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right Sidebar: Top Stories Quick Digest / Lead News */}
        <aside className="lg:col-span-4 min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-4 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Top Headlines
              </h2>
              <Link
                to="/news"
                className="text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline whitespace-nowrap"
              >
                All news
              </Link>
            </div>
            {news.isLoading ? (
              <div className="mt-3 space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-12 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
                ))}
              </div>
            ) : news.isError ? (
              <CompactErrorState
                message={news.error?.message || "Headlines are temporarily unavailable."}
                onRetry={() => news.refetch()}
              />
            ) : (news.data?.length ?? 0) === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                No headlines available right now.
              </p>
            ) : (
              <>
                {newsFreshness?.stale && (
                  <div className="mt-3">
                    <StaleNotice cachedAt={newsFreshness.cachedAt} label="Cached headlines" />
                  </div>
                )}
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(news.data ?? []).slice(0, 5).map((story) => (
                    <li key={story.id} className="py-3 first:pt-3 last:pb-1">
                      <Link
                        to={`/news/${story.id}`}
                        className="group block focus-visible:outline-none"
                      >
                        {story.category && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mb-1">
                            {story.category}
                          </p>
                        )}
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-[#0373B7] dark:group-hover:text-sky-400 leading-snug line-clamp-2 transition-colors">
                          {story.headline}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          {recentMatches.length > 0 && (
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                Recently viewed
              </p>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                {recentMatches.slice(0, 3).map((rm) => (
                  <Link
                    key={rm.id}
                    to={`/live-scores/${rm.id}`}
                    className="text-[#0373B7] dark:text-sky-400 hover:underline truncate max-w-[160px]"
                  >
                    {rm.label}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Main 70/30 Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8">
        <div className="lg:col-span-8 min-w-0 space-y-8 md:space-y-10">
          {/* Live & Current Matches */}
          <section>
            <SectionHeading
              title="Live & Current Matches"
              subtitle={
                live.data
                  ? `${live.data.matchCount} active matches across international and domestic circuits`
                  : undefined
              }
              action={
                <Link
                  to="/live-scores"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline whitespace-nowrap"
                >
                  View all <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              }
            />
            {liveFreshness?.stale && live.data && (
              <StaleNotice
                cachedAt={liveFreshness.cachedAt}
                label="Showing last cached match scores"
              />
            )}
            {live.isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <MatchCardSkeleton key={i} />
                ))}
              </div>
            ) : live.isError ? (
              <ErrorState
                message={live.error?.message || "Live scores are temporarily unavailable."}
                onRetry={() => live.refetch()}
              />
            ) : liveMatches.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                No matches are live right now. Check upcoming fixtures below.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {liveMatches.slice(0, 6).map((m) => (
                  <MatchCard key={m.id} match={m} />
                ))}
              </div>
            )}
          </section>

          {/* Editorial News Feature */}
          <section>
            <SectionHeading
              title="Latest Coverage"
              action={
                <Link
                  to="/news"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline whitespace-nowrap"
                >
                  More stories <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              }
            />
            {news.isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="h-72 rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse" />
                <div className="h-72 rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse" />
              </div>
            ) : news.isError ? (
              <ErrorState
                message={news.error?.message || "Latest news could not be loaded."}
                onRetry={() => news.refetch()}
              />
            ) : !leadNews ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                No stories published right now.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Link
                  to={`/news/${leadNews.id}`}
                  className="group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] flex flex-col"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-slate-100 dark:bg-slate-800">
                    <SafeImage
                      src={leadNews.image}
                      fallbackSrc={EDITORIAL_ASSETS.redBall}
                      alt={leadNews.headline}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                        {leadNews.category || "Feature"}
                      </p>
                      <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[#0373B7] dark:group-hover:text-sky-400 leading-snug transition-colors">
                        {leadNews.headline}
                      </h3>
                      {leadNews.intro && (
                        <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 line-clamp-3 leading-relaxed">
                          {leadNews.intro}
                        </p>
                      )}
                    </div>
                  </div>
                </Link>

                <div className="flex flex-col divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#131B29] overflow-hidden">
                  {secondaryNews.map((st, idx) => (
                    <Link
                      key={st.id}
                      to={`/news/${st.id}`}
                      className="group min-w-0 flex items-center gap-3 p-3 sm:p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors flex-1"
                    >
                      <SafeImage
                        src={st.image}
                        fallbackSrc={pickEditorialFallback(idx + 1)}
                        alt={st.headline}
                        className="w-20 sm:w-24 aspect-[4/3] h-auto rounded object-cover shrink-0 bg-slate-100 dark:bg-slate-800"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {st.category || "News"}
                        </p>
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[#0373B7] dark:group-hover:text-sky-400 leading-snug line-clamp-2 mt-0.5 transition-colors">
                          {st.headline}
                        </h4>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Recent Results & Upcoming */}
          <section>
            <SectionHeading
              title="Recent Results"
              action={
                <Link
                  to="/matches"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline whitespace-nowrap"
                >
                  All results <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              }
            />
            {recentFreshness?.stale && recent.data && (
              <StaleNotice cachedAt={recentFreshness.cachedAt} label="Showing cached results" />
            )}
            {recent.isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[1, 2].map((i) => (
                  <MatchCardSkeleton key={i} />
                ))}
              </div>
            ) : recent.isError ? (
              <ErrorState
                message={recent.error?.message || "Recent results are temporarily unavailable."}
                onRetry={() => recent.refetch()}
              />
            ) : (recent.data?.matches?.length ?? 0) === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                No recent results available right now.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(recent.data?.matches ?? []).slice(0, 4).map((m) => (
                  <MatchCard key={m.id} match={m} />
                ))}
              </div>
            )}
          </section>

          {/* Featured Videos */}
          {featuredVideos.length > 0 && (
            <section>
              <SectionHeading
                title="Latest Videos"
                action={
                  <Link
                    to="/videos"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline whitespace-nowrap"
                  >
                    Video hub <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                }
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {featuredVideos.map((v, idx) => (
                  <Link
                    key={v.id}
                    to="/videos"
                    className="group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29]"
                  >
                    <div className="relative aspect-video bg-slate-900 overflow-hidden">
                      <SafeImage
                        src={v.image}
                        fallbackSrc={pickEditorialFallback(idx + 1)}
                        alt={v.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      {v.duration && (
                        <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-white text-xs">
                          {v.duration}
                        </span>
                      )}
                    </div>
                    <div className="p-3">
                      <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug group-hover:text-[#0373B7] dark:group-hover:text-sky-400">
                        {v.title}
                      </h3>
                      {v.publishedAgo && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {v.publishedAgo}
                        </p>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right Sidebar (30%) */}
        <aside className="lg:col-span-4 min-w-0 space-y-6 md:space-y-8">
          {/* ODI Batting Rankings Snapshot */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Top ODI Batters
              </h2>
              <Link
                to="/rankings"
                className="text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline"
              >
                Full table
              </Link>
            </div>
            {rankings.isLoading ? (
              <TableSkeleton rows={5} />
            ) : rankings.isError ? (
              <CompactErrorState
                message={rankings.error?.message || "Rankings unavailable."}
                onRetry={() => rankings.refetch()}
              />
            ) : topOdiBatters.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 px-4 py-6 text-center">
                No ranking data available right now.
              </p>
            ) : (
              <>
                {rankingsFreshness?.stale && (
                  <div className="px-3 pt-3">
                    <StaleNotice cachedAt={rankingsFreshness.cachedAt} label="Cached rankings" />
                  </div>
                )}
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {topOdiBatters.map((r) => (
                    <li key={r.id}>
                      <Link
                        to={`/player/${r.id}`}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-5 text-xs text-slate-400">
                            {r.rank}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                              {r.name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {r.country}
                            </p>
                          </div>
                        </div>
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {r.rating}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          {/* Featured Series */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Active Series
              </h2>
              <Link
                to="/series"
                className="text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline"
              >
                All series
              </Link>
            </div>
            {series.isLoading ? (
              <TableSkeleton rows={5} />
            ) : series.isError ? (
              <CompactErrorState
                message={series.error?.message || "Series unavailable."}
                onRetry={() => series.refetch()}
              />
            ) : (series.data?.length ?? 0) === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 px-4 py-6 text-center">
                No active series listed right now.
              </p>
            ) : (
              <>
                {seriesFreshness?.stale && (
                  <div className="px-3 pt-3">
                    <StaleNotice cachedAt={seriesFreshness.cachedAt} label="Cached series" />
                  </div>
                )}
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(series.data ?? []).slice(0, 7).map((s) => (
                    <li key={s.id}>
                      <Link
                        to={`/series/${s.id}`}
                        className="block px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                      >
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 line-clamp-1">
                          {s.name}
                        </p>
                        {s.dateRange && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            {s.dateRange}
                          </p>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          {/* Trending Players */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Trending Players
              </h2>
              <Link
                to="/players"
                className="text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline"
              >
                Directory
              </Link>
            </div>
            {trending.isLoading ? (
              <TableSkeleton rows={4} />
            ) : trending.isError ? (
              <CompactErrorState
                message={trending.error?.message || "Trending players unavailable."}
                onRetry={() => trending.refetch()}
              />
            ) : (trending.data?.length ?? 0) === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 px-4 py-6 text-center">
                No trending players available right now.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {(trending.data ?? []).slice(0, 5).map((p) => (
                  <li key={p.id}>
                    <Link
                      to={`/player/${p.id}`}
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <PlayerAvatar name={p.name} image={p.image} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {p.name}
                        </p>
                        {p.country && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {p.country}
                          </p>
                        )}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Upcoming preview */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Coming Up
              </h2>
              <Link
                to="/fixtures"
                className="text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline"
              >
                Fixtures
              </Link>
            </div>
            {upcomingFreshness?.stale && upcoming.data && (
              <StaleNotice cachedAt={upcomingFreshness.cachedAt} label="Cached fixtures" />
            )}
            {upcoming.isLoading ? (
              <div className="space-y-3">
                <MatchCardSkeleton />
                <MatchCardSkeleton />
              </div>
            ) : upcoming.isError ? (
              <ErrorState
                message={upcoming.error?.message || "Upcoming fixtures unavailable."}
                onRetry={() => upcoming.refetch()}
              />
            ) : (upcoming.data?.matches?.length ?? 0) === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                No upcoming fixtures listed right now.
              </p>
            ) : (
              <div className="space-y-3">
                {upcoming.data!.matches.slice(0, 2).map((m) => (
                  <MatchCard key={m.id} match={m} />
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
