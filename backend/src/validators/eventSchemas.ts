import { z } from 'zod';

export const createEventSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(1, 'Event code is required')
      .max(50, 'Event code must be at most 50 characters'),
    name: z
      .string()
      .trim()
      .min(1, 'Event name is required')
      .max(200, 'Event name must be at most 200 characters'),
    venue: z
      .string()
      .trim()
      .min(1, 'Venue is required')
      .max(200, 'Venue must be at most 200 characters'),
    category: z
      .string()
      .trim()
      .min(1, 'Category is required')
      .max(50, 'Category must be at most 50 characters'),
    dateTime: z.iso.datetime({
      offset: true,
      message: 'dateTime must be a valid ISO-8601 date-time with timezone',
    }),
    price: z.number().finite().min(0, 'Price must be 0 or greater'),
    seatsAvailable: z
      .number()
      .int('seatsAvailable must be an integer')
      .min(0, 'seatsAvailable must be 0 or greater'),
  })
  .strict();

export type CreateEventBody = z.infer<typeof createEventSchema>;
