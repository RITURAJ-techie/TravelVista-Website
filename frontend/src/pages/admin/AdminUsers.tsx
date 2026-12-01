import { useState, type FormEvent } from 'react';
import { Icon } from '../../components/Icon';
import { Alert, EmptyState, ErrorState, Spinner } from '../../components/ui';
import { Avatar } from '../../components/UserMenu';
import { useAuth } from '../../context/AuthContext';
import { useApi } from '../../hooks/useApi';
import { api, errorMessage } from '../../lib/api';
import { formatDate } from '../../lib/format';
import type { User } from '../../lib/types';

type Row = User & { bookingCount: number };

export default function AdminUsers() {
  const { user: me } = useAuth();
  const { data, error, loading, reload } = useApi<{ users: Row[] }>('/admin/users');
  const [filter, setFilter] = useState<'all' | 'admin' | 'customer'>('all');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState<number | 'new'>();
  const [flash, setFlash] = useState<{ kind: 'success' | 'error'; text: string }>();

  const addAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setBusy('new');
    try {
      await api('/admin/users', { method: 'POST', body: form });
      setFlash({ kind: 'success', text: `${form.name} can now sign in as an admin.` });
      setForm({ name: '', email: '', password: '' });
      setAdding(false);
      reload();
    } catch (err) {
      setFlash({ kind: 'error', text: errorMessage(err) });
    } finally {
      setBusy(undefined);
    }
  };
  const setRole = async (u: Row, role: 'admin' | 'customer') => {
    if (role === 'customer' && !window.confirm(`Remove admin access for ${u.name}?`)) return;
    setBusy(u.id);
    try {
      await api(`/admin/users/${u.id}/role`, { method: 'PATCH', body: { role } });
      setFlash({ kind: 'success', text: role === 'admin' ? `${u.name} is now an admin.` : `${u.name} is now a customer.` });
      reload();
    } catch (err) {
      setFlash({ kind: 'error', text: errorMessage(err) });
    } finally {
      setBusy(undefined);
    }
  };

  const rows = (data?.users ?? []).filter((u) => filter === 'all' || u.role === filter);
  const admins = data?.users.filter((u) => u.role === 'admin').length ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Users & admins</h1>
          {data && <p className="text-sm text-slate-500">{admins} admin{admins === 1 ? '' : 's'} · {data.users.length - admins} customers</p>}
        </div>
        {!adding && <button className="btn-primary" onClick={() => setAdding(true)}><Icon name="plus" /> Add admin</button>}
      </div>

      {adding && (
        <form onSubmit={addAdmin} className="card grid animate-page-in gap-3 p-5 sm:grid-cols-3">
          <input className="input" required minLength={2} placeholder="Full name" aria-label="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input className="input" required type="email" placeholder="Email" aria-label="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <input className="input" required minLength={8} type="password" placeholder="Temporary password (8+ chars)" aria-label="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <div className="flex gap-2 sm:col-span-3">
            <button className="btn-primary btn-sm" disabled={busy === 'new'}><Icon name="check" className="h-3.5 w-3.5" /> Create admin</button>
            <button type="button" className="btn-ghost btn-sm" onClick={() => setAdding(false)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="flex gap-2" role="group" aria-label="Filter by role">
        {(['all', 'admin', 'customer'] as const).map((f) => (
          <button key={f} className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {f === 'all' ? 'Everyone' : f === 'admin' ? 'Admins' : 'Customers'}
          </button>
        ))}
      </div>

      {flash && <Alert kind={flash.kind}>{flash.text}</Alert>}

      {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : rows.length === 0 ? <EmptyState title="No users" /> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((u) => (
            <li key={u.id} className="card flex items-center gap-4 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
              <Avatar name={u.name} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 truncate font-semibold text-navy-900">
                  {u.name}
                  {u.id === me?.id && <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-700 uppercase">You</span>}
                </p>
                <p className="truncate text-xs text-slate-500">{u.email}</p>
                <p className="mt-1 text-xs text-slate-400">
                  <span className={`mr-2 rounded-full px-2 py-0.5 font-bold uppercase ${u.role === 'admin' ? 'bg-navy-900 text-white' : 'bg-slate-100 text-slate-600'}`}>{u.role}</span>
                  {u.bookingCount} booking{u.bookingCount === 1 ? '' : 's'} · joined {formatDate(u.createdAt)}
                </p>
              </div>
              {u.id !== me?.id &&
                (u.role === 'customer' ? (
                  <button className="btn-outline btn-sm" disabled={busy === u.id} onClick={() => setRole(u, 'admin')}><Icon name="shield" className="h-3.5 w-3.5" /> Make admin</button>
                ) : (
                  <button className="btn-ghost btn-sm text-red-600 hover:bg-red-50 hover:text-red-700" disabled={busy === u.id} onClick={() => setRole(u, 'customer')}>Remove admin</button>
                ))}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
