import { AlertCircle, RefreshCw } from "lucide-react";

export function SectionHeading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-3 sm:gap-4 border-b border-slate-200 dark:border-slate-800 pb-2.5 sm:pb-3 mb-3.5 sm:mb-4">
      <div className="min-w-0">
        <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {title}
        </h2>
        {subtitle && (
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message = "We couldn't load this cricket data right now.",
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-6 text-center">
      <AlertCircle className="w-6 h-6 mx-auto text-slate-400 mb-2" aria-hidden="true" />
      <p className="text-sm text-slate-700 dark:text-slate-300 max-w-md mx-auto">
        {message}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center justify-center gap-2 px-4 min-h-[44px] py-2 text-xs font-medium rounded-md bg-[#0373B7] hover:bg-[#025E96] text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] px-6 py-10 text-center">
      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </h3>
      {description && (
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function MatchCardSkeleton() {
  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-4 animate-pulse">
      <div className="h-3 w-2/5 bg-slate-200 dark:bg-slate-800 rounded mb-3" />
      <div className="space-y-2.5">
        <div className="flex justify-between items-center">
          <div className="h-4 w-1/2 bg-slate-200 dark:bg-slate-800 rounded" />
          <div className="h-4 w-16 bg-slate-200 dark:bg-slate-800 rounded" />
        </div>
        <div className="flex justify-between items-center">
          <div className="h-4 w-2/5 bg-slate-200 dark:bg-slate-800 rounded" />
          <div className="h-4 w-14 bg-slate-200 dark:bg-slate-800 rounded" />
        </div>
      </div>
      <div className="h-3 w-3/4 bg-slate-200 dark:bg-slate-800 rounded mt-3.5" />
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] divide-y divide-slate-100 dark:divide-slate-800">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center justify-between px-4 py-3 animate-pulse">
          <div className="h-3.5 w-1/3 bg-slate-200 dark:bg-slate-800 rounded" />
          <div className="h-3.5 w-1/4 bg-slate-200 dark:bg-slate-800 rounded" />
        </div>
      ))}
    </div>
  );
}

export function StaleNotice({
  cachedAt,
  label,
}: {
  cachedAt?: string | null;
  label?: string;
}) {
  const timeText = (() => {
    if (!cachedAt) return null;
    const d = new Date(cachedAt);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  })();

  return (
    <div
      role="status"
      className="mb-3 rounded-md border border-amber-300/80 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-900 dark:text-amber-200"
    >
      {label || "Showing cached data"}
      {timeText ? ` from ${timeText}` : ""} — updates paused while the data provider recovers.
    </div>
  );
}

export function CompactErrorState({
  message = "Temporarily unavailable.",
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="px-4 py-6 text-center space-y-2.5">
      <p className="text-xs text-slate-600 dark:text-slate-400">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-[#0373B7] dark:text-sky-400 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
        >
          <RefreshCw className="w-3 h-3" aria-hidden="true" />
          Retry
        </button>
      )}
    </div>
  );
}

export function ResponsiveTableWrap({
  children,
  hint = true,
}: {
  children: React.ReactNode;
  hint?: boolean;
}) {
  return (
    <div className="min-w-0">
      <div className="table-scroll">{children}</div>
      {hint && (
        <p className="sm:hidden px-3 py-1.5 text-[10px] text-slate-400 dark:text-slate-500 border-t border-slate-100 dark:border-slate-800/80 text-right">
          Swipe table to view all columns →
        </p>
      )}
    </div>
  );
}

export function PageLoadingSkeleton() {
  return (
    <div className="space-y-5 animate-pulse" role="status" aria-label="Loading page">
      <div className="h-8 w-48 max-w-[70%] rounded bg-slate-200 dark:bg-slate-800" />
      <div className="h-36 w-full rounded-xl bg-slate-200 dark:bg-slate-800" />
      <TableSkeleton rows={6} />
    </div>
  );
}
