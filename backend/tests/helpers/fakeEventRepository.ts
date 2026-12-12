import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import {
  CreateEventInput,
  EventRecord,
  EventRepository,
} from '../../src/repositories/eventRepository';

export class FakeEventRepository implements EventRepository {
  private readonly events: EventRecord[] = [];

  async findByCode(code: string): Promise<EventRecord | null> {
    const normalized = code.trim().toUpperCase();
    return this.events.find((e) => e.code === normalized) ?? null;
  }

  async create(data: CreateEventInput): Promise<EventRecord> {
    const record: EventRecord = {
      id: crypto.randomUUID(),
      code: data.code,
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
