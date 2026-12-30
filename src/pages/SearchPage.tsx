import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import { useGlobalSearch, useRecordYears } from "@/src/hooks/useCricket";
import { PlayerAvatar, TeamFlag } from "@/src/components/ui/Media";
import { MatchCard } from "@/src/components/match/MatchCard";
import { EmptyState, TableSkeleton } from "@/src/components/ui/Feedback";

export function SearchPage() {
  const [input, setInput] = useState("");
  const [debounced, setDebounced] = useState("");
  const [archiveYear, setArchiveYear] = useState("");
  const yearsQuery = useRecordYears();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(input.trim()), 300);
    return () => clearTimeout(t);
  }, [input]);

  const search = useGlobalSearch(debounced, archiveYear || undefined);
  const d = search.data;
  const totalCount =
    (d?.players.length ?? 0) +
    (d?.teams.length ?? 0) +
    (d?.series.length ?? 0) +
    (d?.matches.length ?? 0);

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-6">
        <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Global Search
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Find players, teams, active &amp; archived series, and matches.
        </p>
        <div className="mt-4 flex flex-col sm:flex-row gap-3 w-full sm:max-w-2xl">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              autoFocus
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Search e.g. India, Kohli, World Cup, Ashes..."
              aria-label="Global cricket search"
              className="w-full min-h-[44px] pl-10 pr-4 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0373B7]"
            />
          </div>

          <select
            value={archiveYear}
            onChange={(e) => setArchiveYear(e.target.value)}
            aria-label="Include archive year in search"
            className="w-full sm:w-auto min-h-[44px] px-3.5 py-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100"
          >
            <option value="">Current + Active</option>
            {(yearsQuery.data?.years ?? []).map((yr) => (
              <option key={yr} value={yr}>
                Include {yr} Archive
              </option>
            ))}
          </select>
        </div>
      </div>

      {debounced.length < 2 ? (
        <EmptyState
          title="Start typing to search"
          description="Enter at least 2 characters to search across players, teams, series, and matches."
        />
      ) : search.isLoading ? (
        <TableSkeleton rows={6} />
      ) : totalCount === 0 ? (
        <EmptyState
          title="No matches found"
          description={`We didn't find any cricket results for "${debounced}".`}
        />
      ) : (
        <div className="space-y-8">
          {d!.players.length > 0 && (
            <section>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 mb-3">
                Players
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {d!.players.map((p) => (
                  <Link
                    key={p.id}
                    to={`/player/${p.id}`}
                    className="min-w-0 flex items-center gap-3 p-3.5 min-h-[56px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] hover:border-[#0373B7]/60"
                  >
                    <PlayerAvatar name={p.name} image={p.image} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {p.name}
                      </p>
                      {p.country && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {p.country}
                        </p>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {d!.teams.length > 0 && (
            <section>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 mb-3">
                Teams
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {d!.teams.map((t) => (
                  <Link
                    key={t.id}
                    to={`/team/${t.id}`}
                    className="min-w-0 flex items-center gap-3 p-3.5 min-h-[52px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] hover:border-[#0373B7]/60"
                  >
                    <TeamFlag name={t.name} shortName={t.shortName} flag={t.flag} size="sm" />
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {t.name}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {d!.series.length > 0 && (
            <section>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 mb-3">
                Series
              </h2>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] divide-y divide-slate-100 dark:divide-slate-800">
                {d!.series.map((s) => (
                  <Link
                    key={s.id}
                    to={`/series/${s.id}`}
                    className="block px-4 py-3.5 min-h-[52px] hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 break-words">
                      {s.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 break-words">
                      {[s.competitionType, s.dateRange || (s.year ? `Year ${s.year}` : null)]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {d!.matches.length > 0 && (
            <section>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 mb-3">
                Matches
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {d!.matches.map((m) => (
                  <MatchCard key={m.id} match={m} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
