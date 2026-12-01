import { useState, type FormEvent } from 'react';
import { Icon } from '../../components/Icon';
import { Alert, EmptyState, ErrorState, Spinner } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { api, errorMessage } from '../../lib/api';
import { CLASS_CATALOG } from '../../lib/fareClasses';
import { formatDateTime, formatINR, fromIstInput, OFFERING_TYPES, typeLabel, typePlural } from '../../lib/format';
import type { FareClass, Offering, OfferingType } from '../../lib/types';
import { ActiveBadge } from './AdminForm';

type CatalogItem = { id: number; destinationName: string; isActive: boolean; mode?: string; operator?: string; serviceNumber?: string; serviceName?: string | null; departureCity?: string; arrivalCity?: string; title?: string };
const itemLabel = (i: CatalogItem) => (i.serviceNumber ? `${i.serviceName ?? i.operator} ${i.serviceNumber} (${i.departureCity} → ${i.arrivalCity})` : `${i.title} — ${i.destinationName}`);
const DEFAULT_CAPACITY: Record<string, number> = { UR: 120, SL: 144, CC: 78, '3A': 128, '2A': 54, EC: 56, '1A': 18, ECONOMY: 120, PREMIUM_ECONOMY: 24, BUSINESS: 12, FIRST: 4, SEATER: 40, AC_SEATER: 40, SLEEPER: 30, AC_SLEEPER: 30, STANDARD: 15 };

type Flash = { kind: 'success' | 'error'; text: string } | undefined;

