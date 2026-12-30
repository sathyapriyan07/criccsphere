import { apiClient } from "./client";
import type {
  CommentaryResponse,
  FranchiseCoverageResponse,
  MatchDetailsResponse,
  MatchGraphsResponse,
  MatchListResponse,
  MatchPartnershipsResponse,
  NewsArticleResponse,
  NewsSummary,
  PlayerFormResponse,
  PlayerFranchiseStatsResponse,
  PlayerProfileResponse,
  PlayerSearchResult,
  PointsTableResponse,
  RankingsResponse,
  RecordsResponse,
  RecordTypeItem,
  ScorecardResponse,
  SearchResultsResponse,
  SeriesArchiveResponse,
  SeriesDetailsResponse,
  SeriesStatsResponse,
  SeriesSummary,
  SeriesVenueItem,
  SquadsResponse,
  StandingsResponse,
  TeamDirectoryGroup,
  TeamPlayersResponse,
  TeamResultsResponse,
  TeamStatsResponse,
  VenueDetailsResponse,
  VideoCollection,
} from "@/src/types/cricket";

export const cricketApi = {
  // Matches
  getLiveMatches: (): Promise<MatchListResponse> =>
    apiClient.get("/matches/live"),
  getRecentMatches: (): Promise<MatchListResponse> =>
    apiClient.get("/matches/recent"),
  getUpcomingMatches: (): Promise<MatchListResponse> =>
    apiClient.get("/matches/upcoming"),
  getMatchDetails: (matchId: string): Promise<MatchDetailsResponse> =>
    apiClient.get("/matches/details", { params: { matchId } }),
  getMatchScorecard: (matchId: string): Promise<ScorecardResponse> =>
    apiClient.get("/matches/scorecard", { params: { matchId } }),
  getMatchCommentary: (
    matchId: string,
    before?: string | number | null
  ): Promise<CommentaryResponse> =>
    apiClient.get("/matches/commentary", {
      params: before ? { matchId, before } : { matchId },
    }),
  getMatchFullCommentary: (
    matchId: string,
    innings?: number
  ): Promise<CommentaryResponse> =>
    apiClient.get("/matches/full-commentary", {
      params: innings ? { matchId, innings } : { matchId },
    }),
  getMatchSquads: (matchId: string): Promise<SquadsResponse> =>
    apiClient.get("/matches/squads", { params: { matchId } }),
  getMatchGraphs: (matchId: string): Promise<MatchGraphsResponse> =>
    apiClient.get("/matches/graphs", { params: { matchId } }),
  getMatchPartnerships: (matchId: string): Promise<MatchPartnershipsResponse> =>
    apiClient.get("/matches/partnerships", { params: { matchId } }),
  getMatchNews: (matchId: string): Promise<NewsSummary[]> =>
    apiClient.get("/matches/news", { params: { matchId } }),

  // Series (Current + Historical Archive)
  getSeries: (type = "all"): Promise<SeriesSummary[]> =>
    apiClient.get("/series", { params: { type } }),
  getSeriesArchive: (year: string): Promise<SeriesArchiveResponse> =>
    apiClient.get("/series/archive", { params: { year } }),
  getSeriesDetails: (seriesId: string): Promise<SeriesDetailsResponse> =>
    apiClient.get("/series/details", { params: { seriesId } }),
  getSeriesMatches: (seriesId: string): Promise<MatchListResponse> =>
    apiClient.get("/series/matches", { params: { seriesId } }),
  getSeriesPointsTable: (seriesId: string): Promise<PointsTableResponse> =>
    apiClient.get("/series/points-table", { params: { seriesId } }),
  getSeriesStats: (
    seriesId: string,
    statsType = "most-runs"
  ): Promise<SeriesStatsResponse> =>
    apiClient.get("/series/stats", { params: { seriesId, statsType } }),
  getSeriesVenues: (seriesId: string): Promise<SeriesVenueItem[]> =>
    apiClient.get("/series/venues", { params: { seriesId } }),
  getSeriesNews: (seriesId: string): Promise<NewsSummary[]> =>
    apiClient.get("/series/news", { params: { seriesId } }),
  getFranchiseCoverage: (competition?: string): Promise<FranchiseCoverageResponse> =>
    apiClient.get("/franchise/coverage", {
      params: competition ? { competition } : undefined,
    }),

  // Teams
  getTeams: (type = "international"): Promise<TeamDirectoryGroup[]> =>
    apiClient.get("/teams", { params: { type } }),
  getTeamDetails: (
    teamId: string
  ): Promise<{
    id: string;
    name: string;
    shortName: string;
    flag?: string | null;
    isFullMember: boolean;
    news: NewsSummary[];
  }> => apiClient.get("/teams/details", { params: { teamId } }),
  getTeamPlayers: (teamId: string): Promise<TeamPlayersResponse> =>
    apiClient.get("/teams/players", { params: { teamId } }),
  getTeamSchedule: (teamId: string): Promise<MatchListResponse> =>
    apiClient.get("/teams/schedule", { params: { teamId } }),
  getTeamResults: (teamId: string): Promise<TeamResultsResponse> =>
    apiClient.get("/teams/results", { params: { teamId } }),
  getTeamStats: (params: {
    teamId: string;
    statsType?: string;
    format?: string;
    year?: string;
    opponent?: string;
  }): Promise<TeamStatsResponse> => apiClient.get("/teams/stats", { params }),

  // Players
  getTrendingPlayers: (): Promise<PlayerSearchResult[]> =>
    apiClient.get("/players/trending"),
  searchPlayers: (query: string): Promise<PlayerSearchResult[]> =>
    apiClient.get("/players/search", { params: { query } }),
  getPlayerDetails: (playerId: string): Promise<PlayerProfileResponse> =>
    apiClient.get("/players/details", { params: { playerId } }),
  getPlayerForm: (params: {
    playerId: string;
    type?: "batting" | "bowling";
    matchType?: string;
  }): Promise<PlayerFormResponse> =>
    apiClient.get("/players/form", { params }),
  getPlayerFranchiseStats: (playerId: string): Promise<PlayerFranchiseStatsResponse> =>
    apiClient.get("/players/franchise-stats", { params: { playerId } }),
  getPlayerNews: (playerId: string): Promise<NewsSummary[]> =>
    apiClient.get("/players/news", { params: { playerId } }),

  // Rankings & Records
  getRankings: (
    category = "batting",
    gender = "men"
  ): Promise<RankingsResponse> =>
    apiClient.get("/rankings", { params: { category, gender } }),
  getStandings: (
    format: "test" | "odi" = "test",
    season?: string
  ): Promise<StandingsResponse> =>
    apiClient.get("/standings", {
      params: season ? { format, season } : { format },
    }),
  getRecordTypes: (): Promise<RecordTypeItem[]> =>
    apiClient.get("/records/types"),
  getRecordYears: (): Promise<{ years: string[] }> =>
    apiClient.get("/records/years"),
  getRecords: (params: {
    statsType?: string;
    format?: string;
    year?: string;
    team?: string;
    opponent?: string;
  }): Promise<RecordsResponse> => apiClient.get("/records", { params }),

  // Venues
  getVenueDetails: (venueId: string): Promise<VenueDetailsResponse> =>
    apiClient.get("/venues/details", { params: { venueId } }),

  // Media
  getNews: (): Promise<NewsSummary[]> => apiClient.get("/news"),
  getNewsArticle: (newsId: string): Promise<NewsArticleResponse> =>
    apiClient.get("/news/article", { params: { newsId } }),
  getVideos: (): Promise<VideoCollection[]> => apiClient.get("/videos"),

  // Global search (supports optional archive year)
  search: (q: string, year?: string): Promise<SearchResultsResponse> =>
    apiClient.get("/search", { params: year ? { q, year } : { q } }),
};
