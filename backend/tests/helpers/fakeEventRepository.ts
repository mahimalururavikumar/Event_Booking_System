import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import {
  CreateEventInput,
  EventRecord,
  EventRepository,
  EventSearchFilters,
  UpdateEventInput,
} from '../../src/repositories/eventRepository';
import { ConflictError, NotFoundError } from '../../src/utils/errors';

export class FakeEventRepository implements EventRepository {
  private readonly events: EventRecord[] = [];
  private bookingChecker: (eventId: string) => boolean = () => false;

  setBookingChecker(checker: (eventId: string) => boolean): void {
    this.bookingChecker = checker;
  }

  decrementSeatsIfAvailable(eventId: string, tickets: number): boolean {
    const event = this.events.find((e) => e.id === eventId);
    if (!event || event.seatsAvailable < tickets) {
      return false;
    }
    event.seatsAvailable -= tickets;
    return true;
  }

  async findById(id: string): Promise<EventRecord | null> {
    const found = this.events.find((e) => e.id === id);
    return found ? { ...found, price: new Prisma.Decimal(found.price) } : null;
  }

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

  async update(id: string, data: UpdateEventInput): Promise<EventRecord> {
    const idx = this.events.findIndex((e) => e.id === id);
    if (idx === -1) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }

    const current = this.events[idx];
    const nextCode = data.code !== undefined ? data.code.trim().toUpperCase() : current.code;
    if (this.events.some((e) => e.id !== id && e.code === nextCode)) {
      throw new ConflictError('Event code already exists', 'EVENT_CODE_EXISTS');
    }

    const updated: EventRecord = {
      ...current,
      ...data,
      code: nextCode,
      dateTime: data.dateTime ? new Date(data.dateTime) : current.dateTime,
      price: data.price !== undefined ? new Prisma.Decimal(data.price) : current.price,
    };
    this.events[idx] = updated;
    return { ...updated, price: new Prisma.Decimal(updated.price) };
  }

  async addSeats(id: string, seats: number): Promise<EventRecord> {
    const event = this.events.find((e) => e.id === id);
    if (!event) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }
    event.seatsAvailable += seats;
    return { ...event, price: new Prisma.Decimal(event.price) };
  }

  async hasBookings(id: string): Promise<boolean> {
    return this.bookingChecker(id);
  }

  async delete(id: string): Promise<void> {
    const idx = this.events.findIndex((e) => e.id === id);
    if (idx === -1) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }
    this.events.splice(idx, 1);
  }

  getAll(): EventRecord[] {
    return this.events.map((e) => ({ ...e, price: new Prisma.Decimal(e.price) }));
  }
}
