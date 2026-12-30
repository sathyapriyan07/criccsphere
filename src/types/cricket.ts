export type MatchStatus =
  | "LIVE"
  | "UPCOMING"
  | "COMPLETED"
  | "ABANDONED"
  | "DELAYED";

export type MatchFormat = "TEST" | "ODI" | "T20" | "T10" | "OTHER";

export interface TeamRef {
  id: string;
  name: string;
  shortName: string;
  flag?: string | null;
  color?: string | null;
}

export interface InningsScoreSummary {
  inningsId: number;
  teamId: string;
  runs: number;
  wickets: number;
  overs: string;
  isDeclared?: boolean;
  isFollowOn?: boolean;
}

export interface VenueSummary {
  id: string;
  name: string;
  city?: string | null;
  country?: string | null;
  timezone?: string | null;
}

export interface MatchSummary {
  id: string;
  description?: string;
  seriesId?: string;
  seriesName?: string;
  category?: string;
  format: MatchFormat;
  status: MatchStatus;
  stateText: string;
  statusText: string;
  startTime?: string | null;
  endTime?: string | null;
  battingTeamId?: string | null;
  team1: TeamRef & { innings: InningsScoreSummary[] };
  team2: TeamRef & { innings: InningsScoreSummary[] };
  venue?: VenueSummary | null;
  result?: string | null;
  toss?: string | null;
}

export interface MatchGroup {
  type: string;
  series: {
    id: string;
    name: string;
    matchCount: number;
    matches: MatchSummary[];
  }[];
}

export interface MatchListResponse {
  kind: string;
  matchCount: number;
  typesAvailable: string[];
  groups: MatchGroup[];
  matches: MatchSummary[];
  updatedAt: string;
}

export type CoverageStatus = "complete" | "partial" | "unavailable";

export interface TeamResultsMeta {
  teamId: string;
  totalMatches: number;
  directResultsCount: number;
  seriesDiscoveredCount: number;
  seriesCheckedCount: number;
  archiveYearsChecked: number;
  seasonsDiscovered: string[];
  tournamentsDiscovered: string[];
  sourcesUsed: string[];
  partial: boolean;
  providerNote?: string | null;
  franchiseCompetition?: {
    id: string;
    name: string;
    shortName: string;
    format: "T20" | "100-ball";
    inauguralYear: number;
    statsAvailableInTeamStats: boolean;
  } | null;
}

export interface TeamResultsResponse extends MatchListResponse {
  meta: TeamResultsMeta;
  availableYears: string[];
  availableSeasons: string[];
  availableTournaments: { id: string; name: string; count: number }[];
  availableFormats: string[];
  availableOpponents: { id: string; name: string; shortName: string; count: number }[];
  availableStatuses: string[];
}

export interface LiveBatterBowler {
  id: string;
  name: string;
  runs?: number;
  balls?: number;
  fours?: number;
  sixes?: number;
  strikeRate?: number;
  overs?: string;
  maidens?: number;
  wickets?: number;
  economy?: number;
}

export interface MatchDetailsResponse {
  match: MatchSummary & {
    isDayNight?: boolean;
    umpires: string[];
    thirdUmpire?: string | null;
    referee?: string | null;
    playersOfTheMatch: { id: string; name: string; image?: string | null }[];
    playersOfTheSeries: { id: string; name: string; image?: string | null }[];
    inningsOrder: { battingTeamId: string; battingTeam: string; bowlingTeam: string }[];
  };
  live: {
    inningsId?: number;
    target?: number | null;
    runsToWin?: number | null;
    oversRemaining?: number | null;
    currentRunRate?: number | null;
    requiredRunRate?: number | null;
    overs?: string | null;
    partnership?: { runs: number; balls: number } | null;
    lastWicket?: string | null;
    recentBalls?: string | null;
    recentPerformance: { label: string; runs: number; wickets: number }[];
    striker?: LiveBatterBowler | null;
    nonStriker?: LiveBatterBowler | null;
    bowler?: LiveBatterBowler | null;
  } | null;
  updatedAt: string;
}

