import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import {
  BookingRecord,
  BookingRepository,
  BookingWithEventRecord,
  CreateBookingInput,
} from '../../src/repositories/bookingRepository';
import { ConflictError, NotFoundError, ValidationError } from '../../src/utils/errors';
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

  async findByUserIdWithEvent(userId: string): Promise<BookingWithEventRecord[]> {
    const mine = this.bookings
      .filter((b) => b.userId === userId)
      .sort((a, b) => b.bookedAt.getTime() - a.bookedAt.getTime());

    const results: BookingWithEventRecord[] = [];
    for (const b of mine) {
      const event = await this.eventRepo.findById(b.eventId);
      if (event) {
        results.push({
          ...b,
          pricePerTicket: new Prisma.Decimal(b.pricePerTicket),
          totalPrice: new Prisma.Decimal(b.totalPrice),
          event: {
            id: event.id,
            code: event.code,
            name: event.name,
            venue: event.venue,
            dateTime: new Date(event.dateTime),
          },
        });
      }
    }
    return results;
  }

  async findByIdWithEvent(id: string): Promise<BookingWithEventRecord | null> {
    const booking = this.bookings.find((b) => b.id === id);
    if (!booking) return null;
    const event = await this.eventRepo.findById(booking.eventId);
    if (!event) return null;
    return {
      ...booking,
      pricePerTicket: new Prisma.Decimal(booking.pricePerTicket),
      totalPrice: new Prisma.Decimal(booking.totalPrice),
      event: {
        id: event.id,
        code: event.code,
        name: event.name,
        venue: event.venue,
        dateTime: new Date(event.dateTime),
      },
    };
  }

  async cancelBookingAndReturnSeats(
    bookingId: string,
    eventId: string,
    tickets: number,
    cancelledAt: Date,
  ): Promise<BookingRecord> {
    const booking = this.bookings.find((b) => b.id === bookingId);
    if (!booking) {
      throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
    }
    if (booking.status !== 'CONFIRMED') {
      throw new ConflictError('Booking is already cancelled', 'ALREADY_CANCELLED');
    }

    booking.status = 'CANCELLED';
    booking.cancelledAt = new Date(cancelledAt);
    await this.eventRepo.addSeats(eventId, tickets);

    return {
      ...booking,
      pricePerTicket: new Prisma.Decimal(booking.pricePerTicket),
      totalPrice: new Prisma.Decimal(booking.totalPrice),
    };
  }

  markCancelled(bookingId: string, cancelledAt: Date): void {
    const booking = this.bookings.find((b) => b.id === bookingId);
    if (booking) {
      booking.status = 'CANCELLED';
      booking.cancelledAt = new Date(cancelledAt);
    }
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
