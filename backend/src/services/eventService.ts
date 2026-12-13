import { Prisma } from '@prisma/client';
import { EventRecord, EventRepository, EventSearchFilters } from '../repositories/eventRepository';
import { Clock } from '../utils/clock';
import { ConflictError } from '../utils/errors';

export interface CreateEventDto {
  code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  price: number;
  seatsAvailable: number;
}

export interface EventDTO {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  price: number;
  seatsAvailable: number;
}

export function toEventDTO(record: EventRecord): EventDTO {
  return {
    id: record.id,
    code: record.code,
    name: record.name,
    venue: record.venue,
    category: record.category,
    dateTime: record.dateTime.toISOString(),
    price: record.price.toNumber(),
    seatsAvailable: record.seatsAvailable,
  };
}

export class EventService {
  constructor(
    private readonly eventRepo: EventRepository,
    private readonly clock: Clock,
  ) {}

  /**
   * Lists upcoming events (dateTime > now) ordered by start date ascending.
   */
  async listUpcoming(): Promise<EventDTO[]> {
    const events = await this.eventRepo.findUpcoming(this.clock.now());
    return events.map(toEventDTO);
  }

  /**
   * Searches upcoming events matching all provided filters, ordered ascending by dateTime.
   */
  async search(filters: EventSearchFilters): Promise<EventDTO[]> {
    const normalized: EventSearchFilters = {
      ...filters,
      name: filters.name?.trim() || undefined,
      venue: filters.venue?.trim() || undefined,
      category: filters.category?.trim().toLowerCase() || undefined,
    };
    const events = await this.eventRepo.search(normalized, this.clock.now());
    return events.map(toEventDTO);
  }

  /**
   * Creates a new event with normalized code (trimmed + uppercased) and category (lowercase).
   */
  async create(input: CreateEventDto): Promise<EventDTO> {
    const code = input.code.trim().toUpperCase();
    const name = input.name.trim();
    const venue = input.venue.trim();
    const category = input.category.trim().toLowerCase();

    await this.ensureUniqueCode(code);

    const created = await this.eventRepo.create({
      code,
      name,
      venue,
      category,
      dateTime: new Date(input.dateTime),
      price: new Prisma.Decimal(input.price),
      seatsAvailable: input.seatsAvailable,
    });

    return toEventDTO(created);
  }

  /**
   * Ensures no other event uses the normalized code (reusable by create and update).
   */
  protected async ensureUniqueCode(code: string, excludeEventId?: string): Promise<void> {
    const existing = await this.eventRepo.findByCode(code);
    if (existing && existing.id !== excludeEventId) {
      throw new ConflictError('Event code already exists', 'EVENT_CODE_EXISTS');
    }
  }
}
