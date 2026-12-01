import { Fragment, useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { Alert, EmptyState, ErrorState, PageHeader, Spinner, StatusBadge } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { api, errorMessage } from '../../lib/api';
import { formatDateTime, formatINR, OFFERING_TYPES, typeLabel } from '../../lib/format';
import type { Booking } from '../../lib/types';
import { Table } from './AdminForm';

/**
 * Status chips. "Upcoming / In progress / Completed" are trip PHASES of confirmed bookings,
 * worked out from the travel dates (they change automatically as time passes).
 * "Cancelled / Payment failed" are stored booking statuses.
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

export default function AdminBookings() {
  const [params, setParams] = useSearchParams();
  const chip = (STATUS_CHIPS.find((c) => c.key === params.get('show'))?.key ?? 'all') as ChipKey;
  const empty = { type: params.get('type') ?? '', q: params.get('q') ?? '', from: '', to: '' };
  const [draft, setDraft] = useState(empty);
  const [filters, setFilters] = useState(empty);
  useEffect(() => {
    const next = { type: params.get('type') ?? '', q: params.get('q') ?? '', from: '', to: '' };
    setDraft((d) => ({ ...d, type: next.type, q: next.q }));
    setFilters((f) => ({ ...f, type: next.type, q: next.q }));
  }, [params]);

  const query = { ...filters, ...STATUS_CHIPS.find((c) => c.key === chip)!.query };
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
    setFilters(draft);
    updateParams({ type: draft.type, q: draft.q });
  };
  const reset = () => {
    setDraft({ type: '', q: '', from: '', to: '' });
    setFilters({ type: '', q: '', from: '', to: '' });
    setParams(new URLSearchParams());
  };

  const cancel = async (b: Booking) => {
    if (!window.confirm(`Cancel ${b.reference} for ${b.customer?.name}? The customer gets a full simulated refund of ${formatINR(b.totalPaise)}.`)) return;
    setBusyId(b.id);
    try {
      const r = await api<{ refundPaise: number }>(`/admin/bookings/${b.id}/cancel`, { method: 'POST' });
      setFlash({ kind: 'success', text: `${b.reference} cancelled. Refunded ${formatINR(r.refundPaise)} and released ${b.quantity} ${b.offering.type === 'tour' ? 'spot' : 'seat'}${b.quantity === 1 ? '' : 's'}.` });
      reload();
    } catch (e) {
      setFlash({ kind: 'error', text: errorMessage(e) });
    } finally {
      setBusyId(undefined);
    }
  };

  return (
    <>
      <PageHeader title="Bookings" subtitle="Every booking with its simulated payments. Click a row to see payments." />

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Booking status">
        {STATUS_CHIPS.map((c) => (
          <button key={c.key} className="chip" aria-pressed={chip === c.key} onClick={() => updateParams({ show: c.key })}>
            {c.label}
          </button>
        ))}
      </div>
      <p className="mb-4 text-xs text-slate-500">
        Upcoming, In progress and Completed follow the travel dates automatically. To change a booking, use <b>Cancel &amp; refund</b> on an upcoming trip.
      </p>

      <form onSubmit={apply} className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <div className="lg:col-span-2"><label className="label" htmlFor="b-q">Reference / customer</label><input id="b-q" className="input" placeholder="TV-… or email or name" value={draft.q} onChange={set('q')} /></div>
        <div><label className="label" htmlFor="b-type">Type</label>
          <select id="b-type" className="input" value={draft.type} onChange={set('type')}>
            <option value="">Any</option>
            {OFFERING_TYPES.map((t) => <option key={t} value={t}>{typeLabel[t]}</option>)}
          </select></div>
        <div><label className="label" htmlFor="b-from">Booked from</label><input id="b-from" type="date" className="input" value={draft.from} onChange={set('from')} /></div>
        <div><label className="label" htmlFor="b-to">Booked to</label><input id="b-to" type="date" className="input" value={draft.to} onChange={set('to')} /></div>
        <div className="flex gap-2 lg:col-span-5">
          <button className="btn-primary"><Icon name="search" /> Apply filters</button>
          <button type="button" className="btn-outline" onClick={reset}><Icon name="refresh" /> Reset</button>
        </div>
      </form>

      {flash && <div className="mb-4"><Alert kind={flash.kind}>{flash.text}</Alert></div>}

      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.bookings.length ? <EmptyState title="No bookings match these filters" /> : (
        <>
          <p className="mb-2 text-sm text-slate-600">{data.bookings.length} booking{data.bookings.length === 1 ? '' : 's'}</p>
          <Table head={['Reference', 'Customer', 'Offering', 'Qty', 'Total', 'Status', 'Booked', 'Actions']}>
            {data.bookings.map((b) => (
              <Fragment key={b.id}>
                <tr className="cursor-pointer hover:bg-slate-50" onClick={() => setOpen(open === b.id ? undefined : b.id)}>
                  <td className="px-4 py-3 font-mono font-semibold">{b.reference}</td>
                  <td className="px-4 py-3"><p>{b.customer?.name}</p><p className="text-xs text-slate-500">{b.customer?.email}</p></td>
                  <td className="px-4 py-3"><p>{b.offering.title}</p><p className="text-xs text-slate-500">{typeLabel[b.offering.type]} · {formatDateTime(b.offering.startAt)}</p></td>
                  <td className="px-4 py-3">{b.quantity}</td>
                  <td className="px-4 py-3 font-semibold">{formatINR(b.totalPaise)}</td>
                  <td className="px-4 py-3"><StatusBadge status={b.displayStatus} /></td>
                  <td className="px-4 py-3 text-xs">{formatDateTime(b.createdAt)}</td>
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    {b.canModify ? (
                      <button className="btn-danger btn-sm" disabled={busyId === b.id} onClick={() => cancel(b)}>
                        <Icon name="x" className="h-3.5 w-3.5" /> {busyId === b.id ? 'Cancelling…' : 'Cancel & refund'}
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
                {open === b.id && (
                  <tr className="bg-slate-50">
                    <td colSpan={8} className="px-4 py-3">
                      <p className="mb-1 text-xs font-semibold text-slate-500 uppercase">Payments</p>
                      {b.payments.map((p) => (
                        <p key={p.id} className="text-xs">
                          <span className="font-mono">{p.transactionRef}</span> · {p.type} · {p.status} · {formatINR(p.amountPaise)} · {p.description} · {formatDateTime(p.createdAt)}
                        </p>
                      ))}
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </Table>
        </>
      )}
    </>
  );
}
