import { describe, expect, test, beforeEach } from "vitest";
import { _setRedisForTests, getRedis } from "../redis.js";
import {
  applyAntiSpam,
  buildDedupKey,
  buildMuteKey,
  recordPushDelivered,
} from "../anti-spam.js";
import type { NotificationPayload } from "../types.js";

interface FakeStore {
  values: Map<string, string>;
}

function fakeRedis(store: FakeStore): ReturnType<typeof getRedis> {
  return {
    get: async (k: string) => store.values.get(k) ?? null,
    incr: async (k: string) => {
      const next = Number(store.values.get(k) ?? "0") + 1;
      store.values.set(k, String(next));
      return next;
    },
    expire: async () => 1,
    set: async (k: string, v: string) => {
      store.values.set(k, v);
      return "OK";
    },
  } as unknown as ReturnType<typeof getRedis>;
}

function payload(p: Partial<NotificationPayload> = {}): NotificationPayload {
  return {
    userId: "u1",
    type: "deep_insight",
    severity: "medium",
    title: "t",
    body: "b",
    channels: ["push", "in_app"],
    data: { symbol: "RELIANCE", direction: "up" },
    ...p,
  };
}

function todayDayKey(at: Date = new Date()): string {
  return `${at.getUTCFullYear()}-${String(at.getUTCMonth() + 1).padStart(2, "0")}-${String(at.getUTCDate()).padStart(2, "0")}`;
}
function globalKeyFor(userId: string, at: Date = new Date()): string {
  return `cap:global:${userId}:${todayDayKey(at)}`;
}
function assetKeyFor(userId: string, symbol: string, at: Date = new Date()): string {
  return `cap:asset:${userId}:${symbol}:${todayDayKey(at)}`;
}

describe("buildDedupKey", () => {
  test("hashes user + symbol + direction window (15m bucket)", () => {
    const at = new Date("2026-05-20T08:00:00.000Z"); // 1747728000000
    const bucket = Math.floor(at.getTime() / (15 * 60_000)) * 15 * 60_000;
    const k = buildDedupKey({ userId: "u1", symbol: "RELIANCE", direction: "up", at });
    expect(k).toBe(`dedup:u1:RELIANCE:up:${bucket}`);
  });
});

describe("buildMuteKey", () => {
  test("namespaces by user + symbol", () => {
    expect(buildMuteKey("u1", "RELIANCE")).toBe("mute:u1:RELIANCE");
  });
});

describe("applyAntiSpam", () => {
  let store: FakeStore;
  beforeEach(() => {
    store = { values: new Map() };
    _setRedisForTests(fakeRedis(store));
  });

  test("returns ok when no caps tripped", async () => {
    const r = await applyAntiSpam(payload());
    expect(r.allowPush).toBe(true);
    expect(r.skipReason).toBeUndefined();
  });

  test("blocks push when symbol is muted", async () => {
    store.values.set("mute:u1:RELIANCE", "1");
    const r = await applyAntiSpam(payload());
    expect(r.allowPush).toBe(false);
    expect(r.skipReason).toBe("muted");
  });

  test("blocks push after global cap (8/day) reached", async () => {
    store.values.set(globalKeyFor("u1"), "8");
    const r = await applyAntiSpam(payload());
    expect(r.allowPush).toBe(false);
    expect(r.skipReason).toBe("daily_cap");
  });

  test("blocks push after per-asset cap (3/day) reached", async () => {
    store.values.set(assetKeyFor("u1", "RELIANCE"), "3");
    const r = await applyAntiSpam(payload());
    expect(r.allowPush).toBe(false);
    expect(r.skipReason).toBe("asset_cap");
  });

  test("blocks duplicate inside 15-min window", async () => {
    const at = new Date("2026-05-20T08:00:00.000Z");
    const dedupK = buildDedupKey({ userId: "u1", symbol: "RELIANCE", direction: "up", at });
    store.values.set(dedupK, "1");
    const r = await applyAntiSpam(payload(), { at });
    expect(r.allowPush).toBe(false);
    expect(r.skipReason).toBe("dedup");
  });

  test("bypassAntiSpam=true overrides all checks", async () => {
    store.values.set("mute:u1:RELIANCE", "1");
    store.values.set(globalKeyFor("u1"), "8");
    const r = await applyAntiSpam(payload({ bypassAntiSpam: true }));
    expect(r.allowPush).toBe(true);
  });

  test("recordPushDelivered increments global + asset counters", async () => {
    await recordPushDelivered(payload());
    expect(store.values.get(globalKeyFor("u1"))).toBe("1");
    expect(store.values.get(assetKeyFor("u1", "RELIANCE"))).toBe("1");
  });
});
