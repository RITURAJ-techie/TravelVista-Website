import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { User } from '../lib/types';
import { Icon } from './Icon';

const GRADIENTS = [
  'from-teal-400 to-teal-700',
  'from-sky-400 to-navy-700',
  'from-violet-400 to-indigo-700',
  'from-amber-400 to-orange-600',
  'from-rose-400 to-pink-700',
  'from-emerald-400 to-green-700',
];

/** Round avatar with the person's initials. The colour comes from their name, so every admin/customer looks distinct. */
export function Avatar({ name, size = 'md', className = '' }: { name: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
  const hash = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const sizes = { sm: 'h-7 w-7 text-[11px]', md: 'h-9 w-9 text-sm', lg: 'h-12 w-12 text-base' };
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-bold text-white shadow-sm ring-2 ring-white ${GRADIENTS[hash % GRADIENTS.length]} ${sizes[size]} ${className}`} aria-hidden>
      {initials || '?'}
    </span>
  );
}

const itemClass = 'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-teal-50 hover:text-teal-700 focus-visible:bg-teal-50 focus-visible:outline-none';

/** Avatar button that opens an account menu (bookings / dashboard, profile, log out). */
export function UserMenu({ user, dark = false, align = 'right' }: { user: User; dark?: boolean; align?: 'right' | 'left' }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const doLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${user.name}`}
        className={`flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm font-semibold transition-all duration-200 focus-visible:ring-2 focus-visible:ring-teal-400 focus-visible:outline-none ${
          dark ? 'text-white hover:bg-white/10' : 'text-navy-900 ring-1 ring-slate-200 hover:bg-teal-50 hover:ring-teal-300'
        } ${open ? (dark ? 'bg-white/10' : 'bg-teal-50 ring-teal-300') : ''}`}
      >
        <Avatar name={user.name} size="sm" />
        <span className="max-w-[9rem] truncate">{user.name.split(' ')[0]}</span>
        <svg viewBox="0 0 24 24" className={`h-4 w-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          role="menu"
          className={`absolute z-50 mt-2 w-64 origin-top-right animate-[menu-in_150ms_ease-out] rounded-2xl border border-slate-200 bg-white p-2 shadow-xl shadow-navy-900/10 ${align === 'right' ? 'right-0' : 'left-0'}`}
        >
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
            <Avatar name={user.name} size="lg" />
            <div className="min-w-0">
              <p className="truncate font-semibold text-navy-900">{user.name}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
              <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase ${user.role === 'admin' ? 'bg-navy-900 text-white' : 'bg-teal-100 text-teal-800'}`}>{user.role}</span>
            </div>
          </div>
          <div className="mt-2 space-y-0.5">
            {user.role === 'admin' ? (
              <Link role="menuitem" to="/admin" className={itemClass}><Icon name="ticket" /> Admin dashboard</Link>
            ) : (
              <Link role="menuitem" to="/my-bookings" className={itemClass}><Icon name="ticket" /> My bookings</Link>
            )}
            <Link role="menuitem" to="/profile" className={itemClass}><Icon name="user" /> My profile</Link>
            {user.role === 'admin' && (
              <Link role="menuitem" to="/" className={itemClass}><Icon name="pin" /> View website</Link>
            )}
          </div>
          <div className="my-2 border-t border-slate-100" />
          <button role="menuitem" onClick={doLogout} className={`${itemClass} text-red-600 hover:bg-red-50 hover:text-red-700`}>
            <Icon name="logout" /> Log out
          </button>
        </div>
      )}
    </div>
  );
}
