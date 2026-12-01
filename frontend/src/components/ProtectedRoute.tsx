import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { Role } from '../lib/types';
import { Spinner } from './ui';

/** Client-side guard for nicer UX. The API enforces the same rules on the server. */
export function ProtectedRoute({ role, children }: { role?: Role; children: ReactNode }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <Spinner label="Checking your session…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (role && user.role !== role) {
    return (
      <div className="container-page py-16 text-center">
        <h1 className="text-2xl font-bold text-navy-900">Access denied</h1>
        <p className="mt-2 text-slate-600">
          {role === 'admin' ? 'This area is only for administrators.' : 'This page is for customer accounts. Admins manage bookings from the dashboard.'}
        </p>
      </div>
    );
  }
  return <>{children}</>;
}
