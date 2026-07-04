import { z } from 'zod';

export const createVenueSchema = z.object({
  name: z.string().min(2),
  address: z.string().optional(),
  totalRows: z.number().int().positive(),
  totalColumns: z.number().int().positive(),
  categories: z.array(
    z.object({
      name: z.string().min(1),
      colorCode: z.string().optional(),
    })
  ).min(1, 'At least one seat category is required'),
  // Maps each row label to a category name, e.g. { A: 'Premium', B: 'Premium', C: 'Standard' }
  rowCategoryMap: z.record(z.string()),
});

export type CreateVenueInput = z.infer<typeof createVenueSchema>;
