import { Prisma, PrismaClient } from '@prisma/client';
import { ConflictError, NotFoundError } from '../utils/errors';

export interface EventRecord {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  price: Prisma.Decimal;
  seatsAvailable: number;
}

export interface CreateEventInput {
  code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  price: Prisma.Decimal;
  seatsAvailable: number;
}

export type UpdateEventInput = Partial<Omit<CreateEventInput, 'seatsAvailable'>>;

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  from?: Date;
  to?: Date;
  minPrice?: number;
  maxPrice?: number;
}

export interface EventRepository {
  findById(id: string): Promise<EventRecord | null>;
  findByCode(code: string): Promise<EventRecord | null>;
  findUpcoming(now: Date): Promise<EventRecord[]>;
  search(filters: EventSearchFilters, now: Date): Promise<EventRecord[]>;
  create(data: CreateEventInput): Promise<EventRecord>;
  update(id: string, data: UpdateEventInput): Promise<EventRecord>;
  addSeats(id: string, seats: number): Promise<EventRecord>;
  hasBookings(id: string): Promise<boolean>;
  delete(id: string): Promise<void>;
}

const eventSelect = {
  id: true,
  code: true,
  name: true,
  venue: true,
  category: true,
  dateTime: true,
  price: true,
  seatsAvailable: true,
} as const;

export class PrismaEventRepository implements EventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private handlePersistenceError(err: unknown): never {
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === 'P2002') {
        throw new ConflictError('Event code already exists', 'EVENT_CODE_EXISTS');
      }
      if (err.code === 'P2003') {
        throw new ConflictError('Cannot delete event with existing bookings', 'EVENT_HAS_BOOKINGS');
      }
      if (err.code === 'P2025') {
        throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
      }
    }
    throw err;
  }

  async findById(id: string): Promise<EventRecord | null> {
    return this.prisma.event.findUnique({
      where: { id },
      select: eventSelect,
    });
  }

  async findByCode(code: string): Promise<EventRecord | null> {
    return this.prisma.event.findUnique({
      where: { code: code.trim().toUpperCase() },
      select: eventSelect,
    });
  }

  async findUpcoming(now: Date): Promise<EventRecord[]> {
    return this.prisma.event.findMany({
      where: { dateTime: { gt: now } },
      orderBy: { dateTime: 'asc' },
      select: eventSelect,
    });
  }

  async search(filters: EventSearchFilters, now: Date): Promise<EventRecord[]> {
    const conditions: Prisma.EventWhereInput[] = [{ dateTime: { gt: now } }];

    if (filters.name) {
      conditions.push({ name: { contains: filters.name, mode: 'insensitive' } });
    }
    if (filters.venue) {
      conditions.push({ venue: { contains: filters.venue, mode: 'insensitive' } });
    }
    if (filters.category) {
      conditions.push({ category: { equals: filters.category, mode: 'insensitive' } });
    }
    if (filters.from) {
      conditions.push({ dateTime: { gte: filters.from } });
    }
    if (filters.to) {
      conditions.push({ dateTime: { lte: filters.to } });
    }
    if (filters.minPrice !== undefined) {
      conditions.push({ price: { gte: new Prisma.Decimal(filters.minPrice) } });
    }
    if (filters.maxPrice !== undefined) {
      conditions.push({ price: { lte: new Prisma.Decimal(filters.maxPrice) } });
    }

    return this.prisma.event.findMany({
      where: { AND: conditions },
      orderBy: { dateTime: 'asc' },
      select: eventSelect,
    });
  }

  async create(data: CreateEventInput): Promise<EventRecord> {
    try {
      return await this.prisma.event.create({
        data: {
          code: data.code,
          name: data.name,
          venue: data.venue,
          category: data.category,
          dateTime: data.dateTime,
          price: data.price,
          seatsAvailable: data.seatsAvailable,
        },
        select: eventSelect,
      });
    } catch (err) {
      this.handlePersistenceError(err);
    }
  }

  async update(id: string, data: UpdateEventInput): Promise<EventRecord> {
    try {
      return await this.prisma.event.update({
        where: { id },
        data,
        select: eventSelect,
      });
    } catch (err) {
      this.handlePersistenceError(err);
    }
  }

  async addSeats(id: string, seats: number): Promise<EventRecord> {
    try {
      return await this.prisma.event.update({
        where: { id },
        data: { seatsAvailable: { increment: seats } },
        select: eventSelect,
      });
    } catch (err) {
      this.handlePersistenceError(err);
    }
  }

  async hasBookings(id: string): Promise<boolean> {
    const count = await this.prisma.booking.count({ where: { eventId: id } });
    return count > 0;
  }

  async delete(id: string): Promise<void> {
    try {
      await this.prisma.event.delete({ where: { id } });
    } catch (err) {
      this.handlePersistenceError(err);
    }
  }
}
