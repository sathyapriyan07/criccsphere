import { Link } from "react-router-dom";
import type { MatchSummary } from "@/src/types/cricket";
import { TeamFlag } from "@/src/components/ui/Media";
import {
  formatDateShort,
  formatInningsLine,
  formatOversCompact,
} from "@/src/utils/format";

export function statusColorClass(status: MatchSummary["status"]): string {
  if (status === "LIVE") return "text-[#C81E1E] dark:text-red-400 font-semibold";
  if (status === "COMPLETED") return "text-slate-600 dark:text-slate-400";
  if (status === "DELAYED") return "text-[#B45309] dark:text-amber-400 font-medium";
  return "text-[#0373B7] dark:text-sky-400";
}

export function MatchCard({ match }: { match: MatchSummary }) {
  const isLive = match.status === "LIVE";
  const t1Score = formatInningsLine(match.team1.innings);
  const t2Score = formatInningsLine(match.team2.innings);
  const t1Overs = formatOversCompact(match.team1.innings);
  const t2Overs = formatOversCompact(match.team2.innings);
  const t1Batting = isLive && match.battingTeamId === match.team1.id;
  const t2Batting = isLive && match.battingTeamId === match.team2.id;
  const isInProgressOrStarted =
    isLive || match.status === "DELAYED" || Boolean(t1Score) || Boolean(t2Score);

  return (
    <Link
      to={`/live-scores/${match.id}`}
      className="group min-w-0 flex flex-col justify-between rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-3.5 sm:p-4 hover:border-[#0373B7]/60 dark:hover:border-sky-500/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0373B7]"
    >
      {/* Top quiet unboxed metadata line */}
      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2.5 sm:mb-3 min-w-0">
        <span className="truncate min-w-0">
          {isLive && (
            <span className="text-[#C81E1E] dark:text-red-400 font-semibold mr-1.5">
              Live ·
            </span>
          )}
          {match.format}
          {match.description ? ` · ${match.description}` : ""}
        </span>
        {match.venue?.city && (
          <span className="shrink-0 truncate max-w-[90px] sm:max-w-[110px]">
            {match.venue.city}
          </span>
        )}
      </div>

      {/* Team scores */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2.5 sm:gap-3 min-w-0">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <TeamFlag
              name={match.team1.name}
              shortName={match.team1.shortName}
              flag={match.team1.flag}
              size="sm"
            />
            <span
              className={`text-[13px] sm:text-sm truncate ${
                t1Batting || t1Score
                  ? "font-semibold text-slate-900 dark:text-slate-100"
                  : "text-slate-700 dark:text-slate-300"
              }`}
            >
              {match.team1.name}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 shrink-0 text-sm">
            {t1Overs && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {t1Overs}
              </span>
            )}
            {t1Score ? (
              <span
                className={
                  t1Batting
                    ? "font-bold text-slate-900 dark:text-white"
                    : "font-semibold text-slate-800 dark:text-slate-200"
                }
              >
                {t1Score}
                {t1Batting && (
                  <span className="text-[#C81E1E] dark:text-red-400 ml-0.5">*</span>
                )}
              </span>
            ) : (
              <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                {isInProgressOrStarted ? "Yet to bat" : "—"}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2.5 sm:gap-3 min-w-0">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <TeamFlag
              name={match.team2.name}
              shortName={match.team2.shortName}
              flag={match.team2.flag}
              size="sm"
            />
            <span
              className={`text-[13px] sm:text-sm truncate ${
                t2Batting || t2Score
                  ? "font-semibold text-slate-900 dark:text-slate-100"
                  : "text-slate-700 dark:text-slate-300"
              }`}
            >
              {match.team2.name}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 shrink-0 text-sm">
            {t2Overs && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {t2Overs}
              </span>
            )}
            {t2Score ? (
              <span
                className={
                  t2Batting
                    ? "font-bold text-slate-900 dark:text-white"
                    : "font-semibold text-slate-800 dark:text-slate-200"
                }
              >
                {t2Score}
                {t2Batting && (
                  <span className="text-[#C81E1E] dark:text-red-400 ml-0.5">*</span>
                )}
              </span>
            ) : (
              <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                {isInProgressOrStarted ? "Yet to bat" : "—"}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Match status line */}
      <div className="mt-3.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
        <p className={`text-xs truncate ${statusColorClass(match.status)}`}>
          {match.statusText || match.result || match.stateText}
        </p>
        {match.status === "UPCOMING" && match.startTime && (
          <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
            {formatDateShort(match.startTime)}
          </span>
        )}
      </div>
    </Link>
  );
}
