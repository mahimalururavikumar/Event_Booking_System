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
