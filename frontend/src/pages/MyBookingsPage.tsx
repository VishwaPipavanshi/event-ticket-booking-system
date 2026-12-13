import { useEffect, useState } from 'react';
import { cancelBooking, listMyBookings } from '../api/client';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CalendarIcon, MapPinIcon, TicketIcon } from '../components/Icons';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { TicketQrCode } from '../components/TicketQrCode';
import { useAuth } from '../context/useAuth';
import { useCurrentTimeMs } from '../hooks/useCurrentTimeMs';
import type { BookingItem } from '../types/api';

interface MyBookingsPageProps {
  onNavigate: (path: string) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function MyBookingsPage({ onNavigate, onToast }: MyBookingsPageProps) {
  const { token } = useAuth();
  const nowMs = useCurrentTimeMs();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<BookingItem | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  useEffect(() => {
    if (!token) {
      return;
    }
    let cancelled = false;
    async function init() {
      if (!token) {
        return;
      }
      try {
        const items = await listMyBookings(token);
        if (!cancelled) {
          setBookings(items);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Could not load bookings.',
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
  }, [token]);

  const handleConfirmCancel = async () => {
    if (!token || !cancelTarget) {
      return;
    }
    setIsCancelling(true);
    try {
      const updated = await cancelBooking(token, cancelTarget.id);
      setBookings((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      onToast('success', 'Booking cancelled and seats restored.');
      setCancelTarget(null);
    } catch (err) {
      onToast(
        'error',
        err instanceof Error ? err.message : 'Could not cancel booking.',
      );
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div className="bg-slate-50">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="animate-fade-up mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold tracking-wider text-indigo-600 uppercase">
              Digital Passes
            </span>
            <h1 className="mt-1 text-3xl font-extrabold text-slate-900 sm:text-4xl">
              My Bookings
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Your confirmed event tickets, scannable entry QR passes, and
              eligible cancellations.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/events')}
            className="animate-gradient-flow rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm"
          >
            Browse Events
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="animate-shake mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800"
          >
            {error}
          </div>
        )}

        {isLoading ? (
          <LoadingSpinner label="Loading your ticket passes..." />
        ) : bookings.length === 0 ? (
          <div className="animate-fade-up rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <TicketIcon className="mx-auto h-10 w-10 text-slate-300" />
            <h2 className="mt-4 text-lg font-bold text-slate-900">
              No bookings yet
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Explore upcoming events and reserve your first tickets.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/events')}
              className="mt-5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Find Events
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {bookings.map((booking, idx) => {
              const eventNotStarted =
                new Date(booking.event_snapshot.event_date).getTime() > nowMs;
              const canCancel =
                booking.status === 'confirmed' && eventNotStarted;
              const staggerClass = `stagger-${(idx % 6) + 1}`;
              const isConfirmed = booking.status === 'confirmed';

              return (
                <article
                  key={booking.id}
                  className={`animate-fade-up ${staggerClass} relative overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl`}
                >
                  <div
                    aria-hidden="true"
                    className={`h-1.5 w-full ${
                      isConfirmed
                        ? 'animate-gradient-flow bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-emerald-400'
                        : 'bg-slate-300'
                    }`}
                  />

                  <div className="grid md:grid-cols-12">
                    <div className="flex flex-col justify-between p-6 md:col-span-8">
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span
                            className={`rounded-full px-3 py-0.5 text-xs font-bold capitalize ${
                              isConfirmed
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {booking.status}
                          </span>
                          <span className="rounded-md bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-600">
                            {booking.event_snapshot.event_code}
                          </span>
                          <span className="font-mono text-xs text-slate-400">
                            Pass #{booking.id.slice(-8)}
                          </span>
                        </div>

                        <h2 className="mt-3 text-xl font-extrabold text-slate-900">
                          {booking.event_snapshot.name}
                        </h2>

                        <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-600">
                          <span className="inline-flex items-center gap-1.5">
                            <MapPinIcon className="h-4 w-4 text-indigo-500" />
                            {booking.event_snapshot.venue}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <CalendarIcon className="h-4 w-4 text-violet-500" />
                            {new Date(
                              booking.event_snapshot.event_date,
                            ).toLocaleString()}
                          </span>
                        </div>
                      </div>

                      <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-t border-slate-100 pt-4">
                        <div>
                          <span className="text-xs font-medium text-slate-500">
                            {booking.tickets} Ticket(s) × $
                            {Number(booking.ticket_price).toFixed(2)}
                          </span>
                          <p className="text-2xl font-extrabold text-slate-900">
                            ${Number(booking.total_price).toFixed(2)}
                          </p>
                          <p className="text-xs text-slate-400">
                            Booked{' '}
                            {new Date(
                              booking.booking_date,
                            ).toLocaleDateString()}
                          </p>
                        </div>

                        {canCancel && (
                          <button
                            type="button"
                            onClick={() => setCancelTarget(booking)}
                            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
                          >
                            Cancel Booking
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="relative flex flex-col items-center justify-center border-t border-dashed border-slate-200 bg-slate-50/70 p-6 md:col-span-4 md:border-t-0 md:border-l">
                      <span
                        aria-hidden="true"
                        className="absolute -top-3 -left-3 hidden h-6 w-6 rounded-full border border-slate-200 bg-slate-50 md:block"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-3 -left-3 hidden h-6 w-6 rounded-full border border-slate-200 bg-slate-50 md:block"
                      />
                      <div className={isConfirmed ? '' : 'opacity-45 grayscale'}>
                        <TicketQrCode
                          value={`${booking.id}:${booking.event_snapshot.event_code}:${booking.user_id}`}
                          size={96}
                          label={`QR ticket for ${booking.event_snapshot.name}`}
                        />
                      </div>
                      <p className="mt-2.5 text-center text-[11px] font-semibold text-slate-500">
                        {isConfirmed
                          ? 'Present at venue gate'
                          : 'Pass voided'}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <ConfirmDialog
          open={Boolean(cancelTarget)}
          title="Cancel Booking?"
          description={
            cancelTarget
              ? `Are you sure you want to cancel ${cancelTarget.tickets} ticket(s) for ${cancelTarget.event_snapshot.name}? Your seats will be released back to the event.`
              : ''
          }
          confirmLabel="Confirm Cancellation"
          isSubmitting={isCancelling}
          onConfirm={handleConfirmCancel}
          onCancel={() => setCancelTarget(null)}
        />
      </div>
    </div>
  );
}
