import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { Logo } from '../../components/Layout';
import { UserMenu } from '../../components/UserMenu';
import { useAuth } from '../../context/AuthContext';

const links = [
  { to: '/admin', label: 'Dashboard', icon: 'grid', end: true },
  { to: '/admin/bookings', label: 'Bookings', icon: 'ticket' },
  { to: '/admin/offerings', label: 'Offerings', icon: 'calendar' },
  { to: '/admin/catalog', label: 'Routes & tours', icon: 'layers' },
  { to: '/admin/destinations', label: 'Destinations', icon: 'pin' },
  { to: '/admin/users', label: 'Users & admins', icon: 'users' },
  { to: '/admin/enquiries', label: 'Enquiries', icon: 'mail' },
] as const;

export default function AdminLayout() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <aside className="bg-navy-950 text-slate-300 lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:shrink-0">
        <div className="flex h-16 items-center justify-between px-4">
          <Logo light />
          <button className="rounded-lg p-2 text-white hover:bg-white/10 lg:hidden" onClick={() => setOpen((o) => !o)} aria-label="Toggle admin menu" aria-expanded={open}>
            <Icon name="menu" className="h-5 w-5" />
          </button>
        </div>
        <nav className={`${open ? 'block' : 'hidden'} space-y-1 px-3 pb-4 lg:block`} aria-label="Admin">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={'end' in l}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-gradient-to-r from-teal-500 to-cyan-600 text-white shadow-lg shadow-teal-900/40'
                    : 'hover:translate-x-1 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <Icon name={l.icon} className="h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:scale-110" />
              {l.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-50 px-3 py-1 text-xs font-semibold text-navy-700">
            <Icon name="shield" className="h-3.5 w-3.5" /> Admin
          </span>
          {user && <UserMenu user={user} />}
        </header>
        <main key={location.pathname} className="animate-page-in p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
