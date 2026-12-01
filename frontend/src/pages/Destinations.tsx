import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, PageHeader, SkeletonGrid, SmartImage } from '../components/ui';
import { TravelScene } from '../components/TravelScene';
import { useApi } from '../hooks/useApi';
import { assetUrl } from '../lib/api';
import type { Destination } from '../lib/types';

export default function Destinations() {
  const { data, error, loading, reload } = useApi<{ destinations: Destination[] }>('/destinations');
  return (
    <div className="container-page py-8">
      <PageHeader title="Destinations" subtitle="Where will you go next?" doodle="destinations" />
      {loading ? (
        <SkeletonGrid />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data?.destinations.length ? (
        <EmptyState title="No destinations yet" />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.destinations.map((d) => (
            <Link key={d.id} to={`/destinations/${d.slug}`} className="card group overflow-hidden transition hover:shadow-md">
              <SmartImage src={assetUrl(d.imageUrl)} alt={d.name} className="h-48 w-full" fallback={<TravelScene slug={d.slug} mode="tour" label={d.name} className="h-48 w-full" />} />
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-navy-900 group-hover:text-teal-700">{d.name}</h2>
                  {d.featured && <span className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-700">Featured</span>}
                </div>
                <p className="text-sm text-slate-500">{d.state}, {d.country}</p>
                <p className="mt-2 line-clamp-2 text-sm text-slate-700">{d.description}</p>
                <p className="mt-3 text-xs font-medium text-slate-500">
                  {d.counts?.flight ?? 0} flights · {d.counts?.train ?? 0} trains · {d.counts?.bus ?? 0} buses · {d.counts?.tour ?? 0} tour departures
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
