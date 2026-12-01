import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { OfferingCard } from '../components/OfferingCard';
import { EmptyState, ErrorState, PageHeader, SkeletonGrid } from '../components/ui';
import { useApi } from '../hooks/useApi';
import { isTransport, typePlural } from '../lib/format';
import { CLASS_CATALOG } from '../lib/fareClasses';
import { Icon } from '../components/Icon';
import type { Destination, Offering, OfferingType } from '../lib/types';

const FILTER_KEYS = ['destination', 'from', 'to', 'minPrice', 'maxPrice', 'departureCity', 'fareClass'] as const;
type Filters = Record<(typeof FILTER_KEYS)[number], string>;

const copy = {
  flight: { title: 'Flights', subtitle: 'Domestic flights to India’s favourite destinations. Price per seat.' },
  train: { title: 'Trains', subtitle: 'Express, Shatabdi and Vande Bharat services. Price per seat or berth in the listed class.' },
  bus: { title: 'Buses', subtitle: 'Overnight Volvo sleepers and AC coaches between cities. Price per seat.' },
  tour: { title: 'Tour packages', subtitle: 'Guided group departures with stays, meals and sightseeing. Price per person.' },
};

/** One segment of the search bar: icon + small label + control (select / dates) */
function Segment({ icon, label, htmlFor, children, className = '' }: { icon: Parameters<typeof Icon>[0]['name']; label: string; htmlFor?: string; children: ReactNode; className?: string }) {
  return (
    <div className={`group flex min-w-0 items-center gap-2.5 rounded-xl px-3 py-2 transition hover:bg-slate-50 focus-within:bg-teal-50/60 ${className}`}>
      <Icon name={icon} className="h-4 w-4 shrink-0 text-teal-600" />
      <div className="min-w-0 flex-1">
        <label htmlFor={htmlFor} className="block text-[11px] font-semibold tracking-wide text-slate-400 uppercase">{label}</label>
        {children}
      </div>
    </div>
  );
}

const bare = 'w-full min-w-0 cursor-pointer truncate bg-transparent text-sm font-medium text-navy-900 outline-none';

