import { useCallback, useEffect, useState } from 'react';
import { cancelBookingApi, fetchMyBookingsApi } from '../api/bookingApi';
import { BookingCard } from '../components/BookingCard';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { SkeletonList } from '../components/SkeletonList';
import { Toast, type ToastMessage } from '../components/Toast';
import type { MyBooking } from '../types';

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<MyBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingCancel, setPendingCancel] = useState<MyBooking | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const reloadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMyBookingsApi();
      setBookings(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load bookings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchMyBookingsApi()
      .then((data) => {
        if (active) setBookings(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load bookings');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleConfirmCancel = async () => {
    if (!pendingCancel) return;
    await cancelBookingApi(pendingCancel.id);
    const eventName = pendingCancel.event.name;
    setPendingCancel(null);
    setToast({
      id: Date.now(),
      type: 'success',
      text: `Cancelled booking for ${eventName}.`,
    });
    await reloadBookings();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Bookings</h1>
        <p className="mt-1 text-sm text-slate-600">
          Review your confirmed and cancelled ticket reservations.
        </p>
      </div>

      {loading && <SkeletonList count={3} layout="stack" testId="bookings-skeleton" />}

      {!loading && error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void reloadBookings()}
            className="rounded-md border border-rose-300 bg-white px-3 py-1 font-medium text-rose-800 hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && bookings.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
          You have no bookings yet.
        </div>
      )}

      {!loading && !error && bookings.length > 0 && (
        <div className="space-y-4">
          {bookings.map((booking) => (
            <BookingCard key={booking.id} booking={booking} onCancel={setPendingCancel} />
          ))}
        </div>
      )}

      {pendingCancel && (
        <ConfirmDialog
          key={pendingCancel.id}
          title="Cancel booking"
          message={`Cancel ${pendingCancel.tickets} ticket${pendingCancel.tickets > 1 ? 's' : ''} for ${pendingCancel.event.name}? Your seats will be released immediately.`}
          confirmLabel="Confirm cancel"
          confirmTone="danger"
          onClose={() => setPendingCancel(null)}
          onConfirm={handleConfirmCancel}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
