import type { MyBooking } from '../types';
import { formatDateTime, formatPrice } from '../utils/format';

export function BookingCard({
  booking,
  onCancel,
}: {
  booking: MyBooking;
  onCancel: (booking: MyBooking) => void;
}) {
  const isConfirmed = booking.status === 'CONFIRMED';

  return (
    <article className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
            {booking.event.code}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              isConfirmed ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
            }`}
          >
            {booking.status}
          </span>
        </div>

        <h2 className="text-lg font-semibold text-slate-900">{booking.event.name}</h2>
        <p className="text-sm text-slate-600">
          {booking.event.venue} · {formatDateTime(booking.event.dateTime)}
        </p>
        <p className="text-xs text-slate-500">Booked on {formatDateTime(booking.bookedAt)}</p>
      </div>

      <div className="flex flex-col items-start gap-2 sm:items-end">
        <p className="text-sm text-slate-600">
          {booking.tickets} ticket{booking.tickets > 1 ? 's' : ''}
        </p>
        <p className="text-lg font-bold text-slate-900">{formatPrice(booking.totalPrice)}</p>

        {booking.canCancel && (
          <button
            type="button"
            onClick={() => onCancel(booking)}
            className="mt-1 rounded-md border border-rose-300 px-3 py-1.5 text-sm font-medium text-rose-700 transition hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-500"
          >
            Cancel booking
          </button>
        )}
      </div>
    </article>
  );
}
