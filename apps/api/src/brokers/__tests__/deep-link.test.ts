import { describe, expect, test } from "vitest";
import {
  buildBrokerDeepLink,
  pickPlatform,
  urlForPlatform,
} from "../deep-link.js";
import type { BrokerId } from "../types.js";

const BROKERS: BrokerId[] = ["groww", "zerodha", "upstox", "angelone"];
const SYMBOLS = ["RELIANCE", "TCS", "HDFCBANK", "INFY", "ITC"];

describe("pickPlatform", () => {
  test("detects iOS", () => {
    expect(
      pickPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15"),
    ).toBe("ios");
    expect(pickPlatform("Mozilla/5.0 (iPad; CPU OS 16_4 like Mac OS X)")).toBe("ios");
  });
  test("detects Android", () => {
    expect(pickPlatform("Mozilla/5.0 (Linux; Android 14; Pixel 8)")).toBe("android");
  });
  test("falls back to desktop", () => {
    expect(pickPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("desktop");
    expect(pickPlatform(null)).toBe("desktop");
    expect(pickPlatform(undefined)).toBe("desktop");
  });
});

describe("buildBrokerDeepLink — matrix", () => {
  for (const broker of BROKERS) {
    for (const symbol of SYMBOLS) {
      test(`${broker} × ${symbol} produces web + scheme`, () => {
        const urls = buildBrokerDeepLink({ broker, symbol });
        expect(urls.scheme).toBeTruthy();
        expect(urls.web).toMatch(/^https?:\/\//);
        expect(urls.scheme).toContain(symbol);
      });
    }
  }

  test("zerodha uses NSE exchange in path", () => {
    const urls = buildBrokerDeepLink({ broker: "zerodha", symbol: "RELIANCE" });
    expect(urls.scheme).toBe("kite://stocks/NSE/RELIANCE");
    expect(urls.web).toBe("https://kite.zerodha.com/chart/web/ciq/NSE/RELIANCE");
  });

  test("groww web URL is slugified lowercase", () => {
    const urls = buildBrokerDeepLink({ broker: "groww", symbol: "HDFCBANK" });
    expect(urls.web).toBe("https://groww.in/stocks/hdfcbank");
  });

  test("upstox URL-encodes symbol in query string", () => {
    const urls = buildBrokerDeepLink({ broker: "upstox", symbol: "M&M" });
    expect(urls.scheme).toContain("symbol=M%26M");
  });

  test("angelone uses smartapi scheme", () => {
    const urls = buildBrokerDeepLink({ broker: "angelone", symbol: "ITC" });
    expect(urls.scheme).toMatch(/^smartapi:\/\//);
  });
});

describe("urlForPlatform", () => {
  test("returns scheme on mobile, web on desktop", () => {
    const urls = buildBrokerDeepLink({ broker: "zerodha", symbol: "TCS" });
    expect(urlForPlatform(urls, "android")).toBe(urls.scheme);
    expect(urlForPlatform(urls, "ios")).toBe(urls.scheme);
    expect(urlForPlatform(urls, "desktop")).toBe(urls.web);
  });

  test("falls back to web when scheme is null", () => {
    expect(urlForPlatform({ scheme: null, web: "https://example/x" }, "android")).toBe(
      "https://example/x",
    );
  });
});
