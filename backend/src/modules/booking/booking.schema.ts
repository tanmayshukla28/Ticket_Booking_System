import { z } from 'zod';

export const confirmBookingSchema = z.object({
  eventId: z.string().uuid(),
  showSeatIds: z.array(z.string().uuid()).min(1),
});

export type ConfirmBookingInput = z.infer<typeof confirmBookingSchema>;
