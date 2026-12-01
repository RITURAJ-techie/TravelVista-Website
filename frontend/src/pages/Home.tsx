import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Birds, Cloud, Compass, HotAirBalloon, Mountains, PalmTree, PaperPlane, RouteLine, Suitcase, TrainDoodle } from '../components/Doodles';
import { Icon } from '../components/Icon';
import { OfferingCard } from '../components/OfferingCard';
import { EmptyState, ErrorState, SkeletonGrid, SmartImage } from '../components/ui';
import { TravelScene } from '../components/TravelScene';
import { useApi } from '../hooks/useApi';
import { isTransport, OFFERING_TYPES, typePath, typePlural } from '../lib/format';
import type { Destination, Offering, OfferingType } from '../lib/types';

const HERO_IMAGE = 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=1800&q=70';

function SearchPanel({ destinations }: { destinations: Destination[] }) {
  const [tab, setTab] = useState<OfferingType>('flight');
  const [destination, setDestination] = useState('');
  const [departureCity, setDepartureCity] = useState('');
  const [from, setFrom] = useState('');
  const transport = isTransport(tab);
  const { data: cityData } = useApi<{ cities: string[] }>(transport ? '/departure-cities' : null, { mode: tab });
  const navigate = useNavigate();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = new URLSearchParams();
    if (destination) q.set('destination', destination);
    if (from) q.set('from', from);
    if (transport && departureCity) q.set('departureCity', departureCity);
    navigate(`${typePath[tab]}?${q}`);
  };

  return (
    <div className="card overflow-hidden text-left shadow-xl">
      <div role="tablist" aria-label="What do you want to book?" className="grid grid-cols-4 gap-1 border-b border-slate-200 bg-slate-50 p-1.5">
        {OFFERING_TYPES.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => { setTab(t); setDepartureCity(''); }}
            className={`flex flex-col items-center justify-center gap-1 rounded-xl px-2 py-2.5 text-xs font-semibold transition-all duration-200 sm:flex-row sm:gap-2 sm:text-sm ${tab === t ? 'bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-lg shadow-teal-600/30' : 'text-slate-600 hover:bg-white hover:text-navy-900 hover:shadow-sm'}`}
          >
            <Icon name={t} className="h-5 w-5" /> {typePlural[t]}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
        {transport && (
          <div>
            <label className="label" htmlFor="h-from-city">From</label>
            <select id="h-from-city" className="input" value={departureCity} onChange={(e) => setDepartureCity(e.target.value)}>
              <option value="">Any city</option>
              {cityData?.cities.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
        )}
        <div className={transport ? '' : 'lg:col-span-2'}>
          <label className="label" htmlFor="h-dest">{transport ? 'To' : 'Destination'}</label>
          <select id="h-dest" className="input" value={destination} onChange={(e) => setDestination(e.target.value)}>
            <option value="">All destinations</option>
            {destinations.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="h-date">{transport ? 'Travelling from date' : 'Starting from'}</label>
          <input id="h-date" type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <button className="btn-primary h-[38px]" type="submit"><Icon name="search" /> Search {typePlural[tab].toLowerCase()}</button>
      </form>
    </div>
  );
}

function OfferingTabs() {
  const [tab, setTab] = useState<OfferingType>('tour');
  const { data, error, loading, reload } = useApi<{ offerings: Offering[] }>('/offerings', { type: tab, limit: 6 });
  const link = typePath[tab];
  return (
    <section className="container-page mt-16">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-navy-900">Upcoming departures</h2>
          <p className="text-slate-600">Live prices and availability, straight from our database.</p>
        </div>
        <div role="tablist" className="seg overflow-x-auto">
          {OFFERING_TYPES.map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className="seg-btn">
              <Icon name={t} className="h-4 w-4" /> {typePlural[t]}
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
        <Link to={link} className="btn-navy">See all {typePlural[tab].toLowerCase()} <Icon name="arrow-right" /></Link>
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
        {/* Background photo; if it cannot load, the navy background is shown instead */}
        <img src={HERO_IMAGE} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-40" onError={(e) => (e.currentTarget.style.display = 'none')} />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-navy-950/60 via-navy-900/40 to-navy-900" />
        {/* Doodles in the empty space either side of the headline */}
        <div className="pointer-events-none absolute inset-0 -z-0 hidden text-white/25 md:block" aria-hidden>
          <PaperPlane className="animate-float absolute top-10 left-[4%] w-52 lg:w-64" />
          <Cloud className="animate-float-slow absolute top-40 left-[14%] w-24 text-white/15" />
          <Mountains className="absolute bottom-6 left-[2%] w-56 text-teal-300/25 lg:w-72" />
          <HotAirBalloon className="animate-float absolute top-12 right-[7%] w-20 text-teal-300/40 lg:w-24" />
          <Birds className="animate-float-slow absolute top-44 right-[18%] w-20" />
          <Cloud className="animate-float-slow absolute top-6 right-[24%] w-28 text-white/15" />
          <PalmTree className="absolute right-[3%] bottom-4 w-24 text-teal-300/25 lg:w-28" />
        </div>
        <div className="relative container-page py-16 text-center sm:py-24">
          <p className="text-sm font-semibold tracking-widest text-teal-300 uppercase">Discover India</p>
          <h1 className="mx-auto mt-3 max-w-3xl text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
            Beaches, palaces and mountains — <span className="text-teal-300">one trip away.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-200">
            Compare flights, trains, buses and guided tour packages. See real-time availability and book in seconds.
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
          <Link to="/destinations" className="btn-outline btn-sm">All destinations <Icon name="arrow-right" className="h-3.5 w-3.5" /></Link>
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
                  <SmartImage src={d.imageUrl} alt={d.name} className="h-full w-full transition duration-500 group-hover:scale-105" fallback={<TravelScene slug={d.slug} mode="tour" label={d.name} className="h-full w-full transition duration-500 group-hover:scale-105" />} />
                  <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-900/20 to-transparent" />
                  <div className="absolute right-0 bottom-0 left-0 p-4 text-white">
                    <p className="text-xs tracking-wide text-teal-200 uppercase">{d.state}</p>
                    <p className="text-xl font-bold">{d.name}</p>
                    <p className="mt-1 text-xs text-slate-200">
                      {d.counts?.flight ?? 0} flights · {d.counts?.train ?? 0} trains · {d.counts?.bus ?? 0} buses · {d.counts?.tour ?? 0} tours
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Dashed "route on a map" doodle as a divider */}
      <div className="container-page mt-12 hidden text-teal-600/30 sm:block" aria-hidden>
        <RouteLine className="mx-auto w-full max-w-4xl" />
      </div>

      <OfferingTabs />

      <section className="container-page mt-16">
        <div className="relative grid gap-4 overflow-hidden rounded-2xl bg-navy-900 p-8 text-white sm:grid-cols-3">
          <div className="pointer-events-none absolute inset-0 hidden text-white/10 md:block" aria-hidden>
            <TrainDoodle className="absolute -bottom-2 left-1/3 w-64" />
            <Compass className="animate-float-slow absolute -top-6 right-6 w-24" />
            <Suitcase className="absolute -bottom-4 -left-2 w-20 -rotate-12" />
          </div>
          {[
            ['Live availability', 'Flight, train and bus seats and tour spots update the moment someone books.'],
            ['Transparent pricing', 'Prices in INR with a clear GST breakdown before you pay.'],
            ['Flexible bookings', 'Change quantity or cancel upcoming trips with instant refunds.'],
          ].map(([t, d]) => (
            <div key={t} className="relative">
              <p className="font-semibold text-teal-300">{t}</p>
              <p className="mt-1 text-sm text-slate-300">{d}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
