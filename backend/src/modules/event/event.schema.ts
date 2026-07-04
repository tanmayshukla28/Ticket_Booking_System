import { z } from 'zod';

export const createEventSchema = z.object({
  venueId: z.string().uuid(),
  title: z.string().min(2),
  description: z.string().optional(),
  category: z.enum(['MOVIE', 'CONCERT', 'OTHER']).default('MOVIE'),
  eventDate: z.string(), // 'YYYY-MM-DD'
  startTime: z.string(), // 'HH:MM'
  pricing: z.array(
    z.object({
      categoryId: z.string().uuid(),
      price: z.number().nonnegative(),
    })
  ).min(1, 'At least one category price is required'),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
