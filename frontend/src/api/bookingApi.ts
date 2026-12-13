import { apiRequest } from './client';
import type { Booking, MyBooking } from '../types';

export async function bookEventApi(eventId: string, tickets: number): Promise<Booking> {
  const res = await apiRequest<{ booking: Booking }>(`/events/${eventId}/book`, {
    method: 'POST',
    body: JSON.stringify({ tickets }),
  });
  return res.booking;
}

export async function fetchMyBookingsApi(): Promise<MyBooking[]> {
  const res = await apiRequest<{ bookings: MyBooking[] }>('/bookings/me');
  return res.bookings;
}

export async function cancelBookingApi(bookingId: string): Promise<Booking> {
  const res = await apiRequest<{ booking: Booking }>(`/bookings/${bookingId}/cancel`, {
    method: 'POST',
  });
  return res.booking;
}
