import { useEffect, useRef, useState } from 'react';
import {
  bookEventTickets,
  listUpcomingEvents,
  searchEvents,
} from '../api/client';
import heroEventsImg from '../assets/hero-events.jpg';
import { BookingModal } from '../components/BookingModal';
import { CategoryCharacter } from '../components/CategoryIllustrations';
import { EventCard } from '../components/EventCard';
import { SparklesIcon, TicketIcon } from '../components/Icons';
import { EventSkeletonGrid } from '../components/LoadingSpinner';
import { SearchFilterBar } from '../components/SearchFilterBar';
import { useAuth } from '../context/useAuth';
import {
  EVENT_CATEGORIES,
  filterEventsLocally,
  getShowcaseEvents,
} from '../data/showcaseEvents';
import type { EventItem, EventSearchFilters } from '../types/api';

interface HomePageProps {
  onNavigate: (path: string) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function HomePage({ onNavigate, onToast }: HomePageProps) {
  const { token, customer, admin, roleType } = useAuth();
  const eventsSectionRef = useRef<HTMLElement | null>(null);

  const [events, setEvents] = useState<EventItem[]>(() =>
    token ? [] : getShowcaseEvents(),
  );
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(token));
  const [isSearching, setIsSearching] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!token) {
        setEvents(getShowcaseEvents());
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      try {
        const liveEvents = await listUpcomingEvents(token);
        if (!cancelled) {
          setEvents(liveEvents);
        }
      } catch {
        if (!cancelled) {
          setEvents(getShowcaseEvents());
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const runSearch = async (filters: EventSearchFilters) => {
    setIsSearching(true);
    try {
      if (token) {
        const results = await searchEvents(token, filters);
        setEvents(results);
      } else {
        setEvents(filterEventsLocally(getShowcaseEvents(), filters));
      }
    } catch (err) {
      onToast(
        'error',
        err instanceof Error ? err.message : 'Unable to filter events.',
      );
    } finally {
      setIsSearching(false);
    }
  };

  const handleCategorySelect = async (categoryId: string) => {
    const nextCategory = selectedCategory === categoryId ? '' : categoryId;
    setSelectedCategory(nextCategory);
    await runSearch({ category: nextCategory || undefined });
    eventsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleReset = async () => {
    setSelectedCategory('');
    if (token) {
      setIsSearching(true);
      try {
        setEvents(await listUpcomingEvents(token));
      } finally {
        setIsSearching(false);
      }
    } else {
      setEvents(getShowcaseEvents());
    }
  };

  const handleConfirmBooking = async (eventId: string, tickets: number) => {
    if (!token) {
      throw new Error('Authentication required');
    }
    const booking = await bookEventTickets(token, eventId, tickets);
    setEvents((prev) =>
      prev.map((item) =>
        item.id === eventId
          ? {
              ...item,
              available_seats: Math.max(0, item.available_seats - tickets),
            }
          : item,
      ),
    );
    onToast(
      'success',
      `Booked ${tickets} ticket(s) for ${booking.event_snapshot.name}.`,
    );
    return booking;
  };

  return (
    <div className="bg-slate-50">
      <section className="relative overflow-hidden bg-slate-950 py-16 text-white sm:py-24">
        <div
          aria-hidden="true"
          className="animate-aurora pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-indigo-600/35 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="animate-aurora-reverse pointer-events-none absolute right-0 -bottom-24 h-[28rem] w-[28rem] rounded-full bg-fuchsia-600/25 blur-3xl"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="animate-fade-up lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3.5 py-1.5 text-xs font-bold tracking-wide text-indigo-200 backdrop-blur-sm">
              <SparklesIcon className="h-4 w-4 text-amber-300" />
              <span>EventSphere • Live Experiences & Digital Tickets</span>
            </span>

            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
              Event Ticket Booking System
            </h1>

            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-300">
              Explore unforgettable concerts, high-energy dance galas, gaming
              championships, stadium sports, and stage theatre. Browse upcoming
              shows freely and claim your scannable pass in seconds.
            </p>

            <div className="mt-8 flex flex-wrap gap-3.5">
              <button
                type="button"
                onClick={() =>
                  eventsSectionRef.current?.scrollIntoView({
                    behavior: 'smooth',
                  })
                }
                className="animate-gradient-flow rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-600/30 transition hover:-translate-y-0.5"
              >
                Explore Live Events
              </button>

              {customer ? (
                <button
                  type="button"
                  onClick={() => onNavigate('/bookings')}
                  className="rounded-xl border border-white/20 bg-white/10 px-6 py-3.5 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/15"
                >
                  My Ticket Passes
                </button>
              ) : admin ? (
                <button
                  type="button"
                  onClick={() => onNavigate('/admin')}
                  className="rounded-xl border border-white/20 bg-white/10 px-6 py-3.5 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/15"
                >
                  Open Admin Console
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('/auth')}
                  className="rounded-xl border border-white/20 bg-white/10 px-6 py-3.5 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/15"
                >
                  Sign In to Book
                </button>
              )}
            </div>

            <div className="mt-10 grid max-w-xl grid-cols-3 gap-4 border-t border-white/10 pt-6 text-left">
              <div>
                <p className="text-2xl font-extrabold text-white">8+</p>
                <p className="text-xs text-slate-400">Live Categories</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-indigo-300">
                  Instant
                </p>
                <p className="text-xs text-slate-400">QR Ticket Passes</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-fuchsia-300">
                  Flexible
                </p>
                <p className="text-xs text-slate-400">Easy Cancellations</p>
              </div>
            </div>
          </div>

          <div className="animate-fade-up stagger-2 lg:col-span-5">
            <div className="animate-float-gentle relative overflow-hidden rounded-3xl border border-white/15 bg-slate-900/60 p-3 shadow-2xl shadow-indigo-950/70 backdrop-blur-md">
              <img
                src={heroEventsImg}
                alt="Vibrant live festival stage with cheering crowd and glowing event tickets"
                className="h-72 w-full rounded-2xl object-cover sm:h-80"
              />
              <div className="mt-3 flex items-center justify-between rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-white">
                    <TicketIcon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-bold text-white">Live Seat Discovery</p>
                    <p className="text-slate-400">
                      No sign-up needed to browse
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-500/20 px-2.5 py-1 font-bold text-emerald-300">
                  Open Now
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-14 pb-6 sm:px-6 lg:px-8">
        <div className="animate-fade-up flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold tracking-wider text-indigo-600 uppercase">
              Browse By Vibe
            </span>
            <h2 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Explore Event Categories
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Select a category below to jump straight to matching upcoming
              events.
            </p>
          </div>
          {selectedCategory && (
            <button
              type="button"
              onClick={handleReset}
              className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
            >
              Clear Category Filter ({selectedCategory})
            </button>
          )}
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {EVENT_CATEGORIES.map((cat, idx) => {
            const isActive = selectedCategory === cat.id;
            const staggerClass = `stagger-${(idx % 6) + 1}`;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategorySelect(cat.id)}
                className={`animate-fade-up ${staggerClass} animate-gradient-flow group relative overflow-hidden rounded-3xl bg-gradient-to-br ${cat.gradient} p-5 text-left text-white shadow-md transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl ${cat.glow} ${
                  isActive ? 'ring-4 ring-indigo-400 ring-offset-2' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span
                      className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${cat.badge}`}
                    >
                      {isActive ? 'Selected' : 'Explore'}
                    </span>
                    <h3 className="mt-3 text-xl font-extrabold">{cat.label}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-white/85">
                      {cat.tagline}
                    </p>
                  </div>
                  <div className="shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                    <CategoryCharacter categoryId={cat.id} />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section
        id="explore-events"
        ref={eventsSectionRef}
        className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8"
      >
        <div className="animate-fade-up mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold tracking-wider text-violet-600 uppercase">
              Upcoming Lineup
            </span>
            <h2 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              {selectedCategory
                ? `${selectedCategory.charAt(0).toUpperCase()}${selectedCategory.slice(1)} Events`
                : 'Featured Upcoming Events'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/events')}
            className="text-sm font-bold text-indigo-600 hover:text-indigo-800"
          >
            Open Full Events Directory →
          </button>
        </div>

        <SearchFilterBar
          selectedCategory={selectedCategory}
          onCategoryChange={setSelectedCategory}
          onSearch={runSearch}
          onReset={handleReset}
          isSearching={isSearching}
        />

        <div className="mt-8">
          {isLoading ? (
            <EventSkeletonGrid />
          ) : events.length === 0 ? (
            <div className="animate-fade-up rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <h3 className="text-lg font-bold text-slate-900">
                No matching upcoming events
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                Try another category or reset your filters to view all shows.
              </p>
              <button
                type="button"
                onClick={handleReset}
                className="mt-5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Show All Events
              </button>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((item, idx) => (
                <EventCard
                  key={item.id}
                  event={item}
                  index={idx}
                  canBook={roleType !== 'admin'}
                  onBook={(evt) => setSelectedEvent(evt)}
                  onViewDetails={(id) => onNavigate(`/events/${id}`)}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <BookingModal
        event={selectedEvent}
        requiresAuth={!token}
        onRequireAuth={() => onNavigate('/auth')}
        onClose={() => setSelectedEvent(null)}
        onConfirmBook={handleConfirmBooking}
        onGoToBookings={() => onNavigate('/bookings')}
      />
    </div>
  );
}