export interface BattingScore {
  playerId: string;
  name: string;
  dismissal: string;
  dismissalType?: string | null;
  isCaptain?: boolean;
  isKeeper?: boolean;
  isNotOut?: boolean;
  isActiveBatter?: boolean;
  isDismissed?: boolean;
  countsAsWicket?: boolean;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  dots?: number;
  minutes?: number;
}

export interface BowlingScore {
  playerId: string;
  name: string;
  overs: string;
  maidens: number;
  runs: number;
  wickets: number;
  economy: number;
  wides?: number;
  noBalls?: number;
}

export interface Extras {
  byes: number;
  legByes: number;
  wides: number;
  noBalls: number;
  penalty: number;
  total: number;
}

export interface FallOfWicket {
  wicket: number;
  score: number;
  player: string;
  playerId?: string;
  overs: string;
}

export interface Partnership {
  player1: string;
  player1Id?: string;
  player1Runs?: number;
  player1Balls?: number;
  player2: string;
  player2Id?: string;
  player2Runs?: number;
  player2Balls?: number;
  runs: number;
  balls: number;
}

export interface InningsCardData {
  id: number;
  battingTeam: TeamRef;
  bowlingTeam: TeamRef;
  totalRuns: number;
  wickets: number;
  overs: string;
  runRate: number;
  isDeclared?: boolean;
  isFollowOn?: boolean;
  batting: BattingScore[];
  didNotBat?: { playerId: string; name: string; isCaptain?: boolean; isKeeper?: boolean }[];
  bowling: BowlingScore[];
  extras: Extras;
  fallOfWickets: FallOfWicket[];
  partnerships: Partnership[];
  powerplays: { label: string; overs: string; runs: number }[];
  isComplete?: boolean;
  hasStarted?: boolean;
}

export interface ScorecardResponse {
  matchId: string;
  statusText: string;
  isComplete: boolean;
  innings: InningsCardData[];
  updatedAt: string;
}

export type CommentaryType =
  | "BALL"
  | "BOUNDARY"
  | "SIX"
  | "WICKET"
  | "EXTRA"
  | "MATCH_UPDATE"
  | "UNKNOWN";

export type CommentaryCategory =
  | "DELIVERY"
  | "MATCH_UPDATE"
  | "PRE_MATCH"
  | "OTHER";

export type ExtraType = "WIDE" | "NO_BALL" | "BYE" | "LEG_BYE" | "PENALTY";

export interface DeliveryItem {
  id: string;
  matchId: string;
  time?: string | null;
  inningsId?: number | null;
  over: string;
  ballNumber?: number | null;
  type: CommentaryType;
  category: CommentaryCategory;
  subLabel?: string | null;
  text: string;
  headerText?: string | null;
  bodyText: string;
  events: string[];
  battingTeam?: string | null;
  batter?: { id: string; name: string } | null;
  bowler?: { id: string; name: string } | null;
  runs?: number | null;
  batRuns?: number | null;
  extraType?: ExtraType | null;
  extraRuns?: number | null;
  dismissal?: string | null;
  teamScore?: number | null;
  isWicket: boolean;
  isFour: boolean;
  isSix: boolean;
  isExtra: boolean;
  isDot: boolean;
  isOverBreak?: boolean;
  runsLabel: string;
  outcomeLabel: string;
}

export interface CommentaryInningsMeta {
  inningsId: number;
  entryCount: number;
  deliveryCount: number;
}

export interface CommentaryResponse {
  matchId: string;
  source?: "commentary" | "full-commentary";
  activeInningsId?: number | null;
  availableInnings?: CommentaryInningsMeta[];
  entries: DeliveryItem[];
  deliveries: DeliveryItem[];
  matchUpdates: DeliveryItem[];
  preMatch: DeliveryItem[];
  nextBefore?: string | number | null;
  updatedAt: string;
}

export interface SquadPlayer {
  id: string;
  name: string;
  role: string;
  image?: string | null;
  isCaptain?: boolean;
  isKeeper?: boolean;
  isSubstitute?: boolean;
  battingStyle?: string | null;
  bowlingStyle?: string | null;
}

