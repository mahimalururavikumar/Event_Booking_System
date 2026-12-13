import { EventService } from '../../src/services/eventService';
import { ConflictError } from '../../src/utils/errors';
import { FakeClock } from '../helpers/fakeClock';
import { FakeEventRepository } from '../helpers/fakeEventRepository';

describe('EventService', () => {
  const baseInput = {
    code: '  conf-2026  ',
    name: '  Tech Summit  ',
    venue: '  Main Hall  ',
    category: '  CONFERENCE  ',
    dateTime: '2026-12-20T18:00:00.000Z',
    price: 99.5,
    seatsAvailable: 120,
  };

  describe('create', () => {
    it('creates an event with normalized code/category, UTC dateTime, and all R16 fields', async () => {
      const eventRepo = new FakeEventRepository();
      const clock = new FakeClock('2026-12-01T10:00:00.000Z');
      const eventService = new EventService(eventRepo, clock);

      const created = await eventService.create(baseInput);

      expect(created).toEqual({
        id: expect.any(String),
        code: 'CONF-2026',
        name: 'Tech Summit',
        venue: 'Main Hall',
        category: 'conference',
        dateTime: '2026-12-20T18:00:00.000Z',
        price: 99.5,
        seatsAvailable: 120,
      });
    });

    it('allows boundary values price = 0 and seatsAvailable = 0', async () => {
      const eventRepo = new FakeEventRepository();
      const clock = new FakeClock('2026-12-01T10:00:00.000Z');
      const eventService = new EventService(eventRepo, clock);

      const created = await eventService.create({
        code: 'FREE-0',
        name: 'Community Meetup',
        venue: 'Room 1',
        category: 'conference',
        dateTime: '2026-12-21T10:00:00.000Z',
        price: 0,
        seatsAvailable: 0,
      });

      expect(created.price).toBe(0);
      expect(created.seatsAvailable).toBe(0);
    });

    it('rejects duplicate exact event code with ConflictError EVENT_CODE_EXISTS', async () => {
      const eventRepo = new FakeEventRepository();
      const clock = new FakeClock('2026-12-01T10:00:00.000Z');
      const eventService = new EventService(eventRepo, clock);

      await eventService.create({ ...baseInput, code: 'CONF-2026' });

      await expect(eventService.create({ ...baseInput, code: 'CONF-2026' })).rejects.toMatchObject({
        statusCode: 409,
        code: 'EVENT_CODE_EXISTS',
      });
      expect(eventRepo.getAll()).toHaveLength(1);
    });

    it('rejects duplicate event code differing only by case and whitespace', async () => {
      const eventRepo = new FakeEventRepository();
      const clock = new FakeClock('2026-12-01T10:00:00.000Z');
      const eventService = new EventService(eventRepo, clock);

      await eventService.create({ ...baseInput, code: 'CONF-2026' });

      await expect(eventService.create({ ...baseInput, code: 'conf-2026' })).rejects.toThrow(
        ConflictError,
      );
      await expect(
        eventService.create({ ...baseInput, code: '  CoNf-2026\t' }),
      ).rejects.toMatchObject({
        statusCode: 409,
        code: 'EVENT_CODE_EXISTS',
      });
      expect(eventRepo.getAll()).toHaveLength(1);
    });

    it('allows distinct event codes sharing a prefix', async () => {
      const eventRepo = new FakeEventRepository();
      const clock = new FakeClock('2026-12-01T10:00:00.000Z');
      const eventService = new EventService(eventRepo, clock);

      await eventService.create({ ...baseInput, code: 'CONF-2026' });
      const second = await eventService.create({ ...baseInput, code: 'CONF-2026-VIP' });

      expect(second.code).toBe('CONF-2026-VIP');
      expect(eventRepo.getAll()).toHaveLength(2);
    });
  });

  describe('listUpcoming', () => {
    it('returns only events with dateTime > now sorted ascending, including sold-out events', async () => {
      const eventRepo = new FakeEventRepository();
      const clock = new FakeClock('2026-12-20T12:00:00.000Z');
      const eventService = new EventService(eventRepo, clock);

      await eventService.create({
        ...baseInput,
        code: 'PAST-1',
        dateTime: '2026-12-20T11:59:59.000Z',
      });
      await eventService.create({
        ...baseInput,
        code: 'EXACT-NOW',
        dateTime: '2026-12-20T12:00:00.000Z',
      });
      await eventService.create({
        ...baseInput,
        code: 'LATER-2',
        dateTime: '2026-12-22T12:00:00.000Z',
      });
      await eventService.create({
        ...baseInput,
        code: 'SOON-SOLDOUT',
        dateTime: '2026-12-20T12:00:01.000Z',
        seatsAvailable: 0,
      });

      const upcoming = await eventService.listUpcoming();

      expect(upcoming.map((e) => e.code)).toEqual(['SOON-SOLDOUT', 'LATER-2']);
      expect(upcoming[0].seatsAvailable).toBe(0);
    });

    it('returns an empty array when no upcoming events exist', async () => {
      const eventRepo = new FakeEventRepository();
      const clock = new FakeClock('2026-12-20T12:00:00.000Z');
      const eventService = new EventService(eventRepo, clock);

      const upcoming = await eventService.listUpcoming();

      expect(upcoming).toEqual([]);
    });
  });

  describe('search', () => {
    async function seedSearchEvents(eventService: EventService) {
      await eventService.create({
        code: 'PAST-ROCK',
        name: 'Past Rock Show',
        venue: 'City Arena',
        category: 'concert',
        dateTime: '2026-12-20T11:00:00.000Z',
        price: 50,
        seatsAvailable: 10,
      });
      await eventService.create({
        code: 'ROCK-1',
        name: 'Midnight Rock Fest',
        venue: 'Grand Arena',
        category: 'concert',
        dateTime: '2026-12-22T18:00:00.000Z',
        price: 50,
        seatsAvailable: 100,
      });
      await eventService.create({
        code: 'TECH-1',
        name: 'Cloud Conf',
        venue: 'Grand Hall',
        category: 'conference',
        dateTime: '2026-12-25T09:00:00.000Z',
        price: 150,
        seatsAvailable: 200,
      });
      await eventService.create({
        code: 'JAZZ-1',
        name: 'Smooth Jazz Night',
        venue: 'Blue Note Club',
        category: 'concert',
        dateTime: '2026-12-28T20:00:00.000Z',
        price: 75,
        seatsAvailable: 40,
      });
    }

    it('filters by name, venue, category, inclusive date range, and inclusive price range', async () => {
      const eventRepo = new FakeEventRepository();
      const clock = new FakeClock('2026-12-20T12:00:00.000Z');
      const eventService = new EventService(eventRepo, clock);
      await seedSearchEvents(eventService);

      const byName = await eventService.search({ name: 'rock' });
      expect(byName.map((e) => e.code)).toEqual(['ROCK-1']);

      const byVenue = await eventService.search({ venue: 'grand' });
      expect(byVenue.map((e) => e.code)).toEqual(['ROCK-1', 'TECH-1']);

      const byCategory = await eventService.search({ category: 'CONCERT' });
      expect(byCategory.map((e) => e.code)).toEqual(['ROCK-1', 'JAZZ-1']);

      const byDateRange = await eventService.search({
        from: new Date('2026-12-22T18:00:00.000Z'),
        to: new Date('2026-12-25T09:00:00.000Z'),
      });
      expect(byDateRange.map((e) => e.code)).toEqual(['ROCK-1', 'TECH-1']);

      const byPriceRange = await eventService.search({ minPrice: 50, maxPrice: 75 });
      expect(byPriceRange.map((e) => e.code)).toEqual(['ROCK-1', 'JAZZ-1']);

      const combined = await eventService.search({
        venue: 'grand',
        category: 'concert',
        maxPrice: 50,
      });
      expect(combined.map((e) => e.code)).toEqual(['ROCK-1']);
    });

    it('returns an empty array when no events match', async () => {
      const eventRepo = new FakeEventRepository();
      const clock = new FakeClock('2026-12-20T12:00:00.000Z');
      const eventService = new EventService(eventRepo, clock);
      await seedSearchEvents(eventService);

      const results = await eventService.search({ category: 'theatre' });
      expect(results).toEqual([]);
    });
  });

  describe('update', () => {
    it('updates provided fields and allows keeping the event own code (case-insensitive)', async () => {
      const eventRepo = new FakeEventRepository();
      const clock = new FakeClock('2026-12-01T10:00:00.000Z');
      const eventService = new EventService(eventRepo, clock);

      const created = await eventService.create({ ...baseInput, code: 'CONF-2026' });

      const updated = await eventService.update(created.id, {
        code: '  conf-2026  ',
        name: 'Updated Summit',
        price: 125.5,
      });

      expect(updated).toEqual({
        ...created,
        name: 'Updated Summit',
        price: 125.5,
      });
    });

    it('rejects updating to a code already used by another event with 409 EVENT_CODE_EXISTS', async () => {
      const eventRepo = new FakeEventRepository();
      const clock = new FakeClock('2026-12-01T10:00:00.000Z');
      const eventService = new EventService(eventRepo, clock);

      const first = await eventService.create({ ...baseInput, code: 'CONF-1' });
      await eventService.create({ ...baseInput, code: 'CONF-2' });

      await expect(eventService.update(first.id, { code: ' conf-2 ' })).rejects.toMatchObject({
        statusCode: 409,
        code: 'EVENT_CODE_EXISTS',
      });
    });

    it('throws NotFoundError when updating a non-existent event id', async () => {
      const eventRepo = new FakeEventRepository();
      const clock = new FakeClock('2026-12-01T10:00:00.000Z');
      const eventService = new EventService(eventRepo, clock);

      await expect(eventService.update('missing-id', { name: 'New Name' })).rejects.toMatchObject({
        statusCode: 404,
      });
    });
  });

  describe('delete', () => {
    it('deletes an existing event by id', async () => {
      const eventRepo = new FakeEventRepository();
      const clock = new FakeClock('2026-12-01T10:00:00.000Z');
      const eventService = new EventService(eventRepo, clock);

      const created = await eventService.create({ ...baseInput, code: 'DEL-1' });
      await eventService.delete(created.id);

      expect(eventRepo.getAll()).toHaveLength(0);
    });

    it('throws NotFoundError when deleting an unknown event id', async () => {
      const eventRepo = new FakeEventRepository();
      const clock = new FakeClock('2026-12-01T10:00:00.000Z');
      const eventService = new EventService(eventRepo, clock);

      await expect(eventService.delete('missing-id')).rejects.toMatchObject({
        statusCode: 404,
      });
    });
  });

  describe('addSeats', () => {
    it('increments seatsAvailable atomically and throws 404/400 on missing event or invalid seats', async () => {
      const eventRepo = new FakeEventRepository();
      const clock = new FakeClock('2026-12-01T10:00:00.000Z');
      const eventService = new EventService(eventRepo, clock);

      const created = await eventService.create({
        ...baseInput,
        code: 'SEATS-1',
        seatsAvailable: 0,
      });

      const updated = await eventService.addSeats(created.id, 50);
      expect(updated.seatsAvailable).toBe(50);

      await expect(eventService.addSeats('missing-id', 10)).rejects.toMatchObject({
        statusCode: 404,
      });

      for (const badSeats of [0, -5, 1.5]) {
        await expect(eventService.addSeats(created.id, badSeats)).rejects.toMatchObject({
          statusCode: 400,
        });
      }
    });
  });
});
