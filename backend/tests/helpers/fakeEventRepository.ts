import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import {
  CreateEventInput,
  EventRecord,
  EventRepository,
  EventSearchFilters,
} from '../../src/repositories/eventRepository';
import { ConflictError } from '../../src/utils/errors';

export class FakeEventRepository implements EventRepository {
  private readonly events: EventRecord[] = [];

  async findByCode(code: string): Promise<EventRecord | null> {
    const normalized = code.trim().toUpperCase();
    return this.events.find((e) => e.code === normalized) ?? null;
  }

  async findUpcoming(now: Date): Promise<EventRecord[]> {
    return this.events
      .filter((e) => e.dateTime.getTime() > now.getTime())
      .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime())
      .map((e) => ({ ...e, price: new Prisma.Decimal(e.price) }));
  }

  async search(filters: EventSearchFilters, now: Date): Promise<EventRecord[]> {
    return this.events
      .filter((e) => {
        if (e.dateTime.getTime() <= now.getTime()) return false;
        if (filters.name && !e.name.toLowerCase().includes(filters.name.toLowerCase())) {
          return false;
        }
        if (filters.venue && !e.venue.toLowerCase().includes(filters.venue.toLowerCase())) {
          return false;
        }
        if (filters.category && e.category.toLowerCase() !== filters.category.toLowerCase()) {
          return false;
        }
        if (filters.from && e.dateTime.getTime() < filters.from.getTime()) return false;
        if (filters.to && e.dateTime.getTime() > filters.to.getTime()) return false;
        const priceNum = e.price.toNumber();
        if (filters.minPrice !== undefined && priceNum < filters.minPrice) return false;
        if (filters.maxPrice !== undefined && priceNum > filters.maxPrice) return false;
        return true;
      })
      .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime())
      .map((e) => ({ ...e, price: new Prisma.Decimal(e.price) }));
  }

  async create(data: CreateEventInput): Promise<EventRecord> {
    const normalized = data.code.trim().toUpperCase();
    if (this.events.some((e) => e.code === normalized)) {
      throw new ConflictError('Event code already exists', 'EVENT_CODE_EXISTS');
    }

    const record: EventRecord = {
      id: crypto.randomUUID(),
      code: normalized,
      name: data.name,
      venue: data.venue,
      category: data.category,
      dateTime: new Date(data.dateTime),
      price: new Prisma.Decimal(data.price),
      seatsAvailable: data.seatsAvailable,
    };
    this.events.push(record);
    return { ...record, price: new Prisma.Decimal(record.price) };
  }

  getAll(): EventRecord[] {
    return this.events.map((e) => ({ ...e, price: new Prisma.Decimal(e.price) }));
  }
}
