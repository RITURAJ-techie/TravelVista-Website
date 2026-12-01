import type { OfferingType } from '../lib/types';

/** Small white illustrations used inside the stickers (side views, so a bus is clearly a long coach, not a van). */
function StickerArt({ mode, className }: { mode: OfferingType; className: string }) {
  if (mode === 'train') {
    return (
      <svg viewBox="0 0 64 32" className={className} fill="none" aria-hidden>
        <path d="M2 24V10h30c8 0 14 5 16 14z" fill="#fff" />
        <rect x="4" y="13" width="6" height="5" rx="1" fill="currentColor" />
        <rect x="13" y="13" width="6" height="5" rx="1" fill="currentColor" />
        <rect x="22" y="13" width="6" height="5" rx="1" fill="currentColor" />
        <path d="M33 13h4c3 0 6 2 7 5h-11z" fill="currentColor" />
        <circle cx="9" cy="26" r="3" fill="#fff" />
        <circle cx="38" cy="26" r="3" fill="#fff" />
        <path d="M0 30.5h62" stroke="#fff" strokeWidth="1.6" strokeDasharray="3 2" />
        <path d="M50 22h12" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".6" />
      </svg>
    );
  }
  if (mode === 'flight') {
    return (
      <svg viewBox="0 0 64 32" className={className} aria-hidden>
        <path d="M6 16c0-2 2-3 5-3h36c6 0 11 2 11 3s-5 3-11 3H11c-3 0-5-1-5-3z" fill="#fff" />
        <path d="M30 15 20 2h5l15 13zM30 17 20 30h5l15-13z" fill="#fff" opacity=".9" />
        <path d="M10 14 5 6h4l6 8z" fill="#fff" />
        <circle cx="44" cy="16" r="1.3" fill="currentColor" />
        <circle cx="39" cy="16" r="1.3" fill="currentColor" />
        <circle cx="34" cy="16" r="1.3" fill="currentColor" />
      </svg>
    );
  }
  if (mode === 'bus') {
    return (
      <svg viewBox="0 0 64 32" className={className} aria-hidden>
        <path d="M2 25V8c0-2 1-3 3-3h48c4 0 6 3 7 7l2 7v6z" fill="#fff" />
        {[5, 13, 21, 29, 37, 45].map((x) => (
          <rect key={x} x={x} y="8" width="6" height="7" rx="1" fill="currentColor" />
        ))}
        <path d="M53 8h1c2 0 4 2 5 4l1 3h-7z" fill="currentColor" />
        <circle cx="13" cy="26" r="3.5" fill="#fff" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="49" cy="26" r="3.5" fill="#fff" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 32" className={className} aria-hidden>
      <circle cx="16" cy="16" r="12" fill="none" stroke="#fff" strokeWidth="2.5" />
      <path d="m21 11-3 7-7 3 3-7z" fill="#fff" />
      <path d="M34 28V4" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M34 5h20l-5 5 5 5H34z" fill="#fff" />
    </svg>
  );
}

const STYLE: Record<OfferingType, { bg: string; ink: string; label: string }> = {
  train: { bg: 'from-red-500 to-red-700', ink: 'text-red-700', label: 'Train' },
  flight: { bg: 'from-sky-500 to-blue-700', ink: 'text-blue-700', label: 'Flight' },
  bus: { bg: 'from-teal-500 to-emerald-700', ink: 'text-emerald-700', label: 'Bus' },
  tour: { bg: 'from-amber-400 to-orange-600', ink: 'text-orange-600', label: 'Tour package' },
};

/**
 * Die-cut style sticker placed on top of destination photos so it is obvious
 * whether you are looking at a train, flight, bus or tour.
 */
export function ModeSticker({ mode, route, size = 'md' }: { mode: OfferingType; route?: string; size?: 'md' | 'lg' }) {
  const s = STYLE[mode];
  const lg = size === 'lg';
  return (
    <div className={`inline-block -rotate-3 rounded-2xl bg-white p-[3px] shadow-lg shadow-black/30 ${lg ? 'p-1' : ''}`}>
      <div className={`flex items-center gap-2 rounded-xl bg-gradient-to-br ${s.bg} text-white ${lg ? 'px-4 py-2.5' : 'px-2.5 py-1.5'}`}>
        <span className={s.ink}>
          <StickerArt mode={mode} className={lg ? 'h-8 w-16' : 'h-5 w-10'} />
        </span>
        <span className="leading-tight">
          <span className={`block font-black tracking-wider uppercase ${lg ? 'text-sm' : 'text-[11px]'}`}>{s.label}</span>
          {route && <span className={`block font-semibold opacity-95 ${lg ? 'text-sm' : 'text-[10px]'}`}>{route}</span>}
        </span>
      </div>
    </div>
  );
}
