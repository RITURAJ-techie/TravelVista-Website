import { Link } from 'react-router-dom';
import { ErrorState, PageHeader, Spinner, StatusBadge } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { useApi } from '../../hooks/useApi';
import { formatDateTime, formatINR } from '../../lib/format';
import type { Booking } from '../../lib/types';

interface Stats {
  bookings: { total: number; confirmed: number; cancelled: number; paymentFailed: number };
  chargesPaise: number;
  refundsPaise: number;
  netRevenuePaise: number;
  customers: number;
  activeOfferings: number;
  newEnquiries: number;
}

function Stat({ label, value, note, accent = false }: { label: string; value: string | number; note?: string; accent?: boolean }) {
  return (
    <div className={`rounded-xl p-5 ${accent ? 'bg-navy-900 text-white' : 'card'}`}>
      <p className={`text-xs font-semibold tracking-wide uppercase ${accent ? 'text-teal-300' : 'text-slate-500'}`}>{label}</p>
      <p className={`mt-1 text-2xl font-bold ${accent ? '' : 'text-navy-900'}`}>{value}</p>
      {note && <p className={`mt-1 text-xs ${accent ? 'text-slate-300' : 'text-slate-500'}`}>{note}</p>}
    </div>
  );
}

export default function AdminDashboard() {
  const { data, error, loading, reload } = useApi<Stats>('/admin/stats');
  const recent = useApi<{ bookings: Booking[] }>('/admin/bookings');
  if (loading) return <Spinner />;
  if (error || !data) return <ErrorState message={error ?? 'Failed'} onRetry={reload} />;
  return (
    <>
      <PageHeader title="Dashboard" subtitle="Live figures from the PostgreSQL database." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat accent label="Net simulated revenue" value={formatINR(data.netRevenuePaise)} note={`${formatINR(data.chargesPaise)} charges − ${formatINR(data.refundsPaise)} refunds`} />
        <Stat label="Confirmed bookings" value={data.bookings.confirmed} note={`${data.bookings.total} booking records in total`} />
        <Stat label="Cancellations" value={data.bookings.cancelled} />
        <Stat label="Failed payments" value={data.bookings.paymentFailed} />
        <Stat label="Customers" value={data.customers} />
        <Stat label="Upcoming active offerings" value={data.activeOfferings} />
        <Stat label="New enquiries" value={data.newEnquiries} note={data.newEnquiries ? 'Waiting to be read' : 'All caught up'} />
      </div>
      <div className="mt-8 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-navy-900">Latest bookings</h2>
        <Link to="/admin/bookings" className="btn-outline btn-sm">View all <Icon name="arrow-right" className="h-3.5 w-3.5" /></Link>
      </div>
      <div className="card mt-3 divide-y divide-slate-100">
        {recent.loading ? <Spinner /> : recent.data?.bookings.slice(0, 6).map((b) => (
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
        {recent.data?.bookings.length === 0 && <p className="p-4 text-sm text-slate-500">No bookings yet.</p>}
      </div>
    </>
  );
}
