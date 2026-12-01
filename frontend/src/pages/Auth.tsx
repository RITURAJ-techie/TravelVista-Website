import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Alert } from '../components/ui';
import { Birds, Camera, Cloud, Compass, HotAirBalloon, Mountains, PaperPlane } from '../components/Doodles';
import { Icon } from '../components/Icon';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../lib/api';

/** Split layout: a navy doodle panel (desktop) beside the form, plus light doodles in the background. */
function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 text-teal-600/15" aria-hidden>
        <Cloud className="animate-float-slow absolute top-10 left-[3%] w-28" />
        <Compass className="animate-float absolute bottom-16 left-[6%] hidden w-20 sm:block" />
        <Camera className="absolute top-16 right-[4%] hidden w-20 rotate-12 sm:block" />
        <Birds className="animate-float-slow absolute right-[10%] bottom-24 w-24" />
      </div>
      <div className="relative container-page flex justify-center py-10 sm:py-14">
        <div className="card grid w-full max-w-4xl overflow-hidden shadow-xl shadow-navy-900/10 lg:grid-cols-2">
          <aside className="relative hidden overflow-hidden bg-gradient-to-br from-navy-900 via-navy-800 to-teal-700 p-8 text-white lg:block">
            <div className="pointer-events-none absolute inset-0 text-white/25" aria-hidden>
              <PaperPlane className="animate-float absolute top-6 -left-6 w-60" />
              <HotAirBalloon className="animate-float-slow absolute top-24 right-8 w-20 text-teal-200/50" />
              <Mountains className="absolute -bottom-1 left-0 w-full text-teal-200/30" />
            </div>
            <div className="relative flex h-full flex-col justify-center">
              <p className="text-xs font-semibold tracking-widest text-teal-300 uppercase">TravelVista</p>
              <h2 className="mt-2 text-3xl leading-tight font-extrabold">Your next adventure starts here.</h2>
              <ul className="mt-6 space-y-3 text-sm text-slate-200">
                {['Flights, trains, buses and tour packages', 'Live seat availability', 'Change or cancel upcoming trips'].map((t) => (
                  <li key={t} className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-400/20 text-teal-200"><Icon name="check" className="h-3.5 w-3.5" /></span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </aside>
          <div className="p-6 sm:p-10">
            <h1 className="text-2xl font-bold text-navy-900">{title}</h1>
            <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </div>
        </div>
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

  // Same destination as after a successful login, so the two redirects can never disagree
  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : from ?? '/my-bookings'} replace />;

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