// ------------------------------------------------------------------ create a dated offering with its classes
function CreateOffering({ onDone }: { onDone: (f?: Flash) => void }) {
  const [type, setType] = useState<OfferingType>('train');
  const parents = useApi<{ items: CatalogItem[] }>(type === 'tour' ? '/admin/tours' : '/admin/routes');
  const [form, setForm] = useState({ parentId: '', startAt: '', endAt: '' });
  const blankRows = (t: OfferingType) => Object.fromEntries(CLASS_CATALOG[t].map((c, i) => [c.code, { on: i === 0 || t === 'tour', price: '', capacity: String(DEFAULT_CAPACITY[c.code]) }]));
  const [rows, setRows] = useState(() => blankRows('train'));
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const changeType = (t: OfferingType) => {
    setType(t);
    setRows(blankRows(t));
    setForm((f) => ({ ...f, parentId: '' }));
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const classes = Object.entries(rows)
      .filter(([, r]) => r.on)
      .map(([code, r]) => ({ code, pricePaise: Math.round(Number(r.price) * 100), capacity: Number(r.capacity) }));
    if (classes.length === 0) return setError('Tick at least one class');
    setBusy(true);
    setError(undefined);
    try {
      await api('/admin/offerings', {
        method: 'POST',
        body: { type, parentId: Number(form.parentId), startAt: fromIstInput(form.startAt), endAt: fromIstInput(form.endAt), classes },
      });
      onDone({ kind: 'success', text: 'Departure created.' });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card animate-page-in space-y-4 p-5">
      <p className="font-semibold text-navy-900">New departure</p>
      {error && <Alert kind="error">{error}</Alert>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <select aria-label="Type" className="input" value={type} onChange={(e) => changeType(e.target.value as OfferingType)}>
          {OFFERING_TYPES.map((t) => <option key={t} value={t}>{typeLabel[t]}</option>)}
        </select>
        <select aria-label={typeLabel[type]} className="input lg:col-span-3" required value={form.parentId} onChange={(e) => setForm({ ...form, parentId: e.target.value })}>
          <option value="">{parents.loading ? 'Loading…' : `Choose a ${type === 'tour' ? 'tour package' : `${type} route`}…`}</option>
          {parents.data?.items.filter((i) => i.isActive && (type === 'tour' || i.mode === type)).map((i) => <option key={i.id} value={i.id}>{itemLabel(i)}</option>)}
        </select>
        <label className="text-xs text-slate-500 sm:col-span-1 lg:col-span-2">{type === 'tour' ? 'Starts' : 'Departs'} (IST)
          <input type="datetime-local" className="input mt-1" required value={form.startAt} onChange={(e) => setForm({ ...form, startAt: e.target.value })} />
        </label>
        <label className="text-xs text-slate-500 sm:col-span-1 lg:col-span-2">{type === 'tour' ? 'Ends' : 'Arrives'} (IST)
          <input type="datetime-local" className="input mt-1" required value={form.endAt} onChange={(e) => setForm({ ...form, endAt: e.target.value })} />
        </label>
      </div>
      <div>
        <p className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">Classes</p>
        <div className="grid gap-2 md:grid-cols-2">
          {CLASS_CATALOG[type].map((c) => {
            const r = rows[c.code];
            const upd = (patch: Partial<typeof r>) => setRows((all) => ({ ...all, [c.code]: { ...all[c.code], ...patch } }));
            return (
              <div key={c.code} className={`flex items-center gap-2 rounded-xl border p-2 transition ${r.on ? 'border-teal-300 bg-teal-50/50' : 'border-slate-200'}`}>
                <label className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                  <input type="checkbox" className="h-4 w-4 accent-teal-600" checked={r.on} onChange={(e) => upd({ on: e.target.checked })} />
                  <span className="truncate font-medium">{c.label}</span>
                </label>
                <input aria-label={`${c.label} price in rupees`} type="number" min={1} step="0.01" placeholder="₹ price" disabled={!r.on} required={r.on} className="input w-24 py-1" value={r.price} onChange={(e) => upd({ price: e.target.value })} />
                <input aria-label={`${c.label} seats`} type="number" min={1} disabled={!r.on} required={r.on} className="input w-20 py-1" value={r.capacity} onChange={(e) => upd({ capacity: e.target.value })} />
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex gap-2">
        <button className="btn-primary btn-sm" disabled={busy}><Icon name="check" className="h-3.5 w-3.5" /> {busy ? 'Creating…' : 'Create departure'}</button>
        <button type="button" className="btn-ghost btn-sm" onClick={() => onDone()}>Cancel</button>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ per-class editing
function ClassRow({ fc, onDone }: { fc: FareClass; onDone: (f: Flash) => void }) {
  const [price, setPrice] = useState(String(fc.pricePaise / 100));
  const [capacity, setCapacity] = useState(String(fc.capacity));
  const [busy, setBusy] = useState(false);
  const dirty = Number(price) * 100 !== fc.pricePaise || Number(capacity) !== fc.capacity;
  const save = async () => {
    setBusy(true);
    try {
      await api(`/admin/fare-classes/${fc.id}`, { method: 'PATCH', body: { pricePaise: Math.round(Number(price) * 100), capacity: Number(capacity) } });
      onDone({ kind: 'success', text: `${fc.label} updated.` });
    } catch (e) {
      onDone({ kind: 'error', text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <tr>
      <td className="py-2 pr-3 font-medium">{fc.label}</td>
      <td className="py-2 pr-3"><input id={`price-${fc.id}`} aria-label={`${fc.label} price`} type="number" min={1} step="0.01" className="input w-28 py-1" value={price} onChange={(e) => setPrice(e.target.value)} /></td>
      <td className="py-2 pr-3"><input id={`cap-${fc.id}`} aria-label={`${fc.label} capacity`} type="number" min={fc.bookedCount} className="input w-24 py-1" value={capacity} onChange={(e) => setCapacity(e.target.value)} /></td>
      <td className="py-2 pr-3 text-slate-600">{fc.bookedCount} booked</td>
      <td className="py-2 text-right">
        <button className="btn-primary btn-sm" disabled={busy || !dirty} onClick={save}>Save</button>
      </td>
    </tr>
  );
}

function AddClass({ o, onDone }: { o: Offering; onDone: (f: Flash) => void }) {
  const missing = CLASS_CATALOG[o.type].filter((c) => !o.fareClasses.some((f) => f.code === c.code));
  const [code, setCode] = useState(missing[0]?.code ?? '');
  const [price, setPrice] = useState('');
  const [capacity, setCapacity] = useState(String(DEFAULT_CAPACITY[missing[0]?.code ?? ''] ?? 10));
  if (missing.length === 0) return null;
  const add = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api(`/admin/offerings/${o.id}/classes`, { method: 'POST', body: { code, pricePaise: Math.round(Number(price) * 100), capacity: Number(capacity) } });
      onDone({ kind: 'success', text: 'Class added.' });
    } catch (err) {
      onDone({ kind: 'error', text: errorMessage(err) });
    }
  };
  return (
    <form onSubmit={add} className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
      <span className="text-xs font-semibold text-slate-500">Add class</span>
      <select aria-label="Class to add" className="input w-auto py-1" value={code} onChange={(e) => { setCode(e.target.value); setCapacity(String(DEFAULT_CAPACITY[e.target.value])); }}>
        {missing.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
      </select>
      <input aria-label="New class price" required type="number" min={1} step="0.01" placeholder="₹ price" className="input w-28 py-1" value={price} onChange={(e) => setPrice(e.target.value)} />
      <input aria-label="New class seats" required type="number" min={1} className="input w-20 py-1" value={capacity} onChange={(e) => setCapacity(e.target.value)} />
      <button className="btn-outline btn-sm"><Icon name="plus" className="h-3.5 w-3.5" /> Add</button>
    </form>
  );
}

// ------------------------------------------------------------------ page
export default function AdminOfferings() {
  const [type, setType] = useState<OfferingType | ''>('');
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('active');
  const { data, error, loading, reload } = useApi<{ offerings: Offering[] }>('/admin/offerings', { type: type || undefined, status });
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<number>();
  const [flash, setFlash] = useState<Flash>();

  const done = (f?: Flash) => {
    setCreating(false);
    if (f) setFlash(f);
    reload();
  };
  const toggle = async (o: Offering) => {
    try {
      await api(`/admin/offerings/${o.id}`, { method: 'PATCH', body: { isActive: !o.isActive } });
      done({ kind: 'success', text: `${o.title} ${o.isActive ? 'deactivated (bookings are kept)' : 'reactivated'}.` });
    } catch (e) {
      done({ kind: 'error', text: errorMessage(e) });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy-900">Offerings</h1>
        {!creating && <button className="btn-primary" onClick={() => setCreating(true)}><Icon name="plus" /> New departure</button>}
      </div>
      {creating && <CreateOffering onDone={done} />}

      <div className="flex flex-wrap items-center gap-2">
        <button className="chip" aria-pressed={type === ''} onClick={() => setType('')}>All</button>
        {OFFERING_TYPES.map((t) => (
          <button key={t} className="chip" aria-pressed={type === t} onClick={() => setType(t)}><Icon name={t} className="h-3.5 w-3.5" /> {typePlural[t]}</button>
        ))}
        <select aria-label="Status" className="input ml-auto w-auto py-1.5" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="all">Active & inactive</option>
        </select>
      </div>

      {flash && <Alert kind={flash.kind}>{flash.text}</Alert>}

      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.offerings.length ? <EmptyState title="No offerings match" /> : (
        <ul className="space-y-2">
          {data.offerings.map((o) => (
            <li key={o.id} className={`card p-4 transition hover:shadow-md ${o.hasEnded ? 'opacity-70' : ''}`}>
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><Icon name={o.type} className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-navy-900">{o.title} <span className="text-xs font-normal text-slate-400">#{o.id}</span></p>
                  <p className="truncate text-xs text-slate-500">{o.subtitle} · {formatDateTime(o.startAt)}</p>
                </div>
                <div className="flex flex-wrap gap-1">
                  {o.fareClasses.map((c) => (
                    <span key={c.id} title={`${c.label}: ${formatINR(c.pricePaise)}`} className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${c.remaining <= 0 ? 'bg-red-50 text-red-700 ring-red-200' : 'bg-slate-50 text-slate-700 ring-slate-200'}`}>
                      {c.short} {c.bookedCount}/{c.capacity}
                    </span>
                  ))}
                </div>
                <ActiveBadge active={o.isActive} />
                <div className="flex gap-2">
                  <button className="btn-outline btn-sm" aria-expanded={open === o.id} onClick={() => setOpen(open === o.id ? undefined : o.id)}>
                    <Icon name="edit" className="h-3.5 w-3.5" /> Classes
                  </button>
                  <button className={o.isActive ? 'btn-ghost btn-sm text-red-600 hover:bg-red-50' : 'btn-primary btn-sm'} onClick={() => toggle(o)}>{o.isActive ? 'Deactivate' : 'Activate'}</button>
                </div>
              </div>
              {open === o.id && (
                <div className="mt-3 animate-page-in overflow-x-auto rounded-xl bg-slate-50 p-3">
                  <table className="w-full min-w-[520px] text-left text-sm">
                    <thead className="text-xs text-slate-500">
                      <tr><th className="pb-1 font-medium">Class</th><th className="pb-1 font-medium">Price ₹</th><th className="pb-1 font-medium">Capacity</th><th className="pb-1 font-medium">Booked</th><th /></tr>
                    </thead>
                    <tbody>{o.fareClasses.map((fc) => <ClassRow key={`${fc.id}-${fc.pricePaise}-${fc.capacity}`} fc={fc} onDone={done} />)}</tbody>
                  </table>
                  <p className="mt-1 text-xs text-slate-400">Capacity can’t go below what is already booked. Price changes apply to new bookings only.</p>
                  <AddClass o={o} onDone={done} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
