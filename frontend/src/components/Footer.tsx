import { EVENT_CATEGORIES } from '../data/showcaseEvents';
import { ShieldIcon, SparklesIcon, TicketIcon } from './Icons';

interface FooterProps {
  onNavigate?: (path: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const go = (path: string) => {
    if (onNavigate) {
      onNavigate(path);
    } else {
      window.history.pushState({}, '', path);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  return (
    <footer className="mt-auto bg-slate-950 text-slate-300">
      <div
        aria-hidden="true"
        className="animate-gradient-flow h-1 w-full bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-amber-400"
      />

      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-fuchsia-600 text-white shadow-md shadow-indigo-500/25">
                <TicketIcon className="h-5 w-5" />
              </span>
              <span className="text-lg font-extrabold text-white">
                EventSphere
              </span>
            </div>
            <p className="text-sm leading-relaxed text-slate-400">
              Your complete destination to discover live concerts, dance galas,
              gaming championships, sports, and cultural experiences with instant
              digital ticket passes.
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/20 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-200">
              <SparklesIcon className="h-3.5 w-3.5 text-amber-300" />
              <span>Instant QR Ticket Passes</span>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold tracking-wider text-white uppercase">
              Explore
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => go('/')}
                  className="transition hover:text-white"
                >
                  Home Experience
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => go('/events')}
                  className="transition hover:text-white"
                >
                  Browse Upcoming Events
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => go('/auth')}
                  className="transition hover:text-white"
                >
                  Customer Sign In / Register
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => go('/bookings')}
                  className="transition hover:text-white"
                >
                  My Tickets & Bookings
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold tracking-wider text-white uppercase">
              Categories
            </h3>
            <div className="mt-4 flex flex-wrap gap-2">
              {EVENT_CATEGORIES.slice(0, 6).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => go(`/events?category=${cat.id}`)}
                  className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-semibold text-slate-300 transition hover:border-indigo-400/40 hover:bg-indigo-500/20 hover:text-white"
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold tracking-wider text-white uppercase">
              Event Organizers
            </h3>
            <p className="mt-4 text-sm text-slate-400">
              Publish upcoming events, manage venue seat capacity, and review
              organizer applications.
            </p>
            <button
              type="button"
              onClick={() => go('/admin/auth')}
              className="mt-4 inline-flex items-center gap-2 rounded-xl border border-violet-400/30 bg-violet-500/15 px-4 py-2.5 text-sm font-bold text-violet-200 transition hover:-translate-y-0.5 hover:bg-violet-500/25 hover:text-white"
            >
              <ShieldIcon className="h-4 w-4 text-violet-300" />
              <span>Admin Portal</span>
            </button>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} EventSphere — Event Ticket Booking System</p>
          <p>Curated Live Experiences • Verified Venue Inventory</p>
        </div>
      </div>
    </footer>
  );
}
