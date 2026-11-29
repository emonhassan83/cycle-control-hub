import { randomBytes } from 'node:crypto';
import type { Model } from 'mongoose';

export const slugify = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'item';

/** `base`, or `base-xxxx` when taken. Unique indexes remain the final guard. */
export async function uniqueSlug(model: Model<any>, base: string, field = 'slug'): Promise<string> {
  const slug = slugify(base);
  if (!(await model.exists({ [field]: slug }))) return slug;
  for (let i = 0; i < 5; i++) {
    const candidate = `${slug}-${randomBytes(2).toString('hex')}`;
    if (!(await model.exists({ [field]: candidate }))) return candidate;
  }
  return `${slug}-${randomBytes(4).toString('hex')}`;
}

/** UTC calendar day `YYYY-MM-DD`. */
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);
