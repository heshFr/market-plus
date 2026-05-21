import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { zerodhaAdapter } from "../adapters/zerodha.js";
import { upstoxAdapter } from "../adapters/upstox.js";
import { growwAdapter } from "../adapters/groww.js";
import { angeloneAdapter } from "../adapters/angelone.js";

const SAVED = { ...process.env };

beforeEach(() => {
  process.env.ZERODHA_API_KEY = "ZK_TEST";
  process.env.ZERODHA_API_SECRET = "ZS_TEST";
  process.env.UPSTOX_API_KEY = "UK_TEST";
  process.env.UPSTOX_API_SECRET = "US_TEST";
  process.env.ANGELONE_API_KEY = "AK_TEST";
  process.env.NODE_ENV = "test"; // make groww validateKeys skip live HTTP
});
afterEach(() => {
  process.env = { ...SAVED };
});

describe("zerodhaAdapter.buildAuthUrl", () => {
  test("encodes state and includes api_key + v=3", () => {
    const url = zerodhaAdapter.buildAuthUrl!("state=&xx", "https://example/callback");
    expect(url).toContain("api_key=ZK_TEST");
    expect(url).toContain("v=3");
    // The `=` and `&` in the raw state must be percent-encoded so we don't
    // create a second query param accidentally.
    expect(url).toContain("state=state%3D%26xx");
    expect(url.startsWith("https://kite.zerodha.com/connect/login")).toBe(true);
  });

  test("throws when api key env missing", () => {
    delete process.env.ZERODHA_API_KEY;
    expect(() => zerodhaAdapter.buildAuthUrl!("s", "uri")).toThrow();
  });
});

describe("upstoxAdapter.buildAuthUrl", () => {
  test("includes client_id + redirect_uri + state + response_type=code", () => {
    const url = upstoxAdapter.buildAuthUrl!("xyz", "https://example/callback?broker=upstox");
    expect(url).toContain("client_id=UK_TEST");
    expect(url).toContain("response_type=code");
    expect(url).toContain("state=xyz");
    expect(url).toContain("redirect_uri=https%3A%2F%2Fexample%2Fcallback%3Fbroker%3Dupstox");
  });
});

describe("growwAdapter.validateKeys", () => {
  test("rejects short api key", async () => {
    await expect(
      growwAdapter.validateKeys!({ apiKey: "abc", apiSecret: "longer-than-eight" }),
    ).rejects.toThrow(/API key/);
  });

  test("rejects short api secret", async () => {
    await expect(
      growwAdapter.validateKeys!({ apiKey: "longer-than-eight", apiSecret: "ab" }),
    ).rejects.toThrow(/API secret/);
  });

  test("returns groww credentials when shape is valid (live call skipped in test env)", async () => {
    const creds = await growwAdapter.validateKeys!({
      apiKey: "valid-key-1234",
      apiSecret: "valid-secret-5678",
    });
    expect(creds.kind).toBe("groww");
    expect(creds).toMatchObject({ apiKey: "valid-key-1234", apiSecret: "valid-secret-5678" });
  });
});

describe("angeloneAdapter.validateKeys", () => {
  test("requires PIN and TOTP separated by |", async () => {
    await expect(
      angeloneAdapter.validateKeys!({ apiKey: "CLIENT_CODE", apiSecret: "no-pipe" }),
    ).rejects.toThrow(/PIN and TOTP/);
  });
});
