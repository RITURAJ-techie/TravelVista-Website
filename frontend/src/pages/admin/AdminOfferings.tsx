import { useState, type FormEvent } from 'react';
import { Alert, EmptyState, ErrorState, PageHeader, Spinner } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { api, errorMessage } from '../../lib/api';
import { formatDateTime, formatINR, fromIstInput, typeLabel } from '../../lib/format';
import type { Offering, OfferingType } from '../../lib/types';
import { ActiveBadge, Table } from './AdminForm';
import { Icon } from '../../components/Icon';

type CatalogItem = { id: number; destinationName: string; isActive: boolean; mode?: string; operator?: string; serviceNumber?: string; serviceName?: string | null; departureCity?: string; arrivalCity?: string; title?: string };
const itemLabel = (i: CatalogItem) => i.serviceNumber ? `${i.serviceName ?? i.operator} ${i.serviceNumber} (${i.departureCity} → ${i.arrivalCity})` : `${i.title} — ${i.destinationName}`;

function CreateOffering({ onDone }: { onDone: (msg?: string) => void }) {
  const [type, setType] = useState<OfferingType>('tour');
  const parents = useApi<{ items: CatalogItem[] }>(type === 'tour' ? '/admin/tours' : '/admin/routes');
  const [form, setForm] = useState({ parentId: '', startAt: '', endAt: '', price: '', capacity: '' });
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await api('/admin/offerings', {
        method: 'POST',
        body: {
          type,
          parentId: Number(form.parentId),
          startAt: fromIstInput(form.startAt),
          endAt: fromIstInput(form.endAt),
          pricePaise: Math.round(Number(form.price) * 100),
          capacity: Number(form.capacity),
        },
      });
      onDone('Offering created.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const labels = {
    flight: ['Departure (IST)', 'Arrival (IST)', 'Price per seat (₹)', 'Seats'],
    train: ['Departure (IST)', 'Arrival (IST)', 'Price per seat / berth (₹)', 'Seats / berths'],
    bus: ['Departure (IST)', 'Arrival (IST)', 'Price per seat (₹)', 'Seats'],
    tour: ['Tour starts (IST)', 'Tour ends (IST)', 'Price per person (₹)', 'Spots'],
  }[type];

  return (
    <form onSubmit={submit} className="card mb-6 space-y-4 p-5">
      <p className="font-semibold text-navy-900">New dated offering</p>
      {error && <Alert kind="error">{error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="label" htmlFor="o-type">Type</label>
          <select id="o-type" className="input" value={type} onChange={(e) => { setType(e.target.value as OfferingType); setForm((f) => ({ ...f, parentId: '' })); }}>
            <option value="flight">Flight departure</option>
            <option value="train">Train departure</option>
            <option value="bus">Bus departure</option>
            <option value="tour">Tour departure</option>
          </select>
        </div>
        <div className="lg:col-span-2">
          <label className="label" htmlFor="o-parent">{typeLabel[type]}</label>
          <select id="o-parent" className="input" required value={form.parentId} onChange={set('parentId')}>
            <option value="">{parents.loading ? 'Loading…' : 'Select…'}</option>
            {parents.data?.items.filter((i) => i.isActive && (type === 'tour' || i.mode === type)).map((i) => <option key={i.id} value={i.id}>{itemLabel(i)}</option>)}
          </select>
        </div>
        <div><label className="label" htmlFor="o-start">{labels[0]}</label><input id="o-start" type="datetime-local" className="input" required value={form.startAt} onChange={set('startAt')} /></div>
        <div><label className="label" htmlFor="o-end">{labels[1]}</label><input id="o-end" type="datetime-local" className="input" required value={form.endAt} onChange={set('endAt')} /></div>
        <div><label className="label" htmlFor="o-price">{labels[2]}</label><input id="o-price" type="number" min={1} step="0.01" className="input" required value={form.price} onChange={set('price')} /></div>
        <div><label className="label" htmlFor="o-cap">{labels[3]}</label><input id="o-cap" type="number" min={1} className="input" required value={form.capacity} onChange={set('capacity')} /></div>
      </div>
      <div className="flex gap-2">
        <button className="btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Create offering'}</button>
        <button type="button" className="btn-outline" onClick={() => onDone()}>Cancel</button>
      </div>
    </form>
  );
}

function EditRow({ o, onDone }: { o: Offering; onDone: (msg?: string, isError?: boolean) => void }) {
  const [price, setPrice] = useState(String(o.pricePaise / 100));
  const [capacity, setCapacity] = useState(String(o.capacity));
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await api(`/admin/offerings/${o.id}`, { method: 'PATCH', body: { pricePaise: Math.round(Number(price) * 100), capacity: Number(capacity) } });
      onDone(`Offering #${o.id} updated.`);
    } catch (e) {
      onDone(errorMessage(e), true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div><label className="text-xs text-slate-500" htmlFor={`p-${o.id}`}>Price ₹</label><input id={`p-${o.id}`} type="number" min={1} step="0.01" className="input w-28 py-1" value={price} onChange={(e) => setPrice(e.target.value)} /></div>
      <div><label className="text-xs text-slate-500" htmlFor={`c-${o.id}`}>Capacity (≥ {o.bookedCount})</label><input id={`c-${o.id}`} type="number" min={0} className="input w-24 py-1" value={capacity} onChange={(e) => setCapacity(e.target.value)} /></div>
      <button className="btn-primary btn-sm" onClick={save} disabled={busy}><Icon name="check" className="h-3.5 w-3.5" /> Save</button>
      <button className="btn-outline btn-sm" onClick={() => onDone()}>Cancel</button>
    </div>
  );
}

export default function AdminOfferings() {
  const [type, setType] = useState<OfferingType | ''>('');
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const { data, error, loading, reload } = useApi<{ offerings: Offering[] }>('/admin/offerings', { type: type || undefined, status });
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<number>();
  const [flash, setFlash] = useState<{ kind: 'success' | 'error'; text: string }>();

  const done = (msg?: string, isError = false) => {
    setCreating(false);
    if (!isError) setEditingId(undefined);
    if (msg) setFlash({ kind: isError ? 'error' : 'success', text: msg });
    reload();
  };
  const toggle = async (o: Offering) => {
    try {
      await api(`/admin/offerings/${o.id}`, { method: 'PATCH', body: { isActive: !o.isActive } });
      done(`Offering #${o.id} ${o.isActive ? 'deactivated — hidden from customers; existing bookings are kept' : 'reactivated'}.`);
    } catch (e) {
      done(errorMessage(e), true);
    }
  };

  return (
    <>
      <PageHeader title="Offerings & availability" subtitle="Dated flight, train, bus and tour departures. Prices and capacity live here.">
        {!creating && <button className="btn-primary" onClick={() => setCreating(true)}><Icon name="plus" /> New offering</button>}
      </PageHeader>
      {creating && <CreateOffering onDone={done} />}
      {flash && <div className="mb-4"><Alert kind={flash.kind}>{flash.text}</Alert></div>}
      <div className="mb-4 flex flex-wrap gap-3">
        <select className="input w-auto" value={type} onChange={(e) => setType(e.target.value as OfferingType | '')} aria-label="Type">
          <option value="">All types</option><option value="flight">Flights</option><option value="train">Trains</option><option value="bus">Buses</option><option value="tour">Tours</option>
        </select>
        <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Status">
          <option value="all">Active & inactive</option><option value="active">Active only</option><option value="inactive">Inactive only</option>
        </select>
      </div>
      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.offerings.length ? <EmptyState title="No offerings match" /> : (
        <Table head={['#', 'Offering', 'Dates (IST)', 'Price', 'Booked / capacity', 'Status', 'Actions']}>
          {data.offerings.map((o) => (
            <tr key={o.id} className={o.hasEnded ? 'bg-slate-50/60 text-slate-500' : ''}>
              <td className="px-4 py-3 text-xs text-slate-400">{o.id}</td>
              <td className="px-4 py-3"><p className="font-medium">{o.title}</p><p className="text-xs text-slate-500">{typeLabel[o.type]} · {o.subtitle}</p></td>
              <td className="px-4 py-3 text-xs">{formatDateTime(o.startAt)}<br />→ {formatDateTime(o.endAt)}</td>
              {editingId === o.id ? (
                <td className="px-4 py-3" colSpan={2}><EditRow o={o} onDone={done} /></td>
              ) : (
                <>
                  <td className="px-4 py-3 font-semibold">{formatINR(o.pricePaise)}</td>
                  <td className="px-4 py-3">
                    {o.bookedCount} / {o.capacity}
                    <p className={`text-xs ${o.remaining === 0 ? 'font-semibold text-red-600' : 'text-slate-500'}`}>{o.remaining === 0 ? 'Sold out' : `${o.remaining} left`}</p>
                  </td>
                </>
              )}
              <td className="px-4 py-3"><ActiveBadge active={o.isActive} />{o.hasEnded && <p className="mt-1 text-xs">Past</p>}</td>
              <td className="px-4 py-3 whitespace-nowrap">
                <div className="flex gap-2">
                  {editingId !== o.id && <button className="btn-outline btn-sm" onClick={() => { setEditingId(o.id); setFlash(undefined); }}><Icon name="edit" className="h-3.5 w-3.5" /> Edit</button>}
                  <button className={o.isActive ? 'btn-danger btn-sm' : 'btn-primary btn-sm'} onClick={() => toggle(o)}>{o.isActive ? 'Deactivate' : 'Activate'}</button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
