-- CricPulse relational foundation. No provider records are seeded here.
create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.countries (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'cricbuzz',
  provider_id text,
  name text not null,
  code text,
  flag_url text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_id),
  unique (code)
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'cricbuzz',
  provider_id text not null,
  name text not null,
  short_name text,
  country_id uuid references public.countries(id) on delete set null,
  team_type text not null default 'other' check (team_type in ('international', 'franchise', 'domestic', 'other')),
  logo_url text,
  primary_color text,
  secondary_color text,
  description text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_id)
);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'cricbuzz',
  provider_id text not null,
  name text not null,
  full_name text,
  short_name text,
  image_url text,
  country_id uuid references public.countries(id) on delete set null,
  date_of_birth date,
  batting_style text,
  bowling_style text,
  playing_role text,
  biography text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_id)
);

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'cricbuzz',
  provider_id text not null,
  name text not null,
  city text,
  country_id uuid references public.countries(id) on delete set null,
  capacity integer check (capacity is null or capacity >= 0),
  timezone text,
  image_url text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_id)
);

create table public.series (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'cricbuzz',
  provider_id text not null,
  name text not null,
  short_name text,
  competition_type text,
  format text,
  country_id uuid references public.countries(id) on delete set null,
  description text,
  logo_url text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_id)
);

create table public.series_seasons (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'cricbuzz',
  provider_id text not null,
  series_id uuid not null references public.series(id) on delete cascade,
  season_name text not null,
  season_year integer,
  start_date date,
  end_date date,
  status text,
  total_matches integer check (total_matches is null or total_matches >= 0),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_id),
  unique (series_id, season_name),
  check (end_date is null or start_date is null or end_date >= start_date)
);

create table public.series_teams (
  id uuid primary key default gen_random_uuid(),
  series_season_id uuid not null references public.series_seasons(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (series_season_id, team_id)
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'cricbuzz',
  provider_id text not null,
  series_season_id uuid references public.series_seasons(id) on delete set null,
  match_number text,
  match_name text,
  match_format text not null default 'other' check (match_format in ('test', 'odi', 't20i', 't20', 't10', 'other')),
  match_type text,
  team1_id uuid references public.teams(id) on delete set null,
  team2_id uuid references public.teams(id) on delete set null,
  venue_id uuid references public.venues(id) on delete set null,
  start_time timestamptz,
  end_time timestamptz,
  match_status text not null default 'upcoming' check (match_status in ('upcoming', 'live', 'completed', 'abandoned', 'no_result', 'draw', 'delayed', 'cancelled')),
  toss_winner_id uuid references public.teams(id) on delete set null,
  toss_decision text,
  winner_team_id uuid references public.teams(id) on delete set null,
  result text,
  result_type text,
  match_duration interval,
  current_innings smallint,
  current_over numeric(7,2),
  is_published boolean not null default false,
  last_synced_at timestamptz,
  source_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_id),
  check (team1_id is null or team2_id is null or team1_id <> team2_id)
);

create table public.match_innings (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'cricbuzz',
  provider_id text,
  match_id uuid not null references public.matches(id) on delete cascade,
  innings_number smallint not null,
  batting_team_id uuid references public.teams(id) on delete set null,
  bowling_team_id uuid references public.teams(id) on delete set null,
  total_runs integer,
  wickets smallint,
  overs numeric(7,2),
  balls integer,
  extras integer,
  run_rate numeric(7,3),
  target integer,
  innings_status text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (match_id, innings_number),
  unique (provider, provider_id),
  check (total_runs is null or total_runs >= 0),
  check (wickets is null or wickets between 0 and 10)
);

