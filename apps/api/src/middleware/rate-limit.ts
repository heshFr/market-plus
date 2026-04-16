import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});

const rateLimiters = {
  standard: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(60, "1 m"), prefix: "rl:std" }),
  auth: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(10, "1 m"), prefix: "rl:auth" }),
  ai: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(20, "1 m"), prefix: "rl:ai" }),
};

export type RateLimitTier = keyof typeof rateLimiters;

export async function checkRateLimit(identifier: string, tier: RateLimitTier = "standard"): Promise<{ success: boolean; remaining: number }> {
  const result = await rateLimiters[tier].limit(identifier);
  return { success: result.success, remaining: result.remaining };
}
