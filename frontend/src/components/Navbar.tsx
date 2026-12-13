import { useState } from 'react';
import { useAuth } from '../context/useAuth';
import { MenuIcon, ShieldIcon, TicketIcon, XIcon } from './Icons';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function Navbar({ currentPath, onNavigate }: NavbarProps) {
  const { customer, admin, roleType, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAuthenticated = Boolean(customer || admin);

  const navItems = [
    { label: 'Home', path: '/', show: true },
    { label: 'Events', path: '/events', show: true },
    { label: 'My Bookings', path: '/bookings', show: roleType === 'customer' },
    { label: 'Admin Console', path: '/admin', show: roleType === 'admin' },
  ].filter((item) => item.show);

  const go = (path: string) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/92 text-white shadow-lg shadow-slate-950/30 backdrop-blur-xl">
      <div
        aria-hidden="true"
        className="animate-gradient-flow h-0.5 w-full bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-amber-400"
      />
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => go('/')}
          className="group flex min-w-0 items-center gap-2.5 text-left focus:outline-none sm:gap-3"
        >
          <span className="animate-gradient-flow flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white shadow-lg shadow-indigo-500/30 transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3 sm:h-10 sm:w-10">
            <TicketIcon className="h-5 w-5" />
          </span>
          <div className="truncate">
            <span className="block text-sm font-extrabold tracking-tight text-white sm:text-base">
              EventSphere
            </span>
            <span className="hidden text-[11px] font-medium text-indigo-200/80 sm:block">
              Live Events & Ticketing
            </span>
          </div>
        </button>

        <nav
          className="hidden items-center gap-1 rounded-2xl border border-white/10 bg-white/5 p-1 backdrop-blur-md md:flex"
          aria-label="Main navigation"
        >
          {navItems.map((item) => {
            const active =
              currentPath === item.path ||
              (item.path === '/events' && currentPath.startsWith('/events/'));
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => go(item.path)}
                className={`rounded-xl px-4 py-1.5 text-sm font-semibold transition-all duration-200 ${
                  active
                    ? 'animate-gradient-flow bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 text-white shadow-md shadow-indigo-500/25'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {isAuthenticated ? (
            <>
              <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-slate-100">
                {admin ? (
                  <>
                    <ShieldIcon className="h-4 w-4 text-violet-300" />
                    <span>
                      {admin.full_name || admin.email} ({admin.role})
                    </span>
                  </>
                ) : (
                  <span>{customer?.full_name || customer?.email}</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  logout();
                  go('/');
                }}
                className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-sm font-semibold text-slate-200 transition hover:border-rose-400/40 hover:bg-rose-500/20 hover:text-rose-200"
              >
                Log out
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => go('/auth')}
              className="animate-gradient-flow rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 px-4.5 py-2.5 text-sm font-bold text-white shadow-lg shadow-indigo-500/30 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-indigo-500/45"
            >
              Sign In / Register
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="rounded-xl border border-white/15 bg-white/5 p-2 text-slate-200 md:hidden"
        >
          {mobileOpen ? <XIcon /> : <MenuIcon />}
        </button>
      </div>

      {mobileOpen && (
        <div className="animate-fade-up border-t border-white/10 bg-slate-950/95 px-4 py-4 md:hidden">
          <div className="flex flex-col gap-2">
            {navItems.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => go(item.path)}
                className={`rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold ${
                  currentPath === item.path
                    ? 'bg-white/15 text-white'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                {item.label}
              </button>
            ))}
            <hr className="my-2 border-white/10" />
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => {
                  logout();
                  go('/');
                }}
                className="rounded-xl bg-rose-500/20 px-3.5 py-2.5 text-left text-sm font-semibold text-rose-200"
              >
                Log out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => go('/auth')}
                className="rounded-xl bg-gradient-to-r from-indigo-500 to-fuchsia-500 px-3.5 py-2.5 text-center text-sm font-bold text-white"
              >
                Sign In / Register
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
