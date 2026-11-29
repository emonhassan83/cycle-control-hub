import { z } from 'zod';

/**
 * Environment schema. Validated once at boot; the app refuses to start on bad config.
 * Legacy variable names (DATABASE_URL, JWT_ACCESS_SECRET, BCRYPT_SALT_ROUNDS, EMAIL, APP_PASS)
 * are reused so an existing server/.env keeps working. Everything else has a safe default.
 */
const csv = z
  .string()
  .transform((v) =>
    v
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),

  DATABASE_URL: z.string().min(1),
  /** CycleHub data lives in its own database; legacy collections are never written. */
  MONGODB_DB: z.string().min(1).default('cyclehub'),

  /** Browser origins allowed by CORS (comma separated). */
  CORS_ORIGINS: csv.default(['http://localhost:3000']),
  /** Public URL of the Next.js app, used in emails and Stripe redirects. */
  APP_URL: z.url().default('http://localhost:3000'),

  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),

  /** SMTP (Gmail app password in the legacy setup). When unset, emails are logged instead of sent. */
  EMAIL: z.string().optional(),
  APP_PASS: z.string().optional(),
  SMTP_HOST: z.string().default('smtp.gmail.com'),
  SMTP_PORT: z.coerce.number().int().default(465),

  STRIPE_SECRET_KEY: z
    .string()
    .refine((v) => !v || v.startsWith('sk_test_'), 'Only Stripe test keys are allowed until launch')
    .optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),

  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),

  /** Shared secret Vercel Cron sends as `Authorization: Bearer <CRON_SECRET>`. */
  CRON_SECRET: z.string().min(16).optional(),

  /** Shared with the Next.js server so it can pass the browser's IP for rate limiting. */
  GATEWAY_SECRET: z.string().min(16).optional(),

  /** Platform defaults (cents / basis points). */
  PLATFORM_COMMISSION_BPS: z.coerce.number().int().min(0).max(5000).default(1000),
  TAX_RATE_BPS: z.coerce.number().int().min(0).max(3000).default(0),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return parsed.data;
}
