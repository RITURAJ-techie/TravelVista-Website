import { Fragment, useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { Alert, EmptyState, ErrorState, Spinner, StatusBadge } from '../../components/ui';
import { Avatar } from '../../components/UserMenu';
import { useApi } from '../../hooks/useApi';
import { api, errorMessage } from '../../lib/api';
import { formatDateTime, formatINR, OFFERING_TYPES, typeLabel } from '../../lib/format';
import type { Booking } from '../../lib/types';

/**
 * Status chips. Upcoming / In progress / Completed are trip phases of confirmed bookings
 * (from the travel dates unless an admin set them); Cancelled / Payment failed are booking statuses.
 */
export const STATUS_CHIPS = [
  { key: 'all', label: 'All', query: {} },
  { key: 'upcoming', label: 'Upcoming', query: { phase: 'upcoming' } },
  { key: 'in_progress', label: 'In progress', query: { phase: 'in_progress' } },
  { key: 'completed', label: 'Completed', query: { phase: 'completed' } },
  { key: 'cancelled', label: 'Cancelled', query: { status: 'cancelled' } },
  { key: 'payment_failed', label: 'Payment failed', query: { status: 'payment_failed' } },
] as const;
type ChipKey = (typeof STATUS_CHIPS)[number]['key'];

/** Two-way switch an admin uses to mark a confirmed trip Upcoming or Completed. */
function PhaseSwitch({ b, busy, onChange }: { b: Booking; busy: boolean; onChange: (phase: 'upcoming' | 'completed' | 'auto') => void }) {
  return (
    <div className="flex items-center gap-1">
      <div className="inline-flex rounded-lg bg-slate-100 p-0.5 ring-1 ring-slate-200 ring-inset" role="group" aria-label={`Trip status of ${b.reference}`}>
        {(['upcoming', 'completed'] as const).map((p) => {
          const active = b.tripPhase === p;
          return (
            <button
              key={p}
              disabled={busy || active}
              aria-pressed={active}
              onClick={() => onChange(p)}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-all duration-200 ${
                active
                  ? p === 'upcoming'
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'bg-slate-700 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white hover:text-navy-900'
              }`}
            >
              {p === 'upcoming' ? 'Upcoming' : 'Completed'}
            </button>
          );
        })}
      </div>
      {b.tripPhaseOverride && (
        <button disabled={busy} onClick={() => onChange('auto')} title="Set by an admin. Click to follow the travel dates again." className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-teal-700">
          <Icon name="undo" className="h-3.5 w-3.5" />
          <span className="sr-only">Use travel dates</span>
        </button>
      )}
    </div>
  );
}

export default function AdminBookings() {
  const [params, setParams] = useSearchParams();
  const chip = (STATUS_CHIPS.find((c) => c.key === params.get('show'))?.key ?? 'all') as ChipKey;
  const fromUrl = () => ({ type: params.get('type') ?? '', q: params.get('q') ?? '', from: params.get('from') ?? '', to: params.get('to') ?? '' });
  const [draft, setDraft] = useState(fromUrl);
  useEffect(() => setDraft(fromUrl()), [params]); // eslint-disable-line react-hooks/exhaustive-deps

  const query = { ...fromUrl(), ...STATUS_CHIPS.find((c) => c.key === chip)!.query };
  const { data, error, loading, reload } = useApi<{ bookings: Booking[] }>('/admin/bookings', query);
  const [open, setOpen] = useState<number>();
  const [busyId, setBusyId] = useState<number>();
  const [flash, setFlash] = useState<{ kind: 'success' | 'error'; text: string }>();

  const set = (k: keyof typeof draft) => (e: { target: { value: string } }) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  const updateParams = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v && v !== 'all') next.set(k, v);
      else next.delete(k);
    }
    setParams(next);
  };
  const apply = (e: FormEvent) => {
    e.preventDefault();
    updateParams(draft);
  };

  const run = async (b: Booking, action: () => Promise<string>) => {
    setBusyId(b.id);
    try {
      setFlash({ kind: 'success', text: await action() });
      reload();
    } catch (e) {
      setFlash({ kind: 'error', text: errorMessage(e) });
    } finally {
      setBusyId(undefined);
    }
  };
  const setPhase = (b: Booking, phase: 'upcoming' | 'completed' | 'auto') =>
    run(b, async () => {
      await api(`/admin/bookings/${b.id}/phase`, { method: 'PATCH', body: { phase } });
      return phase === 'auto' ? `${b.reference} now follows its travel dates.` : `${b.reference} marked ${phase}.`;
    });
  const cancel = (b: Booking) => {
    if (!window.confirm(`Cancel ${b.reference} for ${b.customer?.name}? They get a full refund of ${formatINR(b.totalPaise)}.`)) return;
    run(b, async () => {
      const r = await api<{ refundPaise: number }>(`/admin/bookings/${b.id}/cancel`, { method: 'POST' });
      return `${b.reference} cancelled and ${formatINR(r.refundPaise)} refunded.`;
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy-900">Bookings</h1>
        {data && <span className="text-sm text-slate-500">{data.bookings.length} shown</span>}
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Booking status">
        {STATUS_CHIPS.map((c) => (
          <button key={c.key} className="chip" aria-pressed={chip === c.key} onClick={() => updateParams({ show: c.key })}>
            {c.label}
          </button>
        ))}
      </div>

      <form onSubmit={apply} className="card flex flex-wrap items-center gap-2 p-2">
        <label className="relative min-w-[12rem] flex-1">
          <span className="sr-only">Search</span>
          <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input border-0 bg-slate-50 pl-9 shadow-none" placeholder="Reference, name or email" value={draft.q} onChange={set('q')} />
        </label>
        <select aria-label="Type" className="input w-auto border-0 bg-slate-50" value={draft.type} onChange={set('type')}>
          <option value="">All types</option>
          {OFFERING_TYPES.map((t) => <option key={t} value={t}>{typeLabel[t]}</option>)}
        </select>
        <input aria-label="Booked from" title="Booked from" type="date" className="input w-auto border-0 bg-slate-50" value={draft.from} onChange={set('from')} />
        <input aria-label="Booked to" title="Booked to" type="date" className="input w-auto border-0 bg-slate-50" value={draft.to} onChange={set('to')} />
        <button className="btn-primary btn-sm h-9">Search</button>
        <button type="button" className="btn-ghost btn-sm h-9" onClick={() => setParams(new URLSearchParams())}>Reset</button>
      </form>

      {flash && <Alert kind={flash.kind}>{flash.text}</Alert>}

      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.bookings.length ? <EmptyState title="No bookings match" /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500">
              <tr>
                {['Booking', 'Trip', 'Qty', 'Total', 'Status', 'Trip status', ''].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.bookings.map((b) => (
                <Fragment key={b.id}>
                  <tr className="transition hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <button className="flex items-center gap-3 text-left" onClick={() => setOpen(open === b.id ? undefined : b.id)} aria-expanded={open === b.id} title="Show payments">
                        <Avatar name={b.customer?.name ?? '?'} size="sm" />
                        <span>
                          <span className="block font-medium whitespace-nowrap text-navy-900">{b.customer?.name}</span>
                          <span className="block font-mono text-xs text-slate-400">{b.reference}</span>
                        </span>
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-navy-900">{b.offering.title}</p>
                      <p className="text-xs text-slate-500">{typeLabel[b.offering.type]}{b.fareClass && b.offering.type !== 'tour' ? ` · ${b.fareClass.label}` : ''} · {formatDateTime(b.offering.startAt)}</p>
                    </td>
                    <td className="px-4 py-3">{b.quantity}</td>
                    <td className="px-4 py-3 font-semibold">{formatINR(b.totalPaise)}</td>
                    <td className="px-4 py-3"><StatusBadge status={b.displayStatus} /></td>
                    <td className="px-4 py-3">
                      {b.status === 'confirmed' ? <PhaseSwitch b={b} busy={busyId === b.id} onChange={(p) => setPhase(b, p)} /> : <span className="text-xs text-slate-300">—</span>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {b.canModify && (
                        <button className="btn-danger btn-sm" disabled={busyId === b.id} onClick={() => cancel(b)} title="Cancel and refund">
                          <Icon name="x" className="h-3.5 w-3.5" /> Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                  {open === b.id && (
                    <tr className="bg-slate-50/70">
                      <td colSpan={7} className="px-4 py-3">
                        <ul className="space-y-1 text-xs text-slate-600">
                          {b.payments.map((p) => (
                            <li key={p.id} className="flex flex-wrap gap-x-3">
                              <span className="font-mono">{p.transactionRef}</span>
                              <span className={p.type === 'refund' ? 'text-teal-700' : ''}>{p.type} {formatINR(p.amountPaise)}</span>
                              <span>{p.status}</span>
                              <span className="text-slate-400">{p.description} · {formatDateTime(p.createdAt)}</span>
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
