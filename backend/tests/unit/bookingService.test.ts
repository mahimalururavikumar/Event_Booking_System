import { BookingService } from '../../src/services/bookingService';
import { EventService } from '../../src/services/eventService';
import { FakeClock } from '../helpers/fakeClock';
import { FakeEventRepository } from '../helpers/fakeEventRepository';
import { FakeBookingRepository } from '../helpers/fakeBookingRepository';

describe('BookingService', () => {
  function setup(nowIso = '2026-12-20T12:00:00.000Z') {
    const clock = new FakeClock(nowIso);
    const eventRepo = new FakeEventRepository();
    const bookingRepo = new FakeBookingRepository(eventRepo);
    eventRepo.setBookingChecker((eventId) => bookingRepo.hasBookingsForEvent(eventId));
    const eventService = new EventService(eventRepo, clock);
    const bookingService = new BookingService(eventRepo, bookingRepo, clock);
    return { clock, eventRepo, bookingRepo, eventService, bookingService };
  }

  describe('book', () => {
    it('books tickets, decrements seats, snapshots pricePerTicket, computes exact totalPrice, and sets bookedAt from Clock', async () => {
      const { eventService, bookingService, eventRepo } = setup('2026-12-20T12:00:00.000Z');
      const event = await eventService.create({
        code: 'ROCK-1',
        name: 'Rock Show',
        venue: 'Arena',
        category: 'concert',
        dateTime: '2026-12-20T12:00:01.000Z', // 1s in the future (boundary)
        price: 19.99,
        seatsAvailable: 10,
      });

      const booking = await bookingService.book('user-1', event.id, 3);

      expect(booking).toEqual({
        id: expect.any(String),
        userId: 'user-1',
        eventId: event.id,
        tickets: 3,
        pricePerTicket: 19.99,
        totalPrice: 59.97,
        bookedAt: '2026-12-20T12:00:00.000Z',
        status: 'CONFIRMED',
        cancelledAt: null,
      });

      const updatedEvent = await eventRepo.findById(event.id);
      expect(updatedEvent!.seatsAvailable).toBe(7);
    });

    it('succeeds when tickets equals seatsAvailable (leaving 0) and rejects subsequent booking', async () => {
      const { eventService, bookingService, eventRepo } = setup();
      const event = await eventService.create({
        code: 'LAST-2',
        name: 'Intimate Gig',
        venue: 'Club',
        category: 'concert',
        dateTime: '2026-12-25T20:00:00.000Z',
        price: 25,
        seatsAvailable: 2,
      });

      const booking = await bookingService.book('user-1', event.id, 2);
      expect(booking.tickets).toBe(2);
      expect((await eventRepo.findById(event.id))!.seatsAvailable).toBe(0);

      await expect(bookingService.book('user-2', event.id, 1)).rejects.toMatchObject({
        statusCode: 400,
        code: 'NOT_ENOUGH_SEATS',
      });
    });

    it('rejects invalid ticket counts with 400 INVALID_TICKET_COUNT and leaves seats unchanged', async () => {
      const { eventService, bookingService, eventRepo } = setup();
      const event = await eventService.create({
        code: 'EVT-1',
        name: 'Show',
        venue: 'Hall',
        category: 'theatre',
        dateTime: '2026-12-25T20:00:00.000Z',
        price: 30,
        seatsAvailable: 5,
      });

      for (const invalid of [0, -1, 1.5, Number.NaN]) {
        await expect(bookingService.book('user-1', event.id, invalid)).rejects.toMatchObject({
          statusCode: 400,
          code: 'INVALID_TICKET_COUNT',
        });
      }

      expect((await eventRepo.findById(event.id))!.seatsAvailable).toBe(5);
    });

    it('rejects tickets exceeding seatsAvailable with 400 NOT_ENOUGH_SEATS and leaves seats unchanged', async () => {
      const { eventService, bookingService, eventRepo } = setup();
      const event = await eventService.create({
        code: 'EVT-2',
        name: 'Show',
        venue: 'Hall',
        category: 'theatre',
        dateTime: '2026-12-25T20:00:00.000Z',
        price: 30,
        seatsAvailable: 4,
      });

      await expect(bookingService.book('user-1', event.id, 5)).rejects.toMatchObject({
        statusCode: 400,
        code: 'NOT_ENOUGH_SEATS',
      });
      expect((await eventRepo.findById(event.id))!.seatsAvailable).toBe(4);
    });

    it('throws 404 when event does not exist', async () => {
      const { bookingService } = setup();

      await expect(bookingService.book('user-1', 'missing-event', 1)).rejects.toMatchObject({
        statusCode: 404,
      });
    });

    it('rejects booking when event dateTime <= now (both now-1s and exact now) with 409 EVENT_ALREADY_STARTED', async () => {
      const { eventService, bookingService, eventRepo } = setup('2026-12-20T12:00:00.000Z');
      const pastEvent = await eventService.create({
        code: 'PAST-1',
        name: 'Past Show',
        venue: 'Hall',
        category: 'concert',
        dateTime: '2026-12-20T11:59:59.000Z',
        price: 20,
        seatsAvailable: 10,
      });
      const exactNowEvent = await eventService.create({
        code: 'NOW-1',
        name: 'Starting Now',
        venue: 'Hall',
        category: 'concert',
        dateTime: '2026-12-20T12:00:00.000Z',
        price: 20,
        seatsAvailable: 10,
      });

      await expect(bookingService.book('user-1', pastEvent.id, 1)).rejects.toMatchObject({
        statusCode: 409,
        code: 'EVENT_ALREADY_STARTED',
      });
      await expect(bookingService.book('user-1', exactNowEvent.id, 1)).rejects.toMatchObject({
        statusCode: 409,
        code: 'EVENT_ALREADY_STARTED',
      });

      expect((await eventRepo.findById(pastEvent.id))!.seatsAvailable).toBe(10);
      expect((await eventRepo.findById(exactNowEvent.id))!.seatsAvailable).toBe(10);
    });

    it('keeps existing booking price snapshot unchanged after event price is updated', async () => {
      const { eventService, bookingService, bookingRepo } = setup();
      const event = await eventService.create({
        code: 'PRICE-1',
        name: 'Price Change Show',
        venue: 'Hall',
        category: 'concert',
        dateTime: '2026-12-25T20:00:00.000Z',
        price: 40,
        seatsAvailable: 10,
      });

      const booking = await bookingService.book('user-1', event.id, 2);
      expect(booking.pricePerTicket).toBe(40);
      expect(booking.totalPrice).toBe(80);

      await eventService.update(event.id, { price: 99 });

      const storedBooking = bookingRepo.getAll()[0];
      expect(storedBooking.pricePerTicket.toNumber()).toBe(40);
      expect(storedBooking.totalPrice.toNumber()).toBe(80);
    });

    it('rejects deleting an event that has bookings with 409 EVENT_HAS_BOOKINGS', async () => {
      const { eventService, bookingService } = setup();
      const event = await eventService.create({
        code: 'LOCKED-1',
        name: 'Booked Event',
        venue: 'Hall',
        category: 'concert',
        dateTime: '2026-12-25T20:00:00.000Z',
        price: 40,
        seatsAvailable: 10,
      });

      await bookingService.book('user-1', event.id, 1);

      await expect(eventService.delete(event.id)).rejects.toMatchObject({
        statusCode: 409,
        code: 'EVENT_HAS_BOOKINGS',
      });
    });
  });

  describe('listMyBookings', () => {
    it('returns only caller bookings newest-first with event summary and Clock-derived canCancel', async () => {
      const { clock, eventService, bookingService, bookingRepo } = setup(
        '2026-12-20T10:00:00.000Z',
      );

      const startedEvent = await eventService.create({
        code: 'SOON-1',
        name: 'Early Show',
        venue: 'Hall A',
        category: 'concert',
        dateTime: '2026-12-20T11:00:00.000Z',
        price: 30,
        seatsAvailable: 10,
      });
      const futureEvent = await eventService.create({
        code: 'LATER-1',
        name: 'Evening Show',
        venue: 'Hall B',
        category: 'theatre',
        dateTime: '2026-12-25T19:00:00.000Z',
        price: 50,
        seatsAvailable: 10,
      });

      const first = await bookingService.book('user-1', startedEvent.id, 1);
      clock.advanceMs(60_000);
      await bookingService.book('user-2', futureEvent.id, 2); // other user
      clock.advanceMs(60_000);
      const second = await bookingService.book('user-1', futureEvent.id, 2);
      clock.advanceMs(60_000);
      const cancelled = await bookingService.book('user-1', futureEvent.id, 1);
      bookingRepo.markCancelled(cancelled.id, clock.now());

      // Advance clock right to startedEvent.dateTime -> canCancel becomes false for startedEvent
      clock.set('2026-12-20T11:00:00.000Z');

      const bookings = await bookingService.listMyBookings('user-1');

      expect(bookings.map((b) => b.id)).toEqual([cancelled.id, second.id, first.id]);
      expect(bookings[0]).toMatchObject({
        id: cancelled.id,
        status: 'CANCELLED',
        canCancel: false,
        event: {
          id: futureEvent.id,
          code: 'LATER-1',
          name: 'Evening Show',
          venue: 'Hall B',
          dateTime: '2026-12-25T19:00:00.000Z',
        },
      });
      expect(bookings[1].canCancel).toBe(true);
      expect(bookings[2].canCancel).toBe(false);
    });

    it('returns an empty array when the user has no bookings', async () => {
      const { bookingService } = setup();
      expect(await bookingService.listMyBookings('user-empty')).toEqual([]);
    });
  });

  describe('cancel', () => {
    it('cancels an owned confirmed booking before start, sets cancelledAt from Clock, and returns seats', async () => {
      const { clock, eventService, bookingService, eventRepo } = setup('2026-12-20T10:00:00.000Z');
      const event = await eventService.create({
        code: 'CAN-1',
        name: 'Show',
        venue: 'Hall',
        category: 'concert',
        dateTime: '2026-12-20T12:00:00.000Z',
        price: 40,
        seatsAvailable: 10,
      });

      const booked = await bookingService.book('user-1', event.id, 4);
      expect((await eventRepo.findById(event.id))!.seatsAvailable).toBe(6);

      clock.set('2026-12-20T11:59:59.000Z'); // 1s before start
      const cancelled = await bookingService.cancel('user-1', booked.id);

      expect(cancelled).toMatchObject({
        id: booked.id,
        status: 'CANCELLED',
        cancelledAt: '2026-12-20T11:59:59.000Z',
      });
      expect((await eventRepo.findById(event.id))!.seatsAvailable).toBe(10);

      // Cancel then book again keeps seat counts accurate
      const rebooked = await bookingService.book('user-1', event.id, 3);
      expect(rebooked.status).toBe('CONFIRMED');
      expect((await eventRepo.findById(event.id))!.seatsAvailable).toBe(7);
    });

    it('rejects unknown booking id with 404 and non-owner with 403 leaving state unchanged', async () => {
      const { eventService, bookingService, eventRepo } = setup('2026-12-20T10:00:00.000Z');
      const event = await eventService.create({
        code: 'CAN-2',
        name: 'Show',
        venue: 'Hall',
        category: 'concert',
        dateTime: '2026-12-25T12:00:00.000Z',
        price: 40,
        seatsAvailable: 10,
      });

      const booked = await bookingService.book('user-1', event.id, 3);

      await expect(bookingService.cancel('user-1', 'missing-booking')).rejects.toMatchObject({
        statusCode: 404,
      });
      await expect(bookingService.cancel('user-2', booked.id)).rejects.toMatchObject({
        statusCode: 403,
      });
      expect((await eventRepo.findById(event.id))!.seatsAvailable).toBe(7);
    });

    it('enforces check order: owner -> not already cancelled (409) -> event not started (409)', async () => {
      const { clock, eventService, bookingService, eventRepo } = setup('2026-12-20T10:00:00.000Z');
      const event = await eventService.create({
        code: 'CAN-3',
        name: 'Show',
        venue: 'Hall',
        category: 'concert',
        dateTime: '2026-12-20T12:00:00.000Z',
        price: 40,
        seatsAvailable: 10,
      });

      const b1 = await bookingService.book('user-1', event.id, 2);
      const b2 = await bookingService.book('user-1', event.id, 3);

      await bookingService.cancel('user-1', b1.id);
      // Cancelling b1 twice -> 409 ALREADY_CANCELLED and seats NOT returned twice
      await expect(bookingService.cancel('user-1', b1.id)).rejects.toMatchObject({
        statusCode: 409,
        code: 'ALREADY_CANCELLED',
      });
      expect((await eventRepo.findById(event.id))!.seatsAvailable).toBe(7);

      // Even after event starts, already-cancelled b1 still hits ALREADY_CANCELLED before EVENT_ALREADY_STARTED,
      // and non-owner still hits 403 before 409!
      clock.set('2026-12-20T12:00:00.000Z'); // exact start time boundary
      await expect(bookingService.cancel('other-user', b1.id)).rejects.toMatchObject({
        statusCode: 403,
      });
      await expect(bookingService.cancel('user-1', b1.id)).rejects.toMatchObject({
        statusCode: 409,
        code: 'ALREADY_CANCELLED',
      });

      // Active b2 at exact start time (and after) -> 409 EVENT_ALREADY_STARTED, seats unchanged
      await expect(bookingService.cancel('user-1', b2.id)).rejects.toMatchObject({
        statusCode: 409,
        code: 'EVENT_ALREADY_STARTED',
      });
      clock.advanceMs(1000);
      await expect(bookingService.cancel('user-1', b2.id)).rejects.toMatchObject({
        statusCode: 409,
        code: 'EVENT_ALREADY_STARTED',
      });
      expect((await eventRepo.findById(event.id))!.seatsAvailable).toBe(7);
    });
  });
});
