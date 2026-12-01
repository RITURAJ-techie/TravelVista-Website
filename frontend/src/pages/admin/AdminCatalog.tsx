import { useState } from 'react';
import { Icon } from '../../components/Icon';
import { PhotoUpload } from '../../components/PhotoUpload';
import { Alert, EmptyState, ErrorState, PageHeader, Spinner } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { api } from '../../lib/api';
import { formatDuration, OFFERING_TYPES, typeLabel, typePlural } from '../../lib/format';
import type { Destination, OfferingType, TourPackage, TransportRoute } from '../../lib/types';
import { ActiveBadge, AdminForm, Table, type Field, type FormValues } from './AdminForm';

type Item = (TransportRoute | TourPackage) & { destinationName: string };

const routeFields = (mode: OfferingType): Field[] => [
  { name: 'operator', label: mode === 'flight' ? 'Airline' : 'Operator', required: true, help: mode === 'train' ? 'e.g. Indian Railways' : mode === 'bus' ? 'e.g. HRTC, KSRTC, Paulo Travels' : 'e.g. IndiGo' },
  { name: 'serviceNumber', label: mode === 'flight' ? 'Flight number' : mode === 'train' ? 'Train number' : 'Bus service number', required: true },
  { name: 'serviceName', label: mode === 'train' ? 'Train name' : 'Service name (optional)', help: mode === 'train' ? 'e.g. Gatimaan Express' : mode === 'bus' ? 'e.g. Himsuta Volvo' : 'Usually left empty for flights' },
  { name: 'serviceClass', label: mode === 'flight' ? 'Cabin' : mode === 'train' ? 'Class' : 'Coach type', help: mode === 'train' ? 'e.g. AC 3 Tier (3A)' : mode === 'bus' ? 'e.g. Volvo AC Sleeper' : 'e.g. Economy' },
  { name: 'departureCity', label: 'Departure city', required: true, help: 'Used by the “From” filter, e.g. Delhi' },
  { name: 'departurePoint', label: mode === 'train' ? 'From station' : mode === 'flight' ? 'From airport' : 'Boarding point', help: mode === 'train' ? 'e.g. New Delhi (NDLS)' : mode === 'flight' ? 'e.g. Delhi Airport (DEL)' : 'e.g. Delhi ISBT Kashmere Gate' },
  { name: 'arrivalCity', label: 'Arrival city / station', required: true },
  { name: 'durationMinutes', label: 'Journey time (minutes)', type: 'number', required: true },
];
const tourFields: Field[] = [
  { name: 'title', label: 'Title', required: true, full: true },
  { name: 'durationDays', label: 'Duration (days)', type: 'number', required: true },
  { name: 'imageUrl', label: 'Cover photo URL (optional)', help: 'Or use “Cover photo” in the list to upload one. Empty = destination photo.' },
  { name: 'inclusions', label: 'Inclusions', full: true },
  { name: 'instagramUrl', label: 'Instagram post or reel (optional)', type: 'url', full: true, help: 'A public post shown on the tour page with Instagram’s embed, e.g. https://www.instagram.com/p/DW6-ClwkllI/' },
  { name: 'description', label: 'Description', type: 'textarea', required: true },
];
const routeBlank: FormValues = { operator: '', serviceNumber: '', serviceName: '', serviceClass: '', departureCity: '', departurePoint: '', arrivalCity: '', durationMinutes: 120 };
const tourBlank: FormValues = { title: '', durationDays: 3, imageUrl: '', inclusions: '', instagramUrl: '', description: '' };

