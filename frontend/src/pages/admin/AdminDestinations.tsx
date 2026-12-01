import { useState } from 'react';
import { Alert, EmptyState, ErrorState, PageHeader, Spinner } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { useApi } from '../../hooks/useApi';
import { api } from '../../lib/api';
import type { Destination } from '../../lib/types';
import { ActiveBadge, AdminForm, Table, type Field, type FormValues } from './AdminForm';

const fields: Field[] = [
  { name: 'name', label: 'Name', required: true },
  { name: 'slug', label: 'URL slug', required: true, help: 'lowercase-with-dashes, e.g. goa' },
  { name: 'state', label: 'State', required: true },
  { name: 'country', label: 'Country', required: true },
  { name: 'imageUrl', label: 'Image URL', type: 'url', required: true, full: true },
  { name: 'description', label: 'Description', type: 'textarea', required: true },
  { name: 'featured', label: 'Featured on homepage', type: 'checkbox' },
  { name: 'isActive', label: 'Active (visible to customers)', type: 'checkbox' },
];
const blank: FormValues = { name: '', slug: '', state: '', country: 'India', imageUrl: '', description: '', featured: false, isActive: true };

export default function AdminDestinations() {
  const { data, error, loading, reload } = useApi<{ destinations: Destination[] }>('/admin/destinations');
  const [editing, setEditing] = useState<Destination | 'new' | null>(null);
  const [flash, setFlash] = useState<string>();

  const save = async (v: FormValues) => {
    if (editing === 'new') await api('/admin/destinations', { method: 'POST', body: v });
    else if (editing) await api(`/admin/destinations/${editing.id}`, { method: 'PATCH', body: v });
    setFlash(`Destination “${v.name}” saved.`);
    setEditing(null);
    reload();
  };

  return (
    <>
      <PageHeader title="Destinations" subtitle="Deactivate instead of deleting so existing bookings keep their history.">
        {!editing && <button className="btn-primary" onClick={() => { setEditing('new'); setFlash(undefined); }}><Icon name="plus" /> New destination</button>}
      </PageHeader>
      {flash && <div className="mb-4"><Alert kind="success">{flash}</Alert></div>}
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
      {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.destinations.length ? <EmptyState title="No destinations" /> : (
        <Table head={['Name', 'State', 'Featured', 'Status', '']}>
          {data.destinations.map((d) => (
            <tr key={d.id}>
              <td className="px-4 py-3 font-medium">{d.name} <span className="text-xs text-slate-400">/{d.slug}</span></td>
              <td className="px-4 py-3">{d.state}</td>
              <td className="px-4 py-3">{d.featured ? '★ Yes' : '—'}</td>
              <td className="px-4 py-3"><ActiveBadge active={d.isActive} /></td>
              <td className="px-4 py-3 text-right"><button className="btn-outline btn-sm" onClick={() => { setEditing(d); setFlash(undefined); }}><Icon name="edit" className="h-3.5 w-3.5" /> Edit</button></td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
