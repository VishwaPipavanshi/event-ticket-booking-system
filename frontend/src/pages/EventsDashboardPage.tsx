import { useEffect, useState } from 'react';
import {
  bookEventTickets,
  listUpcomingEvents,
  searchEvents,
} from '../api/client';
import { BookingModal } from '../components/BookingModal';
import { EventCard } from '../components/EventCard';
import { EventSkeletonGrid } from '../components/LoadingSpinner';
import { SearchFilterBar } from '../components/SearchFilterBar';
import { useAuth } from '../context/useAuth';
import {
  filterEventsLocally,
  getShowcaseEvents,
} from '../data/showcaseEvents';
import type { EventItem, EventSearchFilters } from '../types/api';

interface EventsDashboardPageProps {
  search?: string;
  onNavigate: (path: string) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

function getCategoryFromSearch(search: string): string {
  const params = new URLSearchParams(search);
  return params.get('category') || '';
}

export function EventsDashboardPage({
  search = '',
  onNavigate,
  onToast,
}: EventsDashboardPageProps) {
  const { token, roleType } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<string>(() =>
    getCategoryFromSearch(search),
  );
  const [events, setEvents] = useState<EventItem[]>(() => {
    if (token) {
      return [];
    }
    const cat = getCategoryFromSearch(search);
    const showcase = getShowcaseEvents();
    return cat ? filterEventsLocally(showcase, { category: cat }) : showcase;
  });
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(token));
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  useEffect(() => {
    let cancelled = false;
    const initialCat = getCategoryFromSearch(search);

    async function init() {
      if (!token) {
        const showcase = getShowcaseEvents();
        setSelectedCategory(initialCat);
        setEvents(
          initialCat
            ? filterEventsLocally(showcase, { category: initialCat })
            : showcase,
        );
        setIsLoading(false);
        return;
      }
      setSelectedCategory(initialCat);
      setIsLoading(true);
      try {
        const items = initialCat
          ? await searchEvents(token, { category: initialCat })
          : await listUpcomingEvents(token);
        if (!cancelled) {
          setEvents(items);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Could not load events.',
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [token, search]);

  const loadUpcoming = async () => {
    setSelectedCategory('');
    setIsLoading(true);
    setError(null);
    try {
      if (token) {
        const items = await listUpcomingEvents(token);
        setEvents(items);
      } else {
        setEvents(getShowcaseEvents());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load events.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = async (filters: EventSearchFilters) => {
    setIsSearching(true);
    setError(null);
    try {
      if (token) {
        const items = await searchEvents(token, filters);
        setEvents(items);
      } else {
        setEvents(filterEventsLocally(getShowcaseEvents(), filters));
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not search events.';
      setError(message);
      onToast('error', message);
    } finally {
      setIsSearching(false);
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
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="animate-fade-up mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold tracking-wider text-indigo-600 uppercase">
              Live Schedule
            </span>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Upcoming Events
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Browse upcoming events, filter by category, venue, date, or price,
              and sign in when you are ready to book seats.
            </p>
          </div>
          {roleType === 'customer' ? (
            <button
              type="button"
              onClick={() => onNavigate('/bookings')}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-xs transition hover:border-indigo-200 hover:text-indigo-700"
            >
              My Bookings
            </button>
          ) : !token ? (
            <button
              type="button"
              onClick={() => onNavigate('/auth')}
              className="animate-gradient-flow rounded-xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm"
            >
              Sign In to Book
            </button>
          ) : null}
        </div>

        <SearchFilterBar
          selectedCategory={selectedCategory}
          onCategoryChange={setSelectedCategory}
          onSearch={handleSearch}
          onReset={loadUpcoming}
          isSearching={isSearching}
        />

        {error && (
          <div
            role="alert"
            className="animate-shake mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800"
          >
            {error}
          </div>
        )}

        <div className="mt-8">
          {isLoading ? (
            <EventSkeletonGrid />
          ) : events.length === 0 ? (
            <div className="animate-fade-up rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <h2 className="text-lg font-bold text-slate-900">
                No matching upcoming events
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Try clearing your filters or check back soon for new event
                announcements.
              </p>
              <button
                type="button"
                onClick={loadUpcoming}
                className="mt-5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Show All Upcoming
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

        <BookingModal
          event={selectedEvent}
          requiresAuth={!token}
          onRequireAuth={() => onNavigate('/auth')}
          onClose={() => setSelectedEvent(null)}
          onConfirmBook={handleConfirmBooking}
          onGoToBookings={() => onNavigate('/bookings')}
        />
      </div>
    </div>
  );
}
