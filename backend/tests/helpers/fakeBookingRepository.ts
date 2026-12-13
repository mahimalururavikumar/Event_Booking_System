import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import {
  BookingRecord,
  BookingRepository,
  CreateBookingInput,
} from '../../src/repositories/bookingRepository';
import { ValidationError } from '../../src/utils/errors';
import { FakeEventRepository } from './fakeEventRepository';

export class FakeBookingRepository implements BookingRepository {
  private readonly bookings: BookingRecord[] = [];

  constructor(private readonly eventRepo: FakeEventRepository) {}

  async createBookingAndDecrementSeats(data: CreateBookingInput): Promise<BookingRecord> {
    const decremented = this.eventRepo.decrementSeatsIfAvailable(data.eventId, data.tickets);
    if (!decremented) {
      throw new ValidationError('Not enough seats available', 'NOT_ENOUGH_SEATS');
    }

    const record: BookingRecord = {
      id: crypto.randomUUID(),
      userId: data.userId,
      eventId: data.eventId,
      tickets: data.tickets,
      pricePerTicket: new Prisma.Decimal(data.pricePerTicket),
      totalPrice: new Prisma.Decimal(data.totalPrice),
      bookedAt: new Date(data.bookedAt),
      status: 'CONFIRMED',
      cancelledAt: null,
    };

    this.bookings.push(record);
    return {
      ...record,
      pricePerTicket: new Prisma.Decimal(record.pricePerTicket),
      totalPrice: new Prisma.Decimal(record.totalPrice),
    };
  }

  hasBookingsForEvent(eventId: string): boolean {
    return this.bookings.some((b) => b.eventId === eventId);
  }

  getAll(): BookingRecord[] {
    return this.bookings.map((b) => ({
      ...b,
      pricePerTicket: new Prisma.Decimal(b.pricePerTicket),
      totalPrice: new Prisma.Decimal(b.totalPrice),
    }));
  }
}
