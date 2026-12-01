import { useEffect, useState, type FormEvent } from 'react';
import { Alert, PageHeader } from '../components/ui';
import { Icon } from '../components/Icon';
import { useAuth } from '../context/AuthContext';
import { api, errorMessage } from '../lib/api';

export default function Contact() {
  const { user } = useAuth();
  const empty = { name: user?.name ?? '', email: user?.email ?? '', subject: '', message: '' };
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string }>();
  // Prefill name/email once the logged-in user has loaded
  useEffect(() => {
    if (user) setForm((f) => ({ ...f, name: f.name || user.name, email: f.email || user.email }));
  }, [user]);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(undefined);
    try {
      const r = await api<{ enquiry: { id: number } }>('/enquiries', { method: 'POST', body: form });
      setMsg({ kind: 'success', text: `Thanks! Your enquiry #${r.enquiry.id} has been received. Our team will get back to you soon.` });
      setForm({ ...empty, subject: '', message: '' });
    } catch (err) {
      setMsg({ kind: 'error', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container-page max-w-3xl py-8">
      <PageHeader title="Contact us" subtitle="Questions about a trip or a booking? Send us a message." doodle="contact" />
      <div className="grid gap-6 md:grid-cols-[1fr_240px]">
        <form onSubmit={submit} className="card space-y-4 p-6">
          {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="c-name">Name</label><input id="c-name" className="input" required minLength={2} value={form.name} onChange={set('name')} /></div>
            <div><label className="label" htmlFor="c-email">Email</label><input id="c-email" type="email" className="input" required value={form.email} onChange={set('email')} /></div>
          </div>
          <div><label className="label" htmlFor="c-subject">Subject</label><input id="c-subject" className="input" required minLength={3} maxLength={150} value={form.subject} onChange={set('subject')} /></div>
          <div><label className="label" htmlFor="c-message">Message</label><textarea id="c-message" rows={5} className="input" required minLength={10} maxLength={2000} value={form.message} onChange={set('message')} /></div>
          <button className="btn-primary" disabled={busy}><Icon name="send" /> {busy ? 'Sending…' : 'Send message'}</button>
        </form>
        <aside className="card h-fit space-y-3 p-5 text-sm text-slate-700">
          <p className="font-semibold text-navy-900">TravelVista Support</p>
          <p>Mon–Sat, 9:00–18:00 IST</p>
          <p>Enquiries are stored securely and answered by our admin team.</p>
        </aside>
      </div>
    </div>
  );
}
