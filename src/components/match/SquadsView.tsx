import { Link } from "react-router-dom";
import type { SquadsResponse } from "@/src/types/cricket";
import { PlayerAvatar, TeamFlag } from "@/src/components/ui/Media";
import { EmptyState } from "@/src/components/ui/Feedback";

export function SquadsView({ squads }: { squads: SquadsResponse }) {
  const hasAny =
    squads.team1.playingXi.length > 0 || squads.team2.playingXi.length > 0;

  if (!hasAny) {
    return (
      <EmptyState
        title="Playing XI not announced yet"
        description="Team lineups are published right after the toss."
      />
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
      {[squads.team1, squads.team2].map((side) => (
        <div
          key={side.team.id}
          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] overflow-hidden min-w-0"
        >
          <div className="flex items-center gap-2.5 px-3.5 sm:px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
            <TeamFlag
              name={side.team.name}
              shortName={side.team.shortName}
              flag={side.team.flag}
              size="sm"
            />
            <Link
              to={`/team/${side.team.id}`}
              className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 hover:text-[#0373B7] truncate"
            >
              {side.team.name}
            </Link>
            <span className="ml-auto text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
              {side.playingXi.length} players
            </span>
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-0 sm:gap-2 lg:gap-0 sm:p-3 lg:p-0 divide-y sm:divide-y-0 lg:divide-y divide-slate-100 dark:divide-slate-800">
            {side.playingXi.map((p) => (
              <li key={p.id} className="min-w-0">
                <Link
                  to={`/player/${p.id}`}
                  className="flex items-center gap-3 px-3.5 sm:px-3 lg:px-4 min-h-[56px] py-2.5 sm:rounded-lg sm:border sm:border-slate-100 sm:dark:border-slate-800 lg:border-0 lg:rounded-none hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <PlayerAvatar name={p.name} image={p.image} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {p.name}
                      {p.isCaptain ? " (c)" : ""}
                      {p.isKeeper ? " †" : ""}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {p.role}
                      {p.battingStyle ? ` · ${p.battingStyle}` : ""}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          {side.bench.length > 0 && (
            <>
              <div className="px-3.5 sm:px-4 py-2 bg-slate-50 dark:bg-slate-800/40 border-y border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                Bench &amp; Substitutes
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {side.bench.map((p) => (
                  <li key={p.id}>
                    <Link
                      to={`/player/${p.id}`}
                      className="flex items-center justify-between gap-3 px-3.5 sm:px-4 min-h-[44px] py-2 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors text-xs"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate min-w-0">
                        {p.name}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 shrink-0 text-right">
                        {p.role}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
