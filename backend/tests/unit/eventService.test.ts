import { EventService } from '../../src/services/eventService';
import { ConflictError } from '../../src/utils/errors';
import { FakeEventRepository } from '../helpers/fakeEventRepository';

describe('EventService.create', () => {
  const baseInput = {
    code: '  conf-2026  ',
    name: '  Tech Summit  ',
    venue: '  Main Hall  ',
    category: '  CONFERENCE  ',
    dateTime: '2026-12-20T18:00:00.000Z',
    price: 99.5,
    seatsAvailable: 120,
  };

  it('creates an event with normalized code/category, UTC dateTime, and all R16 fields', async () => {
    const eventRepo = new FakeEventRepository();
    const eventService = new EventService(eventRepo);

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

  it('rejects duplicate exact event code with ConflictError EVENT_CODE_EXISTS', async () => {
    const eventRepo = new FakeEventRepository();
    const eventService = new EventService(eventRepo);

    await eventService.create({ ...baseInput, code: 'CONF-2026' });

    await expect(eventService.create({ ...baseInput, code: 'CONF-2026' })).rejects.toMatchObject({
      statusCode: 409,
      code: 'EVENT_CODE_EXISTS',
    });
    expect(eventRepo.getAll()).toHaveLength(1);
  });

  it('rejects duplicate event code differing only by case and whitespace', async () => {
    const eventRepo = new FakeEventRepository();
    const eventService = new EventService(eventRepo);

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
    const eventService = new EventService(eventRepo);

    await eventService.create({ ...baseInput, code: 'CONF-2026' });
    const second = await eventService.create({ ...baseInput, code: 'CONF-2026-VIP' });

    expect(second.code).toBe('CONF-2026-VIP');
    expect(eventRepo.getAll()).toHaveLength(2);
  });
});
