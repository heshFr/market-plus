import { Redis } from "@upstash/redis";

let redis: Redis | null = null;

export function getRedis(): Redis {
  if (!redis) {
    redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    });
  }
  return redis;
}

export async function setPrice(symbol: string, data: unknown, ttl: number = 60): Promise<void> {
  await getRedis().set(`price:${symbol}`, data, { ex: ttl });
}

export async function getPrice(symbol: string): Promise<unknown> {
  return getRedis().get(`price:${symbol}`);
}

export async function setPricesBatch(prices: Map<string, unknown>, ttl: number = 60): Promise<void> {
  const pipeline = getRedis().pipeline();
  for (const [symbol, data] of prices) {
    pipeline.set(`price:${symbol}`, data, { ex: ttl });
  }
  await pipeline.exec();
}
