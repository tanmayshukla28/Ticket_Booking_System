import { v4 as uuidv4 } from 'uuid';

/** Short, human-shareable, unique booking reference e.g. TBK-9F3A2B1C */
export function generateBookingReference(): string {
  return `TBK-${uuidv4().split('-')[0].toUpperCase()}`;
}
