import { EmptyState, ErrorState, PageHeader, Spinner } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/format';

interface Enquiry { id: number; name: string; email: string; subject: string; message: string; status: 'new' | 'read'; createdAt: string; userId: number | null }

export default function AdminEnquiries() {
  const { data, error, loading, reload } = useApi<{ enquiries: Enquiry[] }>('/admin/enquiries');
  const mark = async (e: Enquiry) => {
    await api(`/admin/enquiries/${e.id}`, { method: 'PATCH', body: { status: e.status === 'new' ? 'read' : 'new' } });
    reload();
  };
  return (
    <>
      <PageHeader title="Customer enquiries" subtitle="Messages from the Contact form." />
      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.enquiries.length ? <EmptyState title="No enquiries yet" /> : (
        <ul className="space-y-3">
          {data.enquiries.map((e) => (
            <li key={e.id} className={`card p-4 ${e.status === 'new' ? 'border-l-4 border-l-teal-500' : ''}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-navy-900">{e.subject}</p>
                  <p className="text-xs text-slate-500">#{e.id} · {e.name} · <a className="text-teal-700" href={`mailto:${e.email}`}>{e.email}</a> · {formatDateTime(e.createdAt)}{e.userId ? ' · registered user' : ''}</p>
                </div>
                <button className={e.status === 'new' ? 'btn-primary btn-sm' : 'btn-outline btn-sm'} onClick={() => mark(e)}>{e.status === 'new' ? 'Mark as read' : 'Mark as new'}</button>
              </div>
              <p className="mt-2 text-sm whitespace-pre-wrap text-slate-700">{e.message}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
