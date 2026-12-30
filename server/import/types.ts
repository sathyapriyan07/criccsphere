export type ImportJobType =
  | "competition_discovery"
  | "season_discovery"
  | "team_discovery"
  | "competition_import"
  | "season_import"
  | "match_import"
  | "scorecard_import"
  | "player_import"
  | "team_import"
  | "squad_import"
  | "commentary_import"
  | "ball_by_ball_import"
  | "complete_season_import"
  | "complete_competition_import";

export interface ImportConfig {
  providerType?: "all" | "international" | "league" | "domestic" | "women";
  competitionId?: string;
  seasonId?: string;
  seriesId?: string;
  matchIds?: string[];
  playerIds?: string[];
  teamIds?: string[];
  modules?: string[];
  historical?: boolean;
  year?: number;
}

export interface ClaimedImportJob {
  id: string;
  job_type: ImportJobType;
  entity_type: string;
  competition_id: string | null;
  season_id: string | null;
  status: string;
  metadata: Record<string, unknown>;
  checkpoint: Record<string, unknown>;
  processed_records: number;
  successful_records: number;
  failed_records: number;
  skipped_records: number;
  total_records: number;
  locked_by: string | null;
}

export interface ImportItem {
  id: string;
  entity_type: string;
  external_id: string;
  status: string;
  attempts: number;
  provider_endpoint?: string | null;
}
