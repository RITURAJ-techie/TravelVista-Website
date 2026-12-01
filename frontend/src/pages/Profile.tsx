import { useState, type FormEvent } from 'react';
import { Alert, PageHeader } from '../components/ui';
import { Icon } from '../components/Icon';
import { useAuth } from '../context/AuthContext';
import { api, errorMessage } from '../lib/api';
import { formatDate } from '../lib/format';
import type { User } from '../lib/types';

export default function Profile() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user!.name);
  const [phone, setPhone] = useState(user!.phone ?? '');
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string }>();
  const [busy, setBusy] = useState(false);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(undefined);
    try {
      const body: Record<string, string> = { name, phone };
      if (newPassword) Object.assign(body, { currentPassword, newPassword });
      const r = await api<{ user: User }>('/auth/me', { method: 'PATCH', body });
      setUser(r.user);
      setCurrent('');
      setNew('');
      setMsg({ kind: 'success', text: 'Profile saved.' });
    } catch (err) {
      setMsg({ kind: 'error', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container-page max-w-2xl py-8">
      <PageHeader title="My profile" doodle="profile" />
      <div className="card p-6">
        <dl className="mb-6 grid gap-3 text-sm sm:grid-cols-3">
          <div><dt className="text-slate-500">Email</dt><dd className="font-medium">{user!.email}</dd></div>
          <div><dt className="text-slate-500">Account type</dt><dd className="font-medium capitalize">{user!.role}</dd></div>
          <div><dt className="text-slate-500">Member since</dt><dd className="font-medium">{formatDate(user!.createdAt)}</dd></div>
        </dl>
        <form onSubmit={save} className="space-y-4">
          {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="p-name">Name</label><input id="p-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} /></div>
            <div><label className="label" htmlFor="p-phone">Phone</label><input id="p-phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
          </div>
          <fieldset className="rounded-lg border border-slate-200 p-4">
            <legend className="px-1 text-sm font-semibold text-navy-900">Change password (optional)</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className="label" htmlFor="p-cur">Current password</label><input id="p-cur" type="password" className="input" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrent(e.target.value)} /></div>
              <div><label className="label" htmlFor="p-new">New password</label><input id="p-new" type="password" className="input" autoComplete="new-password" minLength={8} value={newPassword} onChange={(e) => setNew(e.target.value)} /></div>
            </div>
          </fieldset>
          <button className="btn-primary" disabled={busy}><Icon name="check" /> {busy ? 'Saving…' : 'Save changes'}</button>
        </form>
      </div>
    </div>
  );
}
