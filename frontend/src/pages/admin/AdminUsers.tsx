import { EmptyState, ErrorState, PageHeader, Spinner } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { formatDate } from '../../lib/format';
import type { User } from '../../lib/types';
import { Table } from './AdminForm';

export default function AdminUsers() {
  const { data, error, loading, reload } = useApi<{ users: (User & { bookingCount: number })[] }>('/admin/users');
  return (
    <>
      <PageHeader title="Registered users" subtitle="Public sign-up always creates customer accounts." />
      {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.users.length ? <EmptyState title="No users" /> : (
        <Table head={['Name', 'Email', 'Phone', 'Role', 'Bookings', 'Joined']}>
          {data.users.map((u) => (
            <tr key={u.id}>
              <td className="px-4 py-3 font-medium">{u.name}</td>
              <td className="px-4 py-3">{u.email}</td>
              <td className="px-4 py-3">{u.phone ?? '—'}</td>
              <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${u.role === 'admin' ? 'bg-navy-900 text-white' : 'bg-teal-50 text-teal-700'}`}>{u.role}</span></td>
              <td className="px-4 py-3">{u.bookingCount}</td>
              <td className="px-4 py-3">{formatDate(u.createdAt)}</td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
