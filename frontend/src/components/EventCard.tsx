import { useCurrentTimeMs } from '../hooks/useCurrentTimeMs';
import type { EventItem } from '../types/api';
import { CalendarIcon, MapPinIcon } from './Icons';

interface EventCardProps {
  event: EventItem;
  index?: number;
  canBook?: boolean;
  onBook?: (event: EventItem) => void;
  onViewDetails: (eventId: string) => void;
}

const CATEGORY_COLORS: Record<string, string> = {
  music: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
  dance: 'bg-rose-50 text-rose-700 border-rose-200',
  games: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  concert: 'bg-violet-50 text-violet-700 border-violet-200',
  conference: 'bg-sky-50 text-sky-700 border-sky-200',
  sports: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  theatre: 'bg-amber-50 text-amber-700 border-amber-200',
  comedy: 'bg-yellow-50 text-yellow-800 border-yellow-200',
};

export function EventCard({
  event,
  index = 0,
  canBook = true,
  onBook,
  onViewDetails,
}: EventCardProps) {
  const nowMs = useCurrentTimeMs();
  const isStarted = new Date(event.event_date).getTime() <= nowMs;
  const isSoldOut = event.available_seats <= 0;
  const bookingDisabled = isStarted || isSoldOut || !canBook;

  const occupancyPercent =
    event.total_seats > 0
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round((event.available_seats / event.total_seats) * 100),
          ),
        )
      : 0;

  const badgeStyle =
    CATEGORY_COLORS[event.category.toLowerCase()] ||
    'bg-slate-100 text-slate-700 border-slate-200';

  const staggerClass = `stagger-${(index % 6) + 1}`;

  return (
    <article
      data-testid={`event-card-${event.id}`}
      className={`animate-fade-up ${staggerClass} group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:border-indigo-300 hover:shadow-xl hover:shadow-indigo-500/15`}
    >
      <div
        aria-hidden="true"
        className="animate-gradient-flow h-1.5 w-full bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-amber-400"
      />

      <div className="p-6 pb-4">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold capitalize ${badgeStyle}`}
          >
            {event.category}
          </span>
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold tracking-wide text-slate-600">
            {event.event_code}
          </span>
        </div>

        <h3 className="mt-4 text-xl font-bold tracking-tight text-slate-900 transition-colors group-hover:text-indigo-700">
          {event.name}
        </h3>

        {event.description && (
          <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">
            {event.description}
          </p>
        )}

        <dl className="mt-4 space-y-2 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <MapPinIcon className="h-4 w-4 shrink-0 text-indigo-500" />
            <dd className="truncate font-medium">{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2">
            <CalendarIcon className="h-4 w-4 shrink-0 text-violet-500" />
            <dd>{new Date(event.event_date).toLocaleString()}</dd>
          </div>
        </dl>
      </div>

      <div className="relative flex items-center px-6">
        <span
          aria-hidden="true"
          className="absolute -left-3 h-6 w-6 rounded-full border border-slate-200 bg-slate-50"
        />
        <div className="w-full border-t border-dashed border-slate-200" />
        <span
          aria-hidden="true"
          className="absolute -right-3 h-6 w-6 rounded-full border border-slate-200 bg-slate-50"
        />
      </div>

      <div className="p-6 pt-4">
        <div className="flex items-baseline justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500">
              Ticket Price
            </span>
            <p className="text-2xl font-extrabold text-slate-900">
              ${Number(event.ticket_price).toFixed(2)}
            </p>
          </div>
          <div className="text-right">
            <span className="text-xs font-medium text-slate-500">
              Availability
            </span>
            <p
              className={`text-sm font-bold ${
                isSoldOut
                  ? 'text-rose-600'
                  : occupancyPercent <= 20
                    ? 'text-amber-600'
                    : 'text-emerald-700'
              }`}
            >
              {event.available_seats} / {event.total_seats} seats
            </p>
          </div>
        </div>

        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all duration-700 ease-out ${
              isSoldOut
                ? 'bg-rose-500'
                : occupancyPercent <= 20
                  ? 'bg-amber-500'
                  : 'bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500'
            }`}
            style={{ width: `${occupancyPercent}%` }}
          />
        </div>

        <div className="mt-4 flex gap-2.5">
          <button
            type="button"
            onClick={() => onViewDetails(event.id)}
            className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
          >
            Details
          </button>
          {onBook && (
            <button
              type="button"
              disabled={bookingDisabled}
              onClick={() => onBook(event)}
              className={`flex-1 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-200 ${
                bookingDisabled
                  ? 'cursor-not-allowed bg-slate-100 text-slate-400'
                  : 'animate-gradient-flow bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-md shadow-indigo-500/20 hover:-translate-y-0.5 hover:shadow-lg'
              }`}
            >
              {isStarted
                ? 'Event Started'
                : isSoldOut
                  ? 'Sold Out'
                  : canBook
                    ? 'Book Tickets'
                    : 'Customer Only'}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
