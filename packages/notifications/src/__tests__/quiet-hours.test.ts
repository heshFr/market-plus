import { describe, expect, test } from "vitest";
import { isWithinQuietHours, parseQuietHours } from "../quiet-hours.js";

describe("parseQuietHours", () => {
  test("returns null when start or end missing", () => {
    expect(parseQuietHours({ quietHoursStart: null, quietHoursEnd: "07:00" })).toBeNull();
    expect(parseQuietHours({ quietHoursStart: "22:00", quietHoursEnd: null })).toBeNull();
    expect(parseQuietHours(null)).toBeNull();
    expect(parseQuietHours({})).toBeNull();
  });

  test("parses HH:MM strings", () => {
    expect(parseQuietHours({ quietHoursStart: "22:30", quietHoursEnd: "06:30" })).toEqual({
      startMinutes: 22 * 60 + 30,
      endMinutes: 6 * 60 + 30,
    });
  });

  test("rejects malformed values", () => {
    expect(parseQuietHours({ quietHoursStart: "25:00", quietHoursEnd: "06:00" })).toBeNull();
    expect(parseQuietHours({ quietHoursStart: "abc", quietHoursEnd: "06:00" })).toBeNull();
  });
});

describe("isWithinQuietHours", () => {
  // Reference: at IST 23:00 on 2026-05-20, the UTC time is 17:30 on 2026-05-20.
  const ist2300 = new Date("2026-05-20T17:30:00.000Z");
  const ist0600 = new Date("2026-05-20T00:30:00.000Z");
  const ist1200 = new Date("2026-05-20T06:30:00.000Z");

  test("returns false when prefs missing", () => {
    expect(isWithinQuietHours(null, ist2300)).toBe(false);
  });

  test("overnight window 22:00→07:00 — 23:00 IST is inside", () => {
    expect(isWithinQuietHours({ startMinutes: 22 * 60, endMinutes: 7 * 60 }, ist2300)).toBe(true);
  });

  test("overnight window 22:00→07:00 — 06:00 IST is inside", () => {
    expect(isWithinQuietHours({ startMinutes: 22 * 60, endMinutes: 7 * 60 }, ist0600)).toBe(true);
  });

  test("overnight window 22:00→07:00 — 12:00 IST is outside", () => {
    expect(isWithinQuietHours({ startMinutes: 22 * 60, endMinutes: 7 * 60 }, ist1200)).toBe(false);
  });

  test("same-day window 13:00→14:00 — 12:00 IST is outside", () => {
    expect(isWithinQuietHours({ startMinutes: 13 * 60, endMinutes: 14 * 60 }, ist1200)).toBe(false);
  });

  test("equal start/end means no quiet hours", () => {
    expect(isWithinQuietHours({ startMinutes: 0, endMinutes: 0 }, ist2300)).toBe(false);
  });
});
