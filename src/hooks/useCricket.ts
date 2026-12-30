import { useQuery } from "@tanstack/react-query";
import { cricketApi } from "@/src/services/cricket";
import { ApiError } from "@/src/services/client";

function smartRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError) {
    if (!error.retryable) return false;
    if (error.status && error.status >= 400 && error.status < 500 && error.status !== 429) {
      return false;
    }
  }
  return failureCount < 2;
}

export function useLiveMatches() {
  return useQuery({
    queryKey: ["matches", "live"],
    queryFn: cricketApi.getLiveMatches,
    staleTime: 10_000,
    refetchInterval: 20_000,
    refetchIntervalInBackground: false,
    retry: 2,
  });
}

export function useRecentMatches() {
  return useQuery({
    queryKey: ["matches", "recent"],
    queryFn: cricketApi.getRecentMatches,
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

export function useUpcomingMatches() {
  return useQuery({
    queryKey: ["matches", "upcoming"],
    queryFn: cricketApi.getUpcomingMatches,
    staleTime: 10 * 60_000,
    retry: 1,
  });
}

export function useMatchDetails(matchId: string) {
  return useQuery({
    queryKey: ["match", matchId, "details"],
    queryFn: () => cricketApi.getMatchDetails(matchId),
    enabled: Boolean(matchId),
    staleTime: 8_000,
    retry: smartRetry,
    // Adaptive polling: only poll while match is LIVE
    refetchInterval: (query) =>
      query.state.data?.match.status === "LIVE" ? 12_000 : false,
    refetchIntervalInBackground: false,
  });
}

export function useMatchScorecard(matchId: string, isLive?: boolean) {
  return useQuery({
    queryKey: ["match", matchId, "scorecard"],
    queryFn: () => cricketApi.getMatchScorecard(matchId),
    enabled: Boolean(matchId),
    staleTime: 15_000,
    retry: smartRetry,
    refetchInterval: isLive ? 25_000 : false,
    refetchIntervalInBackground: false,
  });
}

export function useMatchCommentary(matchId: string, isLive?: boolean) {
  return useQuery({
    queryKey: ["match", matchId, "commentary"],
    queryFn: () => cricketApi.getMatchCommentary(matchId),
    enabled: Boolean(matchId),
    staleTime: 8_000,
    retry: smartRetry,
    refetchInterval: isLive ? 10_000 : false,
    refetchIntervalInBackground: false,
  });
}

export function useMatchFullCommentary(
  matchId: string,
  innings?: number,
  isLive?: boolean,
  enabled = true
) {
  return useQuery({
    queryKey: ["match", matchId, "full-commentary", innings ?? "latest"],
    queryFn: () => cricketApi.getMatchFullCommentary(matchId, innings),
    enabled: Boolean(matchId) && enabled,
    staleTime: 15_000,
    retry: smartRetry,
    refetchInterval: isLive ? 20_000 : false,
    refetchIntervalInBackground: false,
  });
}

export function useMatchSquads(matchId: string, enabled = true) {
  return useQuery({
    queryKey: ["match", matchId, "squads"],
    queryFn: () => cricketApi.getMatchSquads(matchId),
    enabled: Boolean(matchId) && enabled,
    staleTime: 10 * 60_000,
    retry: smartRetry,
  });
}

export function useMatchGraphs(matchId: string, isLive?: boolean, enabled = true) {
  return useQuery({
    queryKey: ["match", matchId, "graphs"],
    queryFn: () => cricketApi.getMatchGraphs(matchId),
    enabled: Boolean(matchId) && enabled,
    staleTime: 60_000,
    retry: smartRetry,
    refetchInterval: (query) =>
      isLive && !query.state.error ? 45_000 : false,
    refetchIntervalInBackground: false,
  });
}

export function useMatchPartnerships(matchId: string, enabled = true) {
  return useQuery({
    queryKey: ["match", matchId, "partnerships"],
    queryFn: () => cricketApi.getMatchPartnerships(matchId),
    enabled: Boolean(matchId) && enabled,
    staleTime: 60_000,
    retry: smartRetry,
  });
}

export function useMatchNews(matchId: string, enabled = true) {
  return useQuery({
    queryKey: ["match", matchId, "news"],
    queryFn: () => cricketApi.getMatchNews(matchId),
    enabled: Boolean(matchId) && enabled,
    staleTime: 10 * 60_000,
    retry: smartRetry,
  });
}

export function useSeriesList(type = "all") {
  return useQuery({
    queryKey: ["series", type],
    queryFn: () => cricketApi.getSeries(type),
    staleTime: 15 * 60_000,
  });
}

export function useSeriesArchive(year: string, enabled = true) {
  return useQuery({
    queryKey: ["series", "archive", year],
    queryFn: () => cricketApi.getSeriesArchive(year),
    enabled: Boolean(year) && enabled,
    staleTime: 60 * 60_000,
  });
}

export function useSeriesDetails(seriesId: string) {
  return useQuery({
    queryKey: ["series", seriesId, "details"],
    queryFn: () => cricketApi.getSeriesDetails(seriesId),
    enabled: Boolean(seriesId),
    staleTime: 15 * 60_000,
  });
}

export function useSeriesMatches(seriesId: string) {
  return useQuery({
    queryKey: ["series", seriesId, "matches"],
    queryFn: () => cricketApi.getSeriesMatches(seriesId),
    enabled: Boolean(seriesId),
    staleTime: 2 * 60_000,
  });
}

export function useSeriesPointsTable(seriesId: string) {
  return useQuery({
    queryKey: ["series", seriesId, "points"],
    queryFn: () => cricketApi.getSeriesPointsTable(seriesId),
    enabled: Boolean(seriesId),
    staleTime: 2 * 60_000,
    retry: 1,
  });
}

export function useSeriesStats(
  seriesId: string,
  statsType = "most-runs",
  enabled = true
) {
  return useQuery({
    queryKey: ["series", seriesId, "stats", statsType],
    queryFn: () => cricketApi.getSeriesStats(seriesId, statsType),
    enabled: Boolean(seriesId) && enabled,
    staleTime: 10 * 60_000,
    retry: smartRetry,
  });
}

export function useSeriesVenues(seriesId: string, enabled = true) {
  return useQuery({
    queryKey: ["series", seriesId, "venues"],
    queryFn: () => cricketApi.getSeriesVenues(seriesId),
    enabled: Boolean(seriesId) && enabled,
    staleTime: 60 * 60_000,
    retry: smartRetry,
  });
}

export function useSeriesNews(seriesId: string, enabled = true) {
  return useQuery({
    queryKey: ["series", seriesId, "news"],
    queryFn: () => cricketApi.getSeriesNews(seriesId),
    enabled: Boolean(seriesId) && enabled,
    staleTime: 10 * 60_000,
    retry: smartRetry,
  });
}

export function useFranchiseCoverage(competition?: string, enabled = true) {
  return useQuery({
    queryKey: ["franchise", "coverage", competition || "all"],
    queryFn: () => cricketApi.getFranchiseCoverage(competition),
    enabled,
    staleTime: 60 * 60_000,
    retry: smartRetry,
  });
}

export function useTeams(type: string) {
  return useQuery({
    queryKey: ["teams", type],
    queryFn: () => cricketApi.getTeams(type),
    staleTime: 60 * 60_000,
  });
}

export function useTeamDetails(teamId: string) {
  return useQuery({
    queryKey: ["team", teamId, "details"],
    queryFn: () => cricketApi.getTeamDetails(teamId),
    enabled: Boolean(teamId),
    staleTime: 30 * 60_000,
  });
}

export function useTeamPlayers(teamId: string, enabled = true) {
  return useQuery({
    queryKey: ["team", teamId, "players"],
    queryFn: () => cricketApi.getTeamPlayers(teamId),
    enabled: Boolean(teamId) && enabled,
    staleTime: 60 * 60_000,
    retry: smartRetry,
  });
}

export function useTeamSchedule(teamId: string) {
  return useQuery({
    queryKey: ["team", teamId, "schedule"],
    queryFn: () => cricketApi.getTeamSchedule(teamId),
    enabled: Boolean(teamId),
    staleTime: 10 * 60_000,
  });
}

export function useTeamResults(teamId: string, enabled = true) {
  return useQuery({
    queryKey: ["team", teamId, "results"],
    queryFn: () => cricketApi.getTeamResults(teamId),
    enabled: Boolean(teamId) && enabled,
    staleTime: 30 * 60_000,
    retry: smartRetry,
  });
}

export function useTeamStats(params: {
  teamId: string;
  statsType: string;
  format: string;
  year: string;
  opponent: string;
}) {
  return useQuery({
    queryKey: ["team", params.teamId, "stats", params],
    queryFn: () => cricketApi.getTeamStats(params),
    enabled: Boolean(params.teamId),
    staleTime: 30 * 60_000,
  });
}

export function useTrendingPlayers() {
  return useQuery({
    queryKey: ["players", "trending"],
    queryFn: cricketApi.getTrendingPlayers,
    staleTime: 15 * 60_000,
  });
}

export function usePlayerSearch(query: string) {
  return useQuery({
    queryKey: ["players", "search", query],
    queryFn: () => cricketApi.searchPlayers(query),
    enabled: query.trim().length >= 2,
    staleTime: 5 * 60_000,
  });
}

export function usePlayerProfile(playerId: string) {
  return useQuery({
    queryKey: ["player", playerId],
    queryFn: () => cricketApi.getPlayerDetails(playerId),
    enabled: Boolean(playerId),
    staleTime: 60 * 60_000,
  });
}

export function usePlayerForm(params: {
  playerId: string;
  type: "batting" | "bowling";
  matchType?: string;
}) {
  return useQuery({
    queryKey: ["player", params.playerId, "form", params.type, params.matchType || "all"],
    queryFn: () => cricketApi.getPlayerForm(params),
    enabled: Boolean(params.playerId),
    staleTime: 10 * 60_000,
    retry: smartRetry,
  });
}

export function usePlayerFranchiseStats(playerId: string, enabled = true) {
  return useQuery({
    queryKey: ["player", playerId, "franchise-stats"],
    queryFn: () => cricketApi.getPlayerFranchiseStats(playerId),
    enabled: Boolean(playerId) && enabled,
    staleTime: 60 * 60_000,
    retry: smartRetry,
  });
}

export function useRankings(category: string, gender: string) {
  return useQuery({
    queryKey: ["rankings", category, gender],
    queryFn: () => cricketApi.getRankings(category, gender),
    staleTime: 6 * 60 * 60_000,
  });
}

export function useStandings(format: "test" | "odi" = "test", season?: string) {
  return useQuery({
    queryKey: ["standings", format, season || "current"],
    queryFn: () => cricketApi.getStandings(format, season),
    staleTime: 60 * 60_000,
    retry: smartRetry,
  });
}

export function useRecordTypes() {
  return useQuery({
    queryKey: ["records", "types"],
    queryFn: cricketApi.getRecordTypes,
    staleTime: 24 * 60 * 60_000,
  });
}

export function useRecordYears() {
  return useQuery({
    queryKey: ["records", "years"],
    queryFn: cricketApi.getRecordYears,
    staleTime: 24 * 60 * 60_000,
  });
}

export function useRecords(params: {
  statsType: string;
  format: string;
  year: string;
  team: string;
  opponent: string;
}) {
  return useQuery({
    queryKey: ["records", params],
    queryFn: () => cricketApi.getRecords(params),
    staleTime: 60 * 60_000,
  });
}

export function useVenueDetails(venueId: string) {
  return useQuery({
    queryKey: ["venue", venueId],
    queryFn: () => cricketApi.getVenueDetails(venueId),
    enabled: Boolean(venueId),
    staleTime: 6 * 60 * 60_000,
  });
}

export function useNews() {
  return useQuery({
    queryKey: ["news"],
    queryFn: cricketApi.getNews,
    staleTime: 5 * 60_000,
  });
}

export function useNewsArticle(newsId: string) {
  return useQuery({
    queryKey: ["news", newsId],
    queryFn: () => cricketApi.getNewsArticle(newsId),
    enabled: Boolean(newsId),
    staleTime: 30 * 60_000,
  });
}

export function useVideos() {
  return useQuery({
    queryKey: ["videos"],
    queryFn: cricketApi.getVideos,
    staleTime: 15 * 60_000,
  });
}

export function useGlobalSearch(q: string, year?: string) {
  return useQuery({
    queryKey: ["search", q, year || "current"],
    queryFn: () => cricketApi.search(q, year),
    enabled: q.trim().length >= 2,
    staleTime: 2 * 60_000,
  });
}
