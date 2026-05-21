import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { encryptCredentials, decryptCredentials } from "../crypto.js";
import { randomBytes } from "node:crypto";

const ORIG = process.env.BROKER_ENCRYPTION_KEY;

beforeEach(() => {
  process.env.BROKER_ENCRYPTION_KEY = randomBytes(32).toString("base64");
});
afterEach(() => {
  process.env.BROKER_ENCRYPTION_KEY = ORIG;
});

describe("encryptCredentials / decryptCredentials", () => {
  test("round-trips a credentials object", () => {
    const payload = { kind: "groww", apiKey: "k-1234", apiSecret: "s-5678" };
    const blob = encryptCredentials(payload);
    expect(Buffer.isBuffer(blob)).toBe(true);
    expect(blob.length).toBeGreaterThan(payload.kind.length); // iv+tag+ciphertext
    const decoded = decryptCredentials<typeof payload>(blob);
    expect(decoded).toEqual(payload);
  });

  test("produces different ciphertext for the same plaintext (random IV)", () => {
    const payload = { kind: "zerodha", apiKey: "k", apiSecret: "s", accessToken: "t", loginAt: "now" };
    const a = encryptCredentials(payload);
    const b = encryptCredentials(payload);
    expect(a.equals(b)).toBe(false);
  });

  test("rejects tampered ciphertext (GCM auth tag mismatch)", () => {
    const blob = encryptCredentials({ kind: "upstox", accessToken: "t" });
    blob[blob.length - 1] = (blob[blob.length - 1] ?? 0) ^ 0x01;
    expect(() => decryptCredentials(blob)).toThrow();
  });

  test("rejects tampered IV", () => {
    const blob = encryptCredentials({ kind: "upstox", accessToken: "t" });
    blob[0] = (blob[0] ?? 0) ^ 0x01;
    expect(() => decryptCredentials(blob)).toThrow();
  });

  test("throws when key env is missing", () => {
    delete process.env.BROKER_ENCRYPTION_KEY;
    expect(() => encryptCredentials({})).toThrow(/BROKER_ENCRYPTION_KEY missing/);
  });

  test("throws when key env is wrong length", () => {
    process.env.BROKER_ENCRYPTION_KEY = randomBytes(16).toString("base64");
    expect(() => encryptCredentials({})).toThrow(/32 bytes/);
  });
});
