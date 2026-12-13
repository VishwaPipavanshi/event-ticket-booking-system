import { useEffect, useState, type FormEvent } from 'react';
import type { BookingItem, EventItem } from '../types/api';
import { CheckCircleIcon, LockIcon, TicketIcon, XIcon } from './Icons';
import { TicketQrCode } from './TicketQrCode';

interface BookingModalProps {
  event: EventItem | null;
  requiresAuth?: boolean;
  onRequireAuth?: () => void;
  onClose: () => void;
  onConfirmBook: (eventId: string, tickets: number) => Promise<BookingItem>;
  onGoToBookings: () => void;
}

interface BookingModalBodyProps {
  event: EventItem;
  requiresAuth: boolean;
  onRequireAuth?: () => void;
  onClose: () => void;
  onConfirmBook: (eventId: string, tickets: number) => Promise<BookingItem>;
  onGoToBookings: () => void;
}

function BookingModalBody({
  event,
  requiresAuth,
  onRequireAuth,
  onClose,
  onConfirmBook,
  onGoToBookings,
}: BookingModalBodyProps) {
  const [tickets, setTickets] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<BookingItem | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isSubmitting, onClose]);

  const unitPrice = Number(event.ticket_price);
  const estimatedTotal = (unitPrice * tickets).toFixed(2);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!Number.isInteger(tickets) || tickets < 1) {
      setError('Please enter a whole number of at least 1 ticket.');
      return;
    }
    if (tickets > event.available_seats) {
      setError(`Only ${event.available_seats} seat(s) are currently available.`);
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const booking = await onConfirmBook(event.id, tickets);
      setConfirmed(booking);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not complete booking.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-md"
    >
      <div className="animate-scale-in w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="animate-gradient-flow h-1.5 w-full bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-amber-400" />
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span
                className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                  confirmed
                    ? 'animate-pop-ring bg-emerald-50 text-emerald-600'
                    : requiresAuth
                      ? 'bg-amber-50 text-amber-600'
                      : 'bg-indigo-50 text-indigo-600'
                }`}
              >
                {confirmed ? (
                  <CheckCircleIcon className="h-6 w-6" />
                ) : requiresAuth ? (
                  <LockIcon className="h-6 w-6" />
                ) : (
                  <TicketIcon className="h-6 w-6" />
                )}
              </span>
              <div>
                <h2
                  id="booking-modal-title"
                  className="text-xl font-bold text-slate-900"
                >
                  {confirmed
                    ? 'Booking Confirmed'
                    : requiresAuth
                      ? 'Sign In to Book'
                      : 'Reserve Your Tickets'}
                </h2>
                <p className="text-sm text-slate-500">{event.name}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              aria-label="Close booking dialog"
              className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <XIcon className="h-5 w-5" />
            </button>
          </div>

          {requiresAuth ? (
            <div className="animate-fade-up mt-6 space-y-5">
              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 text-sm text-slate-700">
                <p className="font-semibold text-slate-900">
                  Almost there! Register or sign in to lock your seats for{' '}
                  <span className="text-indigo-700">{event.name}</span>.
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Browsing and searching events is always open. Signing in lets
                  us issue your personal digital QR ticket pass.
                </p>
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Continue Browsing
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    if (onRequireAuth) {
                      onRequireAuth();
                    }
                  }}
                  className="animate-gradient-flow rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-bold text-white shadow-md hover:-translate-y-0.5"
                >
                  Sign In / Register
                </button>
              </div>
            </div>
          ) : confirmed ? (
            <div className="animate-fade-up mt-6 space-y-5">
              <div className="relative overflow-hidden rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-indigo-50 p-5 shadow-xs">
                <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-between">
                  <div className="space-y-2 text-sm">
                    <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 uppercase">
                      Digital Pass Ready
                    </span>
                    <p className="font-bold text-slate-900">
                      {confirmed.event_snapshot.name}
                    </p>
                    <p className="text-xs text-slate-600">
                      {confirmed.event_snapshot.venue} •{' '}
                      {new Date(
                        confirmed.event_snapshot.event_date,
                      ).toLocaleString()}
                    </p>
                    <div className="flex gap-4 pt-1 text-xs font-semibold text-slate-700">
                      <span>Tickets: {confirmed.tickets}</span>
                      <span>
                        Total: ${Number(confirmed.total_price).toFixed(2)}
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-slate-500">
                      Ref: {confirmed.id}
                    </p>
                  </div>

                  <TicketQrCode
                    value={`${confirmed.id}:${confirmed.event_snapshot.event_code}:${confirmed.user_id}`}
                    size={88}
                    label={`QR pass for booking ${confirmed.id}`}
                  />
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Browse More Events
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToBookings();
                  }}
                  className="animate-gradient-flow rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-bold text-white shadow-md"
                >
                  View My Bookings
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              {error && (
                <div
                  role="alert"
                  className="animate-shake rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
                >
                  {error}
                </div>
              )}

              <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">
                <div className="flex justify-between">
                  <span>Venue</span>
                  <span className="font-semibold text-slate-900">
                    {event.venue}
                  </span>
                </div>
                <div className="mt-2 flex justify-between">
                  <span>Available Seats</span>
                  <span className="font-semibold text-slate-900">
                    {event.available_seats}
                  </span>
                </div>
                <div className="mt-2 flex justify-between">
                  <span>Price Per Ticket</span>
                  <span className="font-semibold text-slate-900">
                    ${unitPrice.toFixed(2)}
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="booking-ticket-count"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Number of tickets
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease ticket count"
                    onClick={() => setTickets((t) => Math.max(1, t - 1))}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-lg font-bold text-slate-700 transition hover:bg-slate-100"
                  >
                    −
                  </button>
                  <input
                    id="booking-ticket-count"
                    type="number"
                    min={1}
                    max={Math.max(1, event.available_seats)}
                    step={1}
                    value={tickets}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setTickets(Number.isNaN(val) ? 1 : val);
                    }}
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-center text-base font-bold text-slate-900 transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Increase ticket count"
                    onClick={() =>
                      setTickets((t) =>
                        Math.min(Math.max(1, event.available_seats), t + 1),
                      )
                    }
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-lg font-bold text-slate-700 transition hover:bg-slate-100"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-indigo-100 bg-indigo-50/70 px-4 py-3.5">
                <span className="text-sm font-semibold text-indigo-900">
                  Total Amount
                </span>
                <span className="text-2xl font-extrabold text-indigo-700">
                  ${estimatedTotal}
                </span>
              </div>

              <div className="flex justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || event.available_seats <= 0}
                  className="animate-gradient-flow rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-indigo-500/20 transition hover:-translate-y-0.5 disabled:opacity-60"
                >
                  {isSubmitting ? 'Reserving...' : 'Confirm Booking'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function BookingModal(props: BookingModalProps) {
  if (!props.event) {
    return null;
  }
  return (
    <BookingModalBody
      key={props.event.id}
      event={props.event}
      requiresAuth={Boolean(props.requiresAuth)}
      onRequireAuth={props.onRequireAuth}
      onClose={props.onClose}
      onConfirmBook={props.onConfirmBook}
      onGoToBookings={props.onGoToBookings}
    />
  );
}