export interface SquadsResponse {
  team1: {
    team: TeamRef;
    playingXi: SquadPlayer[];
    bench: SquadPlayer[];
  };
  team2: {
    team: TeamRef;
    playingXi: SquadPlayer[];
    bench: SquadPlayer[];
  };
}

export interface MatchGraphsResponse {
  team1: TeamRef;
  team2: TeamRef;
  innings: { inningsId: number; team: TeamRef; label: string; color: string }[];
  runs: {
    over: number;
    team1: number | null;
    team2: number | null;
    isTeam1Wicket: boolean;
    isTeam2Wicket: boolean;
  }[];
  runsPerOver: {
    over: number;
    team1: number | null;
    team2: number | null;
  }[];
  runRate: {
    over: number;
    team1: number | null;
    team2: number | null;
  }[];
  winProbability: {
    over: number;
    team1: number | null;
    team2: number | null;
  }[];
}

export interface SeriesSummary {
  id: string;
  name: string;
  dateRange?: string | null;
  category?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  year?: string | null;
  competitionType?: string | null;
  formatHint?: MatchFormat | null;
  source?: string;
}

export interface PointsTableTeamRow {
  team: TeamRef;
  played: number;
  won: number;
  lost: number;
  tied: number;
  drawn: number;
  noResult: number;
  points: number;
  netRunRate: number;
  form: string[];
  qualifyStatus?: string | null;
}

export interface PointsTableResponse {
  seriesId: string;
  seriesName: string;
  format?: string;
  legend: Record<string, string>;
  groups: {
    name: string;
    qualifyingSpots: number;
    teams: PointsTableTeamRow[];
  }[];
}

export interface SeriesDetailsResponse {
  id: string;
  name: string;
  shortName?: string | null;
  category?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  matchCounts: Record<string, number>;
  squads: {
    format: string;
    teams: { squadId: string; team: TeamRef }[];
  }[];
}

export interface TeamDirectoryGroup {
  group: string;
  teams: TeamRef[];
}

export interface PlayerSearchResult {
  id: string;
  name: string;
  image?: string | null;
  country?: string | null;
  dateOfBirth?: string | null;
}

export interface PlayerFormatStats {
  matches?: number;
  innings?: number;
  runs?: number;
  balls?: number;
  highestScore?: string | number;
  average?: number;
  strikeRate?: number;
  notOuts?: number;
  fours?: number;
  sixes?: number;
  fifties?: number;
  hundreds?: number;
  doubleHundreds?: number;
  wickets?: number;
  economy?: number;
  bestBowling?: string;
  fiveWickets?: number;
  maidens?: number;
}

export interface PlayerProfileResponse {
  id: string;
  name: string;
  fullName: string;
  image?: string | null;
  role?: string | null;
  battingStyle?: string | null;
  bowlingStyle?: string | null;
  height?: string | null;
  birthPlace?: string | null;
  dateOfBirth?: string | null;
  age?: number | null;
  country?: string | null;
  countryFlag?: string | null;
  teams: TeamRef[];
  battingStats: Record<string, PlayerFormatStats>;
  bowlingStats: Record<string, PlayerFormatStats>;
  rankings: Record<string, unknown>;
  bio: string[];
  recentBatting: Record<string, unknown>[];
  recentBowling: Record<string, unknown>[];
  news: NewsSummary[];
}

export interface RankingEntry {
  rank: number;
  id: string;
  name: string;
  country?: string | null;
  rating: number;
  points?: number;
  trend?: string | null;
  image?: string | null;
}

export interface RankingsResponse {
  category: string;
  gender: string;
  rankings: Record<string, RankingEntry[]>;
}

export interface RecordTypeItem {
  statsType: string;
  name: string;
  category: string;
}

export interface FilterOption {
  value: string;
  label: string;
  shortName?: string | null;
}

export interface FilterGroup {
  key: string;
  label: string;
  options: FilterOption[];
}

export interface SeriesArchiveResponse {
  year: string;
  totalCount: number;
  series: SeriesSummary[];
  source: "cricbuzz-archive";
}

