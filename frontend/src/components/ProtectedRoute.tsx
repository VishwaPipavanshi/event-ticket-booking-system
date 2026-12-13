import type { ReactNode } from 'react';
import { useAuth } from '../context/useAuth';
import type { AccountRoleType } from '../types/api';
import { LoadingSpinner } from './LoadingSpinner';

interface ProtectedRouteProps {
  allowedRole?: AccountRoleType;
  onRedirect: (path: string) => void;
  children: ReactNode;
}

export function ProtectedRoute({
  allowedRole,
  onRedirect,
  children,
}: ProtectedRouteProps) {
  const { isInitializing, customer, admin, roleType } = useAuth();

  if (isInitializing) {
    return <LoadingSpinner label="Verifying your session..." />;
  }

  const isAuthenticated = Boolean(customer || admin);
  if (!isAuthenticated) {
    const target = allowedRole === 'admin' ? '/admin/auth' : '/auth';
    return (
      <section className="animate-fade-up mx-auto my-12 max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">
          Authentication Required
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          {allowedRole === 'admin'
            ? 'Please sign in with an approved administrator account to continue.'
            : 'Please sign in to explore upcoming events and manage your bookings.'}
        </p>
        <button
          type="button"
          onClick={() => onRedirect(target)}
          className="mt-6 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:-translate-y-0.5"
        >
          Go to {allowedRole === 'admin' ? 'Admin Sign In' : 'Sign In'}
        </button>
      </section>
    );
  }

  if (allowedRole && roleType !== allowedRole) {
    return (
      <section className="animate-fade-up mx-auto my-12 max-w-lg rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center">
        <h2 className="text-xl font-bold text-amber-950">Access Restricted</h2>
        <p className="mt-2 text-sm text-amber-800">
          This area is reserved for{' '}
          {allowedRole === 'admin' ? 'administrators' : 'customers'}.
        </p>
        <button
          type="button"
          onClick={() => onRedirect(roleType === 'admin' ? '/admin' : '/events')}
          className="mt-6 rounded-xl bg-amber-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-800"
        >
          Return to Dashboard
        </button>
      </section>
    );
  }

  return <>{children}</>;
}
