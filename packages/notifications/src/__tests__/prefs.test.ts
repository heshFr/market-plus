import { describe, expect, test } from "vitest";
import { resolveChannels, defaultPrefsForType } from "../prefs.js";

describe("defaultPrefsForType", () => {
  test("classifier_alert defaults to push only", () => {
    expect(defaultPrefsForType("classifier_alert")).toEqual(["push"]);
  });
  test("premarket defaults to push + email", () => {
    expect(defaultPrefsForType("premarket")).toEqual(["push", "email"]);
  });
  test("outcome_resolved defaults to in_app only", () => {
    expect(defaultPrefsForType("outcome_resolved")).toEqual(["in_app"]);
  });
  test("legacy insight type defaults to push + in_app", () => {
    expect(defaultPrefsForType("insight")).toEqual(["push", "in_app"]);
  });
});

describe("resolveChannels", () => {
  test("returns requested ∩ enabled channels", () => {
    const prefs = {
      channels: { in_app: true, push: true, email: false, telegram: false },
      typeChannels: { deep_insight: ["push", "in_app", "email"] as Array<"push" | "in_app" | "email">},
    };
    const result = resolveChannels({ type: "deep_insight", requested: ["push", "email", "in_app"], prefs });
    expect(result.channels).toEqual(["in_app", "push"]);
    expect(result.skipped).toEqual([
      { channel: "email", reason: "channel_disabled" },
    ]);
  });

  test("falls back to defaults when type missing from prefs", () => {
    const prefs = {
      channels: { in_app: true, push: true, email: true, telegram: false },
    };
    const result = resolveChannels({ type: "premarket", requested: [], prefs });
    expect(result.channels.sort()).toEqual(["email", "in_app", "push"]);
  });

  test("in_app is always included even when channels.in_app is disabled (floor)", () => {
    const prefs = {
      channels: { in_app: false, push: false, email: false, telegram: false },
    };
    const result = resolveChannels({ type: "deep_insight", requested: ["push", "in_app"], prefs });
    expect(result.channels).toContain("in_app");
  });

  test("returns sensible defaults when prefs are null", () => {
    const result = resolveChannels({ type: "classifier_alert", requested: ["push"], prefs: null });
    expect(result.channels.sort()).toEqual(["in_app", "push"]);
  });
});
