import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Icon } from './Icon';

const navItems = [
  { to: '/destinations', label: 'Destinations', icon: 'pin' },
  { to: '/flights', label: 'Flights', icon: 'flight' },
  { to: '/trains', label: 'Trains', icon: 'train' },
  { to: '/buses', label: 'Buses', icon: 'bus' },
  { to: '/tours', label: 'Tours', icon: 'tour' },
  { to: '/contact', label: 'Contact', icon: 'send' },
] as const;

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2" aria-label="TravelVista home">
      <img src="/favicon.svg" alt="" className="h-8 w-8" />
      <span className={`text-lg font-extrabold tracking-tight ${light ? 'text-white' : 'text-navy-900'}`}>
        Travel<span className="text-teal-500">Vista</span>
      </span>
    </Link>
  );
}

/** Styling lives in the `nav-link` utility (index.css); NavLink adds aria-current="page" on the active route. */
const navClass = 'nav-link group';

export function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  const doLogout = () => {
    logout();
    navigate('/');
  };

  const accountLinks = user ? (
    <>
      {user.role === 'admin' ? (
        <NavLink to="/admin" className={navClass}>Admin dashboard</NavLink>
      ) : (
        <NavLink to="/my-bookings" className={navClass}><Icon name="ticket" /> My bookings</NavLink>
      )}
      <NavLink to="/profile" className={navClass}>
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-teal-400 to-navy-700 text-xs font-bold text-white">{user.name.charAt(0).toUpperCase()}</span>
        {user.name.split(' ')[0]}
      </NavLink>
      <button onClick={doLogout} className="btn-ghost btn-sm justify-start">
        <Icon name="logout" /> Log out
      </button>
    </>
  ) : (
    <>
      <NavLink to="/login" className={navClass}>Log in</NavLink>
      <Link to="/register" className="btn-primary btn-sm">Sign up free <Icon name="arrow-right" className="h-3.5 w-3.5" /></Link>
    </>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav className="hidden items-center gap-1 xl:flex" aria-label="Main">
          {navItems.map((n) => (
            <NavLink key={n.to} to={n.to} className={navClass}>
              <Icon name={n.icon} className="h-4 w-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-110" />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="hidden items-center gap-1 xl:flex">{accountLinks}</div>
        <button
          className="rounded-lg p-2 text-navy-900 hover:bg-slate-100 xl:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label="Toggle menu"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>
      {open && (
        <div className="border-t border-slate-200 bg-white xl:hidden">
          <nav className="container-page flex flex-col gap-1 py-3" aria-label="Mobile">
            {navItems.map((n) => (
              <NavLink key={n.to} to={n.to} className={navClass}>
              <Icon name={n.icon} className="h-4 w-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-110" />
              {n.label}
            </NavLink>
            ))}
            <div className="my-2 border-t border-slate-100" />
            {accountLinks}
          </nav>
        </div>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-16 bg-navy-950 text-slate-300">
      <div className="container-page grid gap-8 py-10 sm:grid-cols-3">
        <div>
          <Logo light />
          <p className="mt-3 text-sm text-slate-400">Flights, trains, buses and guided tours across India — booked in minutes.</p>
        </div>
        <div className="text-sm">
          <p className="mb-2 font-semibold text-white">Explore</p>
          <ul className="space-y-1">
            <li><Link to="/flights" className="hover:text-teal-300">Flights</Link></li>
            <li><Link to="/trains" className="hover:text-teal-300">Trains</Link></li>
            <li><Link to="/buses" className="hover:text-teal-300">Buses</Link></li>
            <li><Link to="/tours" className="hover:text-teal-300">Tour packages</Link></li>
          </ul>
        </div>
        <div className="text-sm">
          <p className="mb-2 font-semibold text-white">Help</p>
          <ul className="space-y-1">
            <li><Link to="/contact" className="hover:text-teal-300">Contact us</Link></li>
            <li><Link to="/my-bookings" className="hover:text-teal-300">Manage bookings</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-navy-800 py-4 text-center text-xs text-slate-500">
        TravelVista — college project demo. Payments are simulated; no real money is charged.
      </div>
    </footer>
  );
}

export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
