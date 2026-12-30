import { Suspense, lazy } from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PageShell } from "@/src/components/layout/AppShell";
import { EmptyState, PageLoadingSkeleton } from "@/src/components/ui/Feedback";

const AdminRouter = lazy(() =>
  import("@/src/pages/admin/AdminRouter").then((module) => ({ default: module.AdminRouter }))
);

const HomePage = lazy(() =>
  import("@/src/pages/HomePage").then((m) => ({ default: m.HomePage }))
);
const MatchesListPage = lazy(() =>
  import("@/src/pages/MatchesListPage").then((m) => ({ default: m.MatchesListPage }))
);
const MatchCentrePage = lazy(() =>
  import("@/src/pages/MatchCentrePage").then((m) => ({ default: m.MatchCentrePage }))
);
const SeriesDirectoryPage = lazy(() =>
  import("@/src/pages/SeriesPages").then((m) => ({ default: m.SeriesDirectoryPage }))
);
const SeriesDetailPage = lazy(() =>
  import("@/src/pages/SeriesPages").then((m) => ({ default: m.SeriesDetailPage }))
);
const TeamsDirectoryPage = lazy(() =>
  import("@/src/pages/TeamsPages").then((m) => ({ default: m.TeamsDirectoryPage }))
);
const TeamProfilePage = lazy(() =>
  import("@/src/pages/TeamsPages").then((m) => ({ default: m.TeamProfilePage }))
);
const PlayersDirectoryPage = lazy(() =>
  import("@/src/pages/PlayersPages").then((m) => ({ default: m.PlayersDirectoryPage }))
);
const PlayerProfilePage = lazy(() =>
  import("@/src/pages/PlayersPages").then((m) => ({ default: m.PlayerProfilePage }))
);
const RankingsPage = lazy(() =>
  import("@/src/pages/StatsPages").then((m) => ({ default: m.RankingsPage }))
);
const StandingsPage = lazy(() =>
  import("@/src/pages/StatsPages").then((m) => ({ default: m.StandingsPage }))
);
const RecordsPage = lazy(() =>
  import("@/src/pages/StatsPages").then((m) => ({ default: m.RecordsPage }))
);
const NewsPage = lazy(() =>
  import("@/src/pages/MediaPages").then((m) => ({ default: m.NewsPage }))
);
const NewsArticlePage = lazy(() =>
  import("@/src/pages/MediaPages").then((m) => ({ default: m.NewsArticlePage }))
);
const VideosPage = lazy(() =>
  import("@/src/pages/MediaPages").then((m) => ({ default: m.VideosPage }))
);
const VenueDetailPage = lazy(() =>
  import("@/src/pages/VenuePage").then((m) => ({ default: m.VenueDetailPage }))
);
const SearchPage = lazy(() =>
  import("@/src/pages/SearchPage").then((m) => ({ default: m.SearchPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/admin/*" element={<Suspense fallback={<div className="grid min-h-screen place-items-center bg-[#0b1626] text-slate-200">Loading admin…</div>}><AdminRouter /></Suspense>} />
          <Route path="/*" element={
            <PageShell>
              <Suspense fallback={<PageLoadingSkeleton />}>
                <Routes>
              <Route path="/" element={<HomePage />} />

              {/* Matches & Match Centre */}
              <Route path="/live-scores" element={<MatchesListPage mode="live" />} />
              <Route path="/live-scores/:matchId" element={<MatchCentrePage tab="summary" />} />
              <Route path="/live-scores/:matchId/scorecard" element={<MatchCentrePage tab="scorecard" />} />
              <Route path="/live-scores/:matchId/commentary" element={<MatchCentrePage tab="commentary" />} />
              <Route path="/live-scores/:matchId/playing-xi" element={<MatchCentrePage tab="playing-xi" />} />
              <Route path="/live-scores/:matchId/graphs" element={<MatchCentrePage tab="graphs" />} />
              <Route path="/live-scores/:matchId/statistics" element={<MatchCentrePage tab="graphs" />} />
              <Route path="/live-scores/:matchId/info" element={<MatchCentrePage tab="info" />} />

              <Route path="/matches" element={<MatchesListPage mode="recent" />} />
              <Route path="/matches/archive" element={<MatchesListPage mode="archive" />} />
              <Route path="/fixtures" element={<MatchesListPage mode="upcoming" />} />

              {/* Series */}
              <Route path="/series" element={<SeriesDirectoryPage />} />
              <Route path="/series/:seriesId" element={<SeriesDetailPage />} />

              {/* Teams */}
              <Route path="/teams" element={<TeamsDirectoryPage />} />
              <Route path="/team/:teamId" element={<TeamProfilePage />} />

              {/* Players */}
              <Route path="/players" element={<PlayersDirectoryPage />} />
              <Route path="/player/:playerId" element={<PlayerProfilePage />} />

              {/* Stats & Rankings */}
              <Route path="/rankings" element={<RankingsPage />} />
              <Route path="/standings" element={<StandingsPage />} />
              <Route path="/records" element={<RecordsPage />} />
              <Route path="/stats" element={<RankingsPage />} />

              {/* Media */}
              <Route path="/news" element={<NewsPage />} />
              <Route path="/news/:newsId" element={<NewsArticlePage />} />
              <Route path="/videos" element={<VideosPage />} />

              {/* Venues */}
              <Route path="/venue/:venueId" element={<VenueDetailPage />} />

              {/* Search */}
              <Route path="/search" element={<SearchPage />} />

              {/* Not found */}
              <Route
                path="*"
                element={
                  <EmptyState
                    title="Page not found"
                    description="The cricket page you're looking for doesn't exist or may have moved."
                    action={
                      <Link
                        to="/"
                        className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 text-xs font-medium rounded-md bg-[#0373B7] text-white"
                      >
                        Back to homepage
                      </Link>
                    }
                  />
                }
              />
                </Routes>
              </Suspense>
            </PageShell>
          } />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
