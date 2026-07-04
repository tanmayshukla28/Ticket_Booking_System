import { z } from 'zod';

export const holdSeatsSchema = z.object({
  eventId: z.string().uuid(),
  showSeatIds: z.array(z.string().uuid()).min(1, 'Select at least one seat'),
});

export type HoldSeatsInput = z.infer<typeof holdSeatsSchema>;
