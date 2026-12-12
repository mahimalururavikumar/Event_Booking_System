import { EventService } from '../../src/services/eventService';
import { FakeEventRepository } from '../helpers/fakeEventRepository';

describe('EventService.create', () => {
  it('creates an event with normalized code/category, UTC dateTime, and all R16 fields', async () => {
    const eventRepo = new FakeEventRepository();
    const eventService = new EventService(eventRepo);

    const created = await eventService.create({
      code: '  conf-2026  ',
      name: '  Tech Summit  ',
      venue: '  Main Hall  ',
      category: '  CONFERENCE  ',
      dateTime: '2026-12-20T18:00:00.000Z',
      price: 99.5,
      seatsAvailable: 120,
    });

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
    const eventService = new EventService(eventRepo);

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
});