export default function AdminCatalog() {
  const [kind, setKind] = useState<OfferingType>('flight');
  const isTour = kind === 'tour';
  const { data, error, loading, reload } = useApi<{ items: Item[] }>(isTour ? '/admin/tours' : '/admin/routes');
  const dests = useApi<{ destinations: Destination[] }>('/admin/destinations');
  const [editing, setEditing] = useState<Item | 'new' | null>(null);
  const [flash, setFlash] = useState<string>();
  const label = isTour ? 'tour package' : `${kind} route`;
  const items = (data?.items ?? []).filter((i) => isTour || (i as TransportRoute).mode === kind);

  const fields: Field[] = [
    { name: 'destinationId', label: isTour ? 'Destination' : 'Arrival destination', type: 'select', required: true, options: dests.data?.destinations.map((d) => ({ value: d.id, label: d.name })) ?? [] },
    ...(isTour ? tourFields : routeFields(kind)),
    { name: 'isActive', label: 'Active (deactivating hides all its departures from customers)', type: 'checkbox', full: true },
  ];

  const save = async (v: FormValues) => {
    const body: Record<string, unknown> = { ...v, destinationId: Number(v.destinationId) };
    if (isTour) body.durationDays = Number(v.durationDays);
    else Object.assign(body, { mode: kind, durationMinutes: Number(v.durationMinutes) });
    const path = isTour ? '/admin/tours' : '/admin/routes';
    if (editing === 'new') await api(path, { method: 'POST', body });
    else if (editing) await api(`${path}/${editing.id}`, { method: 'PATCH', body });
    setFlash(`${label.charAt(0).toUpperCase() + label.slice(1)} saved.`);
    setEditing(null);
    reload();
  };

  const initialFor = (item: Item): FormValues => {
    const out: FormValues = { destinationId: item.destinationId, isActive: item.isActive };
    for (const f of isTour ? tourFields : routeFields(kind)) out[f.name] = (item as unknown as Record<string, string | number | null>)[f.name] ?? '';
    return out;
  };
  const describe = (i: Item): [string, string] => {
    if (isTour) { const t = i as TourPackage; return [t.title, `${t.durationDays} days`]; }
    const r = i as TransportRoute;
    return [`${r.serviceName ? `${r.serviceName} ` : `${r.operator} `}${r.serviceNumber}`, `${r.departureCity} → ${r.arrivalCity} · ${formatDuration(r.durationMinutes)}${r.serviceClass ? ` · ${r.serviceClass}` : ''}`];
  };

  return (
    <>
      <PageHeader title="Routes & tours">
        {!editing && <button className="btn-primary" onClick={() => { setEditing('new'); setFlash(undefined); }}><Icon name="plus" /> New {label}</button>}
      </PageHeader>
      <div role="tablist" className="seg mb-4 max-w-full overflow-x-auto">
        {OFFERING_TYPES.map((k) => (
          <button key={k} role="tab" aria-selected={kind === k} onClick={() => { setKind(k); setEditing(null); setFlash(undefined); }} className="seg-btn">
            <Icon name={k} /> {k === 'tour' ? 'Tour packages' : typePlural[k]}
          </button>
        ))}
      </div>
      {flash && <div className="mb-4"><Alert kind="success">{flash}</Alert></div>}
      {editing && (
        <div className="mb-6">
          <AdminForm key={`${kind}-${editing === 'new' ? 'new' : editing.id}`} fields={fields} initial={editing === 'new' ? { ...(isTour ? tourBlank : routeBlank), destinationId: '', isActive: true } : initialFor(editing)}
            submitLabel={editing === 'new' ? `Create ${label}` : 'Save changes'} onSubmit={save} onCancel={() => setEditing(null)} />
        </div>
      )}
      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : items.length === 0 ? <EmptyState title={`No ${isTour ? 'tour packages' : typePlural[kind].toLowerCase()} yet`} /> : (
        <Table head={[isTour ? 'Tour package' : typeLabel[kind], 'Destination', 'Status', '']}>
          {items.map((i) => {
            const [title, sub] = describe(i);
            return (
              <tr key={i.id}>
                <td className="px-4 py-3"><p className="font-medium">{title}</p><p className="text-xs text-slate-500">{sub}</p></td>
                <td className="px-4 py-3">{i.destinationName}</td>
                <td className="px-4 py-3"><ActiveBadge active={i.isActive} /></td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    {isTour && (
                      <PhotoUpload path={`/admin/tours/${i.id}/photo`} label="Cover photo" onUploaded={(msg, ok) => { setFlash(ok ? `${describe(i)[0]}: ${msg}` : msg); reload(); }} />
                    )}
                    <button className="btn-outline btn-sm" onClick={() => { setEditing(i); setFlash(undefined); }}><Icon name="edit" className="h-3.5 w-3.5" /> Edit</button>
                  </div>
                </td>
              </tr>
            );
          })}
        </Table>
      )}
    </>
  );
}
