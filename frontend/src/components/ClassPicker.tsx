import { CLASS_CATALOG } from '../lib/fareClasses';
import { formatINR } from '../lib/format';
import type { FareClass, Offering } from '../lib/types';

const PREFERRED: Record<string, string[]> = {
  train: ['3A', 'SL', 'CC', '2A', 'UR', 'EC', '1A'],
  flight: ['ECONOMY', 'PREMIUM_ECONOMY', 'BUSINESS', 'FIRST'],
  bus: ['AC_SEATER', 'AC_SLEEPER', 'SLEEPER', 'SEATER'],
  tour: ['STANDARD'],
};

/** Sensible default class: the most common one that still has seats. */
export function defaultClass(o: Offering): FareClass | undefined {
  const open = o.fareClasses.filter((c) => c.remaining > 0);
  for (const code of PREFERRED[o.type]) {
    const hit = open.find((c) => c.code === code);
    if (hit) return hit;
  }
  return open[0] ?? o.fareClasses[0];
}

const noun = { train: 'train', flight: 'flight', bus: 'bus', tour: 'tour' } as const;

/**
 * Lists every class of the mode (e.g. UR, SL, CC, 3A, 2A, EC, 1A for trains). Classes this departure
 * runs are selectable with price and seats left; the others are shown greyed out.
 */
export function ClassPicker({ offering: o, selected, onSelect, disabled = false }: { offering: Offering; selected?: string; onSelect: (code: string) => void; disabled?: boolean }) {
  return (
    <div role="radiogroup" aria-label="Travel class" className="space-y-2">
      {CLASS_CATALOG[o.type].map((def) => {
        const fc = o.fareClasses.find((c) => c.code === def.code);
        const soldOut = fc ? fc.remaining <= 0 : false;
        const available = !!fc && !soldOut && !disabled;
        const active = selected === def.code && !!fc;
        return (
          <button
            key={def.code}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={!available}
            onClick={() => onSelect(def.code)}
            className={`flex w-full items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-left transition-all duration-200 ${
              active
                ? 'border-teal-500 bg-teal-50 shadow-md shadow-teal-600/10'
                : available
                  ? 'border-slate-200 bg-white hover:-translate-y-px hover:border-teal-300 hover:shadow-sm'
                  : 'cursor-not-allowed border-dashed border-slate-200 bg-slate-50 opacity-60'
            }`}
          >
            <span className={`flex h-9 min-w-9 items-center justify-center rounded-lg px-1.5 text-xs font-black ${active ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
              {def.short.length <= 3 ? def.short : def.short.slice(0, 3).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-navy-900">{def.label}</span>
              <span className="block truncate text-xs text-slate-500">
                {!fc ? `Not on this ${noun[o.type]}` : soldOut ? 'Sold out' : def.blurb}
              </span>
            </span>
            {fc && (
              <span className="text-right">
                <span className={`block text-sm font-bold ${soldOut ? 'text-slate-400 line-through' : 'text-navy-900'}`}>{formatINR(fc.pricePaise)}</span>
                <span className={`block text-[11px] ${soldOut ? 'text-red-600' : fc.remaining <= 5 ? 'font-semibold text-amber-700' : 'text-slate-500'}`}>
                  {soldOut ? 'Sold out' : `${fc.remaining} left`}
                </span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
