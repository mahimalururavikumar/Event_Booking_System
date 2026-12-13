import { BookingStatus, Prisma, PrismaClient } from '@prisma/client';
import { ValidationError } from '../utils/errors';

export interface BookingRecord {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  pricePerTicket: Prisma.Decimal;
  totalPrice: Prisma.Decimal;
  bookedAt: Date;
  status: BookingStatus;
  cancelledAt: Date | null;
}

export interface BookingEventSummary {
  id: string;
  code: string;
  name: string;
  venue: string;
  dateTime: Date;
}

export interface BookingWithEventRecord extends BookingRecord {
  event: BookingEventSummary;
}

export interface CreateBookingInput {
  userId: string;
  eventId: string;
  tickets: number;
  pricePerTicket: Prisma.Decimal;
  totalPrice: Prisma.Decimal;
  bookedAt: Date;
}

export interface BookingRepository {
  createBookingAndDecrementSeats(data: CreateBookingInput): Promise<BookingRecord>;
  findByUserIdWithEvent(userId: string): Promise<BookingWithEventRecord[]>;
}

const bookingSelect = {
  id: true,
  userId: true,
  eventId: true,
  tickets: true,
  pricePerTicket: true,
  totalPrice: true,
  bookedAt: true,
  status: true,
  cancelledAt: true,
} as const;

export class PrismaBookingRepository implements BookingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createBookingAndDecrementSeats(data: CreateBookingInput): Promise<BookingRecord> {
    return this.prisma.$transaction(async (tx) => {
      // Conditional update prevents overselling under concurrent bookings.
      const affected = await tx.$executeRaw`
        UPDATE "Event"
        SET "seatsAvailable" = "seatsAvailable" - ${data.tickets}, "updatedAt" = ${data.bookedAt}
        WHERE id = ${data.eventId} AND "seatsAvailable" >= ${data.tickets}
      `;

      if (affected === 0) {
        throw new ValidationError('Not enough seats available', 'NOT_ENOUGH_SEATS');
      }

      return tx.booking.create({
        data: {
          userId: data.userId,
          eventId: data.eventId,
          tickets: data.tickets,
          pricePerTicket: data.pricePerTicket,
          totalPrice: data.totalPrice,
          bookedAt: data.bookedAt,
          status: 'CONFIRMED',
        },
        select: bookingSelect,
      });
    });
  }

  async findByUserIdWithEvent(userId: string): Promise<BookingWithEventRecord[]> {
    return this.prisma.booking.findMany({
      where: { userId },
      orderBy: [{ bookedAt: 'desc' }, { id: 'desc' }],
      select: {
        ...bookingSelect,
        event: {
          select: {
            id: true,
            code: true,
            name: true,
            venue: true,
            dateTime: true,
          },
        },
      },
    });
  }
}