create table public.batting_scorecards (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'cricbuzz',
  provider_id text,
  innings_id uuid not null references public.match_innings(id) on delete cascade,
  player_id uuid references public.players(id) on delete set null,
  batting_position smallint,
  runs integer,
  balls integer,
  fours integer,
  sixes integer,
  strike_rate numeric(8,3),
  dismissal_type text,
  dismissal_text text,
  dismissed_by_player_id uuid references public.players(id) on delete set null,
  fielder_player_id uuid references public.players(id) on delete set null,
  is_out boolean,
  batting_status text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (innings_id, player_id),
  unique (provider, provider_id)
);

create table public.bowling_scorecards (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'cricbuzz',
  provider_id text,
  innings_id uuid not null references public.match_innings(id) on delete cascade,
  player_id uuid references public.players(id) on delete set null,
  overs numeric(7,2),
  balls integer,
  maidens integer,
  runs_conceded integer,
  wickets integer,
  wides integer,
  no_balls integer,
  economy numeric(8,3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (innings_id, player_id),
  unique (provider, provider_id)
);

create table public.match_extras (
  id uuid primary key default gen_random_uuid(),
  innings_id uuid not null unique references public.match_innings(id) on delete cascade,
  byes integer,
  leg_byes integer,
  wides integer,
  no_balls integer,
  penalty integer,
  total integer
);

create table public.fall_of_wickets (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'cricbuzz',
  provider_id text,
  innings_id uuid not null references public.match_innings(id) on delete cascade,
  wicket_number smallint not null,
  score integer,
  player_id uuid references public.players(id) on delete set null,
  overs numeric(7,2),
  unique (innings_id, wicket_number),
  unique (provider, provider_id)
);

create table public.partnerships (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'cricbuzz',
  provider_id text,
  innings_id uuid not null references public.match_innings(id) on delete cascade,
  player1_id uuid references public.players(id) on delete set null,
  player2_id uuid references public.players(id) on delete set null,
  runs integer,
  balls integer,
  start_over numeric(7,2),
  end_over numeric(7,2),
  unique (provider, provider_id)
);

create table public.match_deliveries (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'cricbuzz',
  provider_id text,
  match_id uuid not null references public.matches(id) on delete cascade,
  innings_id uuid not null references public.match_innings(id) on delete cascade,
  over_number integer not null,
  ball_number integer not null,
  provider_ball_label text,
  batter_id uuid references public.players(id) on delete set null,
  bowler_id uuid references public.players(id) on delete set null,
  non_striker_id uuid references public.players(id) on delete set null,
  batter_runs integer,
  extra_runs integer,
  total_runs integer,
  extras_type text,
  is_wicket boolean,
  dismissal_type text,
  wicket_player_id uuid references public.players(id) on delete set null,
  commentary text,
  source_updated_at timestamptz,
  created_at timestamptz not null default now(),
  unique (provider, provider_id),
  unique (match_id, innings_id, over_number, ball_number)
);

create table public.match_commentary (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'cricbuzz',
  provider_id text,
  match_id uuid not null references public.matches(id) on delete cascade,
  innings_id uuid references public.match_innings(id) on delete set null,
  delivery_id uuid references public.match_deliveries(id) on delete set null,
  event_type text not null default 'match_update' check (event_type in ('ball_by_ball', 'match_update', 'editorial', 'pre_match')),
  over_number numeric(7,2),
  commentary_text text not null,
  event_timestamp timestamptz,
  created_at timestamptz not null default now(),
  unique (provider, provider_id)
);

create table public.match_squads (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'cricbuzz',
  provider_id text,
  match_id uuid not null references public.matches(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  squad_role text,
  is_playing_xi boolean not null default false,
  source_updated_at timestamptz,
  unique (match_id, team_id, player_id),
  unique (provider, provider_id)
);

create table public.series_squads (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'cricbuzz',
  provider_id text,
  series_season_id uuid not null references public.series_seasons(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  squad_role text,
  unique (series_season_id, team_id, player_id),
  unique (provider, provider_id)
);

create table public.team_season_squads (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'cricbuzz',
  provider_id text,
  series_season_id uuid not null references public.series_seasons(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  squad_role text,
  source_updated_at timestamptz,
  unique (series_season_id, team_id, player_id),
  unique (provider, provider_id)
);

create table public.player_match_statistics (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  match_id uuid not null references public.matches(id) on delete cascade,
  team_id uuid references public.teams(id) on delete set null,
  competition_id uuid references public.series(id) on delete set null,
  season_id uuid references public.series_seasons(id) on delete set null,
  batting_innings smallint,
  batting_runs integer,
  batting_balls integer,
  batting_fours integer,
  batting_sixes integer,
  batting_strike_rate numeric(8,3),
  dismissal text,
  bowling_overs numeric(7,2),
  bowling_maidens integer,
  bowling_runs integer,
  bowling_wickets integer,
  bowling_economy numeric(8,3),
  fielding_statistics jsonb,
  source_updated_at timestamptz,
  calculated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (player_id, match_id, batting_innings)
);

create table public.player_statistics (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  format text,
  competition_id uuid references public.series(id) on delete cascade,
  season_id uuid references public.series_seasons(id) on delete cascade,
  matches integer,
  innings integer,
  not_outs integer,
  runs integer,
  highest_score integer,
  batting_average numeric(9,3),
  strike_rate numeric(9,3),
  centuries integer,
  half_centuries integer,
  fours integer,
  sixes integer,
  balls_faced integer,
  bowling_innings integer,
  overs numeric(9,2),
  maidens integer,
  runs_conceded integer,
  wickets integer,
  bowling_average numeric(9,3),
  economy numeric(9,3),
  bowling_strike_rate numeric(9,3),
  best_bowling text,
  five_wicket_hauls integer,
  ten_wicket_hauls integer,
  source text,
  calculated_at timestamptz,
  updated_at timestamptz not null default now(),
  unique nulls not distinct (player_id, format, competition_id, season_id)
);

create table public.team_statistics (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  competition_id uuid references public.series(id) on delete cascade,
  season_id uuid references public.series_seasons(id) on delete cascade,
  format text,
  matches integer,
  wins integer,
  losses integer,
  draws integer,
  ties integer,
  no_results integer,
  points numeric(9,2),
  net_run_rate numeric(10,3),
  source text,
  calculated_at timestamptz,
  updated_at timestamptz not null default now(),
  unique nulls not distinct (team_id, competition_id, season_id, format)
);

create table public.rankings (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'cricbuzz',
  provider_id text,
  player_id uuid references public.players(id) on delete cascade,
  team_id uuid references public.teams(id) on delete cascade,
  format text not null,
  category text not null,
  position integer,
  rating integer,
  points numeric(12,3),
  ranking_date date not null,
  source_updated_at timestamptz,
  unique (provider, provider_id),
  unique nulls not distinct (player_id, team_id, format, category, ranking_date)
);

create table public.records (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'cricbuzz',
  provider_id text,
  category text not null,
  format text,
  player_id uuid references public.players(id) on delete set null,
  team_id uuid references public.teams(id) on delete set null,
  match_id uuid references public.matches(id) on delete set null,
  record_type text not null,
  record_value numeric(14,3),
  record_date date,
  metadata jsonb,
  source_updated_at timestamptz,
  unique (provider, provider_id)
);

create table public.import_jobs (
  id uuid primary key default gen_random_uuid(),
  job_type text not null,
  entity_type text not null,
  competition_id uuid references public.series(id) on delete set null,
  season_id uuid references public.series_seasons(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'discovering', 'running', 'paused', 'completed', 'completed_with_errors', 'failed', 'cancelled')),
  total_records integer not null default 0 check (total_records >= 0),
  processed_records integer not null default 0 check (processed_records >= 0),
  successful_records integer not null default 0 check (successful_records >= 0),
  failed_records integer not null default 0 check (failed_records >= 0),
  skipped_records integer not null default 0 check (skipped_records >= 0),
  progress_percentage numeric(5,2) not null default 0 check (progress_percentage between 0 and 100),
  current_record text,
  priority smallint not null default 5,
  started_at timestamptz,
  completed_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  error_summary text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.import_job_items (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.import_jobs(id) on delete cascade,
  entity_type text not null,
  external_id text not null,
  status text not null default 'pending' check (status in ('pending', 'running', 'succeeded', 'failed', 'skipped')),
  attempts integer not null default 0 check (attempts >= 0),
  provider_endpoint text,
  error_code text,
  error_detail text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, entity_type, external_id)
);

create table public.import_job_logs (
  id bigint generated always as identity primary key,
  job_id uuid not null references public.import_jobs(id) on delete cascade,
  item_id uuid references public.import_job_items(id) on delete set null,
  level text not null default 'info' check (level in ('debug', 'info', 'warn', 'error')),
  message text not null,
  details jsonb,
  created_at timestamptz not null default now()
);

create table public.provider_raw_data (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  entity_type text not null,
  external_id text not null,
  raw_json jsonb not null,
  response_hash text not null,
  retrieved_at timestamptz not null default now(),
  processing_status text not null default 'pending' check (processing_status in ('pending', 'processed', 'failed', 'ignored')),
  processing_error text,
  unique (provider, entity_type, external_id, response_hash)
);

create table public.provider_endpoint_health (
  id bigint generated always as identity primary key,
  provider text not null,
  endpoint text not null,
  status text not null check (status in ('operational', 'degraded', 'unavailable')),
  http_status integer,
  duration_ms integer,
  error_code text,
  checked_at timestamptz not null default now()
);

create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'admin' check (role in ('admin', 'operator', 'viewer')),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null
);

create or replace function public.is_cricpulse_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = auth.uid() and role in ('admin', 'operator')
  );
$$;

create index teams_country_idx on public.teams(country_id);
create index players_country_idx on public.players(country_id);
create index series_seasons_series_year_idx on public.series_seasons(series_id, season_year desc);
create index series_teams_team_idx on public.series_teams(team_id);
create index matches_status_start_idx on public.matches(match_status, start_time desc);
create index matches_season_start_idx on public.matches(series_season_id, start_time desc);
create index matches_team1_start_idx on public.matches(team1_id, start_time desc);
create index matches_team2_start_idx on public.matches(team2_id, start_time desc);
create index match_innings_match_idx on public.match_innings(match_id, innings_number);
create index batting_scorecards_player_idx on public.batting_scorecards(player_id);
create index bowling_scorecards_player_idx on public.bowling_scorecards(player_id);
create index deliveries_match_sequence_idx on public.match_deliveries(match_id, innings_id, over_number, ball_number);
create index commentary_match_time_idx on public.match_commentary(match_id, event_timestamp desc);
create index match_squads_player_idx on public.match_squads(player_id, match_id);
create index player_match_stats_player_match_idx on public.player_match_statistics(player_id, match_id desc);
create index player_match_stats_season_idx on public.player_match_statistics(season_id, player_id);
create index player_statistics_lookup_idx on public.player_statistics(player_id, format, competition_id, season_id);
create index team_statistics_lookup_idx on public.team_statistics(team_id, competition_id, season_id);
create index rankings_date_category_idx on public.rankings(category, format, ranking_date desc, position);
create index records_lookup_idx on public.records(category, format, record_date desc);
create index import_jobs_status_created_idx on public.import_jobs(status, created_at desc);
create index import_job_items_status_idx on public.import_job_items(job_id, status);
create index import_job_logs_job_created_idx on public.import_job_logs(job_id, created_at);
create index provider_raw_data_entity_idx on public.provider_raw_data(provider, entity_type, external_id, retrieved_at desc);
create index provider_health_endpoint_checked_idx on public.provider_endpoint_health(provider, endpoint, checked_at desc);

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'countries', 'teams', 'players', 'venues', 'series', 'series_seasons', 'series_teams',
    'matches', 'match_innings', 'batting_scorecards', 'bowling_scorecards', 'match_extras',
    'fall_of_wickets', 'partnerships', 'match_deliveries', 'match_commentary', 'match_squads',
    'series_squads', 'team_season_squads', 'player_match_statistics', 'player_statistics',
    'team_statistics', 'rankings', 'records', 'import_jobs', 'import_job_items',
    'import_job_logs', 'provider_raw_data', 'provider_endpoint_health', 'admin_users'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format(
      'create policy %I on public.%I for all to authenticated using (public.is_cricpulse_admin()) with check (public.is_cricpulse_admin())',
      table_name || '_admin_all', table_name
    );
  end loop;
end;
$$;

create policy countries_public_read on public.countries for select to anon, authenticated using (is_published or public.is_cricpulse_admin());
create policy teams_public_read on public.teams for select to anon, authenticated using (is_published or public.is_cricpulse_admin());
create policy players_public_read on public.players for select to anon, authenticated using (is_published or public.is_cricpulse_admin());
create policy venues_public_read on public.venues for select to anon, authenticated using (is_published or public.is_cricpulse_admin());
create policy series_public_read on public.series for select to anon, authenticated using (is_published or public.is_cricpulse_admin());
create policy seasons_public_read on public.series_seasons for select to anon, authenticated using (
  public.is_cricpulse_admin() or (
    is_published and exists (select 1 from public.series c where c.id = series_id and c.is_published)
  )
);

create policy series_teams_public_read on public.series_teams for select to anon, authenticated using (
  exists (
    select 1 from public.series_seasons s
    join public.series c on c.id = s.series_id
    where s.id = series_season_id and s.is_published and c.is_published
  )
  and exists (select 1 from public.teams t where t.id = team_id and t.is_published)
);
create policy matches_public_read on public.matches for select to anon, authenticated using (is_published or public.is_cricpulse_admin());
create policy innings_public_read on public.match_innings for select to anon, authenticated using (
  exists (select 1 from public.matches m where m.id = match_id and m.is_published)
);
create policy batting_public_read on public.batting_scorecards for select to anon, authenticated using (
  exists (select 1 from public.match_innings i join public.matches m on m.id = i.match_id where i.id = innings_id and m.is_published)
);
create policy bowling_public_read on public.bowling_scorecards for select to anon, authenticated using (
  exists (select 1 from public.match_innings i join public.matches m on m.id = i.match_id where i.id = innings_id and m.is_published)
);
create policy extras_public_read on public.match_extras for select to anon, authenticated using (
  exists (select 1 from public.match_innings i join public.matches m on m.id = i.match_id where i.id = innings_id and m.is_published)
);
create policy wickets_public_read on public.fall_of_wickets for select to anon, authenticated using (
  exists (select 1 from public.match_innings i join public.matches m on m.id = i.match_id where i.id = innings_id and m.is_published)
);
create policy partnerships_public_read on public.partnerships for select to anon, authenticated using (
  exists (select 1 from public.match_innings i join public.matches m on m.id = i.match_id where i.id = innings_id and m.is_published)
);
create policy deliveries_public_read on public.match_deliveries for select to anon, authenticated using (
  exists (select 1 from public.matches m where m.id = match_id and m.is_published)
);
create policy commentary_public_read on public.match_commentary for select to anon, authenticated using (
  exists (select 1 from public.matches m where m.id = match_id and m.is_published)
);
create policy match_squads_public_read on public.match_squads for select to anon, authenticated using (
  exists (select 1 from public.matches m where m.id = match_id and m.is_published)
  and exists (select 1 from public.teams t where t.id = team_id and t.is_published)
  and exists (select 1 from public.players p where p.id = player_id and p.is_published)
);
create policy series_squads_public_read on public.series_squads for select to anon, authenticated using (
  exists (
    select 1 from public.series_seasons s
    join public.series c on c.id = s.series_id
    where s.id = series_season_id and s.is_published and c.is_published
  )
  and exists (select 1 from public.teams t where t.id = team_id and t.is_published)
  and exists (select 1 from public.players p where p.id = player_id and p.is_published)
);
create policy team_season_squads_public_read on public.team_season_squads for select to anon, authenticated using (
  exists (
    select 1 from public.series_seasons s
    join public.series c on c.id = s.series_id
    where s.id = series_season_id and s.is_published and c.is_published
  )
  and exists (select 1 from public.teams t where t.id = team_id and t.is_published)
  and exists (select 1 from public.players p where p.id = player_id and p.is_published)
);
create policy player_match_stats_public_read on public.player_match_statistics for select to anon, authenticated using (
  exists (select 1 from public.matches m where m.id = match_id and m.is_published)
  and exists (select 1 from public.players p where p.id = player_id and p.is_published)
);
create policy player_statistics_public_read on public.player_statistics for select to anon, authenticated using (
  exists (select 1 from public.players p where p.id = player_id and p.is_published)
);
create policy team_statistics_public_read on public.team_statistics for select to anon, authenticated using (
  exists (select 1 from public.teams t where t.id = team_id and t.is_published)
);
create policy rankings_public_read on public.rankings for select to anon, authenticated using (
  (player_id is not null and exists (select 1 from public.players p where p.id = player_id and p.is_published))
  or (team_id is not null and exists (select 1 from public.teams t where t.id = team_id and t.is_published))
);
create policy records_public_read on public.records for select to anon, authenticated using (
  (player_id is null or exists (select 1 from public.players p where p.id = player_id and p.is_published))
  and (team_id is null or exists (select 1 from public.teams t where t.id = team_id and t.is_published))
  and (match_id is null or exists (select 1 from public.matches m where m.id = match_id and m.is_published))
);
create policy admin_users_self_read on public.admin_users for select to authenticated using (user_id = auth.uid() or public.is_cricpulse_admin());

grant select on
  public.countries, public.teams, public.players, public.venues, public.series,
  public.series_seasons, public.series_teams, public.matches, public.match_innings,
  public.batting_scorecards, public.bowling_scorecards, public.match_extras,
  public.fall_of_wickets, public.partnerships, public.match_deliveries,
  public.match_commentary, public.match_squads, public.series_squads,
  public.team_season_squads, public.player_match_statistics, public.player_statistics,
  public.team_statistics, public.rankings, public.records, public.admin_users
to anon, authenticated;

grant select, insert, update, delete on
  public.countries, public.teams, public.players, public.venues, public.series,
  public.series_seasons, public.series_teams, public.matches, public.match_innings,
  public.batting_scorecards, public.bowling_scorecards, public.match_extras,
  public.fall_of_wickets, public.partnerships, public.match_deliveries,
  public.match_commentary, public.match_squads, public.series_squads,
  public.team_season_squads, public.player_match_statistics, public.player_statistics,
  public.team_statistics, public.rankings, public.records, public.import_jobs,
  public.import_job_items, public.import_job_logs, public.provider_raw_data,
  public.provider_endpoint_health, public.admin_users
to authenticated;

grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on function public.is_cricpulse_admin() to authenticated, service_role;

comment on table public.admin_users is
  'Admin role assignments. Bootstrap the first row using the Supabase service role; never expose that key to the browser.';

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'countries', 'teams', 'players', 'venues', 'series', 'series_seasons', 'matches',
    'match_innings', 'batting_scorecards', 'bowling_scorecards', 'player_match_statistics',
    'player_statistics', 'team_statistics', 'import_jobs', 'import_job_items'
  ] loop
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', table_name || '_set_updated_at', table_name);
  end loop;
end;
$$;
