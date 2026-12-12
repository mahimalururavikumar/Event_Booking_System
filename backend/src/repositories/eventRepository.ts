import { Prisma, PrismaClient } from '@prisma/client';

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

  async create(data: CreateEventInput): Promise<EventRecord> {
    // TODO (CORE - B1): map Prisma unique-constraint error (P2002) on code to 409 EVENT_CODE_EXISTS
    return this.prisma.event.create({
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
  }
}
