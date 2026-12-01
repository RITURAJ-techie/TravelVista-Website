import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { OfferingCard } from '../components/OfferingCard';
import { BackLink, EmptyState, ErrorState, SkeletonGrid, SmartImage, Spinner } from '../components/ui';
import { TravelScene } from '../components/TravelScene';
import { useApi } from '../hooks/useApi';
import { assetUrl } from '../lib/api';
import { OFFERING_TYPES, typePlural } from '../lib/format';
import { Icon } from '../components/Icon';
import type { Destination, Offering, OfferingType } from '../lib/types';

export default function DestinationDetail() {
  const { slug } = useParams();
  const { data, error, loading, reload } = useApi<{ destination: Destination; offerings: Offering[] }>(`/destinations/${slug}`);
  const [tab, setTab] = useState<OfferingType | 'all'>('all');
  if (loading) return <Spinner />;
  if (error || !data) return <div className="container-page py-10"><ErrorState message={error ?? 'Not found'} onRetry={reload} /></div>;
  const { destination: d, offerings } = data;
  const shown = tab === 'all' ? offerings : offerings.filter((o) => o.type === tab);
  return (
    <>
      <div className="relative h-64 sm:h-80">
        <SmartImage src={assetUrl(d.imageUrl)} alt={d.name} className="h-full w-full" fallback={<TravelScene slug={d.slug} mode="tour" label={d.name} className="h-full w-full" />} />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 to-transparent" />
        <div className="container-page absolute right-0 bottom-0 left-0 pb-6 text-white">
          <p className="text-sm text-teal-200">{d.state}, {d.country}</p>
          <h1 className="text-4xl font-extrabold">{d.name}</h1>
        </div>
      </div>
      <div className="container-page py-8">
        <BackLink to="/destinations">All destinations</BackLink>
        <p className="max-w-3xl text-slate-700">{d.description}</p>
        <div className="mt-8 flex flex-wrap gap-2">
          {(['all', ...OFFERING_TYPES] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t} className="chip">
              {t !== 'all' && <Icon name={t} className="h-4 w-4" />}
              {t === 'all' ? 'Everything' : typePlural[t]} ({t === 'all' ? offerings.length : offerings.filter((o) => o.type === t).length})
            </button>
          ))}
        </div>
        <div className="mt-6">
          {loading ? <SkeletonGrid /> : shown.length === 0 ? (
            <EmptyState title="Nothing scheduled here yet" message="New departures are added regularly." />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{shown.map((o) => <OfferingCard key={o.id} offering={o} />)}</div>
          )}
        </div>
      </div>
    </>
  );
}
