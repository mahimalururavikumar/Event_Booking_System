import { BookingStatus } from '@prisma/client';
import { BookingRecord, BookingRepository } from '../repositories/bookingRepository';
import { EventRepository } from '../repositories/eventRepository';
import { Clock } from '../utils/clock';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/errors';

export interface BookingDTO {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  pricePerTicket: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt: string | null;
}

export interface BookingEventSummaryDTO {
  id: string;
  code: string;
  name: string;
  venue: string;
  dateTime: string;
}

export interface MyBookingDTO extends BookingDTO {
  canCancel: boolean;
  event: BookingEventSummaryDTO;
}

export function canCancelBooking(status: BookingStatus, eventDateTime: Date, now: Date): boolean {
  return status === 'CONFIRMED' && eventDateTime.getTime() > now.getTime();
}

export function toBookingDTO(record: BookingRecord): BookingDTO {
  return {
    id: record.id,
    userId: record.userId,
    eventId: record.eventId,
    tickets: record.tickets,
    pricePerTicket: record.pricePerTicket.toNumber(),
    totalPrice: record.totalPrice.toNumber(),
    bookedAt: record.bookedAt.toISOString(),
    status: record.status,
    cancelledAt: record.cancelledAt ? record.cancelledAt.toISOString() : null,
  };
}

export class BookingService {
  constructor(
    private readonly eventRepo: EventRepository,
    private readonly bookingRepo: BookingRepository,
    private readonly clock: Clock,
  ) {}

  /**
   * Books tickets for an upcoming event, snapshots ticket price using Decimal
   * arithmetic, and atomically decrements seatsAvailable inside a transaction.
   */
  async book(userId: string, eventId: string, tickets: number): Promise<BookingDTO> {
    if (!Number.isInteger(tickets) || tickets < 1) {
      throw new ValidationError('Ticket count must be a whole number >= 1', 'INVALID_TICKET_COUNT');
    }

    const event = await this.eventRepo.findById(eventId);
    if (!event) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }

    const now = this.clock.now();
    if (event.dateTime.getTime() <= now.getTime()) {
      throw new ConflictError('Event has already started', 'EVENT_ALREADY_STARTED');
    }

    if (tickets > event.seatsAvailable) {
      throw new ValidationError('Not enough seats available', 'NOT_ENOUGH_SEATS');
    }

    const pricePerTicket = event.price;
    const totalPrice = pricePerTicket.mul(tickets);

    const booking = await this.bookingRepo.createBookingAndDecrementSeats({
      userId,
      eventId,
      tickets,
      pricePerTicket,
      totalPrice,
      bookedAt: now,
    });

    return toBookingDTO(booking);
  }

  /**
   * Lists the caller's bookings newest-first with event summary and derived canCancel flag.
   */
  async listMyBookings(userId: string): Promise<MyBookingDTO[]> {
    const now = this.clock.now();
    const rows = await this.bookingRepo.findByUserIdWithEvent(userId);

    return rows.map((row) => ({
      ...toBookingDTO(row),
      canCancel: canCancelBooking(row.status, row.event.dateTime, now),
      event: {
        id: row.event.id,
        code: row.event.code,
        name: row.event.name,
        venue: row.event.venue,
        dateTime: row.event.dateTime.toISOString(),
      },
    }));
  }

  /**
   * Cancels an owned confirmed booking before the event starts and returns seats.
   * Check order: exists -> owner -> not already cancelled -> event not started.
   */
  async cancel(userId: string, bookingId: string): Promise<BookingDTO> {
    const booking = await this.bookingRepo.findByIdWithEvent(bookingId);
    if (!booking) {
      throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
    }

    if (booking.userId !== userId) {
      throw new ForbiddenError('You can only cancel your own booking', 'FORBIDDEN');
    }

    if (booking.status === 'CANCELLED') {
      throw new ConflictError('Booking is already cancelled', 'ALREADY_CANCELLED');
    }

    const now = this.clock.now();
    if (!canCancelBooking(booking.status, booking.event.dateTime, now)) {
      throw new ConflictError(
        'Cannot cancel booking after event has started',
        'EVENT_ALREADY_STARTED',
      );
    }

    const cancelled = await this.bookingRepo.cancelBookingAndReturnSeats(
      bookingId,
      booking.eventId,
      booking.tickets,
      now,
    );
    return toBookingDTO(cancelled);
  }
}
