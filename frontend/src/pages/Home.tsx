import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { OfferingCard } from '../components/OfferingCard';
import { EmptyState, ErrorState, SkeletonGrid, SmartImage } from '../components/ui';
import { useApi } from '../hooks/useApi';
import { typePlural } from '../lib/format';
import type { Destination, Offering, OfferingType } from '../lib/types';

const HERO_IMAGE = 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=1800&q=70';
const TABS: OfferingType[] = ['flight', 'hotel', 'tour'];
const tabIcon = { flight: '✈️', hotel: '🏨', tour: '🧭' };

function SearchPanel({ destinations }: { destinations: Destination[] }) {
  const [tab, setTab] = useState<OfferingType>('flight');
  const [destination, setDestination] = useState('');
  const [departureCity, setDepartureCity] = useState('');
  const [from, setFrom] = useState('');
  const { data: cityData } = useApi<{ cities: string[] }>('/departure-cities');
  const navigate = useNavigate();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = new URLSearchParams();
    if (destination) q.set('destination', destination);
    if (from) q.set('from', from);
    if (tab === 'flight' && departureCity) q.set('departureCity', departureCity);
    navigate(`/${tab === 'flight' ? 'flights' : tab === 'hotel' ? 'hotels' : 'tours'}?${q}`);
  };

  return (
    <div className="card overflow-hidden text-left shadow-xl">
      <div role="tablist" aria-label="What do you want to book?" className="flex border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`flex-1 px-4 py-3 text-sm font-semibold transition ${tab === t ? 'border-b-2 border-teal-600 bg-white text-teal-700' : 'bg-slate-50 text-slate-600 hover:text-navy-900'}`}
          >
            <span aria-hidden>{tabIcon[t]}</span> {typePlural[t]}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
        {tab === 'flight' && (
          <div>
            <label className="label" htmlFor="h-from-city">From</label>
            <select id="h-from-city" className="input" value={departureCity} onChange={(e) => setDepartureCity(e.target.value)}>
              <option value="">Any city</option>
              {cityData?.cities.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
        )}
        <div className={tab === 'flight' ? '' : 'lg:col-span-2'}>
          <label className="label" htmlFor="h-dest">{tab === 'flight' ? 'To' : 'Destination'}</label>
          <select id="h-dest" className="input" value={destination} onChange={(e) => setDestination(e.target.value)}>
            <option value="">All destinations</option>
            {destinations.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="h-date">{tab === 'hotel' ? 'Check-in from' : tab === 'flight' ? 'Departing from' : 'Starting from'}</label>
          <input id="h-date" type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <button className="btn-primary h-[38px]" type="submit">Search {typePlural[tab].toLowerCase()}</button>
      </form>
    </div>
  );
}

function OfferingTabs() {
  const [tab, setTab] = useState<OfferingType>('tour');
  const { data, error, loading, reload } = useApi<{ offerings: Offering[] }>('/offerings', { type: tab, limit: 6 });
  const link = tab === 'flight' ? '/flights' : tab === 'hotel' ? '/hotels' : '/tours';
  return (
    <section className="container-page mt-16">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-navy-900">Upcoming departures</h2>
          <p className="text-slate-600">Live prices and availability, straight from our database.</p>
        </div>
        <div role="tablist" className="inline-flex rounded-lg bg-slate-100 p-1">
          {TABS.map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`rounded-md px-4 py-1.5 text-sm font-semibold ${tab === t ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-600'}`}
            >
              {typePlural[t]}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-6">
        {loading ? (
          <SkeletonGrid count={3} />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data?.offerings.length ? (
          <EmptyState title={`No upcoming ${typePlural[tab].toLowerCase()}`} message="Check back soon — new departures are added regularly." />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.offerings.map((o) => <OfferingCard key={o.id} offering={o} />)}
          </div>
        )}
      </div>
      <div className="mt-6 text-center">
        <Link to={link} className="btn-outline">See all {typePlural[tab].toLowerCase()} →</Link>
      </div>
    </section>
  );
}

export default function Home() {
  const { data, error, loading, reload } = useApi<{ destinations: Destination[] }>('/destinations');
  const featured = data?.destinations.filter((d) => d.featured) ?? [];
  return (
    <>
      <section className="relative isolate overflow-hidden bg-navy-900">
        <SmartImage src={HERO_IMAGE} alt="" className="absolute inset-0 -z-10 h-full w-full opacity-40" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-navy-950/60 via-navy-900/40 to-navy-900" />
        <div className="container-page py-16 text-center sm:py-24">
          <p className="text-sm font-semibold tracking-widest text-teal-300 uppercase">Discover India</p>
          <h1 className="mx-auto mt-3 max-w-3xl text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
            Beaches, palaces and mountains — <span className="text-teal-300">one trip away.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-200">
            Compare flights, hotel stays and guided tours. See real-time availability and book in seconds.
          </p>
          <div className="mx-auto mt-10 max-w-5xl">
            <SearchPanel destinations={data?.destinations ?? []} />
          </div>
        </div>
      </section>

      <section className="container-page mt-14">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-bold text-navy-900">Featured destinations</h2>
            <p className="text-slate-600">Handpicked favourites for your next getaway.</p>
          </div>
          <Link to="/destinations" className="text-sm font-semibold text-teal-700 hover:underline">All destinations →</Link>
        </div>
        <div className="mt-6">
          {loading ? (
            <SkeletonGrid count={4} />
          ) : error ? (
            <ErrorState message={error} onRetry={reload} />
          ) : featured.length === 0 ? (
            <EmptyState title="No featured destinations yet" />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {featured.map((d) => (
                <Link key={d.id} to={`/destinations/${d.slug}`} className="group relative block h-72 overflow-hidden rounded-2xl shadow-sm">
                  <SmartImage src={d.imageUrl} alt={d.name} className="h-full w-full transition duration-500 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-900/20 to-transparent" />
                  <div className="absolute right-0 bottom-0 left-0 p-4 text-white">
                    <p className="text-xs tracking-wide text-teal-200 uppercase">{d.state}</p>
                    <p className="text-xl font-bold">{d.name}</p>
                    <p className="mt-1 text-xs text-slate-200">
                      {d.counts?.flight ?? 0} flights · {d.counts?.hotel ?? 0} stays · {d.counts?.tour ?? 0} tours
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <OfferingTabs />

      <section className="container-page mt-16">
        <div className="grid gap-4 rounded-2xl bg-navy-900 p-8 text-white sm:grid-cols-3">
          {[
            ['Live availability', 'Seats, rooms and tour spots update the moment someone books.'],
            ['Transparent pricing', 'Prices in INR with a clear GST breakdown before you pay.'],
            ['Flexible bookings', 'Change quantity or cancel upcoming trips with instant refunds.'],
          ].map(([t, d]) => (
            <div key={t}>
              <p className="font-semibold text-teal-300">{t}</p>
              <p className="mt-1 text-sm text-slate-300">{d}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
