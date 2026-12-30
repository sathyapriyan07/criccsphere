import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import {
  useRankings,
  useRecords,
  useRecordTypes,
  useRecordYears,
  useStandings,
} from "@/src/hooks/useCricket";
import { PlayerAvatar, TeamFlag } from "@/src/components/ui/Media";
import {
  EmptyState,
  ErrorState,
  ResponsiveTableWrap,
  TableSkeleton,
} from "@/src/components/ui/Feedback";

export function RankingsPage() {
  const [category, setCategory] = useState("batting");
  const [gender, setGender] = useState("men");
  const [format, setFormat] = useState("odi");
  const rankings = useRankings(category, gender);

  const availableFormats = Object.keys(rankings.data?.rankings ?? {});
  const activeFormat = availableFormats.includes(format)
    ? format
    : availableFormats[0] || "odi";
  const rows = rankings.data?.rankings?.[activeFormat] ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            ICC Rankings
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Official format-wise rankings for players and teams.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <Link
            to="/standings"
            className="text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline whitespace-nowrap"
          >
            WTC &amp; League Standings →
          </Link>
          <Link
            to="/records"
            className="text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline whitespace-nowrap"
          >
            Browse Cricket Records →
          </Link>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 max-w-full scroll-rail no-scrollbar snap-x">
          {["batting", "bowling", "allrounder", "teams"].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`snap-start min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer whitespace-nowrap shrink-0 ${
 category === cat
 ? "bg-white dark:bg-[#131B29] text-slate-900 dark:text-white shadow-sm"
 : "text-slate-600 dark:text-slate-300"
 }`}
            >
              {cat === "allrounder" ? "All-rounders" : cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 max-w-full">
          {["men", "women"].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGender(g)}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer whitespace-nowrap ${
 gender === g
 ? "bg-white dark:bg-[#131B29] text-slate-900 dark:text-white shadow-sm"
 : "text-slate-600 dark:text-slate-300"
 }`}
            >
              {g}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 max-w-full scroll-rail no-scrollbar snap-x">
          {(availableFormats.length > 0 ? availableFormats : ["test", "odi", "t20"]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFormat(f)}
              className={`snap-start min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md uppercase cursor-pointer whitespace-nowrap shrink-0 ${
 activeFormat === f
 ? "bg-[#0B2545] text-white dark:bg-sky-500"
 : "text-slate-600 dark:text-slate-300"
 }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {rankings.isLoading ? (
        <TableSkeleton rows={10} />
      ) : rankings.isError ? (
        <ErrorState onRetry={() => rankings.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="Rankings unavailable for this selection" />
      ) : (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] overflow-hidden min-w-0">
          <div className="table-scroll">
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="text-left px-3 sm:px-4 py-3 w-14 sm:w-16">Rank</th>
                  <th className="text-left px-2.5 sm:px-3 py-3">{category === "teams" ? "Team" : "Player"}</th>
                  <th className="text-left px-3 py-3 hidden sm:table-cell">Country</th>
                  <th className="text-right px-3 sm:px-4 py-3 w-20 sm:w-24">Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((r) => (
                  <tr
                    key={`${r.rank}-${r.id}`}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                  >
                    <td className="px-3 sm:px-4 py-2.5 sm:py-3 font-semibold text-slate-900 dark:text-slate-100">
                      <div className="flex items-center gap-1">
                        <span>{r.rank}</span>
                        {r.trend === "Up" && (
                          <ArrowUp className="w-3 h-3 text-[#15803D]" aria-label="Moved up" />
                        )}
                        {r.trend === "Down" && (
                          <ArrowDown className="w-3 h-3 text-[#C81E1E]" aria-label="Moved down" />
                        )}
                        {(!r.trend || r.trend === "Flat") && (
                          <Minus className="w-3 h-3 text-slate-300" aria-hidden="true" />
                        )}
                      </div>
                    </td>
                    <td className="px-2.5 sm:px-3 py-2.5 sm:py-3 min-w-0">
                      <Link
                        to={category === "teams" ? `/team/${r.id}` : `/player/${r.id}`}
                        className="flex items-center gap-2.5 sm:gap-3 font-medium text-[#0373B7] dark:text-sky-400 hover:underline min-w-0"
                      >
                        {category !== "teams" && (
                          <PlayerAvatar name={r.name} image={r.image} size="sm" />
                        )}
                        <span className="truncate">{r.name}</span>
                      </Link>
                    </td>
                    <td className="px-3 py-3 hidden sm:table-cell text-xs text-slate-500 dark:text-slate-400">
                      {r.country || "—"}
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 sm:py-3 text-right font-bold text-slate-900 dark:text-white">
                      {r.rating}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function RecordsPage() {
  const [statsType, setStatsType] = useState("most-runs");
  const [format, setFormat] = useState("test");
  const [year, setYear] = useState("all");
  const [team, setTeam] = useState("all");
  const [opponent, setOpponent] = useState("all");

  const types = useRecordTypes();
  const yearCatalog = useRecordYears();
  const records = useRecords({ statsType, format, year, team, opponent });

  const filterYears =
    records.data?.filters?.years && records.data.filters.years.length > 0
      ? records.data.filters.years
      : yearCatalog.data?.years ?? ["all"];
  const filterTeams = records.data?.filters?.teams ?? [];
  const filterOpponents = records.data?.filters?.opponents ?? [];
  const hasFilters = year !== "all" || team !== "all" || opponent !== "all";

  const rowValue = (row: Record<string, unknown>, key: string): string => {
    const val = row[key];
    if (val === null || val === undefined) return "—";
    if (typeof val === "object") {
      return String((val as Record<string, unknown>).name ?? "—");
    }
    return String(val);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Cricket Records
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            All-time and year-by-year batting and bowling milestones across international formats.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <Link
            to="/standings"
            className="text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline whitespace-nowrap"
          >
            WTC &amp; League Standings →
          </Link>
          <Link
            to="/rankings"
            className="text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline whitespace-nowrap"
          >
            View ICC Rankings →
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
        <select
          value={statsType}
          onChange={(e) => setStatsType(e.target.value)}
          aria-label="Select record category"
          className="col-span-2 sm:col-span-1 w-full sm:w-auto min-h-[42px] px-3.5 py-2 text-xs sm:text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0373B7]"
        >
          {(types.data ?? [{ statsType: "most-runs", name: "Most Runs", category: "Batting" }]).map(
            (t) => (
              <option key={t.statsType} value={t.statsType}>
                {t.name} ({t.category})
              </option>
            )
          )}
        </select>

        <div className="col-span-2 sm:col-span-1 flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 w-fit max-w-full">
          {["test", "odi", "t20"].map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => setFormat(fmt)}
              className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md uppercase cursor-pointer whitespace-nowrap ${
 format === fmt
 ? "bg-[#0B2545] text-white dark:bg-sky-500"
 : "text-slate-600 dark:text-slate-300"
 }`}
            >
              {fmt}
            </button>
          ))}
        </div>

        <select
          value={year}
          onChange={(e) => setYear(e.target.value)}
          aria-label="Filter records by year"
          className="w-full sm:w-auto min-h-[42px] px-3 py-2 text-xs sm:text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0373B7]"
        >
          {filterYears.map((y) => (
            <option key={y} value={y}>
              {y.toLowerCase() === "all" ? "All Years" : y}
            </option>
          ))}
        </select>

        {filterTeams.length > 0 && (
          <select
            value={team}
            onChange={(e) => setTeam(e.target.value)}
            aria-label="Filter records by team"
            className="w-full sm:w-auto min-h-[42px] px-3 py-2 text-xs sm:text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0373B7]"
          >
            {filterTeams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.id.toLowerCase() === "all" ? "All Teams" : t.shortName}
              </option>
            ))}
          </select>
        )}

        {filterOpponents.length > 0 && (
          <select
            value={opponent}
            onChange={(e) => setOpponent(e.target.value)}
            aria-label="Filter records by opponent"
            className="w-full sm:w-auto min-h-[42px] px-3 py-2 text-xs sm:text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0373B7]"
          >
            {filterOpponents.map((op) => (
              <option key={op.id} value={op.id}>
                {op.id.toLowerCase() === "all" ? "All Opponents" : `vs ${op.shortName}`}
              </option>
            ))}
          </select>
        )}

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setYear("all");
              setTeam("all");
              setOpponent("all");
            }}
            className="col-span-2 sm:col-span-1 text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline cursor-pointer whitespace-nowrap px-1 min-h-[36px] text-left"
          >
            Reset filters
          </button>
        )}
      </div>

      {records.isLoading ? (
        <TableSkeleton rows={10} />
      ) : records.isError ? (
        <ErrorState onRetry={() => records.refetch()} />
      ) : !records.data || records.data.rows.length === 0 ? (
        <EmptyState
          title="No records returned for this combination"
          description="Try widening the year, team, or opponent filters."
        />
      ) : (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              {records.data.name} — {format.toUpperCase()} ·{" "}
              {year.toLowerCase() === "all" ? "All Time" : year}
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {records.data.rows.length} {records.data.rows.length === 1 ? "entry" : "entries"}
            </span>
          </div>
          <ResponsiveTableWrap>
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {Object.keys(records.data.rows[0]).map((key, idx) => (
                    <th
                      key={key}
                      className={`px-3 sm:px-4 py-2.5 whitespace-nowrap capitalize ${
 idx === 0
 ? "sticky left-0 z-10 bg-white dark:bg-[#131B29] text-left shadow-[1px_0_0_0_rgba(226,232,240,0.7)] dark:shadow-[1px_0_0_0_rgba(30,41,59,0.9)] sm:shadow-none"
 : "text-right"
 }`}
                    >
                      {key.replace(/_/g, " ")}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {records.data.rows.map((row, rIdx) => {
                  const keys = Object.keys(row);
                  const playerObj = row.player as Record<string, unknown> | undefined;
                  return (
                    <tr
                      key={rIdx}
                      className="group hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                    >
                      {keys.map((k, kIdx) => (
                        <td
                          key={k}
                          className={`px-3 sm:px-4 py-2.5 whitespace-nowrap ${
 kIdx === 0
 ? "sticky left-0 z-10 bg-white dark:bg-[#131B29] group-hover:bg-slate-50/90 dark:group-hover:bg-[#192334] text-left font-medium shadow-[1px_0_0_0_rgba(226,232,240,0.7)] dark:shadow-[1px_0_0_0_rgba(30,41,59,0.9)] sm:shadow-none"
 : "text-right text-slate-700 dark:text-slate-300"
 }`}
                        >
                          {k === "player" && playerObj?.id ? (
                            <Link
                              to={`/player/${String(playerObj.id)}`}
                              className="text-[#0373B7] dark:text-sky-400 hover:underline font-medium"
                            >
                              {String(playerObj.name ?? "Player")}
                            </Link>
                          ) : (
                            rowValue(row, k)
                          )}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </ResponsiveTableWrap>
        </div>
      )}
    </div>
  );
}

export function StandingsPage() {
  const [format, setFormat] = useState<"test" | "odi">("test");
  const [season, setSeason] = useState<string>("");
  const standings = useStandings(format, season || undefined);

  const seasons = standings.data?.seasons ?? [];
  const teams = standings.data?.teams ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Championship Standings
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            ICC World Test Championship cycles (2019–2027) and ODI Super League standings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <Link
            to="/rankings"
            className="text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline whitespace-nowrap"
          >
            ICC Rankings →
          </Link>
          <Link
            to="/records"
            className="text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline whitespace-nowrap"
          >
            Cricket Records →
          </Link>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 max-w-full w-full sm:w-fit scroll-rail no-scrollbar snap-x">
          {[
            { key: "test", label: "World Test Championship" },
            { key: "odi", label: "ODI Super League" },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setFormat(item.key as "test" | "odi");
                setSeason("");
              }}
              className={`snap-start min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                format === item.key
                  ? "bg-[#0B2545] text-white dark:bg-sky-500"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {seasons.length > 1 && (
          <select
            value={season || standings.data?.seasonId || ""}
            onChange={(e) => setSeason(e.target.value)}
            aria-label="Select championship cycle"
            className="w-full sm:w-auto min-h-[42px] px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-slate-900 dark:text-slate-100"
          >
            {seasons.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {standings.isLoading ? (
        <TableSkeleton rows={9} />
      ) : standings.isError ? (
        <ErrorState onRetry={() => standings.refetch()} />
      ) : teams.length === 0 ? (
        <EmptyState title="No standings available for this cycle" />
      ) : (
        <div className="space-y-3">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                {seasons.find((s) => s.id === (season || standings.data?.seasonId))?.name ||
                  (format === "test" ? "World Test Championship" : "ODI Super League")}
              </h2>
            </div>
            <ResponsiveTableWrap>
              <table className="w-full min-w-[440px] sm:min-w-0 text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <th className="text-left px-3 sm:px-4 py-3 w-11 sm:w-12">Pos</th>
                    <th className="sticky left-0 z-10 bg-white dark:bg-[#131B29] text-left px-2.5 sm:px-3 py-3 shadow-[1px_0_0_0_rgba(226,232,240,0.7)] dark:shadow-[1px_0_0_0_rgba(30,41,59,0.9)] sm:shadow-none">
                      Team
                    </th>
                    <th className="text-right px-2 sm:px-3 py-3">Mat</th>
                    <th className="text-right px-2 sm:px-3 py-3">W</th>
                    <th className="text-right px-2 sm:px-3 py-3">L</th>
                    <th className="text-right px-2 sm:px-3 py-3">{format === "test" ? "D" : "NR"}</th>
                    <th className="text-right px-2 sm:px-3 py-3">Pts</th>
                    <th className="text-right px-3 sm:px-4 py-3">{format === "test" ? "PCT" : "NRR"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {teams.map((row) => (
                    <tr
                      key={row.team.id || row.rank}
                      className="group hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                    >
                      <td className="px-3 sm:px-4 py-2.5 sm:py-3 font-semibold text-slate-900 dark:text-slate-100">
                        {row.rank}
                      </td>
                      <td className="sticky left-0 z-10 bg-white dark:bg-[#131B29] group-hover:bg-slate-50/90 dark:group-hover:bg-[#192334] px-2.5 sm:px-3 py-2.5 sm:py-3 shadow-[1px_0_0_0_rgba(226,232,240,0.7)] dark:shadow-[1px_0_0_0_rgba(30,41,59,0.9)] sm:shadow-none max-w-[165px] sm:max-w-none">
                        <Link
                          to={`/team/${row.team.id}`}
                          className="flex items-center gap-2 sm:gap-2.5 font-medium text-slate-900 dark:text-slate-100 hover:text-[#0373B7]"
                        >
                          <TeamFlag
                            name={row.team.name}
                            shortName={row.team.shortName}
                            flag={row.team.flag}
                            size="sm"
                          />
                          <span className="truncate">{row.team.name}</span>
                        </Link>
                      </td>
                      <td className="px-2 sm:px-3 py-2.5 sm:py-3 text-right text-slate-600 dark:text-slate-300">
                        {row.played}
                      </td>
                      <td className="px-2 sm:px-3 py-2.5 sm:py-3 text-right text-slate-600 dark:text-slate-300">
                        {row.won}
                      </td>
                      <td className="px-2 sm:px-3 py-2.5 sm:py-3 text-right text-slate-600 dark:text-slate-300">
                        {row.lost}
                      </td>
                      <td className="px-2 sm:px-3 py-2.5 sm:py-3 text-right text-slate-600 dark:text-slate-300">
                        {format === "test" ? row.drawn : row.noResult}
                      </td>
                      <td className="px-2 sm:px-3 py-2.5 sm:py-3 text-right font-semibold text-slate-900 dark:text-slate-100">
                        {row.points}
                      </td>
                      <td className="px-3 sm:px-4 py-2.5 sm:py-3 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {format === "test"
                          ? row.percentage !== null && row.percentage !== undefined
                            ? `${row.percentage.toFixed(2)}%`
                            : "—"
                          : row.netRunRate !== null && row.netRunRate !== undefined
                            ? row.netRunRate.toFixed(3)
                            : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ResponsiveTableWrap>
          </div>
          {standings.data?.note && (
            <p className="text-xs text-slate-500 dark:text-slate-400 px-1">
              {standings.data.note}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

