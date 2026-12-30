import { useMemo, useState } from "react";
import {
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  Megaphone,
  Mic,
} from "lucide-react";
import type {
  CommentaryResponse,
  DeliveryItem,
} from "@/src/types/cricket";
import { EmptyState } from "@/src/components/ui/Feedback";

export type CommentaryFilterKey =
  | "all"
  | "boundaries"
  | "wickets"
  | "extras"
  | "updates";

function overNumber(over: string): number {
  if (!over) return -1;
  const whole = Number(over.split(".")[0]);
  return Number.isFinite(whole) ? whole : -1;
}

function overSortValue(over: string): number {
  if (!over) return -1;
  const [w, b] = over.split(".");
  const whole = Number(w);
  const ball = Number(b || 0);
  if (!Number.isFinite(whole)) return -1;
  return whole * 10 + (Number.isFinite(ball) ? ball : 0);
}

function formatEntryTime(time?: string | null): string | null {
  if (!time) return null;
  const d = new Date(time);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function badgeClassFor(entry: DeliveryItem): string {
  if (entry.isWicket) {
    return "bg-[#C81E1E] text-white";
  }
  if (entry.isSix) {
    return "bg-[#0B2545] text-white dark:bg-sky-500";
  }
  if (entry.isFour) {
    return "bg-[#0373B7] text-white";
  }
  if (entry.isExtra) {
    return "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300 border border-amber-300/70 dark:border-amber-500/30";
  }
  if (entry.isDot) {
    return "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400";
  }
  return "bg-slate-200/80 dark:bg-slate-700 text-slate-900 dark:text-slate-100";
}

function outcomeClassFor(entry: DeliveryItem): string {
  if (entry.isWicket) return "text-[#C81E1E] dark:text-red-400 font-bold";
  if (entry.isSix) return "text-[#0B2545] dark:text-sky-300 font-bold";
  if (entry.isFour) return "text-[#0373B7] dark:text-sky-400 font-bold";
  if (entry.isExtra) return "text-amber-800 dark:text-amber-300 font-semibold";
  if (entry.isDot) return "text-slate-500 dark:text-slate-400 font-medium";
  return "text-slate-800 dark:text-slate-200 font-semibold";
}

function DeliveryRow({ entry }: { entry: DeliveryItem }) {
  const showHeader = Boolean(entry.headerText);
  const showDistinctBody =
    entry.bodyText &&
    entry.bodyText !== entry.headerText &&
    entry.bodyText !== entry.outcomeLabel;

  return (
    <div
      className={`p-3 sm:p-4 flex items-start gap-2.5 sm:gap-3.5 ${
 entry.isWicket
 ? "bg-red-50/40 dark:bg-red-950/15"
 : entry.isSix
 ? "bg-sky-50/35 dark:bg-sky-950/15"
 : entry.isFour
 ? "bg-blue-50/25 dark:bg-blue-950/10"
 : ""
 }`}
    >
      <div className="shrink-0 w-11 sm:w-14 flex flex-col items-center gap-1 sm:gap-1.5 pt-0.5">
        {entry.over && (
          <div className="text-center leading-tight">
            <span className="block text-[9px] font-semibold tracking-wider text-slate-400 dark:text-slate-500 uppercase">
              Over
            </span>
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
              {entry.over}
            </span>
          </div>
        )}
        <span
          className={`min-w-7 h-7 px-1.5 rounded-full inline-flex items-center justify-center text-[11px] font-bold ${badgeClassFor(
 entry
 )}`}
          title={entry.outcomeLabel}
        >
          {entry.runsLabel}
        </span>
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        {showHeader && (
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            {entry.headerText}
          </p>
        )}

        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
          <span className={outcomeClassFor(entry)}>{entry.outcomeLabel}</span>
          {entry.isWicket && entry.dismissal && (
            <span className="text-slate-700 dark:text-slate-300 font-medium">
              {entry.dismissal}
            </span>
          )}
          {entry.isExtra && (entry.isFour || entry.isSix) && (
            <span className="text-amber-800 dark:text-amber-300 font-medium">
              {entry.extraType === "NO_BALL" ? "No ball" : entry.extraType?.replace("_", " ")}
            </span>
          )}
        </div>

        {showDistinctBody && (
          <p className="text-[13px] sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line break-words">
            {entry.bodyText}
          </p>
        )}

        {(entry.battingTeam || entry.isOverBreak || entry.teamScore !== null) && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
            {[
              entry.battingTeam,
              entry.teamScore !== null && entry.teamScore !== undefined
                ? `Score ${entry.teamScore}`
                : null,
              entry.isOverBreak ? "End of over" : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
      </div>
    </div>
  );
}

function MatchUpdateRow({ entry }: { entry: DeliveryItem }) {
  const timeLabel = formatEntryTime(entry.time);
  return (
    <div className="p-3 sm:p-4 flex items-start gap-2.5 sm:gap-3.5">
      <div className="shrink-0 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center mt-0.5">
        <Megaphone className="w-4 h-4" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          <span>{entry.subLabel || "Match Update"}</span>
          {timeLabel && (
            <>
              <span>·</span>
              <span>{timeLabel}</span>
            </>
          )}
        </div>
        <p className="text-[13px] sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line break-words">
          {entry.text}
        </p>
      </div>
    </div>
  );
}

function PreMatchSection({
  items,
  defaultOpen = false,
}: {
  items: DeliveryItem[];
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  if (items.length === 0) return null;

  return (
    <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3.5 sm:px-4 min-h-[48px] py-3 flex items-center justify-between gap-3 text-left bg-slate-50/70 dark:bg-slate-800/40 hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
        aria-expanded={open}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Mic className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
            Pre-Match &amp; Interviews
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
            ({items.length})
          </span>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((item) => {
            const timeLabel = formatEntryTime(item.time);
            return (
              <div key={item.id} className="p-3.5 sm:p-4 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <span>{item.subLabel || "Pre-Match"}</span>
                  {timeLabel && (
                    <>
                      <span>·</span>
                      <span>{timeLabel}</span>
                    </>
                  )}
                </div>
                <p className="text-[13px] sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line break-words">
                  {item.text}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

const PAGE_SIZE = 40;

export function CommentaryView({
  commentary,
  mode = "full",
  limit = 8,
  selectedInningsId,
  onSelectInnings,
  inningsLabels,
  isInningsLoading = false,
  preMatchItems,
  matchUpdateItems,
}: {
  commentary: CommentaryResponse;
  mode?: "recent" | "full";
  limit?: number;
  selectedInningsId?: number;
  onSelectInnings?: (inningsId: number) => void;
  inningsLabels?: Record<number, string>;
  isInningsLoading?: boolean;
  preMatchItems?: DeliveryItem[];
  matchUpdateItems?: DeliveryItem[];
}) {
  const [filter, setFilter] = useState<CommentaryFilterKey>("all");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Strictly separated categories — never mix preMatch/interviews into deliveries
  const deliveries = commentary.deliveries ?? commentary.entries ?? [];
  const updates = matchUpdateItems ?? commentary.matchUpdates ?? [];
  const preMatch = preMatchItems ?? commentary.preMatch ?? [];

  const counts = useMemo(() => {
    let boundaries = 0;
    let wickets = 0;
    let extras = 0;
    for (const d of deliveries) {
      if (d.isFour || d.isSix) boundaries += 1;
      if (d.isWicket) wickets += 1;
      if (d.isExtra) extras += 1;
    }
    return {
      all: deliveries.length,
      boundaries,
      wickets,
      extras,
      updates: updates.length,
    };
  }, [deliveries, updates]);

  const orderedDeliveries = useMemo(() => {
    const dir = sortOrder === "desc" ? -1 : 1;
    return [...deliveries].sort((a, b) => {
      const innA = a.inningsId ?? 0;
      const innB = b.inningsId ?? 0;
      if (innA !== innB) return (innA - innB) * dir;
      const ovA = overSortValue(a.over);
      const ovB = overSortValue(b.over);
      if (ovA !== ovB) return (ovA - ovB) * dir;
      const tA = a.time ? Date.parse(a.time) : 0;
      const tB = b.time ? Date.parse(b.time) : 0;
      return (tA - tB) * dir;
    });
  }, [deliveries, sortOrder]);

  const orderedUpdates = useMemo(() => {
    const dir = sortOrder === "desc" ? -1 : 1;
    return [...updates].sort((a, b) => {
      const tA = a.time ? Date.parse(a.time) : 0;
      const tB = b.time ? Date.parse(b.time) : 0;
      return (tA - tB) * dir;
    });
  }, [updates, sortOrder]);

  const filteredItems = useMemo(() => {
    if (filter === "updates") {
      return mode === "recent" ? orderedUpdates.slice(0, limit) : orderedUpdates;
    }
    const base = orderedDeliveries.filter((d) => {
      if (filter === "boundaries") return d.isFour || d.isSix;
      if (filter === "wickets") return d.isWicket;
      if (filter === "extras") return d.isExtra;
      return true;
    });
    if (mode === "recent") return base.slice(0, limit);
    return base;
  }, [filter, mode, limit, orderedDeliveries, orderedUpdates]);

  const visibleItems =
    mode === "full" ? filteredItems.slice(0, visibleCount) : filteredItems;

  // Group deliveries by over number in Full mode
  const groupedByOver = useMemo(() => {
    if (mode !== "full" || filter === "updates") return null;
    const groups: { key: string; label: string; items: DeliveryItem[] }[] = [];
    for (const item of visibleItems) {
      const ov = overNumber(item.over);
      const inn = item.inningsId ?? 0;
      const key = `${inn}-${ov}`;
      const last = groups[groups.length - 1];
      if (!last || last.key !== key) {
        groups.push({
          key,
          label: ov >= 0 ? `Over ${ov + 1}` : "Deliveries",
          items: [item],
        });
      } else {
        last.items.push(item);
      }
    }
    return groups;
  }, [mode, filter, visibleItems]);

  const tabs: { key: CommentaryFilterKey; label: string; count: number }[] = [
    { key: "all", label: "All Balls", count: counts.all },
    { key: "boundaries", label: "Boundaries", count: counts.boundaries },
    { key: "wickets", label: "Wickets", count: counts.wickets },
    { key: "extras", label: "Extras", count: counts.extras },
    { key: "updates", label: "Match Updates", count: counts.updates },
  ];

  const availableInnings = commentary.availableInnings ?? [];
  const showInningsSwitcher =
    mode === "full" && Boolean(onSelectInnings) && availableInnings.length > 1;

  const hasAnyContent =
    deliveries.length > 0 || updates.length > 0 || preMatch.length > 0;

  if (!hasAnyContent && !isInningsLoading) {
    return (
      <EmptyState
        title="No commentary available"
        description="Ball-by-ball commentary is not available for this match from the data provider."
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Innings switcher + order toggle (Full Commentary mode) */}
      {(showInningsSwitcher || mode === "full") && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
          {showInningsSwitcher ? (
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 scroll-rail no-scrollbar snap-x max-w-full">
              {availableInnings.map((inn) => {
                const isActive =
                  (selectedInningsId ?? commentary.activeInningsId) === inn.inningsId;
                return (
                  <button
                    key={inn.inningsId}
                    type="button"
                    onClick={() => {
                      setVisibleCount(PAGE_SIZE);
                      onSelectInnings?.(inn.inningsId);
                    }}
                    className={`snap-start px-3 min-h-[40px] py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
 isActive
 ? "bg-[#0B2545] text-white dark:bg-sky-500"
 : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
 }`}
                  >
                    {inningsLabels?.[inn.inningsId] || `Innings ${inn.inningsId}`}
                  </button>
                );
              })}
            </div>
          ) : (
            <span className="hidden sm:block" />
          )}

          {mode === "full" && (
            <button
              type="button"
              onClick={() => setSortOrder((o) => (o === "desc" ? "asc" : "desc"))}
              className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 min-h-[40px] py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
              {sortOrder === "desc" ? "Latest first" : "Oldest first"}
            </button>
          )}
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 scroll-rail no-scrollbar snap-x max-w-full w-full sm:w-fit">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              setFilter(item.key);
              setVisibleCount(PAGE_SIZE);
            }}
            className={`snap-start px-3 min-h-[40px] py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
 filter === item.key
 ? "bg-white dark:bg-[#131B29] text-slate-900 dark:text-white shadow-sm"
 : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
 }`}
          >
            <span>{item.label}</span>
            <span className="text-[10px] opacity-70">
              {item.count}
            </span>
          </button>
        ))}
      </div>

      {/* Main feed */}
      {isInningsLoading ? (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Loading innings commentary…
        </div>
      ) : visibleItems.length === 0 ? (
        <EmptyState
          title={
            filter === "all"
              ? "No ball-by-ball deliveries yet"
              : filter === "updates"
                ? "No official match updates"
                : `No ${filter} recorded in this feed`
          }
          description={
            filter === "all" && (updates.length > 0 || preMatch.length > 0)
              ? "Switch to Match Updates or view Pre-Match & Interviews below for non-delivery updates."
              : filter === "updates"
                ? "Toss, breaks, rain delays, and official match announcements appear here."
                : "Try selecting All Balls to browse all recorded deliveries."
          }
        />
      ) : filter === "updates" ? (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {visibleItems.map((entry) => (
            <MatchUpdateRow key={entry.id} entry={entry} />
          ))}
        </div>
      ) : groupedByOver ? (
        <div className="space-y-4">
          {groupedByOver.map((group) => (
            <div
              key={group.key}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] overflow-hidden"
            >
              <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {group.label}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {group.items.length}{" "}
                  {group.items.length === 1 ? "ball" : "balls"}
                </span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {group.items.map((entry) => (
                  <DeliveryRow key={entry.id} entry={entry} />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {visibleItems.map((entry) => (
            <DeliveryRow key={entry.id} entry={entry} />
          ))}
        </div>
      )}

      {/* Load more pagination in Full mode */}
      {mode === "full" && filteredItems.length > visibleCount && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
            className="w-full sm:w-auto px-4 min-h-[44px] py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B29] text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Load more ({filteredItems.length - visibleCount} remaining)
          </button>
        </div>
      )}

      {/* Pre-Match & Interviews strictly separated outside ball-by-ball feed */}
      {preMatch.length > 0 && (
        <PreMatchSection
          items={preMatch}
          defaultOpen={mode === "full" && deliveries.length === 0 && updates.length === 0}
        />
      )}
    </div>
  );
}
