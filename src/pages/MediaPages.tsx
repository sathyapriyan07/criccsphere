import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Play } from "lucide-react";
import { useNews, useNewsArticle, useVideos } from "@/src/hooks/useCricket";
import { SafeImage } from "@/src/components/ui/Media";
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "@/src/components/ui/Feedback";
import { pickEditorialFallback } from "@/src/constants/assets";
import { formatDateTime } from "@/src/utils/format";

export function NewsPage() {
  const news = useNews();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Cricket News
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Match reports, analysis, interviews, and breaking updates.
          </p>
        </div>
        <Link
          to="/videos"
          className="inline-flex items-center min-h-[40px] sm:min-h-0 text-xs font-medium text-[#0373B7] dark:text-sky-400 hover:underline whitespace-nowrap"
        >
          Browse Videos →
        </Link>
      </div>

      {news.isLoading ? (
        <TableSkeleton rows={6} />
      ) : news.isError ? (
        <ErrorState onRetry={() => news.refetch()} />
      ) : (news.data?.length ?? 0) === 0 ? (
        <EmptyState title="No stories available right now" />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {news.data!.map((story, idx) => (
            <Link
              key={story.id}
              to={`/news/${story.id}`}
              className="group min-w-0 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] flex flex-col"
            >
              <div className="aspect-video bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <SafeImage
                  src={story.image}
                  fallbackSrc={pickEditorialFallback(idx)}
                  alt={story.headline}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-3.5 sm:p-4 flex-1 flex flex-col">
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  {story.category || "Cricket"}
                </p>
                <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#0373B7] dark:group-hover:text-sky-400 leading-snug line-clamp-2 break-words">
                  {story.headline}
                </h2>
                {story.intro && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 line-clamp-3 leading-relaxed">
                    {story.intro}
                  </p>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function NewsArticlePage() {
  const { newsId = "" } = useParams();
  const article = useNewsArticle(newsId);

  if (article.isLoading) return <TableSkeleton rows={8} />;
  if (article.isError || !article.data) return <ErrorState onRetry={() => article.refetch()} />;

  const a = article.data;

  return (
    <article className="max-w-3xl mx-auto space-y-5 sm:space-y-6">
      <Link
        to="/news"
        className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#0373B7]"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        All cricket news
      </Link>

      <header className="space-y-2.5 sm:space-y-3">
        {a.context && (
          <p className="text-xs font-medium text-[#0373B7] dark:text-sky-400">
            {a.context}
          </p>
        )}
        <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight [text-wrap:balance] break-words">
          {a.headline}
        </h1>
        {a.intro && (
          <p className="text-sm sm:text-base md:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
            {a.intro}
          </p>
        )}
        <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
          {[a.author, a.publishedAt ? formatDateTime(a.publishedAt) : null]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </header>

      {a.coverImage?.image && (
        <figure className="space-y-2">
          <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 aspect-[16/9]">
            <SafeImage
              src={a.coverImage.image}
              fallbackSrc={pickEditorialFallback(0)}
              alt={a.coverImage.caption || a.headline}
              className="w-full h-full object-cover"
            />
          </div>
          {(a.coverImage.caption || a.coverImage.credit) && (
            <figcaption className="text-xs text-slate-500 dark:text-slate-400">
              {a.coverImage.caption}
              {a.coverImage.credit ? ` (${a.coverImage.credit})` : ""}
            </figcaption>
          )}
        </figure>
      )}

      <div className="space-y-4 text-[15px] sm:text-base text-slate-800 dark:text-slate-200 leading-[1.75] break-words">
        {a.body.map((para, i) => (
          <p key={i}>{para}</p>
        ))}
      </div>
    </article>
  );
}

export function VideosPage() {
  const videos = useVideos();

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Cricket Videos &amp; Highlights
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Curated match highlights, press conferences, and analysis clips.
        </p>
      </div>

      {videos.isLoading ? (
        <TableSkeleton rows={6} />
      ) : videos.isError ? (
        <ErrorState onRetry={() => videos.refetch()} />
      ) : (
        (videos.data ?? []).slice(0, 4).map((col) => (
          <section key={col.id} className="space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              {col.name}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
              {col.videos.slice(0, 8).map((v, idx) => (
                <a
                  key={v.id}
                  href={v.link || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group min-w-0 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B29] flex flex-col"
                >
                  <div className="relative aspect-video bg-slate-900 overflow-hidden">
                    <SafeImage
                      src={v.image}
                      fallbackSrc={pickEditorialFallback(idx)}
                      alt={v.title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/35 transition-colors">
                      <span className="w-11 h-11 rounded-full bg-white/90 text-[#0B2545] flex items-center justify-center">
                        <Play className="w-4 h-4 ml-0.5" fill="currentColor" aria-hidden="true" />
                      </span>
                    </span>
                    {v.duration && (
                      <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-white text-[11px]">
                        {v.duration}
                      </span>
                    )}
                  </div>
                  <div className="p-3.5">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug group-hover:text-[#0373B7] break-words">
                      {v.title}
                    </h3>
                    {v.publishedAgo && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        {v.publishedAgo}
                      </p>
                    )}
                  </div>
                </a>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
