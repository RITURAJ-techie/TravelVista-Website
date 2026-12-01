import { useState } from 'react';
import { Icon } from '../../components/Icon';
import { PhotoUpload } from '../../components/PhotoUpload';
import { TravelScene } from '../../components/TravelScene';
import { Alert, EmptyState, ErrorState, PageHeader, SmartImage, Spinner } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { api, assetUrl } from '../../lib/api';
import type { Destination } from '../../lib/types';
import { ActiveBadge, AdminForm, type Field, type FormValues } from './AdminForm';

const fields: Field[] = [
  { name: 'name', label: 'Name', required: true },
  { name: 'slug', label: 'URL slug', required: true, help: 'lowercase-with-dashes, e.g. goa' },
  { name: 'state', label: 'State', required: true },
  { name: 'country', label: 'Country', required: true },
  { name: 'imageUrl', label: 'Photo URL (optional)', full: true, help: 'Easier: save, then use “Upload photo” on the card. Empty = drawn landmark scene.' },
  { name: 'description', label: 'Description', type: 'textarea', required: true },
  { name: 'featured', label: 'Featured on homepage', type: 'checkbox' },
  { name: 'isActive', label: 'Active (visible to customers)', type: 'checkbox' },
];
const blank: FormValues = { name: '', slug: '', state: '', country: 'India', imageUrl: '', description: '', featured: false, isActive: true };

export default function AdminDestinations() {
  const { data, error, loading, reload } = useApi<{ destinations: Destination[] }>('/admin/destinations');
  const [editing, setEditing] = useState<Destination | 'new' | null>(null);
  const [flash, setFlash] = useState<{ kind: 'success' | 'error'; text: string }>();

  const save = async (v: FormValues) => {
    if (editing === 'new') await api('/admin/destinations', { method: 'POST', body: v });
    else if (editing) await api(`/admin/destinations/${editing.id}`, { method: 'PATCH', body: v });
    setFlash({ kind: 'success', text: `Destination “${v.name}” saved.` });
    setEditing(null);
    reload();
  };

  return (
    <>
      <PageHeader title="Destinations">
        {!editing && <button className="btn-primary" onClick={() => { setEditing('new'); setFlash(undefined); }}><Icon name="plus" /> New destination</button>}
      </PageHeader>
      {flash && <div className="mb-4"><Alert kind={flash.kind}>{flash.text}</Alert></div>}
      {editing && (
        <div className="mb-6">
          <AdminForm
            key={editing === 'new' ? 'new' : editing.id}
            fields={fields}
            initial={editing === 'new' ? blank : { name: editing.name, slug: editing.slug, state: editing.state, country: editing.country, imageUrl: editing.imageUrl, description: editing.description, featured: editing.featured, isActive: editing.isActive }}
            submitLabel={editing === 'new' ? 'Create destination' : 'Save changes'}
            onSubmit={save}
            onCancel={() => setEditing(null)}
          />
        </div>
      )}
      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.destinations.length ? <EmptyState title="No destinations" /> : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.destinations.map((d) => {
            const scene = <TravelScene slug={d.slug} mode="tour" label={d.name} className="h-full w-full" />;
            return (
              <li key={d.id} className="card overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg">
                <div className="relative h-36">
                  {d.imageUrl ? <SmartImage src={assetUrl(d.imageUrl)} alt={d.name} className="h-full w-full" fallback={scene} /> : scene}
                  <span className="absolute top-2 right-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                    {d.imageUrl ? 'Photo' : 'Drawn scene — upload a photo'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-navy-900">{d.name} {d.featured && <span className="text-amber-500">★</span>}</p>
                    <p className="text-xs text-slate-500">{d.state}</p>
                  </div>
                  <ActiveBadge active={d.isActive} />
                </div>
                <div className="flex gap-2 px-3 pb-3">
                  <PhotoUpload
                    path={`/admin/destinations/${d.id}/photo`}
                    onUploaded={(msg, ok) => {
                      setFlash({ kind: ok ? 'success' : 'error', text: ok ? `${d.name}: ${msg}` : msg });
                      reload();
                    }}
                  />
                  <button className="btn-ghost btn-sm" onClick={() => { setEditing(d); setFlash(undefined); }}><Icon name="edit" className="h-3.5 w-3.5" /> Edit</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
