import { useEffect, useState } from 'react';
import { bookEventTickets, getEventDetails } from '../api/client';
import { BookingModal } from '../components/BookingModal';
import { CalendarIcon, MapPinIcon } from '../components/Icons';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useAuth } from '../context/useAuth';
import { getShowcaseEvents } from '../data/showcaseEvents';
import { useCurrentTimeMs } from '../hooks/useCurrentTimeMs';
import type { EventItem } from '../types/api';

interface EventDetailsPageProps {
  eventId: string;
  onNavigate: (path: string) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function EventDetailsPage({
  eventId,
  onNavigate,
  onToast,
}: EventDetailsPageProps) {
  const { token, roleType } = useAuth();
  const [event, setEvent] = useState<EventItem | null>(() => {
    if (token) {
      return null;
    }
    return getShowcaseEvents().find((item) => item.id === eventId) || null;
  });
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(token));
  const [error, setError] = useState<string | null>(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const nowMs = useCurrentTimeMs();

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!token) {
        const localMatch =
          getShowcaseEvents().find((item) => item.id === eventId) || null;
        setEvent(localMatch);
        setError(localMatch ? null : 'Event not found.');
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      try {
        const data = await getEventDetails(token, eventId);
        if (!cancelled) {
          setEvent(data);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Unable to load event.',
          );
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
  }, [token, eventId]);

  if (isLoading) {
    return <LoadingSpinner label="Loading event details..." />;
  }

  if (error || !event) {
    return (
      <div className="mx-auto my-12 max-w-xl rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center">
        <h1 className="text-xl font-bold text-rose-900">Event Unavailable</h1>
        <p className="mt-2 text-sm text-rose-700">
          {error || 'This event could not be found.'}
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/events')}
          className="mt-5 rounded-xl bg-rose-700 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to Events
        </button>
      </div>
    );
  }

  const isStarted = new Date(event.event_date).getTime() <= nowMs;
  const isSoldOut = event.available_seats <= 0;
  const bookingDisabled = isStarted || isSoldOut || roleType === 'admin';

  return (
    <div className="bg-slate-50">
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onNavigate('/events')}
          className="mb-6 text-sm font-semibold text-indigo-600 hover:text-indigo-800"
        >
          ← Back to Upcoming Events
        </button>

        <article className="animate-fade-up overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="animate-gradient-flow h-2 w-full bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-amber-400" />
          <div className="p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 capitalize">
                {event.category}
              </span>
              <span className="rounded-lg bg-slate-100 px-3 py-1 font-mono text-xs font-semibold text-slate-600">
                {event.event_code}
              </span>
            </div>

            <h1 className="mt-4 text-3xl font-extrabold text-slate-900 sm:text-4xl">
              {event.name}
            </h1>

            <p className="mt-4 text-base leading-relaxed text-slate-600">
              {event.description || 'No additional description provided.'}
            </p>

            <div className="mt-8 grid gap-4 rounded-2xl bg-slate-50 p-5 sm:grid-cols-2">
              <div className="flex items-center gap-3 text-sm text-slate-700">
                <MapPinIcon className="h-5 w-5 text-indigo-600" />
                <div>
                  <span className="block text-xs text-slate-500">Venue</span>
                  <span className="font-semibold text-slate-900">
                    {event.venue}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3 text-sm text-slate-700">
                <CalendarIcon className="h-5 w-5 text-violet-600" />
                <div>
                  <span className="block text-xs text-slate-500">
                    Date & Time
                  </span>
                  <span className="font-semibold text-slate-900">
                    {new Date(event.event_date).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-6 border-t border-slate-100 pt-6">
              <div>
                <span className="text-xs font-semibold text-slate-500 uppercase">
                  Ticket Price
                </span>
                <p className="text-3xl font-extrabold text-slate-900">
                  ${Number(event.ticket_price).toFixed(2)}
                </p>
                <p className="mt-1 text-sm font-medium text-slate-600">
                  {event.available_seats} of {event.total_seats} seats remaining
                </p>
              </div>

              <button
                type="button"
                disabled={bookingDisabled}
                onClick={() => setBookingOpen(true)}
                className={`rounded-xl px-6 py-3.5 text-sm font-bold transition ${
                  bookingDisabled
                    ? 'cursor-not-allowed bg-slate-100 text-slate-400'
                    : 'animate-gradient-flow bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5'
                }`}
              >
                {isStarted
                  ? 'Event Started'
                  : isSoldOut
                    ? 'Sold Out'
                    : roleType === 'admin'
                      ? 'Customer Only'
                      : 'Book Tickets'}
              </button>
            </div>
          </div>
        </article>

        <BookingModal
          event={bookingOpen ? event : null}
          requiresAuth={!token}
          onRequireAuth={() => onNavigate('/auth')}
          onClose={() => setBookingOpen(false)}
          onConfirmBook={async (id, tickets) => {
            if (!token) {
              throw new Error('Authentication required');
            }
            const booking = await bookEventTickets(token, id, tickets);
            setEvent((prev) =>
              prev
                ? {
                    ...prev,
                    available_seats: Math.max(
                      0,
                      prev.available_seats - tickets,
                    ),
                  }
                : prev,
            );
            onToast('success', 'Booking confirmed!');
            return booking;
          }}
          onGoToBookings={() => onNavigate('/bookings')}
        />
      </div>
    </div>
  );
}
