import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';

interface StatusNoticeProps {
  kicker?: string;
  title: string;
  description: string;
  actionLabel?: string;
  actionTo?: string;
  tone?: 'light' | 'dark';
}

/**
 * Clean editorial notice used when verified club records are awaiting entry
 * in the Administrator CMS—ensuring zero fabricated data.
 */
export function StatusNotice({
  kicker = 'Awaiting Official Club Records',
  title,
  description,
  actionLabel,
  actionTo,
  tone = 'light',
}: StatusNoticeProps) {
  const isDark = tone === 'dark';

  return (
    <div
      className={`rounded-xl border p-6 sm:p-8 ${
        isDark
          ? 'border-[#1E3256] bg-[#132240]/70 text-white'
          : 'border-slate-200 bg-[#F8FAFC] text-slate-900'
      }`}
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-2xl space-y-2">
          <div
            className={`flex items-center gap-2 font-sans text-xs font-semibold ${
              isDark ? 'text-[#C89B3C]' : 'text-[#9A7220]'
            }`}
          >
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{kicker}</span>
          </div>
          <h3 className="type-card-title tracking-tight">{title}</h3>
          <p
            className={`font-sans text-[15px] leading-relaxed sm:text-base ${
              isDark ? 'text-slate-300' : 'text-slate-600'
            }`}
          >
            {description}
          </p>
        </div>

        {actionLabel && actionTo && (
          <Link
            to={actionTo}
            className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 self-start rounded-lg border px-4 py-2.5 font-sans text-sm font-semibold whitespace-nowrap transition-colors duration-150 ${
              isDark
                ? 'border-[#C89B3C]/50 text-[#C89B3C] hover:bg-[#C89B3C] hover:text-[#0B162C]'
                : 'border-slate-300 bg-white text-[#0B162C] hover:border-[#0B162C] hover:bg-[#0B162C] hover:text-white'
            }`}
          >
            <span>{actionLabel}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
      </div>
    </div>
  );
}
