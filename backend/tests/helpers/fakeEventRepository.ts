import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import {
  CreateEventInput,
  EventRecord,
  EventRepository,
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
