import { Fragment, useState, type FormEvent } from 'react';
import { EmptyState, ErrorState, PageHeader, Spinner, StatusBadge } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { useApi } from '../../hooks/useApi';
import { formatDateTime, formatINR, typeLabel } from '../../lib/format';
import type { Booking } from '../../lib/types';
import { Table } from './AdminForm';

export default function AdminBookings() {
  const empty = { status: '', type: '', q: '', from: '', to: '' };
  const [draft, setDraft] = useState(empty);
  const [filters, setFilters] = useState(empty);
  const { data, error, loading, reload } = useApi<{ bookings: Booking[] }>('/admin/bookings', filters);
  const [open, setOpen] = useState<number>();
  const set = (k: keyof typeof draft) => (e: { target: { value: string } }) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  const apply = (e: FormEvent) => { e.preventDefault(); setFilters(draft); };

  return (
    <>
      <PageHeader title="Bookings" subtitle="Every booking with its simulated payments." />
      <form onSubmit={apply} className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
        <div className="lg:col-span-2"><label className="label" htmlFor="b-q">Reference / customer</label><input id="b-q" className="input" placeholder="TV-… or email or name" value={draft.q} onChange={set('q')} /></div>
        <div><label className="label" htmlFor="b-status">Status</label>
          <select id="b-status" className="input" value={draft.status} onChange={set('status')}>
            <option value="">Any</option><option value="confirmed">Confirmed</option><option value="cancelled">Cancelled</option><option value="payment_failed">Payment failed</option>
          </select></div>
        <div><label className="label" htmlFor="b-type">Type</label>
          <select id="b-type" className="input" value={draft.type} onChange={set('type')}>
            <option value="">Any</option><option value="flight">Flight</option><option value="train">Train</option><option value="bus">Bus</option><option value="tour">Tour</option>
          </select></div>
        <div><label className="label" htmlFor="b-from">Booked from</label><input id="b-from" type="date" className="input" value={draft.from} onChange={set('from')} /></div>
        <div className="flex gap-2"><div className="flex-1"><label className="label" htmlFor="b-to">to</label><input id="b-to" type="date" className="input" value={draft.to} onChange={set('to')} /></div></div>
        <div className="flex gap-2 lg:col-span-6">
          <button className="btn-primary"><Icon name="search" /> Apply filters</button>
          <button type="button" className="btn-outline" onClick={() => { setDraft(empty); setFilters(empty); }}><Icon name="refresh" /> Reset</button>
        </div>
      </form>
      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.bookings.length ? <EmptyState title="No bookings match these filters" /> : (
        <>
          <p className="mb-2 text-sm text-slate-600">{data.bookings.length} booking{data.bookings.length === 1 ? '' : 's'}</p>
          <Table head={['Reference', 'Customer', 'Offering', 'Qty', 'Total', 'Status', 'Booked']}>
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
                </tr>
                {open === b.id && (
                  <tr className="bg-slate-50">
                    <td colSpan={7} className="px-4 py-3">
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
