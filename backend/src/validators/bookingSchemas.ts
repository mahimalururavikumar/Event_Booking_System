import { z } from 'zod';

export const bookTicketsSchema = z
  .object({
    tickets: z
      .number()
      .int('Ticket count must be a whole number')
      .min(1, 'Ticket count must be at least 1'),
  })
  .strict();

export type BookTicketsBody = z.infer<typeof bookTicketsSchema>;
