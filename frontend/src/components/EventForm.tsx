import { useState, type FormEvent } from 'react';
import type { CreateEventPayload, UpdateEventPayload } from '../api/eventApi';
import type { EventItem } from '../types';
import { localDateTimeToIsoUtc, toDateTimeLocalValue } from '../utils/format';

const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];

type EventFormSubmit =
  | { mode: 'create'; onSubmit: (payload: CreateEventPayload) => Promise<void> }
  | { mode: 'edit'; initialEvent: EventItem; onSubmit: (payload: UpdateEventPayload) => Promise<void>; onCancel: () => void };

export function EventForm(props: EventFormSubmit) {
  const isEdit = props.mode === 'edit';
  const initial = props.mode === 'edit' ? props.initialEvent : null;

  const [code, setCode] = useState(initial?.code ?? '');
  const [name, setName] = useState(initial?.name ?? '');
  const [venue, setVenue] = useState(initial?.venue ?? '');
  const [category, setCategory] = useState(initial?.category ?? 'concert');
  const [dateTime, setDateTime] = useState(
    initial ? toDateTimeLocalValue(initial.dateTime) : '',
  );
  const [price, setPrice] = useState(initial ? String(initial.price) : '0');
  const [seatsAvailable, setSeatsAvailable] = useState('50');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const idPrefix = isEdit ? 'edit-event' : 'create-event';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const nextErrors: Record<string, string> = {};
    if (!code.trim()) nextErrors.code = 'Event code is required';
    if (!name.trim()) nextErrors.name = 'Event name is required';
    if (!venue.trim()) nextErrors.venue = 'Venue is required';
    if (!category.trim()) nextErrors.category = 'Category is required';

    let isoDateTime = '';
    if (!dateTime) {
      nextErrors.dateTime = 'Date & time is required';
    } else {
      try {
        isoDateTime = localDateTimeToIsoUtc(dateTime);
      } catch {
        nextErrors.dateTime = 'Valid date & time is required';
      }
    }

    const parsedPrice = Number(price);
    if (price.trim() === '' || Number.isNaN(parsedPrice) || parsedPrice < 0) {
      nextErrors.price = 'Price must be 0 or greater';
    }

    const parsedSeats = Number(seatsAvailable);
    if (
      !isEdit &&
      (seatsAvailable.trim() === '' || !Number.isInteger(parsedSeats) || parsedSeats < 0)
    ) {
      nextErrors.seatsAvailable = 'Seats available must be a whole number >= 0';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      if (props.mode === 'edit') {
        await props.onSubmit({
          code: code.trim(),
          name: name.trim(),
          venue: venue.trim(),
          category: category.trim().toLowerCase(),
          dateTime: isoDateTime,
          price: parsedPrice,
        });
      } else {
        await props.onSubmit({
          code: code.trim(),
          name: name.trim(),
          venue: venue.trim(),
          category: category.trim().toLowerCase(),
          dateTime: isoDateTime,
          price: parsedPrice,
          seatsAvailable: parsedSeats,
        });
        setCode('');
        setName('');
        setVenue('');
        setDateTime('');
        setPrice('0');
        setSeatsAvailable('50');
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to save event');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {serverError && (
        <div
          role="alert"
          className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800"
        >
          {serverError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-code`} className="block text-sm font-medium text-slate-700">
            Event code
          </label>
          <input
            id={`${idPrefix}-code`}
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="CONF-2026"
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {errors.code && <p className="mt-1 text-xs text-rose-600">{errors.code}</p>}
        </div>

        <div>
          <label htmlFor={`${idPrefix}-name`} className="block text-sm font-medium text-slate-700">
            Event name
          </label>
          <input
            id={`${idPrefix}-name`}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Tech Summit"
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name}</p>}
        </div>

        <div>
          <label htmlFor={`${idPrefix}-venue`} className="block text-sm font-medium text-slate-700">
            Venue
          </label>
          <input
            id={`${idPrefix}-venue`}
            type="text"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="Main Hall"
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {errors.venue && <p className="mt-1 text-xs text-rose-600">{errors.venue}</p>}
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-category`}
            className="block text-sm font-medium text-slate-700"
          >
            Category
          </label>
          <select
            id={`${idPrefix}-category`}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat[0].toUpperCase() + cat.slice(1)}
              </option>
            ))}
          </select>
          {errors.category && <p className="mt-1 text-xs text-rose-600">{errors.category}</p>}
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-datetime`}
            className="block text-sm font-medium text-slate-700"
          >
            Date &amp; time
          </label>
          <input
            id={`${idPrefix}-datetime`}
            type="datetime-local"
            value={dateTime}
            onChange={(e) => setDateTime(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {errors.dateTime && <p className="mt-1 text-xs text-rose-600">{errors.dateTime}</p>}
        </div>

        <div>
          <label htmlFor={`${idPrefix}-price`} className="block text-sm font-medium text-slate-700">
            Price
          </label>
          <input
            id={`${idPrefix}-price`}
            type="number"
            min="0"
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {errors.price && <p className="mt-1 text-xs text-rose-600">{errors.price}</p>}
        </div>

        {!isEdit && (
          <div>
            <label
              htmlFor={`${idPrefix}-seats`}
              className="block text-sm font-medium text-slate-700"
            >
              Seats available
            </label>
            <input
              id={`${idPrefix}-seats`}
              type="number"
              min="0"
              step="1"
              value={seatsAvailable}
              onChange={(e) => setSeatsAvailable(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {errors.seatsAvailable && (
              <p className="mt-1 text-xs text-rose-600">{errors.seatsAvailable}</p>
            )}
          </div>
        )}
      </div>

      <div className="flex justify-end gap-3">
        {props.mode === 'edit' && (
          <button
            type="button"
            disabled={submitting}
            onClick={props.onCancel}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
        >
          {submitting
            ? 'Saving...'
            : isEdit
              ? 'Save changes'
              : 'Create event'}
        </button>
      </div>
    </form>
  );
}
