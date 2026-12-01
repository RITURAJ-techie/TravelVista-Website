import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, PageHeader, Spinner, StatusBadge } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { useApi } from '../../hooks/useApi';
import { formatDateTime, formatINR } from '../../lib/format';
import type { Booking } from '../../lib/types';
import { STATUS_CHIPS } from './AdminBookings';

interface Stats {
  bookings: { total: number; confirmed: number; cancelled: number; paymentFailed: number; upcoming: number; inProgress: number; completed: number };
  chargesPaise: number;
  refundsPaise: number;
  netRevenuePaise: number;
  customers: number;
  activeOfferings: number;
  newEnquiries: number;
}

function Stat({ label, value, note, accent = false }: { label: string; value: string | number; note?: string; accent?: boolean }) {
  return (
    <div className={`rounded-xl p-5 ${accent ? 'bg-gradient-to-br from-navy-800 to-navy-950 text-white shadow-lg shadow-navy-900/20' : 'card'}`}>
      <p className={`text-xs font-semibold tracking-wide uppercase ${accent ? 'text-teal-300' : 'text-slate-500'}`}>{label}</p>
      <p className={`mt-1 text-2xl font-bold ${accent ? '' : 'text-navy-900'}`}>{value}</p>
      {note && <p className={`mt-1 text-xs ${accent ? 'text-slate-300' : 'text-slate-500'}`}>{note}</p>}
    </div>
  );
}

/** A clickable status tile that opens the Bookings page filtered to that status. */
function StatusTile({ show, label, value, tone }: { show: string; label: string; value: number; tone: string }) {
  return (
    <Link
      to={`/admin/bookings?show=${show}`}
      className={`group card flex items-center justify-between gap-3 border-l-4 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg ${tone}`}
    >
      <div>
        <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{label}</p>
        <p className="mt-0.5 text-2xl font-bold text-navy-900">{value}</p>
      </div>
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition group-hover:bg-teal-600 group-hover:text-white">
        <Icon name="arrow-right" className="h-4 w-4" />
      </span>
    </Link>
  );
}

export default function AdminDashboard() {
  const { data, error, loading, reload } = useApi<Stats>('/admin/stats');
  const [show, setShow] = useState<(typeof STATUS_CHIPS)[number]['key']>('all');
  const recent = useApi<{ bookings: Booking[] }>('/admin/bookings', STATUS_CHIPS.find((c) => c.key === show)!.query);
  if (loading) return <Spinner />;
  if (error || !data) return <ErrorState message={error ?? 'Failed'} onRetry={reload} />;
  const b = data.bookings;
  return (
    <>
      <PageHeader title="Dashboard" subtitle="Live figures from the PostgreSQL database." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat accent label="Net simulated revenue" value={formatINR(data.netRevenuePaise)} note={`${formatINR(data.chargesPaise)} charges − ${formatINR(data.refundsPaise)} refunds`} />
        <Stat label="Confirmed bookings" value={b.confirmed} note={`${b.total} booking records in total`} />
        <Stat label="Customers" value={data.customers} />
        <Stat label="Upcoming active offerings" value={data.activeOfferings} />
      </div>

      <h2 className="mt-8 mb-3 text-lg font-semibold text-navy-900">Bookings by status <span className="text-sm font-normal text-slate-500">— click to open</span></h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatusTile show="upcoming" label="Upcoming" value={b.upcoming} tone="border-l-teal-500" />
        <StatusTile show="in_progress" label="In progress" value={b.inProgress} tone="border-l-navy-500" />
        <StatusTile show="completed" label="Completed" value={b.completed} tone="border-l-slate-400" />
        <StatusTile show="cancelled" label="Cancelled" value={b.cancelled} tone="border-l-red-500" />
        <StatusTile show="payment_failed" label="Payment failed" value={b.paymentFailed} tone="border-l-amber-500" />
      </div>
      <Link to="/admin/enquiries" className="card mt-3 flex items-center justify-between px-4 py-3 text-sm transition hover:shadow-md">
        <span><b>{data.newEnquiries}</b> new enquir{data.newEnquiries === 1 ? 'y' : 'ies'} {data.newEnquiries ? 'waiting to be read' : '— all caught up'}</span>
        <Icon name="arrow-right" />
      </Link>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-navy-900">Latest bookings</h2>
        <Link to={`/admin/bookings${show === 'all' ? '' : `?show=${show}`}`} className="btn-outline btn-sm">View all <Icon name="arrow-right" className="h-3.5 w-3.5" /></Link>
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter latest bookings">
        {STATUS_CHIPS.map((c) => (
          <button key={c.key} className="chip" aria-pressed={show === c.key} onClick={() => setShow(c.key)}>{c.label}</button>
        ))}
      </div>
      <div className="card mt-3 divide-y divide-slate-100">
        {recent.loading && !recent.data ? <Spinner /> : recent.data?.bookings.length === 0 ? (
          <EmptyState title="No bookings with this status" />
        ) : recent.data?.bookings.slice(0, 6).map((b) => (
          <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
            <div>
              <p className="font-mono font-semibold">{b.reference}</p>
              <p className="text-slate-600">{b.customer?.name} · {b.offering.title}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-slate-500">{formatDateTime(b.createdAt)}</span>
              <b>{formatINR(b.totalPaise)}</b>
              <StatusBadge status={b.displayStatus} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
