import { z } from 'zod';

export const idParam = z.object({ id: z.coerce.number().int().positive() });

/** Accepts "YYYY-MM-DD" and treats it as a date in India Standard Time. */
export const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
export const istStartOfDay = (d: string) => new Date(`${d}T00:00:00+05:30`);
export const istEndOfDay = (d: string) => new Date(`${d}T23:59:59.999+05:30`);

/** Rupees in forms -> paise in the database */
export const rupeesToPaise = (r: number) => Math.round(r * 100);

export const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(255);
export const optionalBool = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true')
  .optional();

/**
 * Build a PATCH schema from a create schema: every field optional and NO defaults
 * (Zod 4 would otherwise fill in defaults and silently overwrite stored values).
 */
export function patchSchema<S extends z.ZodRawShape>(schema: z.ZodObject<S>) {
  const shape: Record<string, z.ZodType> = {};
  for (const [key, field] of Object.entries(schema.shape)) {
    const inner = field instanceof z.ZodDefault ? (field.unwrap() as z.ZodType) : (field as z.ZodType);
    shape[key] = inner.optional();
  }
  return z.object(shape).strict();
}
