import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PageMeta } from '@/src/components/common/PageMeta';
import { StatusNotice } from '@/src/components/common/StatusNotice';
import { TrophyCard } from '@/src/components/common/TrophyCard';
import { TrophyDetailModal } from '@/src/components/common/TrophyDetailModal';
import { CLUB_IDENTITY, INITIAL_2026_TROPHIES, TrophyRecord } from '@/src/types/club';

interface PageShellProps {
  title: string;
  kicker: string;
  description: string;
  noticeTitle?: string;
  noticeDescription?: string;
  showTrophies?: boolean;
  isLegal?: 'privacy' | 'terms';
  isAdmin?: boolean;
  isNotFound?: boolean;
}

export default function PageShell({
  title,
  kicker,
  description,
  noticeTitle = 'Page Foundation Ready — Full Module Coming Next',
  noticeDescription = 'This route is configured in the WEMA FC digital platform. Interactive filters, dedicated views, and live Firebase data bindings will expand across upcoming modules.',
  showTrophies = false,
  isLegal,
  isAdmin = false,
  isNotFound = false,
}: PageShellProps) {
  const [selectedTrophy, setSelectedTrophy] = useState<TrophyRecord | null>(null);

  return (
    <>
      <PageMeta title={title} description={description} />

      <section className="border-b border-[#1E3256] bg-[#0B162C] py-12 text-white sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-2 font-sans text-xs font-semibold text-[#C89B3C] transition-colors hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>

          <p className="mt-3 font-sans text-xs font-semibold tracking-wider text-[#C89B3C] uppercase">
            {kicker}
          </p>
          <h1 className="type-page-title mt-2 uppercase tracking-tight text-white">{title}</h1>
          <p className="mt-4 max-w-2xl font-sans text-[15px] leading-relaxed text-slate-300 sm:text-[17px]">
            {description}
          </p>
        </div>
      </section>

      <section className="bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6 lg:px-8">
          {showTrophies && (
            <div className="grid gap-6 md:grid-cols-2">
              {INITIAL_2026_TROPHIES.map((trophy) => (
                <TrophyCard
                  key={trophy.id}
                  trophy={trophy}
                  onSelect={(item) => setSelectedTrophy(item)}
                />
              ))}
            </div>
          )}

          {isLegal === 'privacy' && (
            <div className="max-w-3xl space-y-6 font-sans text-[15px] leading-relaxed text-slate-700 sm:text-base">
              <h2 className="type-section-title uppercase text-[#0B162C]">
                Data Protection &amp; Privacy Commitment
              </h2>
              <p>
                {CLUB_IDENTITY.officialName} ({CLUB_IDENTITY.location}) respects the privacy of
                supporters, players, parents, officials, and visitors in line with applicable
                Kenyan data protection principles.
              </p>
              <p>
                Sensitive personal details—particularly for youth or minor players—are never
                published publicly. Identifiable photographs are published only with appropriate
                consent, and contact submissions are accessible solely to authorized club
                administrators.
              </p>
            </div>
          )}

          {isLegal === 'terms' && (
            <div className="max-w-3xl space-y-6 font-sans text-[15px] leading-relaxed text-slate-700 sm:text-base">
              <h2 className="type-section-title uppercase text-[#0B162C]">
                Portal Terms &amp; Archival Integrity
              </h2>
              <p>
                This platform is the official digital archive and communication portal of{' '}
                {CLUB_IDENTITY.officialName}. Club crests, match reports, and photographs remain the
                property of WEMA FC or their respective accredited contributors.
              </p>
              <p>
                Historical records marked awaiting confirmation are provisional placeholders pending
                official club verification.
              </p>
            </div>
          )}

          {!isLegal && (
            <StatusNotice
              kicker={
                isNotFound
                  ? '404 · Route Not Found'
                  : isAdmin
                    ? 'Administrator Portal'
                    : 'Verified Club Portal'
              }
              title={noticeTitle}
              description={noticeDescription}
              actionLabel="Return to Homepage"
              actionTo="/"
            />
          )}
        </div>
      </section>

      <TrophyDetailModal trophy={selectedTrophy} onClose={() => setSelectedTrophy(null)} />
    </>
  );
}
