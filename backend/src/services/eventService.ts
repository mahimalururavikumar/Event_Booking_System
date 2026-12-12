import { Prisma } from '@prisma/client';
import { EventRecord, EventRepository } from '../repositories/eventRepository';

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
  constructor(private readonly eventRepo: EventRepository) {}

  /**
   * Creates a new event with normalized code (trimmed + uppercased) and category (lowercase).
   */
  async create(input: CreateEventDto): Promise<EventDTO> {
    const code = input.code.trim().toUpperCase();
    const name = input.name.trim();
    const venue = input.venue.trim();
    const category = input.category.trim().toLowerCase();

    // TODO (CORE - B1): check code uniqueness via eventRepo.findByCode(code) and throw ConflictError('...', 'EVENT_CODE_EXISTS')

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
}
