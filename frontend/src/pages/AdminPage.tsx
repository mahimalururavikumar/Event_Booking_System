import { useCallback, useEffect, useState } from 'react';
import {
  addSeatsApi,
  createEventApi,
  deleteEventApi,
  fetchUpcomingEvents,
  updateEventApi,
  type CreateEventPayload,
  type UpdateEventPayload,
} from '../api/eventApi';
import { AddSeatsForm } from '../components/AddSeatsForm';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EventForm } from '../components/EventForm';
import { Spinner } from '../components/Spinner';
import { Toast, type ToastMessage } from '../components/Toast';
import type { EventItem } from '../types';
import { formatDateTime, formatPrice } from '../utils/format';

export function AdminPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<EventItem | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchUpcomingEvents();
      setEvents(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const handleCreate = async (payload: CreateEventPayload) => {
    const created = await createEventApi(payload);
    setToast({ id: Date.now(), type: 'success', text: `Created ${created.name}.` });
    await loadEvents();
  };

  const handleUpdate = async (payload: UpdateEventPayload) => {
    if (!editingEvent) return;
    const updated = await updateEventApi(editingEvent.id, payload);
    setEditingEvent(null);
    setToast({ id: Date.now(), type: 'success', text: `Updated ${updated.name}.` });
    await loadEvents();
  };

  const handleDelete = async () => {
    if (!deletingEvent) return;
    const name = deletingEvent.name;
    await deleteEventApi(deletingEvent.id);
    setDeletingEvent(null);
    setToast({ id: Date.now(), type: 'success', text: `Deleted ${name}.` });
    await loadEvents();
  };

  const handleAddSeats = async (event: EventItem, seats: number) => {
    const updated = await addSeatsApi(event.id, seats);
    setToast({
      id: Date.now(),
      type: 'success',
      text: `Added ${seats} seats to ${updated.name} (${updated.seatsAvailable} available).`,
    });
    await loadEvents();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin Console</h1>
        <p className="mt-1 text-sm text-slate-600">
          Create, edit, delete, and add seats for upcoming events.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">Create new event</h2>
        <EventForm mode="create" onSubmit={handleCreate} />
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">Manage upcoming events</h2>

        {loading && <Spinner label="Loading events..." />}

        {!loading && error && (
          <div
            role="alert"
            className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadEvents()}
              className="rounded-md border border-rose-300 bg-white px-3 py-1 font-medium text-rose-800"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && events.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
            No upcoming events yet. Create one above.
          </div>
        )}

        {!loading && !error && events.length > 0 && (
          <div className="space-y-4">
            {events.map((event) => (
              <article
                key={event.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                      {event.code}
                    </span>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium capitalize text-indigo-700">
                      {event.category}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">{event.name}</h3>
                  <p className="text-sm text-slate-600">
                    {event.venue} · {formatDateTime(event.dateTime)} · {formatPrice(event.price)} ·{' '}
                    <span className="font-medium text-slate-800">
                      {event.seatsAvailable} seats
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <AddSeatsForm
                    eventName={event.name}
                    onAddSeats={(seats) => handleAddSeats(event, seats)}
                  />
                  <button
                    type="button"
                    onClick={() => setEditingEvent(event)}
                    className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingEvent(event)}
                    className="rounded-md border border-rose-300 px-3 py-1.5 text-sm font-medium text-rose-700 hover:bg-rose-50"
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {editingEvent && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-event-title"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <h2 id="edit-event-title" className="mb-4 text-lg font-bold text-slate-900">
              Edit event: {editingEvent.name}
            </h2>
            <EventForm
              key={editingEvent.id}
              mode="edit"
              initialEvent={editingEvent}
              onSubmit={handleUpdate}
              onCancel={() => setEditingEvent(null)}
            />
          </div>
        </div>
      )}

      {deletingEvent && (
        <ConfirmDialog
          key={deletingEvent.id}
          title="Delete event"
          message={`Delete "${deletingEvent.name}" (${deletingEvent.code})? Events with existing bookings cannot be deleted.`}
          confirmLabel="Confirm delete"
          confirmTone="danger"
          onClose={() => setDeletingEvent(null)}
          onConfirm={handleDelete}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
