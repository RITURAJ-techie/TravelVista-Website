import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Alert } from '../components/ui';
import { Icon } from '../components/Icon';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../lib/api';

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="container-page flex justify-center py-12">
      <div className="card w-full max-w-md p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-navy-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

function useRedirectTarget() {
  const location = useLocation();
  return (location.state as { from?: string } | null)?.from;
}

export function Login() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const from = useRedirectTarget();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : from ?? '/'} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const u = await login(email, password);
      navigate(u.role === 'admin' ? '/admin' : from ?? '/my-bookings', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Log in to book and manage your trips.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <Alert kind="error">{error}</Alert>}
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="email" className="input" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="current-password" className="input" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button className="btn-primary btn-lg w-full" disabled={busy}>{busy ? 'Logging in…' : 'Log in'} {!busy && <Icon name="arrow-right" />}</button>
      </form>
      <p className="mt-4 text-center text-sm text-slate-600">
        New to TravelVista? <Link to="/register" state={{ from }} className="font-semibold text-teal-700">Create an account</Link>
      </p>
      <div className="mt-6 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
        <p className="font-semibold text-slate-700">Local demo accounts</p>
        <p>Customer: priya@travelvista.local / Customer@123</p>
        <p>Admin: admin@travelvista.local / Admin@123</p>
      </div>
    </AuthShell>
  );
}

export function Register() {
  const { register, user } = useAuth();
  const navigate = useNavigate();
  const from = useRedirectTarget();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirm) return setError('Passwords do not match');
    if (form.password.length < 8) return setError('Password must be at least 8 characters');
    setBusy(true);
    setError(undefined);
    try {
      await register({ name: form.name, email: form.email, phone: form.phone || undefined, password: form.password });
      navigate(from ?? '/', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Create your account" subtitle="Browse freely — an account is only needed to book.">
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert kind="error">{error}</Alert>}
        <div>
          <label className="label" htmlFor="name">Full name</label>
          <input id="name" className="input" required minLength={2} autoComplete="name" value={form.name} onChange={set('name')} />
        </div>
        <div>
          <label className="label" htmlFor="remail">Email</label>
          <input id="remail" type="email" className="input" required autoComplete="email" value={form.email} onChange={set('email')} />
        </div>
        <div>
          <label className="label" htmlFor="phone">Phone (optional)</label>
          <input id="phone" type="tel" className="input" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="+91 98765 43210" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="rpass">Password</label>
            <input id="rpass" type="password" className="input" required minLength={8} autoComplete="new-password" value={form.password} onChange={set('password')} />
          </div>
          <div>
            <label className="label" htmlFor="rconfirm">Confirm</label>
            <input id="rconfirm" type="password" className="input" required minLength={8} autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
          </div>
        </div>
        <p className="text-xs text-slate-500">At least 8 characters.</p>
        <button className="btn-primary btn-lg w-full" disabled={busy}>{busy ? 'Creating account…' : 'Create account'} {!busy && <Icon name="arrow-right" />}</button>
      </form>
      <p className="mt-4 text-center text-sm text-slate-600">
        Already have an account? <Link to="/login" state={{ from }} className="font-semibold text-teal-700">Log in</Link>
      </p>
    </AuthShell>
  );
}
