import { MediaAsset } from '@/src/types/club';

interface MediaSelectFieldProps {
  label: string;
  value: string;
  onChange: (mediaId: string) => void;
  mediaList: MediaAsset[];
  helperText?: string;
  allowEmptyLabel?: string;
}

export function MediaSelectField({
  label,
  value,
  onChange,
  mediaList,
  helperText,
  allowEmptyLabel = 'No photograph assigned',
}: MediaSelectFieldProps) {
  const selected = mediaList.find((m) => m.id === value);

  return (
    <div className="space-y-1.5">
      <label className="block font-sans text-xs font-semibold text-slate-700">{label}</label>
      <div className="flex items-center gap-3">
        {selected?.url && (
          <img
            src={selected.url}
            alt={selected.altText}
            referrerPolicy="no-referrer"
            className="h-11 w-14 shrink-0 rounded-md border border-slate-200 object-cover"
          />
        )}
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm text-slate-800 focus:border-[#0B162C] focus:outline-none"
        >
          <option value="">{allowEmptyLabel}</option>
          {mediaList
            .filter((m) => m.status !== 'archived')
            .map((item) => (
              <option key={item.id} value={item.id}>
                [{item.category}] {item.title} ({item.status})
              </option>
            ))}
        </select>
      </div>
      {helperText && <p className="font-sans text-xs text-slate-500">{helperText}</p>}
    </div>
  );
}