export interface RecordsFilters {
  formats: { id: string; name: string }[];
  teams: { id: string; shortName: string }[];
  opponents: { id: string; shortName: string }[];
  years: string[];
}

export interface RecordsResponse {
  statsType: string;
  name: string;
  format: string;
  year: string;
  team?: string;
  opponent?: string;
  headers: string[];
  rows: Record<string, unknown>[];
  filters?: RecordsFilters;
}

export interface TeamStatsResponse extends RecordsResponse {
  teamId: string;
}

export interface PlayerFormInning {
  matchId?: string | null;
  seriesId?: string | null;
  seriesName?: string | null;
  score: string;
  team?: string | null;
  runs?: number | null;
  balls?: number | null;
  overs?: string | null;
  maidens?: number | null;
  opponent?: string | null;
  format?: string | null;
  venue?: string | null;
  date?: string | null;
  dismissal?: string | null;
  strikeRate?: number | null;
  fours?: number | null;
  sixes?: number | null;
  wickets?: number | null;
  economy?: number | null;
  runsConceded?: number | null;
  bestBowling?: string | null;
}

export interface PlayerFormResponse {
  playerId: string;
  type: "batting" | "bowling";
  innings: PlayerFormInning[];
  series: SeriesSummary[];
  filters: FilterGroup[];
  coverage?: "partial" | "unavailable" | "no-recorded-performance";
  source?: "/players/form" | "/players/matches";
  scorecardFailures?: number;
  nextDate?: string | null;
  page?: number | null;
  note?: string | null;
}

export interface NewsSummary {
  id: string;
  headline: string;
  intro?: string | null;
  category?: string | null;
  image?: string | null;
  publishedAt?: string | null;
  publishedAgo?: string | null;
  source?: string | null;
}

export interface NewsArticleResponse {
  id: string;
  headline: string;
  context?: string | null;
  intro?: string | null;
  author?: string | null;
  publishedAt?: string | null;
  modifiedAt?: string | null;
  coverImage?: { image?: string | null; caption?: string | null; credit?: string | null } | null;
  body: string[];
}

export interface VideoItem {
  id: string;
  title: string;
  image?: string | null;
  duration?: string | null;
  publishedAgo?: string | null;
  isPremium?: boolean;
  isLive?: boolean;
  link?: string | null;
}

export interface VideoCollection {
  id: string;
  name: string;
  videos: VideoItem[];
}

export interface VenueDetailsResponse {
  id: string;
  name: string;
  city?: string | null;
  country?: string | null;
  timezone?: string | null;
  image?: string | null;
  capacity?: number | string | null;
  knownAs?: string | null;
  ends: string[];
  homeTeams: string[];
  hasFloodlights?: boolean;
  stats: Record<
    string,
    {
      matches?: number;
      wonBattingFirst?: number;
      wonBowlingFirst?: number;
      averageScores?: Record<string, number>;
      highestTotals?: { team: string; opponent: string; runs: number; wickets: number; overs: number; date?: string }[];
      lowestTotals?: { team: string; opponent: string; runs: number; wickets: number; overs: number; date?: string }[];
    }
  >;
}

export interface SearchResultsResponse {
  query: string;
  year?: string | null;
  players: PlayerSearchResult[];
  teams: TeamRef[];
  series: SeriesSummary[];
  matches: MatchSummary[];
}

export interface StandingsSeason {
  id: string;
  name: string;
  startYear?: number | null;
  endYear?: number | null;
  isActive?: boolean;
}

export interface StandingsTeamRow {
  rank: number;
  team: TeamRef;
  played: number;
  won: number;
  lost: number;
  drawn: number;
  tied: number;
  noResult: number;
  seriesPlayed?: number | null;
  points: number;
  percentage?: number | null;
  netRunRate?: number | null;
  isCurrentlyPlaying?: boolean;
}

export interface StandingsResponse {
  format: string;
  seasonId: string | null;
  note?: string | null;
  seasons: StandingsSeason[];
  teams: StandingsTeamRow[];
}

