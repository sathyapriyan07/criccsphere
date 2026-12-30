import { useParams } from "react-router-dom";
import { useVenueDetails } from "@/src/hooks/useCricket";
import { SafeImage } from "@/src/components/ui/Media";
import { ErrorState, TableSkeleton } from "@/src/components/ui/Feedback";
import { EDITORIAL_ASSETS } from "@/src/constants/assets";

export function VenueDetailPage() {
  const { venueId = "" } = useParams();
  const venue = useVenueDetails(venueId);

  if (venue.isLoading) return <TableSkeleton rows={8} />;
  if (venue.isError || !venue.data) return <ErrorState onRetry={() => venue.refetch()} />;

  const v = venue.data;
  const statEntries = Object.entries(v.stats);

  return (
    <div className="space-y-6">
      <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29]">
        <div className="relative h-48 sm:h-60 md:h-72 bg-[#0B2545]">
          <SafeImage
            src={v.image}
            fallbackSrc={EDITORIAL_ASSETS.heritagePavilion}
            alt={v.name}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" aria-hidden="true" />
          <div className="absolute bottom-3.5 left-4 right-4 sm:bottom-5 sm:left-6 sm:right-6 text-white">
            <p className="text-xs text-sky-200 mb-1 break-words">
              {[v.city, v.country].filter(Boolean).join(", ")}
              {v.hasFloodlights ? " · Floodlights" : ""}
            </p>
            <h1 className="font-display text-xl sm:text-2xl md:text-4xl font-bold tracking-tight break-words">
              {v.name}
            </h1>
          </div>
        </div>

        <dl className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5 text-sm">
          {v.knownAs && (
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Also known as</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">{v.knownAs}</dd>
            </div>
          )}
          {v.ends.length > 0 && (
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Bowling Ends</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                {v.ends.join(" / ")}
              </dd>
            </div>
          )}
          {v.homeTeams.length > 0 && (
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Home Teams</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                {v.homeTeams.join(", ")}
              </dd>
            </div>
          )}
        </dl>
      </div>

      {statEntries.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {statEntries.map(([fmt, st]) => (
            <div
              key={fmt}
              className="min-w-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] p-4 sm:p-5 space-y-3 break-words"
            >
              <h2 className="font-display text-base font-bold uppercase text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-2">
                {fmt} Record
              </h2>
              <dl className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <dt className="font-sans text-slate-500">Matches</dt>
                  <dd className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                    {st.matches ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className="font-sans text-slate-500">Bat 1st</dt>
                  <dd className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                    {st.wonBattingFirst ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className="font-sans text-slate-500">Bowl 1st</dt>
                  <dd className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                    {st.wonBowlingFirst ?? "—"}
                  </dd>
                </div>
              </dl>
              {st.highestTotals?.[0] && (
                <p className="text-xs text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                  Highest: <strong>{st.highestTotals[0].runs}/{st.highestTotals[0].wickets}</strong> by {st.highestTotals[0].team}
                </p>
              )}
              {st.lowestTotals?.[0] && (
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Lowest: <strong>{st.lowestTotals[0].runs}/{st.lowestTotals[0].wickets}</strong> by {st.lowestTotals[0].team}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
