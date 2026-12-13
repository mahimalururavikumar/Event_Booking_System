import type { EventItem } from '../types';
import { formatDateTime, formatPrice, isEventSoldOut, isEventStarted } from '../utils/format';

export function EventCard({
  event,
  onBook,
}: {
  event: EventItem;
  onBook: (event: EventItem) => void;
}) {
  const soldOut = isEventSoldOut(event.seatsAvailable);
  const started = isEventStarted(event.dateTime);
  const bookDisabled = soldOut || started;

  return (
    <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
            {event.code}
          </span>
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium capitalize text-indigo-700">
              {event.category}
            </span>
            {soldOut && (
              <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                Sold out
              </span>
            )}
            {started && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                Started
              </span>
            )}
          </div>
        </div>

        <h2 className="mt-3 text-lg font-semibold text-slate-900">{event.name}</h2>

        <dl className="mt-3 space-y-1 text-sm text-slate-600">
          <div className="flex justify-between gap-2">
            <dt className="text-slate-500">Venue</dt>
            <dd className="text-right font-medium text-slate-800">{event.venue}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-slate-500">Date &amp; time</dt>
            <dd className="text-right font-medium text-slate-800">
              {formatDateTime(event.dateTime)}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-slate-500">Price</dt>
            <dd className="text-right font-semibold text-slate-900">{formatPrice(event.price)}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-slate-500">Seats left</dt>
            <dd className="text-right font-medium text-slate-800">{event.seatsAvailable}</dd>
          </div>
        </dl>
      </div>

      <button
        type="button"
        disabled={bookDisabled}
        onClick={() => onBook(event)}
        className="mt-5 w-full rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
      >
        Book
      </button>
    </article>
  );
}
