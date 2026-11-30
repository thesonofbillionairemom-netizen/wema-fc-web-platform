import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, RefreshCw, X } from 'lucide-react';
import { useClubBranding } from '@/src/contexts/ClubBrandingContext';
import { fetchPublishedNews } from '@/src/services/contentService';
import { formatDisplayDate } from '@/src/services/firestoreUtils';
import { NewsArticleRecord } from '@/src/types/club';
import { ClubCrest } from '@/src/components/common/ClubCrest';
import { ManagedImage } from '@/src/components/common/ManagedImage';
import { StatusNotice } from '@/src/components/common/StatusNotice';

interface NewsFeedProps {
  maxItems?: number;
}

/**
 * Fetches recent published club news articles from Cloud Firestore and renders
 * them in a responsive grid on the homepage with Barlow Condensed headlines.
 */
export function NewsFeed({ maxItems = 6 }: NewsFeedProps) {
  const { mediaMap } = useClubBranding();
  const [articles, setArticles] = useState<NewsArticleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<NewsArticleRecord | null>(null);

  const loadNews = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const list = await fetchPublishedNews();
      setArticles(list.slice(0, maxItems));
    } catch {
      setErrorMessage(
        'Unable to load recent club announcements from the database right now. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }, [maxItems]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMessage(null);
    fetchPublishedNews()
      .then((list) => {
        if (!active) return;
        setArticles(list.slice(0, maxItems));
      })
      .catch(() => {
        if (!active) return;
        setErrorMessage(
          'Unable to load recent club announcements from the database right now. Please try again.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [maxItems]);

  useEffect(() => {
    if (!selectedArticle) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedArticle(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedArticle]);

  if (loading) {
    return (
      <div
        className="grid gap-6 md:grid-cols-2 lg:grid-cols-3"
        aria-label="Loading recent WEMA FC news"
      >
        {[0, 1, 2].map((slot) => (
          <div
            key={slot}
            className="overflow-hidden rounded-xl border border-slate-200 bg-[#F8FAFC]"
          >
            <div className="aspect-[16/10] w-full bg-slate-200/80" />
            <div className="space-y-3 p-5">
              <div className="h-3 w-1/2 rounded bg-slate-200" />
              <div className="h-6 w-5/6 rounded bg-slate-200" />
              <div className="h-4 w-full rounded bg-slate-200/80" />
              <div className="h-4 w-3/4 rounded bg-slate-200/80" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div
        role="alert"
        className="flex flex-col justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50/70 p-6 sm:flex-row sm:items-center"
      >
        <div className="space-y-1">
          <p className="font-display text-xl font-bold uppercase text-[#0B162C]">
            News Feed Temporarily Unavailable
          </p>
          <p className="font-sans text-sm text-slate-700">{errorMessage}</p>
        </div>
        <button
          type="button"
          onClick={loadNews}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[#0B162C] px-4 py-2.5 font-sans text-sm font-semibold text-white transition-colors hover:bg-[#132240]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>Try Again</span>
        </button>
      </div>
    );
  }

  if (articles.length === 0) {
    return (
      <StatusNotice
        title="Official News Articles Pending Publication"
        description="No club news articles have been published yet. Verified announcements and match reports published by administrators appear here automatically."
        actionLabel="Go to Newsroom"
        actionTo="/news"
      />
    );
  }

  const selectedPhoto =
    selectedArticle?.mediaId ? mediaMap[selectedArticle.mediaId] : undefined;

  return (
    <>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {articles.map((article) => {
          const photo = article.mediaId ? mediaMap[article.mediaId] : undefined;
          return (
            <article
              key={article.id}
              className="group flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-[#F8FAFC] transition-colors duration-150 hover:border-[#C89B3C]"
            >
              <div>
                {photo?.url ? (
                  <ManagedImage
                    src={photo.url}
                    alt={photo.altText || article.title}
                    focalX={photo.focalX}
                    focalY={photo.focalY}
                    aspectClassName="aspect-[16/10]"
                  />
                ) : (
                  <div className="flex aspect-[16/10] flex-col items-center justify-center gap-2 bg-[#0B162C]">
                    <ClubCrest size={56} />
                    <span className="font-sans text-[11px] font-semibold tracking-wider text-[#C89B3C] uppercase">
                      Official Club Update
                    </span>
                  </div>
                )}

                <div className="p-5">
                  <p className="font-sans text-xs font-semibold tracking-wide text-[#9A7220] uppercase">
                    {article.category} · {formatDisplayDate(article.createdAt)}
                  </p>
                  <h3 className="font-display type-card-title mt-1.5 font-bold uppercase text-[#0B162C] transition-colors group-hover:text-[#9A7220]">
                    {article.title}
                  </h3>
                  <p className="mt-2 line-clamp-3 font-sans text-sm leading-relaxed text-slate-600">
                    {article.excerpt}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-3">
                <span className="inline-flex min-w-0 items-center gap-1.5 font-sans text-xs text-slate-500">
                  <ClubCrest size={18} />
                  <span className="truncate">{article.authorName || 'WEMA FC Communications'}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedArticle(article)}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 font-sans text-sm font-semibold text-[#0B162C] underline decoration-[#C89B3C] decoration-2 underline-offset-4 transition-colors hover:text-[#9A7220]"
                >
                  <span>Read Story</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {selectedArticle && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B162C]/75 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="home-news-modal-title"
          onClick={() => setSelectedArticle(null)}
        >
          <div
            className="animate-modal-enter max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {selectedPhoto?.url && (
              <ManagedImage
                src={selectedPhoto.url}
                alt={selectedPhoto.altText || selectedArticle.title}
                focalX={selectedPhoto.focalX}
                focalY={selectedPhoto.focalY}
                aspectClassName="aspect-[16/9]"
                caption={selectedPhoto.caption}
              />
            )}

            <div className="space-y-5 p-6 sm:p-8">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div className="flex items-start gap-3.5">
                  <ClubCrest size={38} className="mt-0.5" />
                  <div>
                    <p className="font-sans text-xs font-semibold tracking-wide text-[#9A7220] uppercase">
                      {selectedArticle.category}
                    </p>
                    <h2
                      id="home-news-modal-title"
                      className="font-display type-section-title mt-1 font-bold uppercase text-[#0B162C]"
                    >
                      {selectedArticle.title}
                    </h2>
                    <p className="mt-2 flex items-center gap-2 font-sans text-xs text-slate-500">
                      <Calendar className="h-3.5 w-3.5 text-[#9A7220]" aria-hidden="true" />
                      <span>
                        {selectedArticle.authorName || 'WEMA FC Communications'} ·{' '}
                        {formatDisplayDate(selectedArticle.createdAt)}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedArticle(null)}
                  aria-label="Close article"
                  className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:border-[#0B162C] hover:text-[#0B162C]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="max-w-prose font-sans text-base leading-relaxed whitespace-pre-line text-slate-700">
                {selectedArticle.body}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                <Link
                  to="/news"
                  className="inline-flex min-h-[44px] items-center gap-2 font-sans text-sm font-semibold text-[#0B162C] hover:text-[#9A7220]"
                >
                  <span>Visit Full Newsroom</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => setSelectedArticle(null)}
                  className="min-h-[44px] rounded-lg bg-[#0B162C] px-4 py-2 font-sans text-sm font-semibold text-white transition-colors hover:bg-[#132240]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
