import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { EmptyState, ErrorState, Spinner, StatusBadge } from '../../components/ui';
import { Avatar } from '../../components/UserMenu';
import { useAuth } from '../../context/AuthContext';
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

const card = 'card p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg';

function Kpi({ icon, label, value, hint, to }: { icon: Parameters<typeof Icon>[0]['name']; label: string; value: string | number; hint?: string; to: string }) {
  return (
    <Link to={to} className={`${card} group flex items-center gap-4`}>
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700 transition group-hover:bg-teal-600 group-hover:text-white">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p className="text-xl font-bold text-navy-900">{value}</p>
        {hint && <p className="truncate text-xs text-slate-400">{hint}</p>}
      </div>
    </Link>
  );
}

const TILES = [
  { show: 'upcoming', label: 'Upcoming', key: 'upcoming', dot: 'bg-teal-500' },
  { show: 'in_progress', label: 'In progress', key: 'inProgress', dot: 'bg-navy-500' },
  { show: 'completed', label: 'Completed', key: 'completed', dot: 'bg-slate-400' },
  { show: 'cancelled', label: 'Cancelled', key: 'cancelled', dot: 'bg-red-500' },
  { show: 'payment_failed', label: 'Payment failed', key: 'paymentFailed', dot: 'bg-amber-500' },
] as const;

export default function AdminDashboard() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi<Stats>('/admin/stats');
  const [show, setShow] = useState<(typeof STATUS_CHIPS)[number]['key']>('all');
  const recent = useApi<{ bookings: Booking[] }>('/admin/bookings', STATUS_CHIPS.find((c) => c.key === show)!.query);
  if (loading) return <Spinner />;
  if (error || !data) return <ErrorState message={error ?? 'Failed'} onRetry={reload} />;
  const b = data.bookings;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Hello, {user?.name.split(' ')[0]}</h1>
          <p className="text-sm text-slate-500">Here’s what’s happening on TravelVista.</p>
        </div>
        {data.newEnquiries > 0 && (
          <Link to="/admin/enquiries" className="btn-outline btn-sm">
            <Icon name="mail" className="h-3.5 w-3.5" /> {data.newEnquiries} new enquir{data.newEnquiries === 1 ? 'y' : 'ies'}
          </Link>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link to="/admin/bookings" className="group rounded-xl bg-gradient-to-br from-navy-800 to-navy-950 p-5 text-white shadow-lg shadow-navy-900/20 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl">
          <p className="text-xs font-medium text-teal-300">Net revenue (simulated)</p>
          <p className="mt-1 text-2xl font-bold">{formatINR(data.netRevenuePaise)}</p>
          <p className="mt-1 truncate text-xs text-slate-400">{formatINR(data.chargesPaise)} in · {formatINR(data.refundsPaise)} refunded</p>
        </Link>
        <Kpi icon="ticket" label="Confirmed bookings" value={b.confirmed} hint={`${b.total} total`} to="/admin/bookings" />
        <Kpi icon="users" label="Customers" value={data.customers} to="/admin/users" />
        <Kpi icon="calendar" label="Live offerings" value={data.activeOfferings} to="/admin/offerings" />
      </div>

      <section>
        <h2 className="mb-3 text-sm font-semibold tracking-wide text-slate-500 uppercase">Trips</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {TILES.map((t) => (
            <Link key={t.show} to={`/admin/bookings?show=${t.show}`} className={`${card} group p-4`}>
              <p className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <span className={`h-2 w-2 rounded-full ${t.dot}`} /> {t.label}
              </p>
              <p className="mt-1 flex items-end justify-between text-2xl font-bold text-navy-900">
                {b[t.key]}
                <Icon name="arrow-right" className="mb-1 h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-teal-600" />
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">Latest bookings</h2>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter latest bookings">
            {STATUS_CHIPS.map((c) => (
              <button key={c.key} className="chip px-3 py-1 text-xs" aria-pressed={show === c.key} onClick={() => setShow(c.key)}>{c.label}</button>
            ))}
          </div>
        </div>
        <div className="card divide-y divide-slate-100 overflow-hidden">
          {recent.loading && !recent.data ? <Spinner /> : recent.data?.bookings.length === 0 ? (
            <EmptyState title="Nothing here yet" />
          ) : (
            recent.data?.bookings.slice(0, 6).map((bk) => (
              <Link key={bk.id} to={`/admin/bookings?q=${bk.reference}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm transition hover:bg-slate-50">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={bk.customer?.name ?? '?'} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-navy-900">{bk.customer?.name} <span className="font-mono text-xs text-slate-400">{bk.reference}</span></p>
                    <p className="truncate text-xs text-slate-500">{bk.offering.title} · {formatDateTime(bk.createdAt)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <b>{formatINR(bk.totalPaise)}</b>
                  <StatusBadge status={bk.displayStatus} />
                </div>
              </Link>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
