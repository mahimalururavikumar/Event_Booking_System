import { Prisma } from '@prisma/client';
import {
  EventRecord,
  EventRepository,
  EventSearchFilters,
  UpdateEventInput,
} from '../repositories/eventRepository';
import { Clock } from '../utils/clock';
import { ConflictError, NotFoundError, ValidationError } from '../utils/errors';

export interface CreateEventDto {
  code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  price: number;
  seatsAvailable: number;
}

export type UpdateEventDto = Partial<Omit<CreateEventDto, 'seatsAvailable'>>;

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
   * Partially or fully updates an event's editable details without modifying seatsAvailable.
   */
  async update(id: string, input: UpdateEventDto): Promise<EventDTO> {
    const existing = await this.eventRepo.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }

    const updateData: UpdateEventInput = {};

    if (input.code !== undefined) {
      const code = input.code.trim().toUpperCase();
      await this.ensureUniqueCode(code, id);
      updateData.code = code;
    }
    if (input.name !== undefined) {
      updateData.name = input.name.trim();
    }
    if (input.venue !== undefined) {
      updateData.venue = input.venue.trim();
    }
    if (input.category !== undefined) {
      updateData.category = input.category.trim().toLowerCase();
    }
    if (input.dateTime !== undefined) {
      updateData.dateTime = new Date(input.dateTime);
    }
    if (input.price !== undefined) {
      updateData.price = new Prisma.Decimal(input.price);
    }

    const updated = await this.eventRepo.update(id, updateData);
    return toEventDTO(updated);
  }

  /**
   * Deletes an event by id, throwing NotFoundError if it does not exist.
   */
  async delete(id: string): Promise<void> {
    const existing = await this.eventRepo.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }

    if (await this.eventRepo.hasBookings(id)) {
      throw new ConflictError('Cannot delete event with existing bookings', 'EVENT_HAS_BOOKINGS');
    }

    await this.eventRepo.delete(id);
  }

  /**
   * Atomically adds seats to an existing event.
   */
  async addSeats(id: string, seats: number): Promise<EventDTO> {
    if (!Number.isInteger(seats) || seats < 1) {
      throw new ValidationError('Seats must be a whole number >= 1', 'VALIDATION_ERROR');
    }

    const existing = await this.eventRepo.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }

    const updated = await this.eventRepo.addSeats(id, seats);
    return toEventDTO(updated);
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
