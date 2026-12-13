import { apiRequest } from './client';
import type { EventItem } from '../types';

export interface EventFilterValues {
  name: string;
  venue: string;
  category: string;
  from: string;
  to: string;
  minPrice: string;
  maxPrice: string;
}

export const emptyEventFilters: EventFilterValues = {
  name: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
};

export function hasActiveEventFilters(filters: EventFilterValues): boolean {
  return Object.values(filters).some((v) => v.trim() !== '');
}

export async function fetchUpcomingEvents(): Promise<EventItem[]> {
  const res = await apiRequest<{ events: EventItem[] }>('/events');
  return res.events;
}

export async function searchEvents(filters: EventFilterValues): Promise<EventItem[]> {
  if (!hasActiveEventFilters(filters)) {
    return fetchUpcomingEvents();
  }

  const params = new URLSearchParams();
  if (filters.name.trim()) params.set('name', filters.name.trim());
  if (filters.venue.trim()) params.set('venue', filters.venue.trim());
  if (filters.category.trim()) params.set('category', filters.category.trim());
  if (filters.from.trim()) params.set('from', filters.from.trim());
  if (filters.to.trim()) params.set('to', filters.to.trim());
  if (filters.minPrice.trim()) params.set('minPrice', filters.minPrice.trim());
  if (filters.maxPrice.trim()) params.set('maxPrice', filters.maxPrice.trim());

  const res = await apiRequest<{ events: EventItem[] }>(`/events/search?${params.toString()}`);
  return res.events;
}

export interface CreateEventPayload {
  code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  price: number;
  seatsAvailable: number;
}

export type UpdateEventPayload = Partial<Omit<CreateEventPayload, 'seatsAvailable'>>;

export async function createEventApi(payload: CreateEventPayload): Promise<EventItem> {
  const res = await apiRequest<{ event: EventItem }>('/events', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.event;
}

export async function updateEventApi(id: string, payload: UpdateEventPayload): Promise<EventItem> {
  const res = await apiRequest<{ event: EventItem }>(`/events/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return res.event;
}

export async function deleteEventApi(id: string): Promise<void> {
  await apiRequest<void>(`/events/${id}`, {
    method: 'DELETE',
  });
}

export async function addSeatsApi(id: string, seats: number): Promise<EventItem> {
  const res = await apiRequest<{ event: EventItem }>(`/events/${id}/add-seats`, {
    method: 'POST',
    body: JSON.stringify({ seats }),
  });
  return res.event;
}