export interface SeriesStatsResponse {
  seriesId: string;
  statsType: string;
  name: string;
  format: string;
  headers: string[];
  rows: Record<string, unknown>[];
  availableTypes: { statsType: string; name: string; category: string }[];
}

export interface SeriesVenueItem {
  id: string;
  name: string;
  city?: string | null;
  country?: string | null;
  timezone?: string | null;
  image?: string | null;
}

export interface TeamRosterPlayer {
  id: string;
  name: string;
  image?: string | null;
}

export interface TeamRosterGroup {
  title: string;
  players: TeamRosterPlayer[];
}

export interface TeamPlayersResponse {
  teamId: string;
  playerCount: number;
  groups: TeamRosterGroup[];
}

export interface MatchPartnershipsInnings {
  inningsId: number;
  battingTeam: TeamRef;
  partnerships: Partnership[];
}

export interface MatchPartnershipsResponse {
  matchId: string;
  innings: MatchPartnershipsInnings[];
}

export interface FranchiseSeasonCoverage {
  year: string;
  statsAvailable: boolean;
  statsRowCount: number;
  status: CoverageStatus;
}

export interface FranchiseCompetitionCoverage {
  id: string;
  name: string;
  shortName: string;
  country: string;
  format: "T20" | "100-ball";
  inauguralYear: number;
  latestYear: number;
  provider: string;
  status: CoverageStatus;
  categories: {
    seriesArchive: CoverageStatus;
    matchHistory: CoverageStatus;
    scorecards: CoverageStatus;
    teamSeasonStats: CoverageStatus;
    playerStats: CoverageStatus;
    squads: CoverageStatus;
  };
  teams: { id: string; name: string; shortName: string }[];
  activeSeries: { id: string; name: string; dateRange?: string | null }[];
  verifiedStatsYears: string[];
  missingStatsYears: string[];
  seasons: FranchiseSeasonCoverage[];
  endpointsUsed: string[];
  note: string;
}

export interface FranchiseCoverageResponse {
  provider: string;
  generatedAt: string;
  seriesArchiveIncludesFranchises: boolean;
  alternativeEndpointsVerified: string[];
  providerLimitations: string[];
  competitions: FranchiseCompetitionCoverage[];
}

export interface PlayerFranchiseBattingStats {
  matches: number;
  innings: number;
  runs: number;
  average?: number;
  strikeRate?: number;
  fours?: number;
  sixes?: number;
}

export interface PlayerFranchiseBowlingStats {
  matches: number;
  overs?: string;
  balls?: number;
  runs?: number;
  wickets: number;
  average?: number;
  economy?: number;
  fourWickets?: number;
  fiveWickets?: number;
}

export interface PlayerFranchiseTeamSummary {
  competitionId: string;
  competitionName: string;
  competitionShortName: string;
  teamId: string;
  teamName: string;
  teamShortName: string;
  batting: PlayerFranchiseBattingStats | null;
  bowling: PlayerFranchiseBowlingStats | null;
  yearsFound: string[];
  status: CoverageStatus;
  source: string;
  note?: string;
}

export interface PlayerFranchiseSeasonRow {
  year: string;
  competitionId: string;
  competitionName: string;
  competitionShortName: string;
  teamId: string;
  teamName: string;
  batting: PlayerFranchiseBattingStats | null;
  bowling: PlayerFranchiseBowlingStats | null;
  source: string;
}

export interface PlayerFranchiseCompetitionSummary {
  competitionId: string;
  competitionName: string;
  competitionShortName: string;
  teams: string[];
  yearsFound: string[];
  matches: number;
  battingRuns: number;
  battingInnings: number;
  battingFours: number;
  battingSixes: number;
  bowlingWickets: number;
  bowlingRuns: number;
  bowlingBalls: number;
  bowlingOvers?: string;
  bowlingEconomy?: number;
  status: CoverageStatus;
}

export interface PlayerFranchiseStatsResponse {
  playerId: string;
  competitions: PlayerFranchiseCompetitionSummary[];
  teams: PlayerFranchiseTeamSummary[];
  seasons: PlayerFranchiseSeasonRow[];
  source: string;
  providerLimitations: string[];
  generatedAt: string;
}

