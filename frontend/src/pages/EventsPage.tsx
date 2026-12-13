import { useCallback, useEffect, useRef, useState } from 'react';
import { bookEventApi } from '../api/bookingApi';
import {
  emptyEventFilters,
  hasActiveEventFilters,
  searchEvents,
  type EventFilterValues,
} from '../api/eventApi';
import { BookDialog } from '../components/BookDialog';
import { EventCard } from '../components/EventCard';
import { EventFilters } from '../components/EventFilters';
import { SkeletonList } from '../components/SkeletonList';
import { Toast, type ToastMessage } from '../components/Toast';
import type { EventItem } from '../types';

export function EventsPage() {
  const [filters, setFilters] = useState<EventFilterValues>(emptyEventFilters);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const initialLoadDone = useRef(false);

  const loadEvents = useCallback(async (activeFilters: EventFilterValues) => {
    setLoading(true);
    setError(null);
    try {
      const data = await searchEvents(activeFilters);
      setEvents(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!initialLoadDone.current || !hasActiveEventFilters(filters)) {
      initialLoadDone.current = true;
      void loadEvents(filters);
      return;
    }

    const timer = window.setTimeout(() => {
      void loadEvents(filters);
    }, 250);

    return () => window.clearTimeout(timer);
  }, [filters, loadEvents]);

  const handleConfirmBooking = async (event: EventItem, tickets: number) => {
    await bookEventApi(event.id, tickets);
    setSelectedEvent(null);
    setToast({
      id: Date.now(),
      type: 'success',
      text: `Booking confirmed for ${tickets} ticket${tickets > 1 ? 's' : ''} to ${event.name}.`,
    });
    await loadEvents(filters);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Upcoming Events</h1>
        <p className="mt-1 text-sm text-slate-600">
          Browse upcoming events, filter by details, and reserve your seats.
        </p>
      </div>

      <EventFilters
        filters={filters}
        onChange={setFilters}
        onClear={() => setFilters(emptyEventFilters)}
      />

      {loading && <SkeletonList count={6} layout="grid" testId="events-skeleton" />}

      {!loading && error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadEvents(filters)}
            className="rounded-md border border-rose-300 bg-white px-3 py-1 font-medium text-rose-800 hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && events.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
          No upcoming events match your filters.
        </div>
      )}

      {!loading && !error && events.length > 0 && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} onBook={setSelectedEvent} />
          ))}
        </div>
      )}

      {selectedEvent && (
        <BookDialog
          key={selectedEvent.id}
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onConfirm={handleConfirmBooking}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
