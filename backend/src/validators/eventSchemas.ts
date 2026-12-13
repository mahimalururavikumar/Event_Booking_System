import { z } from 'zod';

const updatableEventFields = {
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
};

export const createEventSchema = z
  .object({
    ...updatableEventFields,
    seatsAvailable: z
      .number()
      .int('seatsAvailable must be an integer')
      .min(0, 'seatsAvailable must be 0 or greater'),
  })
  .strict();

export type CreateEventBody = z.infer<typeof createEventSchema>;

export const updateEventSchema = z
  .object(updatableEventFields)
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export type UpdateEventBody = z.infer<typeof updateEventSchema>;

export const eventIdParamSchema = z.object({
  id: z.string().trim().min(1, 'Event ID is required'),
});

export const addSeatsSchema = z
  .object({
    seats: z.number().int('Seats must be a whole number').min(1, 'Seats must be at least 1'),
  })
  .strict();

export type AddSeatsBody = z.infer<typeof addSeatsSchema>;

function parseDateFilter(value: string, boundary: 'start' | 'end'): Date | null {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const suffix = boundary === 'start' ? 'T00:00:00.000Z' : 'T23:59:59.999Z';
    const candidate = new Date(`${trimmed}${suffix}`);
    if (Number.isNaN(candidate.getTime()) || candidate.toISOString().slice(0, 10) !== trimmed) {
      return null;
    }
    return candidate;
  }

  if (z.iso.datetime({ offset: true }).safeParse(trimmed).success) {
    return new Date(trimmed);
  }

  return null;
}

function parsePriceFilter(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) {
    return null;
  }
  const num = Number(trimmed);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

export interface SearchEventsQuery {
  name?: string;
  venue?: string;
  category?: string;
  from?: Date;
  to?: Date;
  minPrice?: number;
  maxPrice?: number;
}

export const searchEventsQuerySchema = z
  .object({
    name: z.string().trim().optional(),
    venue: z.string().trim().optional(),
    category: z.string().trim().optional(),
    from: z.string().trim().optional(),
    to: z.string().trim().optional(),
    minPrice: z.string().trim().optional(),
    maxPrice: z.string().trim().optional(),
  })
  .strict()
  .transform((raw, ctx): SearchEventsQuery => {
    const result: SearchEventsQuery = {};

    if (raw.name) result.name = raw.name;
    if (raw.venue) result.venue = raw.venue;
    if (raw.category) result.category = raw.category.toLowerCase();

    if (raw.from !== undefined && raw.from !== '') {
      const fromDate = parseDateFilter(raw.from, 'start');
      if (!fromDate) {
        ctx.addIssue({
          code: 'custom',
          path: ['from'],
          message: 'from must be a valid ISO-8601 date or date-time',
        });
      } else {
        result.from = fromDate;
      }
    }

    if (raw.to !== undefined && raw.to !== '') {
      const toDate = parseDateFilter(raw.to, 'end');
      if (!toDate) {
        ctx.addIssue({
          code: 'custom',
          path: ['to'],
          message: 'to must be a valid ISO-8601 date or date-time',
        });
      } else {
        result.to = toDate;
      }
    }

    if (result.from && result.to && result.from.getTime() > result.to.getTime()) {
      ctx.addIssue({
        code: 'custom',
        path: ['from'],
        message: 'from must be before or equal to to',
      });
    }

    if (raw.minPrice !== undefined && raw.minPrice !== '') {
      const minPrice = parsePriceFilter(raw.minPrice);
      if (minPrice === null) {
        ctx.addIssue({
          code: 'custom',
          path: ['minPrice'],
          message: 'minPrice must be a non-negative number',
        });
      } else {
        result.minPrice = minPrice;
      }
    }

    if (raw.maxPrice !== undefined && raw.maxPrice !== '') {
      const maxPrice = parsePriceFilter(raw.maxPrice);
      if (maxPrice === null) {
        ctx.addIssue({
          code: 'custom',
          path: ['maxPrice'],
          message: 'maxPrice must be a non-negative number',
        });
      } else {
        result.maxPrice = maxPrice;
      }
    }

    if (
      result.minPrice !== undefined &&
      result.maxPrice !== undefined &&
      result.minPrice > result.maxPrice
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['minPrice'],
        message: 'minPrice must be less than or equal to maxPrice',
      });
    }

    return result;
  });
