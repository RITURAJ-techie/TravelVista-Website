import { useEffect, useState, type FormEvent } from 'react';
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

export default function Browse({ type }: { type: OfferingType }) {
  const [params, setParams] = useSearchParams();
  const current = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) ?? ''])) as Filters;
  const [draft, setDraft] = useState<Filters>(current);
  // Keep the form in sync when the URL changes (e.g. back button)
  useEffect(() => {
    setDraft(current);
  }, [params.toString()]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data: destData } = useApi<{ destinations: Destination[] }>('/destinations');
  const transport = isTransport(type);
  const { data: cityData } = useApi<{ cities: string[] }>(transport ? '/departure-cities' : null, { mode: type });
  const query: Record<string, string> = { type };
  for (const k of FILTER_KEYS) if (current[k] && ((k !== 'departureCity' && k !== 'fareClass') || transport)) query[k] = current[k];
  const { data, error, loading, reload } = useApi<{ offerings: Offering[] }>('/offerings', query);

  const apply = (e: FormEvent) => {
    e.preventDefault();
    if (draft.from && draft.to && draft.to < draft.from) return;
    const next = new URLSearchParams();
    for (const k of FILTER_KEYS) if (draft[k]) next.set(k, draft[k]);
    setParams(next);
  };
  const clear = () => setParams(new URLSearchParams());
  const set = (k: keyof Filters) => (e: { target: { value: string } }) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  const dateError = draft.from && draft.to && draft.to < draft.from;
  const priceError = draft.minPrice && draft.maxPrice && Number(draft.maxPrice) < Number(draft.minPrice);

  return (
    <div className="container-page py-8">
      <PageHeader title={copy[type].title} subtitle={copy[type].subtitle} />
      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <aside>
          <form onSubmit={apply} className="card space-y-4 p-4 lg:sticky lg:top-20" aria-label="Filters">
            <p className="font-semibold text-navy-900">Filter {typePlural[type].toLowerCase()}</p>
            {transport && (
              <div>
                <label className="label" htmlFor="f-city">Departure city</label>
                <select id="f-city" className="input" value={draft.departureCity} onChange={set('departureCity')}>
                  <option value="">Any city</option>
                  {cityData?.cities.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
            )}
            {transport && (
              <div>
                <label className="label" htmlFor="f-class">Class</label>
                <select id="f-class" className="input" value={draft.fareClass} onChange={set('fareClass')}>
                  <option value="">Any class</option>
                  {CLASS_CATALOG[type].map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="label" htmlFor="f-dest">Destination</label>
              <select id="f-dest" className="input" value={draft.destination} onChange={set('destination')}>
                <option value="">All destinations</option>
                {destData?.destinations.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label" htmlFor="f-from">From date</label>
                <input id="f-from" type="date" className="input" value={draft.from} onChange={set('from')} />
              </div>
              <div>
                <label className="label" htmlFor="f-to">To date</label>
                <input id="f-to" type="date" className="input" value={draft.to} onChange={set('to')} />
              </div>
            </div>
            {dateError && <p className="text-xs text-red-600">“To” date must be after “From” date.</p>}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label" htmlFor="f-min">Min ₹</label>
                <input id="f-min" type="number" min={0} inputMode="numeric" className="input" value={draft.minPrice} onChange={set('minPrice')} placeholder="0" />
              </div>
              <div>
                <label className="label" htmlFor="f-max">Max ₹</label>
                <input id="f-max" type="number" min={0} inputMode="numeric" className="input" value={draft.maxPrice} onChange={set('maxPrice')} placeholder="Any" />
              </div>
            </div>
            {priceError && <p className="text-xs text-red-600">Max price must be more than min price.</p>}
            <div className="flex gap-2">
              <button className="btn-primary flex-1" type="submit" disabled={!!dateError || !!priceError}><Icon name="search" /> Apply</button>
              <button className="btn-outline" type="button" onClick={clear}><Icon name="refresh" /> Clear</button>
            </div>
          </form>
        </aside>
        <section aria-live="polite">
          {loading ? (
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
            <>
              <p className="mb-3 text-sm text-slate-600">{data.offerings.length} result{data.offerings.length === 1 ? '' : 's'}</p>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {data.offerings.map((o) => <OfferingCard key={o.id} offering={o} />)}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
