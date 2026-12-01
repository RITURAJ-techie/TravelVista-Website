import { useState } from 'react';
import { Alert, EmptyState, ErrorState, PageHeader, Spinner } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { api } from '../../lib/api';
import { formatDuration } from '../../lib/format';
import type { Destination, Flight, Hotel, TourPackage } from '../../lib/types';
import { ActiveBadge, AdminForm, Table, type Field, type FormValues } from './AdminForm';

type Kind = 'flights' | 'hotels' | 'tours';
type Item = (Flight | Hotel | TourPackage) & { destinationName: string };

const config: Record<Kind, { label: string; fields: Field[]; blank: FormValues; numeric: string[]; describe: (i: Item) => [string, string] }> = {
  flights: {
    label: 'Flight route',
    fields: [
      { name: 'airline', label: 'Airline', required: true },
      { name: 'flightNumber', label: 'Flight number', required: true },
      { name: 'departureCity', label: 'Departure city', required: true },
      { name: 'arrivalCity', label: 'Arrival city', required: true },
      { name: 'durationMinutes', label: 'Duration (minutes)', type: 'number', required: true },
    ],
    blank: { airline: '', flightNumber: '', departureCity: '', arrivalCity: '', durationMinutes: 90 },
    numeric: ['durationMinutes'],
    describe: (i) => { const f = i as Flight; return [`${f.airline} ${f.flightNumber}`, `${f.departureCity} → ${f.arrivalCity} · ${formatDuration(f.durationMinutes)}`]; },
  },
  hotels: {
    label: 'Hotel',
    fields: [
      { name: 'name', label: 'Hotel name', required: true },
      { name: 'starRating', label: 'Star rating (1-5)', type: 'number', required: true },
      { name: 'address', label: 'Address', required: true, full: true },
      { name: 'amenities', label: 'Amenities', full: true, help: 'Comma separated' },
      { name: 'imageUrl', label: 'Image URL', type: 'url', required: true, full: true },
      { name: 'description', label: 'Description', type: 'textarea' },
    ],
    blank: { name: '', starRating: 3, address: '', amenities: '', imageUrl: '', description: '' },
    numeric: ['starRating'],
    describe: (i) => { const h = i as Hotel; return [h.name, `${h.starRating}★ · ${h.address}`]; },
  },
  tours: {
    label: 'Tour package',
    fields: [
      { name: 'title', label: 'Title', required: true, full: true },
      { name: 'durationDays', label: 'Duration (days)', type: 'number', required: true },
      { name: 'imageUrl', label: 'Image URL', type: 'url', required: true },
      { name: 'inclusions', label: 'Inclusions', full: true },
      { name: 'description', label: 'Description', type: 'textarea', required: true },
    ],
    blank: { title: '', durationDays: 3, imageUrl: '', inclusions: '', description: '' },
    numeric: ['durationDays'],
    describe: (i) => { const t = i as TourPackage; return [t.title, `${t.durationDays} days`]; },
  },
};

export default function AdminCatalog() {
  const [kind, setKind] = useState<Kind>('flights');
  const { data, error, loading, reload } = useApi<{ items: Item[] }>(`/admin/${kind}`);
  const dests = useApi<{ destinations: Destination[] }>('/admin/destinations');
  const [editing, setEditing] = useState<Item | 'new' | null>(null);
  const [flash, setFlash] = useState<string>();
  const c = config[kind];

  const fields: Field[] = [
    { name: 'destinationId', label: kind === 'flights' ? 'Arrival destination' : 'Destination', type: 'select', required: true, options: dests.data?.destinations.map((d) => ({ value: d.id, label: d.name })) ?? [] },
    ...c.fields,
    { name: 'isActive', label: 'Active (deactivating hides all its offerings from customers)', type: 'checkbox', full: true },
  ];

  const save = async (v: FormValues) => {
    const body: Record<string, unknown> = { ...v, destinationId: Number(v.destinationId) };
    for (const n of c.numeric) body[n] = Number(v[n]);
    if (editing === 'new') await api(`/admin/${kind}`, { method: 'POST', body });
    else if (editing) await api(`/admin/${kind}/${editing.id}`, { method: 'PATCH', body });
    setFlash(`${c.label} saved.`);
    setEditing(null);
    reload();
  };

  const initialFor = (item: Item): FormValues => {
    const out: FormValues = { destinationId: item.destinationId, isActive: item.isActive };
    for (const f of c.fields) out[f.name] = (item as unknown as Record<string, string | number>)[f.name] ?? '';
    return out;
  };

  return (
    <>
      <PageHeader title="Flights, hotels & tours" subtitle="The catalog. Dated, bookable items are managed under Offerings.">
        {!editing && <button className="btn-primary" onClick={() => { setEditing('new'); setFlash(undefined); }}>+ New {c.label.toLowerCase()}</button>}
      </PageHeader>
      <div className="mb-4 inline-flex rounded-lg bg-slate-100 p-1">
        {(Object.keys(config) as Kind[]).map((k) => (
          <button key={k} onClick={() => { setKind(k); setEditing(null); setFlash(undefined); }} className={`rounded-md px-4 py-1.5 text-sm font-semibold capitalize ${kind === k ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-600'}`}>{k}</button>
        ))}
      </div>
      {flash && <div className="mb-4"><Alert kind="success">{flash}</Alert></div>}
      {editing && (
        <div className="mb-6">
          <AdminForm key={`${kind}-${editing === 'new' ? 'new' : editing.id}`} fields={fields} initial={editing === 'new' ? { ...c.blank, destinationId: '', isActive: true } : initialFor(editing)}
            submitLabel={editing === 'new' ? `Create ${c.label.toLowerCase()}` : 'Save changes'} onSubmit={save} onCancel={() => setEditing(null)} />
        </div>
      )}
      {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.items.length ? <EmptyState title={`No ${kind} yet`} /> : (
        <Table head={['Name', 'Destination', 'Status', '']}>
          {data.items.map((i) => {
            const [title, sub] = c.describe(i);
            return (
              <tr key={i.id}>
                <td className="px-4 py-3"><p className="font-medium">{title}</p><p className="text-xs text-slate-500">{sub}</p></td>
                <td className="px-4 py-3">{i.destinationName}</td>
                <td className="px-4 py-3"><ActiveBadge active={i.isActive} /></td>
                <td className="px-4 py-3 text-right"><button className="font-semibold text-teal-700 hover:underline" onClick={() => { setEditing(i); setFlash(undefined); }}>Edit</button></td>
              </tr>
            );
          })}
        </Table>
      )}
    </>
  );
}
