import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Logo } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';

const links = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/bookings', label: 'Bookings' },
  { to: '/admin/offerings', label: 'Offerings & availability' },
  { to: '/admin/catalog', label: 'Flights, hotels & tours' },
  { to: '/admin/destinations', label: 'Destinations' },
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/enquiries', label: 'Enquiries' },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <aside className={`bg-navy-950 text-slate-300 lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0`}>
        <div className="flex items-center justify-between p-4">
          <Logo light />
          <button className="rounded p-2 text-white lg:hidden" onClick={() => setOpen((o) => !o)} aria-label="Toggle admin menu" aria-expanded={open}>☰</button>
        </div>
        <nav className={`${open ? 'block' : 'hidden'} space-y-1 px-3 pb-4 lg:block`} aria-label="Admin">
          <p className="px-3 pb-2 text-xs font-semibold tracking-widest text-teal-300 uppercase">Admin</p>
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} onClick={() => setOpen(false)}
              className={({ isActive }) => `block rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-teal-600 text-white' : 'hover:bg-navy-800 hover:text-white'}`}>
              {l.label}
            </NavLink>
          ))}
          <div className="mt-4 border-t border-navy-800 pt-4">
            <NavLink to="/" className="block rounded-lg px-3 py-2 text-sm hover:bg-navy-800">← View website</NavLink>
            <p className="px-3 pt-2 text-xs text-slate-500">Signed in as {user?.email}</p>
            <button className="mt-1 block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-navy-800" onClick={() => { logout(); navigate('/'); }}>Log out</button>
          </div>
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
        <Outlet />
      </main>
    </div>
  );
}
