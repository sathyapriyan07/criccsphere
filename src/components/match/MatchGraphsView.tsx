import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MatchGraphsResponse } from "@/src/types/cricket";
import { EmptyState } from "@/src/components/ui/Feedback";

export function MatchGraphsView({ graphs }: { graphs: MatchGraphsResponse }) {
  const hasRuns = graphs.runs && graphs.runs.length > 1;
  const hasRpo = graphs.runsPerOver && graphs.runsPerOver.length > 0;
  const hasRr = graphs.runRate && graphs.runRate.length > 1;
  const hasWin = graphs.winProbability && graphs.winProbability.length > 1;

  if (!hasRuns && !hasRpo && !hasRr && !hasWin) {
    return (
      <EmptyState
        title="Match graphs unavailable"
        description="Worm, Manhattan, and run-rate comparisons appear once sufficient overs are completed."
      />
    );
  }

  const t1Label = graphs.team1.shortName || graphs.team1.name;
  const t2Label = graphs.team2.shortName || graphs.team2.name;
  const chartMargin = { top: 8, right: 8, left: -12, bottom: 4 };
  const legendStyle = { fontSize: 11, paddingTop: 6 };
  const tooltipStyle = { borderRadius: 8, fontSize: 12 };

  return (
    <div className="space-y-4 sm:space-y-6 min-w-0">
      {/* Worm Chart */}
      {hasRuns && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-3.5 sm:p-5 min-w-0">
          <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
            Worm Chart (Cumulative Runs)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3 sm:mb-4">
            Comparison of cumulative scoring rate by over.
          </p>
          <div className="h-[220px] sm:h-[260px] md:h-[280px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={graphs.runs} margin={chartMargin}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} />
                <XAxis dataKey="over" tick={{ fontSize: 10 }} minTickGap={18} />
                <YAxis width={42} allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={legendStyle} />
                <Line
                  type="monotone"
                  dataKey="team1"
                  name={t1Label}
                  stroke="#0373B7"
                  strokeWidth={2.5}
                  dot={false}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="team2"
                  name={t2Label}
                  stroke="#D97706"
                  strokeWidth={2.5}
                  dot={false}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Manhattan Chart */}
      {hasRpo && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-3.5 sm:p-5 min-w-0">
          <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
            Manhattan Chart (Runs per Over)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3 sm:mb-4">
            Over-by-over scoring bursts comparing both teams.
          </p>
          <div className="h-[220px] sm:h-[260px] md:h-[280px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={graphs.runsPerOver} margin={chartMargin}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} />
                <XAxis dataKey="over" tick={{ fontSize: 10 }} minTickGap={18} />
                <YAxis width={42} allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={legendStyle} />
                <Bar dataKey="team1" name={t1Label} fill="#0373B7" radius={[2, 2, 0, 0]} />
                <Bar dataKey="team2" name={t2Label} fill="#D97706" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Run Rate Comparison */}
      {hasRr && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-3.5 sm:p-5 min-w-0">
          <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
            Run Rate Progression
          </h3>
          <div className="h-[220px] sm:h-[250px] md:h-[260px] w-full min-w-0 mt-3 sm:mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={graphs.runRate} margin={chartMargin}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} />
                <XAxis dataKey="over" tick={{ fontSize: 10 }} minTickGap={18} />
                <YAxis width={42} tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={legendStyle} />
                <Line
                  type="monotone"
                  dataKey="team1"
                  name={t1Label}
                  stroke="#0373B7"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="team2"
                  name={t2Label}
                  stroke="#D97706"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Win Probability */}
      {hasWin && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-3.5 sm:p-5 min-w-0">
          <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
            Win Probability (%)
          </h3>
          <div className="h-[210px] sm:h-[240px] w-full min-w-0 mt-3 sm:mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={graphs.winProbability} margin={chartMargin}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} />
                <XAxis dataKey="over" tick={{ fontSize: 10 }} minTickGap={18} />
                <YAxis width={42} domain={[0, 100]} allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={legendStyle} />
                <Line
                  type="monotone"
                  dataKey="team1"
                  name={t1Label}
                  stroke="#0373B7"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="team2"
                  name={t2Label}
                  stroke="#D97706"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
