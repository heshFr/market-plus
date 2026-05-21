import { Redis } from "@upstash/redis";
import { sql } from "drizzle-orm";
import { db } from "../index.js";

let cached: Redis | null = null;

export function getRedis(): Redis | null {
  if (cached) return cached;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  cached = new Redis({ url, token });
  return cached;
}

/** Test-only Redis injection. Never call from production code. */
export function _setRedisForTests(client: Redis | null): void {
  cached = client;
}

export function cacheKeyForFlag(key: string): string {
  return `flag:${key}`;
}

const TTL_SECONDS = 30;

export interface FeatureFlagValue {
  enabled: boolean;
  config: Record<string, unknown>;
}

export async function getFlag(key: string, defaultValue: boolean = false): Promise<boolean> {
  const v = await getFlagFull(key);
  return v ? v.enabled : defaultValue;
}

export async function getFlagFull(key: string): Promise<FeatureFlagValue | null> {
  const redis = getRedis();
  if (redis) {
    const cachedRaw = await redis.get(cacheKeyForFlag(key));
    if (cachedRaw) {
      try {
        return typeof cachedRaw === "string"
          ? (JSON.parse(cachedRaw) as FeatureFlagValue)
          : (cachedRaw as FeatureFlagValue);
      } catch {
        // fall through to DB
      }
    }
  }
  const rows = (await db.execute(sql`
    SELECT enabled, config FROM feature_flags WHERE key = ${key} LIMIT 1;
  `)) as unknown as Array<{ enabled: boolean; config: Record<string, unknown> }>;
  if (rows.length === 0) return null;
  const value: FeatureFlagValue = {
    enabled: rows[0]!.enabled,
    config: rows[0]!.config ?? {},
  };
  if (redis) {
    await redis.set(cacheKeyForFlag(key), JSON.stringify(value));
    await redis.expire(cacheKeyForFlag(key), TTL_SECONDS);
  }
  return value;
}

export async function setFlag(args: {
  key: string;
  enabled: boolean;
  config?: Record<string, unknown>;
  description?: string | null;
  updatedBy: string;
}): Promise<void> {
  await db.execute(sql`
    INSERT INTO feature_flags (key, enabled, config, description, updated_at, updated_by)
    VALUES (
      ${args.key},
      ${args.enabled},
      ${JSON.stringify(args.config ?? {})}::jsonb,
      ${args.description ?? null},
      now(),
      ${args.updatedBy}
    )
    ON CONFLICT (key) DO UPDATE SET
      enabled = EXCLUDED.enabled,
      config = EXCLUDED.config,
      description = COALESCE(EXCLUDED.description, feature_flags.description),
      updated_at = now(),
      updated_by = EXCLUDED.updated_by;
  `);
  await __resetFlagCache(args.key);
}

export async function __resetFlagCache(key: string): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  await redis.del(cacheKeyForFlag(key));
}

export async function listFlags(): Promise<
  Array<{
    key: string;
    enabled: boolean;
    description: string | null;
    config: Record<string, unknown>;
    updatedAt: Date;
    updatedBy: string | null;
  }>
> {
  const rows = (await db.execute(sql`
    SELECT key, enabled, description, config, updated_at, updated_by
    FROM feature_flags
    ORDER BY key ASC;
  `)) as unknown as Array<{
    key: string;
    enabled: boolean;
    description: string | null;
    config: Record<string, unknown>;
    updated_at: Date;
    updated_by: string | null;
  }>;
  return rows.map((r) => ({
    key: r.key,
    enabled: r.enabled,
    description: r.description,
    config: r.config,
    updatedAt: r.updated_at,
    updatedBy: r.updated_by,
  }));
}
