import { z } from 'zod';

export const storeSchema = z.strictObject({
  brand: z.string().min(1),
  name: z.string().min(1),
});

export type Store = z.infer<typeof storeSchema>;
