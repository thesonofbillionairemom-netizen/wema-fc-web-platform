import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { ClubCrest } from '@/src/components/common/ClubCrest';

interface PublicPageHeroProps {
  kicker: string;
  title: string;
  description: string;
  backTo?: string;
  backLabel?: string;
}

export function PublicPageHero({
  kicker,
  title,
  description,
  backTo = '/',
  backLabel = 'Back to Home',
}: PublicPageHeroProps) {
  return (
    <section className="border-b border-[#1E3256] bg-[#0B162C] py-12 text-white sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Link
          to={backTo}
          className="inline-flex min-h-[44px] items-center gap-2 font-sans text-xs font-semibold text-[#C89B3C] transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{backLabel}</span>
        </Link>

        <div className="mt-3 flex items-center gap-4 sm:gap-5">
          <ClubCrest size={54} />
          <div>
            <p className="font-sans text-xs font-semibold tracking-wider text-[#C89B3C] uppercase">
              {kicker}
            </p>
            <h1 className="type-page-title mt-1 uppercase tracking-tight text-white">{title}</h1>
          </div>
        </div>
        <p className="mt-4 max-w-2xl font-sans text-[15px] leading-relaxed text-slate-300 sm:text-[17px]">
          {description}
        </p>
      </div>
    </section>
  );
}
