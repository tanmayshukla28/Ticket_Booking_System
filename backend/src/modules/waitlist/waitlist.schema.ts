import { z } from 'zod';

export const joinWaitlistSchema = z.object({
  eventId: z.string().uuid(),
  categoryId: z.string().uuid(),
});
