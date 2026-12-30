import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, useParams } from "react-router-dom";
import { ArrowLeft, MapPin } from "lucide-react";
import {
  useLiveMatches,
  useMatchCommentary,
  useMatchDetails,
  useMatchFullCommentary,
  useMatchGraphs,
  useMatchNews,
  useMatchPartnerships,
  useMatchScorecard,
  useMatchSquads,
} from "@/src/hooks/useCricket";
import { TeamFlag } from "@/src/components/ui/Media";
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "@/src/components/ui/Feedback";
import { ApiError } from "@/src/services/client";
import { ScorecardView } from "@/src/components/match/ScorecardView";
import { CommentaryView } from "@/src/components/match/CommentaryView";
import { MatchGraphsView } from "@/src/components/match/MatchGraphsView";
import { SquadsView } from "@/src/components/match/SquadsView";
import { MatchCard, statusColorClass } from "@/src/components/match/MatchCard";
import { usePreferences } from "@/src/stores/preferences";
import {
  formatDateTime,
  formatInningsLine,
  formatOversCompact,
} from "@/src/utils/format";

type SubTab = "summary" | "scorecard" | "commentary" | "playing-xi" | "graphs" | "info";

export function MatchCentrePage({ tab = "summary" }: { tab?: SubTab }) {
  const { matchId = "" } = useParams();
  const details = useMatchDetails(matchId);
  const isLive = details.data?.match.status === "LIVE";

  const [selectedInnings, setSelectedInnings] = useState<number | undefined>(undefined);

  useEffect(() => {
    setSelectedInnings(undefined);
  }, [matchId]);

  const scorecard = useMatchScorecard(matchId, isLive);
  const commentary = useMatchCommentary(matchId, isLive);

  // Use full commentary on the dedicated Commentary tab, or on Overview when the
  // latest 20 entries from /matches/commentary only contain post-match interviews/updates.
  const latestHasDeliveries = (commentary.data?.deliveries?.length ?? 0) > 0;
  const shouldLoadFull =
    tab === "commentary" ||
    (tab === "summary" && commentary.isSuccess && !latestHasDeliveries);
  const fullCommentary = useMatchFullCommentary(
    matchId,
    tab === "commentary" ? selectedInnings : undefined,
    isLive,
    shouldLoadFull
  );

  const isTestMatch = details.data?.match.format === "TEST";
  const squads = useMatchSquads(matchId, tab === "playing-xi");
  const graphs = useMatchGraphs(matchId, isLive, tab === "graphs" && !isTestMatch);
  const scorecardHasPartnerships = Boolean(
    scorecard.data?.innings.some((i) => i.partnerships.length > 0)
  );
  const partnerships = useMatchPartnerships(
    matchId,
    tab === "scorecard" && scorecard.isSuccess && !scorecardHasPartnerships
  );
  const matchNews = useMatchNews(matchId, Boolean(matchId));
  const otherLive = useLiveMatches();
  const { recordRecentMatch } = usePreferences();

  const inningsLabels = useMemo(() => {
    const map: Record<number, string> = {};
    for (const inn of scorecard.data?.innings ?? []) {
      map[inn.id] = `${inn.battingTeam.shortName || inn.battingTeam.name} Inn ${inn.id}`;
    }
    return map;
  }, [scorecard.data]);

  useEffect(() => {
    const m = details.data?.match;
    if (m) {
      recordRecentMatch(m.id, `${m.team1.shortName} vs ${m.team2.shortName}`);
    }
  }, [details.data?.match, recordRecentMatch]);

  if (details.isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-44 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <TableSkeleton rows={8} />
      </div>
    );
  }

  if (details.isError || !details.data) {
    return (
      <ErrorState
        message={
          details.error instanceof Error
            ? details.error.message
            : "Match details could not be found."
        }
        onRetry={() => details.refetch()}
      />
    );
  }

  const { match, live } = details.data;
  const basePath = `/live-scores/${matchId}`;

  // Non-destructive fallback: fill team innings from scorecard only if missing from details,
  // matched strictly by team ID and sorted chronologically ascending by innings ID.
  const cachedListMatch = (otherLive.data?.matches ?? []).find((m) => m.id === matchId);
  const resolveTeamInnings = (teamId: string, primary: typeof match.team1.innings) => {
    if (primary.length > 0) {
      return [...primary].sort((a, b) => a.inningsId - b.inningsId);
    }
    const fromScorecard = (scorecard.data?.innings ?? [])
      .filter((inn) => inn.battingTeam.id === teamId && inn.hasStarted !== false)
      .map((inn) => ({
        inningsId: inn.id,
        teamId: inn.battingTeam.id,
        runs: inn.totalRuns,
        wickets: inn.wickets,
        overs: inn.overs,
        isDeclared: inn.isDeclared,
        isFollowOn: inn.isFollowOn,
      }))
      .sort((a, b) => a.inningsId - b.inningsId);
    if (fromScorecard.length > 0) return fromScorecard;

    const fromLiveList =
      cachedListMatch?.team1.id === teamId
        ? cachedListMatch.team1.innings
        : cachedListMatch?.team2.id === teamId
          ? cachedListMatch.team2.innings
          : [];
    return [...fromLiveList].sort((a, b) => a.inningsId - b.inningsId);
  };

  const resolveTeamFlag = (teamId: string, primaryFlag?: string | null) => {
    if (primaryFlag) return primaryFlag;
    if (cachedListMatch?.team1.id === teamId && cachedListMatch.team1.flag) {
      return cachedListMatch.team1.flag;
    }
    if (cachedListMatch?.team2.id === teamId && cachedListMatch.team2.flag) {
      return cachedListMatch.team2.flag;
    }
    const scInn = (scorecard.data?.innings ?? []).find(
      (i) => i.battingTeam.id === teamId || i.bowlingTeam.id === teamId
    );
    if (scInn?.battingTeam.id === teamId && scInn.battingTeam.flag) {
      return scInn.battingTeam.flag;
    }
    if (scInn?.bowlingTeam.id === teamId && scInn.bowlingTeam.flag) {
      return scInn.bowlingTeam.flag;
    }
    return null;
  };

  const team1Innings = resolveTeamInnings(match.team1.id, match.team1.innings);
  const team2Innings = resolveTeamInnings(match.team2.id, match.team2.innings);
  const team1Flag = resolveTeamFlag(match.team1.id, match.team1.flag);
  const team2Flag = resolveTeamFlag(match.team2.id, match.team2.flag);

  const team1ScoreText = formatInningsLine(team1Innings);
  const team2ScoreText = formatInningsLine(team2Innings);
  const team1OversText = formatOversCompact(team1Innings);
  const team2OversText = formatOversCompact(team2Innings);

  const anyTeamHasInnings = team1Innings.length > 0 || team2Innings.length > 0;
  const isInProgressOrStarted =
    match.status === "LIVE" || match.status === "DELAYED" || anyTeamHasInnings;
  const team1Batting =
    match.status === "LIVE" && match.battingTeamId === match.team1.id;
  const team2Batting =
    match.status === "LIVE" && match.battingTeamId === match.team2.id;

  const hasLiveMetrics = Boolean(
    live &&
      ((live.currentRunRate !== null && live.currentRunRate !== undefined) ||
        (live.requiredRunRate !== null && live.requiredRunRate !== undefined) ||
        (live.target !== null && live.target !== undefined) ||
        live.partnership)
  );

  const tabs: { key: SubTab; label: string; to: string }[] = [
    { key: "summary", label: "Overview", to: basePath },
    { key: "scorecard", label: "Scorecard", to: `${basePath}/scorecard` },
    { key: "commentary", label: "Commentary", to: `${basePath}/commentary` },
    { key: "playing-xi", label: "Playing XI", to: `${basePath}/playing-xi` },
    ...(!isTestMatch ? [{ key: "graphs" as const, label: "Graphs", to: `${basePath}/graphs` }] : []),
    { key: "info", label: "Match Info", to: `${basePath}/info` },
  ];

  const relatedMatches = (otherLive.data?.matches ?? [])
    .filter((m) => m.id !== matchId)
    .slice(0, 3);

  return (
    <div className="space-y-6">
      <Link
        to="/live-scores"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#0373B7]"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        Back to live scores
      </Link>

      {/* Match Header */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] overflow-hidden min-w-0">
        <div className="px-3.5 sm:px-5 md:px-6 pt-4 sm:pt-5 pb-3.5 sm:pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-3.5 sm:mb-4">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
              {match.seriesId && match.seriesName ? (
                <Link
                  to={`/series/${match.seriesId}`}
                  className="text-[#0373B7] dark:text-sky-400 hover:underline font-medium break-words"
                >
                  {match.seriesName}
                </Link>
              ) : (
                <span>{match.seriesName || "Cricket Match"}</span>
              )}
              <span>·</span>
              <span>{match.format}</span>
              {match.description && (
                <>
                  <span>·</span>
                  <span>{match.description}</span>
                </>
              )}
            </div>
            <span className={`shrink-0 ${statusColorClass(match.status)}`}>
              {match.status === "LIVE" ? "Live" : match.stateText || match.status}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 md:gap-8">
            <div className="flex items-center justify-between gap-3 sm:gap-4 min-w-0">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <TeamFlag
                  name={match.team1.name}
                  shortName={match.team1.shortName}
                  flag={team1Flag}
                  size="lg"
                />
                <div className="flex items-center gap-1.5 min-w-0">
                  <Link
                    to={`/team/${match.team1.id}`}
                    className="font-display text-base sm:text-lg md:text-xl font-bold text-slate-900 dark:text-white hover:text-[#0373B7] break-words sm:truncate leading-snug"
                  >
                    {match.team1.name}
                  </Link>
                  {team1Batting && (
                    <span
                      className="w-2 h-2 rounded-full bg-[#C81E1E] dark:bg-red-400 shrink-0"
                      aria-label="Currently batting"
                      title="Currently batting"
                    />
                  )}
                </div>
              </div>
              <div className="text-right shrink-0">
                {team1ScoreText ? (
                  <>
                    <p className="text-lg sm:text-xl md:text-2xl font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {team1ScoreText}
                      {team1Batting && (
                        <span className="text-[#C81E1E] dark:text-red-400 ml-0.5">*</span>
                      )}
                    </p>
                    {team1OversText && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {team1OversText}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-sm font-medium text-slate-400 dark:text-slate-500">
                    {isInProgressOrStarted ? "Yet to bat" : "—"}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 sm:gap-4 min-w-0">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <TeamFlag
                  name={match.team2.name}
                  shortName={match.team2.shortName}
                  flag={team2Flag}
                  size="lg"
                />
                <div className="flex items-center gap-1.5 min-w-0">
                  <Link
                    to={`/team/${match.team2.id}`}
                    className="font-display text-base sm:text-lg md:text-xl font-bold text-slate-900 dark:text-white hover:text-[#0373B7] break-words sm:truncate leading-snug"
                  >
                    {match.team2.name}
                  </Link>
                  {team2Batting && (
                    <span
                      className="w-2 h-2 rounded-full bg-[#C81E1E] dark:bg-red-400 shrink-0"
                      aria-label="Currently batting"
                      title="Currently batting"
                    />
                  )}
                </div>
              </div>
              <div className="text-right shrink-0">
                {team2ScoreText ? (
                  <>
                    <p className="text-lg sm:text-xl md:text-2xl font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {team2ScoreText}
                      {team2Batting && (
                        <span className="text-[#C81E1E] dark:text-red-400 ml-0.5">*</span>
                      )}
                    </p>
                    {team2OversText && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {team2OversText}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-sm font-medium text-slate-400 dark:text-slate-500">
                    {isInProgressOrStarted ? "Yet to bat" : "—"}
                  </p>
                )}
              </div>
            </div>
          </div>

          <p className={`mt-4 text-sm font-medium ${statusColorClass(match.status)}`}>
            {match.statusText || match.result}
          </p>

          {match.toss && match.status !== "COMPLETED" && match.toss !== match.statusText && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {match.toss}
            </p>
          )}

          {/* Compact live metrics row */}
          {hasLiveMetrics && live && (
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
              {live.currentRunRate !== null && live.currentRunRate !== undefined && (
                <span>CRR: {live.currentRunRate.toFixed(2)}</span>
              )}
              {live.requiredRunRate !== null && live.requiredRunRate !== undefined && (
                <span>RRR: {live.requiredRunRate.toFixed(2)}</span>
              )}
              {live.target !== null && live.target !== undefined && (
                <span>Target: {live.target}</span>
              )}
              {live.partnership && (
                <span>
                  P&apos;ship: {live.partnership.runs}({live.partnership.balls})
                </span>
              )}
            </div>
          )}
        </div>

        {/* Sub-navigation tabs */}
        <nav
          aria-label="Match centre sections"
          className="flex items-center gap-0.5 sm:gap-1 px-2.5 sm:px-4 md:px-6 border-t border-slate-200 dark:border-slate-800 scroll-rail no-scrollbar snap-x"
        >
          {tabs.map((t) => (
            <NavLink
              key={t.key}
              to={t.to}
              end={t.key === "summary"}
              className={() =>
                `snap-start inline-flex items-center min-h-[44px] px-3 sm:px-3.5 py-2.5 sm:py-3 text-xs md:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  tab === t.key
                    ? "border-[#0373B7] text-[#0373B7] dark:border-sky-400 dark:text-sky-400"
                    : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`
              }
            >
              {t.label}
            </NavLink>
          ))}
        </nav>
      </section>

      {/* 70 / 30 Match Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        <div className="lg:col-span-8 min-w-0 space-y-5 sm:space-y-6">
          {tab === "summary" && (
            <>
              {live?.lastWicket && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-4 text-sm">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                    Last wicket
                  </span>
                  <p className="text-slate-900 dark:text-slate-100">{live.lastWicket}</p>
                </div>
              )}

              {live?.recentPerformance && live.recentPerformance.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {live.recentPerformance.map((rp) => (
                    <div
                      key={rp.label}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-3.5"
                    >
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {rp.label}
                      </p>
                      <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                        {rp.runs} runs · {rp.wickets} wkts
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {(commentary.data || fullCommentary.data) && (
                <section>
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                      Recent Commentary
                    </h2>
                    <Link
                      to={`${basePath}/commentary`}
                      className="text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline"
                    >
                      Full feed →
                    </Link>
                  </div>
                  {(() => {
                    const active =
                      latestHasDeliveries && commentary.data
                        ? commentary.data
                        : fullCommentary.data && fullCommentary.data.deliveries.length > 0
                          ? fullCommentary.data
                          : commentary.data ?? fullCommentary.data!;
                    return (
                      <CommentaryView
                        commentary={active}
                        mode="recent"
                        limit={8}
                        isInningsLoading={
                          !latestHasDeliveries && fullCommentary.isLoading
                        }
                        matchUpdateItems={
                          active.matchUpdates.length > 0
                            ? active.matchUpdates
                            : commentary.data?.matchUpdates
                        }
                        preMatchItems={
                          active.preMatch.length > 0
                            ? active.preMatch
                            : commentary.data?.preMatch
                        }
                      />
                    );
                  })()}
                </section>
              )}

              {scorecard.data && scorecard.data.innings.length > 0 && (
                <section>
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                      Scorecard Snapshot
                    </h2>
                    <Link
                      to={`${basePath}/scorecard`}
                      className="text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline"
                    >
                      Full scorecard
                    </Link>
                  </div>
                  <ScorecardView scorecard={scorecard.data} />
                </section>
              )}
            </>
          )}

          {tab === "scorecard" &&
            (scorecard.isLoading ? (
              <TableSkeleton rows={10} />
            ) : scorecard.isError ? (
              <ErrorState onRetry={() => scorecard.refetch()} />
            ) : scorecard.data ? (
              <div className="space-y-6">
                <ScorecardView scorecard={scorecard.data} />
                {!scorecard.data.innings.some((i) => i.partnerships.length > 0) &&
                  partnerships.data &&
                  partnerships.data.innings.some((i) => i.partnerships.length > 0) && (
                  <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] overflow-hidden">
                    <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                      <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                        Partnerships
                      </h2>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {partnerships.data.innings
                        .filter((inn) => inn.partnerships.length > 0)
                        .map((inn) => (
                          <div key={inn.inningsId} className="p-4 space-y-2.5">
                            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                              {inn.battingTeam.name} (Innings {inn.inningsId})
                            </p>
                            <div className="space-y-2">
                              {inn.partnerships.map((ps, idx) => (
                                <div
                                  key={`${inn.inningsId}-${idx}`}
                                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4 text-xs md:text-sm py-1.5 border-b last:border-b-0 border-slate-100 dark:border-slate-800/60"
                                >
                                  <div className="min-w-0 flex-1 break-words">
                                    <span className="font-medium text-slate-900 dark:text-slate-100">
                                      {ps.player1}
                                    </span>
                                    {ps.player1Runs !== undefined && (
                                      <span className="text-slate-500 ml-1">
                                        {ps.player1Runs}({ps.player1Balls ?? 0})
                                      </span>
                                    )}
                                    <span className="text-slate-400 mx-1.5">&amp;</span>
                                    <span className="font-medium text-slate-900 dark:text-slate-100">
                                      {ps.player2}
                                    </span>
                                    {ps.player2Runs !== undefined && (
                                      <span className="text-slate-500 ml-1">
                                        {ps.player2Runs}({ps.player2Balls ?? 0})
                                      </span>
                                    )}
                                  </div>
                                  <span className="font-bold text-slate-900 dark:text-white shrink-0">
                                    {ps.runs} ({ps.balls})
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                    </div>
                  </section>
                )}
              </div>
            ) : null)}

          {tab === "commentary" &&
            (fullCommentary.isLoading && !fullCommentary.data && !commentary.data ? (
              <TableSkeleton rows={8} />
            ) : fullCommentary.isError && !commentary.data ? (
              <ErrorState onRetry={() => fullCommentary.refetch()} />
            ) : (() => {
              const primary =
                fullCommentary.data &&
                (fullCommentary.data.deliveries.length > 0 ||
                  fullCommentary.data.matchUpdates.length > 0 ||
                  fullCommentary.data.preMatch.length > 0)
                  ? fullCommentary.data
                  : commentary.data ?? fullCommentary.data;
              if (!primary) return null;
              return (
                <CommentaryView
                  commentary={primary}
                  mode="full"
                  selectedInningsId={selectedInnings ?? primary.activeInningsId ?? undefined}
                  onSelectInnings={(inn) => setSelectedInnings(inn)}
                  inningsLabels={inningsLabels}
                  isInningsLoading={fullCommentary.isFetching && !fullCommentary.data}
                />
              );
            })())}

          {tab === "playing-xi" &&
            (squads.isLoading ? (
              <TableSkeleton rows={10} />
            ) : squads.isError ? (
              <ErrorState onRetry={() => squads.refetch()} />
            ) : squads.data ? (
              <SquadsView squads={squads.data} />
            ) : null)}

          {tab === "graphs" &&
            (isTestMatch ? (
              <EmptyState
                title="Match graphs unavailable"
                description="Worm, Manhattan, and run-rate graphs are not provided for Test matches by the cricket data provider. Scorecard and commentary remain available."
              />
            ) : graphs.isLoading ? (
              <TableSkeleton rows={6} />
            ) : graphs.isError ? (
              graphs.error instanceof ApiError && graphs.error.status === 404 ? (
                <EmptyState
                  title="Match graphs unavailable"
                  description={
                    graphs.error.message ||
                    "Graph data is not available for this match from the cricket data provider."
                  }
                />
              ) : (
                <ErrorState
                  message={
                    graphs.error instanceof Error
                      ? graphs.error.message
                      : "Unable to load match graphs right now."
                  }
                  onRetry={() => graphs.refetch()}
                />
              )
            ) : graphs.data ? (
              <MatchGraphsView graphs={graphs.data} />
            ) : null)}

          {tab === "info" && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] divide-y divide-slate-100 dark:divide-slate-800 text-sm overflow-hidden">
              <dl className="divide-y divide-slate-100 dark:divide-slate-800">
                <div className="px-4 sm:px-5 py-3 sm:py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-0.5 sm:gap-4">
                  <dt className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Match</dt>
                  <dd className="sm:col-span-2 font-medium text-slate-900 dark:text-slate-100 break-words">
                    {match.team1.name} vs {match.team2.name}
                    {match.description ? `, ${match.description}` : ""}
                  </dd>
                </div>
                {match.seriesName && (
                  <div className="px-4 sm:px-5 py-3 sm:py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-0.5 sm:gap-4">
                    <dt className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Series</dt>
                    <dd className="sm:col-span-2 break-words">
                      {match.seriesId ? (
                        <Link
                          to={`/series/${match.seriesId}`}
                          className="text-[#0373B7] dark:text-sky-400 hover:underline font-medium"
                        >
                          {match.seriesName}
                        </Link>
                      ) : (
                        match.seriesName
                      )}
                    </dd>
                  </div>
                )}
                {match.toss && (
                  <div className="px-4 sm:px-5 py-3 sm:py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-0.5 sm:gap-4">
                    <dt className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Toss</dt>
                    <dd className="sm:col-span-2 text-slate-900 dark:text-slate-100 break-words">
                      {match.toss}
                    </dd>
                  </div>
                )}
                {match.startTime && (
                  <div className="px-4 sm:px-5 py-3 sm:py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-0.5 sm:gap-4">
                    <dt className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Start Time</dt>
                    <dd className="sm:col-span-2 text-slate-900 dark:text-slate-100 break-words">
                      {formatDateTime(match.startTime)}
                    </dd>
                  </div>
                )}
                {match.venue && (
                  <div className="px-4 sm:px-5 py-3 sm:py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-0.5 sm:gap-4">
                    <dt className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Venue</dt>
                    <dd className="sm:col-span-2 break-words">
                      <Link
                        to={`/venue/${match.venue.id}`}
                        className="inline-flex items-center gap-1.5 text-[#0373B7] dark:text-sky-400 hover:underline font-medium"
                      >
                        <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {match.venue.name}
                          {match.venue.city ? `, ${match.venue.city}` : ""}
                        </span>
                      </Link>
                    </dd>
                  </div>
                )}
                {match.umpires.length > 0 && (
                  <div className="px-4 sm:px-5 py-3 sm:py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-0.5 sm:gap-4">
                    <dt className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Umpires</dt>
                    <dd className="sm:col-span-2 text-slate-900 dark:text-slate-100 break-words">
                      {match.umpires.join(", ")}
                    </dd>
                  </div>
                )}
                {match.thirdUmpire && (
                  <div className="px-4 sm:px-5 py-3 sm:py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-0.5 sm:gap-4">
                    <dt className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Third Umpire</dt>
                    <dd className="sm:col-span-2 text-slate-900 dark:text-slate-100 break-words">
                      {match.thirdUmpire}
                    </dd>
                  </div>
                )}
                {match.referee && (
                  <div className="px-4 sm:px-5 py-3 sm:py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-0.5 sm:gap-4">
                    <dt className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Referee</dt>
                    <dd className="sm:col-span-2 text-slate-900 dark:text-slate-100 break-words">
                      {match.referee}
                    </dd>
                  </div>
                )}
                {match.playersOfTheMatch.length > 0 && (
                  <div className="px-4 sm:px-5 py-3 sm:py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-0.5 sm:gap-4">
                    <dt className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Player of Match</dt>
                    <dd className="sm:col-span-2 break-words">
                      {match.playersOfTheMatch.map((p) => (
                        <Link
                          key={p.id}
                          to={`/player/${p.id}`}
                          className="text-[#0373B7] dark:text-sky-400 hover:underline font-medium mr-3 inline-block"
                        >
                          {p.name}
                        </Link>
                      ))}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          )}
        </div>

        {/* Right Sidebar (30%) */}
        <aside className="lg:col-span-4 min-w-0 space-y-5">
          {match.venue && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-4">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Match Ground
              </p>
              <Link
                to={`/venue/${match.venue.id}`}
                className="font-display text-sm font-bold text-[#0373B7] dark:text-sky-400 hover:underline"
              >
                {match.venue.name}
              </Link>
              {match.venue.city && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {match.venue.city}
                  {match.venue.country ? `, ${match.venue.country}` : ""}
                </p>
              )}
            </div>
          )}

          {matchNews.data && matchNews.data.length > 0 && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  Match News
                </h2>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {matchNews.data.slice(0, 4).map((n) => (
                  <Link
                    key={n.id}
                    to={`/news/${n.id}`}
                    className="block px-4 py-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 hover:text-[#0373B7] line-clamp-2">
                      {n.headline}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {relatedMatches.length > 0 && (
            <div className="space-y-3">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Other Live Matches
              </h2>
              {relatedMatches.map((rm) => (
                <MatchCard key={rm.id} match={rm} />
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
