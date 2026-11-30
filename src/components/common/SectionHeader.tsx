import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

interface SectionHeaderProps {
  kicker: string;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  actionTo?: string;
  tone?: 'light' | 'dark';
}

export function SectionHeader({
  kicker,
  title,
  subtitle,
  actionLabel,
  actionTo,
  tone = 'light',
}: SectionHeaderProps) {
  const isDark = tone === 'dark';

  return (
    <div className="mb-8 flex flex-col gap-4 border-b border-current/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl space-y-2">
        <p
          className={`font-sans text-xs font-semibold tracking-wider uppercase ${
            isDark ? 'text-[#C89B3C]' : 'text-[#9A7220]'
          }`}
        >
          {kicker}
        </p>
        <h2
          className={`type-section-title uppercase tracking-tight ${
            isDark ? 'text-white' : 'text-[#0B162C]'
          }`}
        >
          {title}
        </h2>
        {subtitle && (
          <p
            className={`font-sans text-[15px] leading-relaxed sm:text-base ${
              isDark ? 'text-slate-300' : 'text-slate-600'
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>

      {actionLabel && actionTo && (
        <Link
          to={actionTo}
          className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 self-start font-sans text-sm font-semibold whitespace-nowrap transition-colors duration-150 sm:self-end ${
            isDark ? 'text-[#C89B3C] hover:text-white' : 'text-[#0B162C] hover:text-[#9A7220]'
          }`}
        >
          <span>{actionLabel}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