/** Price range in a small pop-over so it doesn't take space in the bar */
function PriceFilter({ min, max, unit, onApply }: { min: string; max: string; unit: string; onApply: (min: string, max: string) => void }) {
  const [open, setOpen] = useState(false);
  const [lo, setLo] = useState(min);
  const [hi, setHi] = useState(max);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setLo(min);
    setHi(max);
  }, [min, max]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  const invalid = !!lo && !!hi && Number(hi) < Number(lo);
  const summary = min || max ? `${min ? `₹${Number(min).toLocaleString('en-IN')}` : '₹0'} – ${max ? `₹${Number(max).toLocaleString('en-IN')}` : 'Any'}` : 'Any price';
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-slate-50">
        <span className="text-sm font-bold text-teal-600">₹</span>
        <span className="min-w-0">
          <span className="block text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Price</span>
          <span className="block truncate text-sm font-medium text-navy-900">{summary}</span>
        </span>
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-64 animate-[menu-in_150ms_ease-out] rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
          <p className="mb-2 text-sm font-semibold text-navy-900">Price per {unit}</p>
          <div className="flex items-center gap-2">
            <input aria-label="Minimum price" type="number" min={0} inputMode="numeric" placeholder="Min ₹" className="input" value={lo} onChange={(e) => setLo(e.target.value)} />
            <span className="text-slate-400">–</span>
            <input aria-label="Maximum price" type="number" min={0} inputMode="numeric" placeholder="Max ₹" className="input" value={hi} onChange={(e) => setHi(e.target.value)} />
          </div>
          {invalid && <p className="mt-1 text-xs text-red-600">Max must be more than min.</p>}
          <div className="mt-3 flex justify-between">
            <button type="button" className="btn-ghost btn-sm" onClick={() => { onApply('', ''); setOpen(false); }}>Reset</button>
            <button type="button" className="btn-primary btn-sm" disabled={invalid} onClick={() => { onApply(lo, hi); setOpen(false); }}>Apply</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Browse({ type }: { type: OfferingType }) {
  const [params, setParams] = useSearchParams();
  const current = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) ?? ''])) as Filters;

  const { data: destData } = useApi<{ destinations: Destination[] }>('/destinations');
  const transport = isTransport(type);
  const { data: cityData } = useApi<{ cities: string[] }>(transport ? '/departure-cities' : null, { mode: type });
  const query: Record<string, string> = { type };
  for (const k of FILTER_KEYS) if (current[k] && ((k !== 'departureCity' && k !== 'fareClass') || transport)) query[k] = current[k];
  const { data, error, loading, reload } = useApi<{ offerings: Offering[] }>('/offerings', query);

  /** Filters apply immediately: every change updates the URL, which re-runs the search */
  const update = (changes: Partial<Filters>) => {
    // Start from the live browser URL (not the last render) so quick successive changes never drop a filter
    setParams(
      () => {
        const next = new URLSearchParams(window.location.search);
        for (const [k, v] of Object.entries(changes)) {
          if (v) next.set(k, v);
          else next.delete(k);
        }
        // keep the date range valid
        const from = next.get('from');
        const to = next.get('to');
        if (from && to && to < from) next.set('to', from);
        return next;
      },
      { replace: true },
    );
  };
  const clear = () => setParams(new URLSearchParams());

  const destName = destData?.destinations.find((d) => d.slug === current.destination)?.name;
  const className = CLASS_CATALOG[type].find((c) => c.code === current.fareClass)?.label;
  const shortDate = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const chips: { key: string; label: string; clear: Partial<Filters> }[] = [];
  if (transport && current.departureCity) chips.push({ key: 'city', label: `From ${current.departureCity}`, clear: { departureCity: '' } });
  if (current.destination) chips.push({ key: 'dest', label: `To ${destName ?? current.destination}`, clear: { destination: '' } });
  if (current.from || current.to) chips.push({ key: 'dates', label: `${current.from ? shortDate(current.from) : 'Any'} → ${current.to ? shortDate(current.to) : 'Any'}`, clear: { from: '', to: '' } });
  if (transport && current.fareClass) chips.push({ key: 'class', label: className ?? current.fareClass, clear: { fareClass: '' } });
  if (current.minPrice || current.maxPrice) chips.push({ key: 'price', label: `₹${current.minPrice || 0} – ${current.maxPrice ? `₹${current.maxPrice}` : 'Any'}`, clear: { minPrice: '', maxPrice: '' } });

  const divider = 'lg:border-l lg:border-slate-200';

  return (
    <div className="container-page py-8">
      <PageHeader title={copy[type].title} subtitle={copy[type].subtitle} doodle={type} />

      {/* Compact search bar: applies instantly */}
      <div role="search" aria-label={`Filter ${typePlural[type].toLowerCase()}`} className="card grid grid-cols-2 gap-1 p-1.5 shadow-md shadow-navy-900/5 sm:grid-cols-3 lg:flex lg:items-center">
        {transport && (
          <Segment icon="pin" label="From" htmlFor="f-city" className="lg:flex-1">
            <select id="f-city" className={bare} value={current.departureCity} onChange={(e) => update({ departureCity: e.target.value })}>
              <option value="">Any city</option>
              {cityData?.cities.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Segment>
        )}
        <Segment icon={transport ? 'arrow-right' : 'pin'} label={transport ? 'To' : 'Destination'} htmlFor="f-dest" className={`lg:flex-1 ${transport ? divider : ''}`}>
          <select id="f-dest" className={bare} value={current.destination} onChange={(e) => update({ destination: e.target.value })}>
            <option value="">All destinations</option>
            {destData?.destinations.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}
          </select>
        </Segment>
        <Segment icon="calendar" label="Dates" htmlFor="f-from" className={`col-span-2 sm:col-span-1 lg:flex-[1.4] ${divider}`}>
          <div className="flex items-center gap-1">
            <input id="f-from" aria-label="From date" type="date" className={`${bare} text-xs`} value={current.from} onChange={(e) => update({ from: e.target.value })} />
            <span className="text-slate-300">–</span>
            <input id="f-to" aria-label="To date" type="date" min={current.from || undefined} className={`${bare} text-xs`} value={current.to} onChange={(e) => update({ to: e.target.value })} />
          </div>
        </Segment>
        {transport && (
          <Segment icon={type} label="Class" htmlFor="f-class" className={`lg:flex-1 ${divider}`}>
            <select id="f-class" className={bare} value={current.fareClass} onChange={(e) => update({ fareClass: e.target.value })}>
              <option value="">Any class</option>
              {CLASS_CATALOG[type].map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
            </select>
          </Segment>
        )}
        <div className={`lg:flex-1 ${divider}`}>
          <PriceFilter min={current.minPrice} max={current.maxPrice} unit={transport ? 'seat' : 'person'} onApply={(minPrice, maxPrice) => update({ minPrice, maxPrice })} />
        </div>
      </div>

      {/* Result count + active filters as removable chips */}
      <div className="mt-4 mb-4 flex flex-wrap items-center gap-2" aria-live="polite">
        <span className="text-sm font-semibold text-navy-900">
          {loading ? 'Searching…' : `${data?.offerings.length ?? 0} result${data?.offerings.length === 1 ? '' : 's'}`}
        </span>
        {chips.map((c) => (
          <button key={c.key} onClick={() => update(c.clear)} className="inline-flex items-center gap-1 rounded-full bg-teal-50 py-1 pr-2 pl-3 text-xs font-semibold text-teal-800 ring-1 ring-teal-200 transition hover:bg-teal-100" aria-label={`Remove filter ${c.label}`}>
            {c.label}
            <Icon name="x" className="h-3 w-3" />
          </button>
        ))}
        {chips.length > 1 && (
          <button onClick={clear} className="text-xs font-semibold text-slate-500 underline-offset-2 hover:text-red-600 hover:underline">Clear all</button>
        )}
      </div>

      <section>
        {loading && !data ? (
          <SkeletonGrid />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data?.offerings.length ? (
          <EmptyState
            title={`No ${typePlural[type].toLowerCase()} match your filters`}
            message="Try different dates, a wider price range or another destination."
            action={<button className="btn-primary" onClick={clear}><Icon name="refresh" /> Clear filters</button>}
          />
        ) : (
          <div className={`grid gap-5 sm:grid-cols-2 lg:grid-cols-3 ${loading ? 'opacity-60 transition-opacity' : ''}`}>
            {data.offerings.map((o) => <OfferingCard key={o.id} offering={o} />)}
          </div>
        )}
      </section>
    </div>
  );
}
