import { getRedis } from "./redis.js";
import type { NotificationPayload, DeliveryResult } from "./types.js";

export const GLOBAL_DAILY_CAP = 8;
export const ASSET_DAILY_CAP = 3;
export const DEDUP_WINDOW_MINUTES = 15;

function todayKey(at: Date = new Date()): string {
  return `${at.getUTCFullYear()}-${String(at.getUTCMonth() + 1).padStart(2, "0")}-${String(at.getUTCDate()).padStart(2, "0")}`;
}

function globalKey(userId: string, at: Date = new Date()): string {
  return `cap:global:${userId}:${todayKey(at)}`;
}

function assetKey(userId: string, symbol: string, at: Date = new Date()): string {
  return `cap:asset:${userId}:${symbol}:${todayKey(at)}`;
}

export function buildDedupKey(args: {
  userId: string;
  symbol: string;
  direction: string;
  at: Date;
  windowMinutes?: number;
}): string {
  const window = (args.windowMinutes ?? DEDUP_WINDOW_MINUTES) * 60_000;
  const bucket = Math.floor(args.at.getTime() / window) * window;
  return `dedup:${args.userId}:${args.symbol}:${args.direction}:${bucket}`;
}

export function buildMuteKey(userId: string, symbol: string): string {
  return `mute:${userId}:${symbol}`;
}

export interface AntiSpamResult {
  allowPush: boolean;
  skipReason?: DeliveryResult["skippedReason"];
}

export async function applyAntiSpam(
  payload: NotificationPayload,
  opts: { at?: Date } = {},
): Promise<AntiSpamResult> {
  if (payload.bypassAntiSpam) return { allowPush: true };
  const redis = getRedis();
  if (!redis) return { allowPush: true };
  const at = opts.at ?? new Date();
  const symbol = typeof payload.data?.symbol === "string" ? (payload.data.symbol as string) : null;
  const direction = typeof payload.data?.direction === "string" ? (payload.data.direction as string) : null;

  if (symbol) {
    const muted = await redis.get(buildMuteKey(payload.userId, symbol));
    if (muted) return { allowPush: false, skipReason: "muted" };
  }
  const globalCount = Number((await redis.get(globalKey(payload.userId, at))) ?? "0");
  if (globalCount >= GLOBAL_DAILY_CAP) return { allowPush: false, skipReason: "daily_cap" };
  if (symbol) {
    const assetCount = Number((await redis.get(assetKey(payload.userId, symbol, at))) ?? "0");
    if (assetCount >= ASSET_DAILY_CAP) return { allowPush: false, skipReason: "asset_cap" };
  }
  if (symbol && direction) {
    const existing = await redis.get(buildDedupKey({ userId: payload.userId, symbol, direction, at }));
    if (existing) return { allowPush: false, skipReason: "dedup" };
  }
  return { allowPush: true };
}

export async function recordPushDelivered(
  payload: NotificationPayload,
  opts: { at?: Date } = {},
): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  const at = opts.at ?? new Date();
  const symbol = typeof payload.data?.symbol === "string" ? (payload.data.symbol as string) : null;
  const direction = typeof payload.data?.direction === "string" ? (payload.data.direction as string) : null;

  const gKey = globalKey(payload.userId, at);
  await redis.incr(gKey);
  await redis.expire(gKey, 60 * 60 * 36);

  if (symbol) {
    const aKey = assetKey(payload.userId, symbol, at);
    await redis.incr(aKey);
    await redis.expire(aKey, 60 * 60 * 36);
  }
  if (symbol && direction) {
    const dKey = buildDedupKey({ userId: payload.userId, symbol, direction, at });
    await redis.set(dKey, "1");
    await redis.expire(dKey, DEDUP_WINDOW_MINUTES * 60 + 60);
  }
}
