import { Redis } from "@upstash/redis";

let redis: Redis | null = null;

function getRedis(): Redis {
  if (!redis) {
    redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    });
  }
  return redis;
}

export async function getCachedAnalysis<T>(key: string): Promise<T | null> {
  const cached = await getRedis().get<T>(key);
  return cached;
}

export async function setCachedAnalysis<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
  await getRedis().set(key, value, { ex: ttlSeconds });
}
