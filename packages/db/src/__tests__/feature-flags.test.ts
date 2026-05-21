import { beforeEach, describe, expect, test } from "vitest";
import {
  _setRedisForTests,
  cacheKeyForFlag,
  __resetFlagCache,
  getRedis,
} from "../queries/feature-flags.js";

// We test only the pure cache-key logic + cache-bust behavior here. Reading
// from Postgres requires a real connection; integration coverage lives in
// `packages/db/src/scripts/tests/` and is gated by env.

interface FakeStore { values: Map<string, string>; }
function fakeRedis(store: FakeStore): ReturnType<typeof getRedis> {
  return {
    get: async (k: string) => store.values.get(k) ?? null,
    set: async (k: string, v: string) => { store.values.set(k, v); return "OK"; },
    expire: async () => 1,
    del: async (k: string) => (store.values.delete(k) ? 1 : 0),
  } as unknown as ReturnType<typeof getRedis>;
}

describe("cacheKeyForFlag", () => {
  test("namespaces under 'flag:'", () => {
    expect(cacheKeyForFlag("public_track_record")).toBe("flag:public_track_record");
    expect(cacheKeyForFlag("deep_reasoner_enabled")).toBe("flag:deep_reasoner_enabled");
  });
});

describe("__resetFlagCache", () => {
  let store: FakeStore;
  beforeEach(() => {
    store = { values: new Map() };
    _setRedisForTests(fakeRedis(store));
  });

  test("deletes the Redis cache entry for the flag", async () => {
    store.values.set("flag:my_key", JSON.stringify({ enabled: true }));
    await __resetFlagCache("my_key");
    expect(store.values.has("flag:my_key")).toBe(false);
  });

  test("is a no-op when Redis is not configured", async () => {
    _setRedisForTests(null);
    await expect(__resetFlagCache("anything")).resolves.toBeUndefined();
  });
});
