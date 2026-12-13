import { Prisma, PrismaClient } from '@prisma/client';
import { ConflictError } from '../utils/errors';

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

export interface EventRepository {
  findByCode(code: string): Promise<EventRecord | null>;
  findUpcoming(now: Date): Promise<EventRecord[]>;
  create(data: CreateEventInput): Promise<EventRecord>;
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
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictError('Event code already exists', 'EVENT_CODE_EXISTS');
      }
      throw err;
    }
  }
}
