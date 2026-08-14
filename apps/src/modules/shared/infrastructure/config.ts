import { z } from "zod";

/** Compose supplies the parts; the URL form is derived so nothing duplicates it. */
export function databaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  if (env.DATABASE_URL) return env.DATABASE_URL;
  const user = encodeURIComponent(env.DB_USERNAME ?? "app");
  const password = encodeURIComponent(env.DB_PASSWORD ?? "app");
  const host = env.DB_HOST ?? "postgres";
  const port = env.DB_PORT ?? "5432";
  const database = env.DB_DATABASE ?? "app";
  return `postgres://${user}:${password}@${host}:${port}/${database}`;
}

const schema = z.object({
  APP_ENV: z.enum(["local", "test", "staging", "production"]).default("local"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().url(),
  REDIS_HOST: z.string().default("redis"),
  REDIS_PORT: z.coerce.number().int().positive().default(6379),
  MAIL_HOST: z.string().default("mailpit"),
  MAIL_PORT: z.coerce.number().int().positive().default(1025),
  MAIL_FROM: z.string().default("shop@market.localhost"),
  S3_ENDPOINT: z.string().url().default("http://minio:9000"),
  S3_PUBLIC_URL: z.string().url().default("http://localhost:9000"),
  S3_REGION: z.string().default("us-east-1"),
  S3_BUCKET: z.string().default("media"),
  S3_ACCESS_KEY: z.string().default("minioadmin"),
  S3_SECRET_KEY: z.string().default("minioadmin"),
  AUTH_SECRET: z.string().min(16),
  // Absent in a checkout that has not generated a pair; push is then simply
  // not offered rather than failing at startup.
  VAPID_PUBLIC_KEY: z.string().default(""),
  VAPID_PRIVATE_KEY: z.string().default(""),
  VAPID_SUBJECT: z.string().default("mailto:shop@market.localhost"),
  DEFAULT_LOCALE: z.string().default("en"),
  DEFAULT_CURRENCY: z.literal("USD").default("USD")
});

export type AppConfig = Readonly<z.infer<typeof schema>>;

let cached: AppConfig | undefined;

export function config(): AppConfig {
  if (cached) return cached;
  const parsed = schema.safeParse({ ...process.env, DATABASE_URL: databaseUrl() });
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment:\n${issues}`);
  }
  cached = Object.freeze(parsed.data);
  return cached;
}

export function resetConfigCache(): void {
  cached = undefined;
}
