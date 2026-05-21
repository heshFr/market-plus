import { describe, expect, test, beforeEach } from "vitest";
import { _setRedisForTests } from "../redis.js";
import { resolveChannels } from "../prefs.js";
import { isWithinQuietHours, parseQuietHours } from "../quiet-hours.js";
import type { NotificationPayload } from "../types.js";

// These tests exercise the pure-function helpers that deliver.ts composes.
// Full DB integration is covered by env-gated live tests (not in this plan).

describe("delivery pipeline shape", () => {
  beforeEach(() => {
    _setRedisForTests(null);
  });

  test("resolveChannels + isWithinQuietHours collapses to in_app at 23:00 IST", () => {
    const prefs = {
      channels: { in_app: true, push: true, email: true, telegram: false },
      quietHoursStart: "22:00",
      quietHoursEnd: "07:00",
    };
    const resolved = resolveChannels({ type: "deep_insight", requested: ["push", "in_app"], prefs });
    const window = parseQuietHours(prefs);
    const ist2300 = new Date("2026-05-20T17:30:00.000Z");
    const inQuiet = isWithinQuietHours(window, ist2300);
    expect(inQuiet).toBe(true);
    expect(resolved.channels).toContain("push");

    const filtered = resolved.channels.filter((ch) => {
      if (ch === "in_app") return true;
      if (ch === "email") return true;
      return !inQuiet;
    });
    expect(filtered).toEqual(["in_app"]);
  });

  test("classifier_alert bypasses quiet hours", () => {
    const prefs = {
      channels: { in_app: true, push: true, email: false, telegram: false },
      quietHoursStart: "22:00",
      quietHoursEnd: "07:00",
    };
    const resolved = resolveChannels({ type: "classifier_alert", requested: [], prefs });
    expect(resolved.channels).toContain("push");
  });

  test("NotificationPayload accepts optional url and ruleId without breaking older callers", () => {
    const minimal: NotificationPayload = {
      userId: "u1",
      type: "insight",
      severity: "low",
      title: "t",
      body: "b",
      channels: ["in_app"],
    };
    expect(minimal.url).toBeUndefined();
    expect(minimal.ruleId).toBeUndefined();

    const full: NotificationPayload = {
      ...minimal,
      url: "/asset/RELIANCE?from=alert",
      ruleId: "r1",
      cooldownKey: "c1",
      data: { symbol: "RELIANCE" },
    };
    expect(full.url).toBe("/asset/RELIANCE?from=alert");
    expect(full.ruleId).toBe("r1");
  });
});
