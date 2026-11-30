import { useEffect, useMemo, useState } from 'react';
import { Calendar, X } from 'lucide-react';
import { useClubBranding } from '@/src/contexts/ClubBrandingContext';
import { NewsArticleRecord, NewsCategory } from '@/src/types/club';
import { fetchPublishedNews } from '@/src/services/contentService';
import { formatDisplayDate } from '@/src/services/firestoreUtils';
import { ClubCrest } from '@/src/components/common/ClubCrest';
import { ManagedImage } from '@/src/components/common/ManagedImage';
import { PageMeta } from '@/src/components/common/PageMeta';
import { PublicPageHero } from '@/src/components/common/PublicPageHero';
import { StatusNotice } from '@/src/components/common/StatusNotice';

const NEWS_FILTERS: ('All' | NewsCategory)[] = [
  'All',
  'Announcement',
  'Match Report',
  'Club Update',
  'Community Story',
];

export default function NewsPage() {
  const { mediaMap } = useClubBranding();
  const [articles, setArticles] = useState<NewsArticleRecord[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<'All' | NewsCategory>('All');
  const [selectedArticle, setSelectedArticle] = useState<NewsArticleRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchPublishedNews()
      .then((list) => {
        if (active) setArticles(list);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    if (categoryFilter === 'All') return articles;
    return articles.filter((a) => a.category === categoryFilter);
  }, [articles, categoryFilter]);

  return (
    <>
      <PageMeta
        title="Newsroom"
        description="Official club statements, match reports, squad updates, and community stories published by WEMA FC."
      />

      <PublicPageHero
        kicker="Official Publications"
        title="WEMA FC Newsroom"
        description="Verified club announcements, matchday reports, and Benane Town community updates authored by WEMA FC communications."
      />

      <section className="bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-6">
            {NEWS_FILTERS.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`min-h-[40px] rounded-lg px-3.5 py-1.5 font-sans text-xs font-semibold sm:text-sm ${
                  categoryFilter === cat
                    ? 'bg-[#0B162C] text-white'
                    : 'border border-slate-300 bg-white text-slate-700 hover:border-[#0B162C]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {loading ? (
            <p className="font-sans text-sm text-slate-600">Loading WEMA FC Newsroom...</p>
          ) : filtered.length === 0 ? (
            <StatusNotice
              title="Official News Articles Pending Publication"
              description="No published club news articles match this category yet. Official updates and match reports published in the Admin Portal appear here automatically."
            />
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((article) => {
                const photo = article.mediaId ? mediaMap[article.mediaId] : undefined;
                return (
                  <article
                    key={article.id}
                    className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-[#F8FAFC] transition-colors hover:border-[#C89B3C]"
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
                          <ClubCrest size={60} />
                          <span className="font-sans text-[11px] font-semibold tracking-wider text-[#C89B3C] uppercase">
                            Official Club Announcement
                          </span>
                        </div>
                      )}

                      <div className="space-y-2 p-5">
                        <div className="flex items-center justify-between gap-2 font-sans text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#9A7220] uppercase">
                            <ClubCrest size={18} />
                            <span>{article.category}</span>
                          </span>
                          <span>{formatDisplayDate(article.createdAt)}</span>
                        </div>
                        <h2 className="type-card-title uppercase text-[#0B162C]">
                          {article.title}
                        </h2>
                        <p className="line-clamp-3 font-sans text-sm leading-relaxed text-slate-600">
                          {article.excerpt}
                        </p>
                      </div>
                    </div>

                    <div className="border-t border-slate-200 bg-white px-5 py-3">
                      <button
                        type="button"
                        onClick={() => setSelectedArticle(article)}
                        className="min-h-[40px] font-sans text-sm font-semibold text-[#0B162C] underline decoration-[#C89B3C] decoration-2 underline-offset-4 hover:text-[#9A7220]"
                      >
                        Read Full Story
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {selectedArticle && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B162C]/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedArticle(null)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:rounded-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {selectedArticle.mediaId && mediaMap[selectedArticle.mediaId]?.url && (
              <ManagedImage
                src={mediaMap[selectedArticle.mediaId].url}
                alt={mediaMap[selectedArticle.mediaId].altText || selectedArticle.title}
                focalX={mediaMap[selectedArticle.mediaId].focalX}
                focalY={mediaMap[selectedArticle.mediaId].focalY}
                aspectClassName="aspect-[16/9]"
                caption={mediaMap[selectedArticle.mediaId].caption}
              />
            )}

            <div className="space-y-4 p-6 sm:p-8">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div className="flex items-start gap-3.5">
                  <ClubCrest size={38} className="mt-0.5" />
                  <div>
                    <p className="font-sans text-xs font-semibold text-[#9A7220] uppercase">
                      {selectedArticle.category}
                    </p>
                    <h2 className="type-section-title mt-1 uppercase text-[#0B162C]">
                      {selectedArticle.title}
                    </h2>
                    <p className="mt-2 flex items-center gap-2 font-sans text-xs text-slate-500">
                      <Calendar className="h-3.5 w-3.5 text-[#9A7220]" aria-hidden="true" />
                      <span>
                        {selectedArticle.authorName} · {formatDisplayDate(selectedArticle.createdAt)}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedArticle(null)}
                  className="rounded-lg border border-slate-200 p-2 text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="font-sans text-base leading-relaxed whitespace-pre-line text-slate-700">
                {selectedArticle.body}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
