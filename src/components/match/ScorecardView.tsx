import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { ScorecardResponse } from "@/src/types/cricket";
import { EmptyState, ResponsiveTableWrap } from "@/src/components/ui/Feedback";

const RAW_ACTIVE_STATUSES = new Set([
  "batting",
  "active",
  "playing",
  "in_progress",
  "in progress",
]);

function formatDisplayDismissal(raw: string, isNotOutFlag?: boolean): {
  label: string;
  isNotOut: boolean;
} {
  const trimmed = (raw || "").trim();
  const lower = trimmed.toLowerCase();
  if (RAW_ACTIVE_STATUSES.has(lower) || lower === "not out" || lower === "notout") {
    return { label: "not out", isNotOut: true };
  }
  if (isNotOutFlag && !trimmed) {
    return { label: "not out", isNotOut: true };
  }
  return {
    label: trimmed || "not out",
    isNotOut: Boolean(isNotOutFlag) || lower.includes("not out") || lower.includes("retired hurt"),
  };
}

export function ScorecardView({ scorecard }: { scorecard: ScorecardResponse }) {
  const [selectedIdx, setSelectedIdx] = useState(
    Math.max(0, scorecard.innings.length - 1)
  );

  useEffect(() => {
    if (selectedIdx >= scorecard.innings.length) {
      setSelectedIdx(Math.max(0, scorecard.innings.length - 1));
    }
  }, [scorecard.innings.length, selectedIdx]);

  if (!scorecard.innings || scorecard.innings.length === 0) {
    return (
      <EmptyState
        title="Scorecard not available yet"
        description="Batting and bowling tables will appear once play begins."
      />
    );
  }

  const innings = scorecard.innings[selectedIdx] || scorecard.innings[0];
  const isInningsComplete = Boolean(innings.isComplete || scorecard.isComplete);
  const hasStarted = innings.hasStarted !== undefined ? innings.hasStarted : innings.batting.length > 0;
  const didNotBatList = innings.didNotBat ?? [];

  return (
    <div className="space-y-6">
      {/* Innings selector */}
      <div className="flex items-center gap-2 scroll-rail no-scrollbar snap-x pb-1">
        {scorecard.innings.map((inn, idx) => (
          <button
            key={inn.id}
            type="button"
            onClick={() => setSelectedIdx(idx)}
            className={`snap-start px-3 sm:px-4 min-h-[44px] py-2 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              idx === selectedIdx
                ? "bg-[#0B2545] text-white border-[#0B2545] dark:bg-sky-500 dark:border-sky-500"
                : "bg-white dark:bg-[#131B29] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400"
            }`}
          >
            {inn.battingTeam.name}{" "}
            <span className="ml-1.5 opacity-90">
              {inn.totalRuns}/{inn.wickets} ({inn.overs})
            </span>
          </button>
        ))}
      </div>

      {/* Upcoming / Unstarted Innings Guard */}
      {!hasStarted ? (
        <EmptyState
          title={`${innings.battingTeam.name} innings has not started yet`}
          description="Batting and bowling figures will appear once the first ball is bowled. Check the Playing XI tab for the announced lineup."
        />
      ) : (
        <>
          {/* Batting Table (only actual batting participants) */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] overflow-hidden min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-3.5 sm:px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                {innings.battingTeam.name} Batting
              </h3>
              <span className="text-xs text-slate-600 dark:text-slate-300">
                {innings.totalRuns}/{innings.wickets} ({innings.overs} ov · RR{" "}
                {innings.runRate.toFixed(2)})
              </span>
            </div>

            <ResponsiveTableWrap>
              <table className="w-full min-w-[430px] sm:min-w-0 text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <th className="sticky left-0 z-10 bg-white dark:bg-[#131B29] text-left px-3 sm:px-4 py-2.5 shadow-[1px_0_0_0_rgba(226,232,240,0.7)] dark:shadow-[1px_0_0_0_rgba(30,41,59,0.9)] sm:shadow-none">
                      Batter
                    </th>
                    <th className="text-left px-3 py-2.5 hidden sm:table-cell">Dismissal</th>
                    <th className="text-right px-2 sm:px-3 py-2.5 w-10 sm:w-12">R</th>
                    <th className="text-right px-2 sm:px-3 py-2.5 w-10 sm:w-12">B</th>
                    <th className="text-right px-2 sm:px-3 py-2.5 w-10 sm:w-12">4s</th>
                    <th className="text-right px-2 sm:px-3 py-2.5 w-10 sm:w-12">6s</th>
                    <th className="text-right px-3 sm:px-4 py-2.5 w-14 sm:w-16">SR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {innings.batting.map((b) => {
                    const { label, isNotOut } = formatDisplayDismissal(
                      b.dismissal,
                      b.isNotOut
                    );
                    return (
                      <tr
                        key={`${innings.id}-${b.playerId || b.name}`}
                        className="group hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                      >
                        <td className="sticky left-0 z-10 bg-white dark:bg-[#131B29] group-hover:bg-slate-50/90 dark:group-hover:bg-[#192334] px-3 sm:px-4 py-2.5 shadow-[1px_0_0_0_rgba(226,232,240,0.7)] dark:shadow-[1px_0_0_0_rgba(30,41,59,0.9)] sm:shadow-none max-w-[165px] sm:max-w-none">
                          <Link
                            to={`/player/${b.playerId}`}
                            className="font-medium text-[#0373B7] dark:text-sky-400 hover:underline whitespace-normal sm:whitespace-nowrap block leading-snug"
                          >
                            {b.name}
                            {b.isCaptain ? " (c)" : ""}
                            {b.isKeeper ? " †" : ""}
                            {b.isActiveBatter ? (
                              <span
                                className="ml-0.5 text-[#15803D] dark:text-emerald-400 font-bold"
                                aria-label="currently batting"
                              >
                                *
                              </span>
                            ) : null}
                          </Link>
                          <p
                            className={`sm:hidden text-[11px] mt-0.5 whitespace-normal break-words leading-snug ${
                              isNotOut
                                ? "text-[#15803D] dark:text-emerald-400 font-medium"
                                : "text-slate-500 dark:text-slate-400"
                            }`}
                          >
                            {label}
                          </p>
                        </td>
                        <td
                          className={`px-3 py-2.5 hidden sm:table-cell text-xs ${
                            isNotOut
                              ? "text-[#15803D] dark:text-emerald-400 font-medium"
                              : "text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          {label}
                        </td>
                        <td className="px-2 sm:px-3 py-2.5 text-right font-bold text-slate-900 dark:text-slate-100">
                          {b.runs}
                        </td>
                        <td className="px-2 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">
                          {b.balls}
                        </td>
                        <td className="px-2 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">
                          {b.fours}
                        </td>
                        <td className="px-2 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">
                          {b.sixes}
                        </td>
                        <td className="px-3 sm:px-4 py-2.5 text-right text-slate-600 dark:text-slate-300">
                          {b.strikeRate.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}

                  {/* Extras Row (aligned for both 6-col mobile and 7-col desktop layouts) */}
                  <tr className="bg-slate-50/50 dark:bg-slate-800/20 text-xs">
                    <td className="sticky left-0 z-10 bg-slate-50 dark:bg-[#172031] px-3 sm:px-4 py-2.5 font-medium text-slate-700 dark:text-slate-300">
                      Extras
                    </td>
                    <td
                      colSpan={4}
                      className="sm:hidden px-2 py-2.5 text-slate-500 dark:text-slate-400"
                    >
                      b {innings.extras.byes}, lb {innings.extras.legByes}, w{" "}
                      {innings.extras.wides}, nb {innings.extras.noBalls}, p{" "}
                      {innings.extras.penalty}
                    </td>
                    <td
                      colSpan={5}
                      className="hidden sm:table-cell px-3 py-2.5 text-slate-500 dark:text-slate-400"
                    >
                      b {innings.extras.byes}, lb {innings.extras.legByes}, w{" "}
                      {innings.extras.wides}, nb {innings.extras.noBalls}, p{" "}
                      {innings.extras.penalty}
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 text-right font-bold text-slate-900 dark:text-slate-100">
                      {innings.extras.total}
                    </td>
                  </tr>

                  {/* Total Row */}
                  <tr className="bg-slate-100/70 dark:bg-slate-800/50 font-semibold">
                    <td className="sticky left-0 z-10 bg-slate-100 dark:bg-[#1E293B] px-3 sm:px-4 py-3 text-slate-900 dark:text-white">
                      Total
                    </td>
                    <td
                      colSpan={4}
                      className="sm:hidden px-2 py-3 text-[11px] font-normal text-slate-600 dark:text-slate-300"
                    >
                      {innings.wickets} wkts · {innings.overs} ov · RR{" "}
                      {innings.runRate.toFixed(2)}
                    </td>
                    <td
                      colSpan={5}
                      className="hidden sm:table-cell px-3 py-3 text-xs font-normal text-slate-600 dark:text-slate-300"
                    >
                      {innings.wickets} {innings.wickets === 1 ? "wicket" : "wickets"}{" "}
                      · {innings.overs} overs · Run rate {innings.runRate.toFixed(2)}
                    </td>
                    <td className="px-3 sm:px-4 py-3 text-right text-sm sm:text-base text-slate-900 dark:text-white whitespace-nowrap">
                      {innings.totalRuns}/{innings.wickets}
                    </td>
                  </tr>
                </tbody>
              </table>
            </ResponsiveTableWrap>

            {/* Separate Did Not Bat / Yet to Bat list (excluded from batting rows) */}
            {didNotBatList.length > 0 && (
              <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 text-xs leading-relaxed">
                <span className="font-semibold text-slate-700 dark:text-slate-300 mr-2">
                  {isInningsComplete ? "Did not bat:" : "Yet to bat:"}
                </span>
                <span className="text-slate-600 dark:text-slate-400">
                  {didNotBatList.map((p, i) => (
                    <span key={p.playerId || p.name}>
                      {i > 0 ? ", " : ""}
                      {p.playerId ? (
                        <Link
                          to={`/player/${p.playerId}`}
                          className="hover:text-[#0373B7] dark:hover:text-sky-400 hover:underline"
                        >
                          {p.name}
                          {p.isCaptain ? " (c)" : ""}
                          {p.isKeeper ? " †" : ""}
                        </Link>
                      ) : (
                        <>
                          {p.name}
                          {p.isCaptain ? " (c)" : ""}
                          {p.isKeeper ? " †" : ""}
                        </>
                      )}
                    </span>
                  ))}
                </span>
              </div>
            )}
          </div>

          {/* Bowling Table */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] overflow-hidden min-w-0">
        <div className="px-3.5 sm:px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            {innings.bowlingTeam.name} Bowling
          </h3>
        </div>
        <ResponsiveTableWrap>
          <table className="w-full min-w-[340px] sm:min-w-0 text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <th className="sticky left-0 z-10 bg-white dark:bg-[#131B29] text-left px-3 sm:px-4 py-2.5 shadow-[1px_0_0_0_rgba(226,232,240,0.7)] dark:shadow-[1px_0_0_0_rgba(30,41,59,0.9)] sm:shadow-none">
                  Bowler
                </th>
                <th className="text-right px-2 sm:px-3 py-2.5 w-11 sm:w-14">O</th>
                <th className="text-right px-2 sm:px-3 py-2.5 w-10 sm:w-12">M</th>
                <th className="text-right px-2 sm:px-3 py-2.5 w-11 sm:w-14">R</th>
                <th className="text-right px-2 sm:px-3 py-2.5 w-10 sm:w-12">W</th>
                <th className="text-right px-3 sm:px-4 py-2.5 w-14 sm:w-16">Econ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {innings.bowling.map((bw) => (
                <tr
                  key={`${innings.id}-${bw.playerId}-${bw.name}`}
                  className="group hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                >
                  <td className="sticky left-0 z-10 bg-white dark:bg-[#131B29] group-hover:bg-slate-50/90 dark:group-hover:bg-[#192334] px-3 sm:px-4 py-2.5 shadow-[1px_0_0_0_rgba(226,232,240,0.7)] dark:shadow-[1px_0_0_0_rgba(30,41,59,0.9)] sm:shadow-none max-w-[155px] sm:max-w-none">
                    <Link
                      to={`/player/${bw.playerId}`}
                      className="font-medium text-[#0373B7] dark:text-sky-400 hover:underline whitespace-normal sm:whitespace-nowrap block leading-snug"
                    >
                      {bw.name}
                    </Link>
                  </td>
                  <td className="px-2 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">
                    {bw.overs}
                  </td>
                  <td className="px-2 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">
                    {bw.maidens}
                  </td>
                  <td className="px-2 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300">
                    {bw.runs}
                  </td>
                  <td className="px-2 sm:px-3 py-2.5 text-right font-bold text-slate-900 dark:text-slate-100">
                    {bw.wickets}
                  </td>
                  <td className="px-3 sm:px-4 py-2.5 text-right text-slate-600 dark:text-slate-300">
                    {bw.economy.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ResponsiveTableWrap>
      </div>

      {/* Fall of Wickets */}
      {innings.fallOfWickets.length > 0 && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-4">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
            Fall of Wickets
          </h3>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-700 dark:text-slate-300">
            {innings.fallOfWickets.map((f) => (
              <span key={`${f.wicket}-${f.overs}`}>
                <strong className="text-slate-900 dark:text-white">
                  {f.score}-{f.wicket}
                </strong>{" "}
                ({f.player}, {f.overs} ov)
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Partnerships */}
      {innings.partnerships.length > 0 && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-4">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
            Partnerships
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {innings.partnerships.map((pt, i) => (
              <div
                key={i}
                className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4 text-xs"
              >
                <div className="flex-1 min-w-0 break-words">
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {pt.player1}
                  </span>
                  {pt.player1Runs !== undefined && (
                    <span className="text-slate-500 ml-1">
                      {pt.player1Runs}({pt.player1Balls})
                    </span>
                  )}
                  <span className="text-slate-400 mx-1.5 sm:mx-2">&amp;</span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {pt.player2}
                  </span>
                  {pt.player2Runs !== undefined && (
                    <span className="text-slate-500 ml-1">
                      {pt.player2Runs}({pt.player2Balls})
                    </span>
                  )}
                </div>
                <span className="font-bold text-slate-900 dark:text-white shrink-0">
                  {pt.runs} runs ({pt.balls} balls)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
