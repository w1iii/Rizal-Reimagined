import { z } from 'zod';

const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8787),
  /** Read-only role connection string. The API never writes. */
  API_DATABASE_URL: z.string().url(),
  ALLOWED_ORIGINS: z
    .string()
    .min(1)
    .transform((s) => s.split(',').map((o) => o.trim()).filter(Boolean))
    .pipe(z.array(z.string().url()).min(1)),
  /** Number of trusted reverse-proxy hops (Render: 1). Never "true". */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(3).default(0),
  RATE_LIMIT_READ_PER_MIN: z.coerce.number().int().positive().default(240),
  RATE_LIMIT_EVALUATE_PER_MIN: z.coerce.number().int().positive().default(30),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(20).default(5),
  REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60_000).default(10_000),
});

export type Config = z.infer<typeof configSchema>;

/** Fails fast with a readable message; never prints secret values. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const r = configSchema.safeParse(env);
  if (!r.success) {
    const fields = r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid configuration — ${fields}`);
  }
  return r.data;
}
