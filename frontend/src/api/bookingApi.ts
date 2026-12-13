import { apiRequest } from './client';
import type { Booking } from '../types';

export async function bookEventApi(eventId: string, tickets: number): Promise<Booking> {
  const res = await apiRequest<{ booking: Booking }>(`/events/${eventId}/book`, {
    method: 'POST',
    body: JSON.stringify({ tickets }),
  });
  return res.booking;
}
