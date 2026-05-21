export interface QuietHoursPrefsInput {
  quietHoursStart?: string | null;
  quietHoursEnd?: string | null;
}

export interface QuietHoursWindow {
  startMinutes: number;
  endMinutes: number;
}

const IST_OFFSET_MINUTES = 330; // UTC+5:30, no DST

function parseHHMM(s: string): number | null {
  const m = /^([0-2]\d):([0-5]\d)$/.exec(s);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23) return null;
  return h * 60 + min;
}

export function parseQuietHours(input: QuietHoursPrefsInput | null | undefined): QuietHoursWindow | null {
  if (!input) return null;
  const startRaw = input.quietHoursStart;
  const endRaw = input.quietHoursEnd;
  if (typeof startRaw !== "string" || typeof endRaw !== "string") return null;
  const startMinutes = parseHHMM(startRaw);
  const endMinutes = parseHHMM(endRaw);
  if (startMinutes === null || endMinutes === null) return null;
  return { startMinutes, endMinutes };
}

function istMinuteOfDay(at: Date): number {
  const totalUtcMinutes = at.getUTCHours() * 60 + at.getUTCMinutes();
  const ist = (totalUtcMinutes + IST_OFFSET_MINUTES) % (24 * 60);
  return ist;
}

export function isWithinQuietHours(window: QuietHoursWindow | null, at: Date): boolean {
  if (!window) return false;
  const { startMinutes, endMinutes } = window;
  if (startMinutes === endMinutes) return false;
  const now = istMinuteOfDay(at);
  if (startMinutes < endMinutes) {
    return now >= startMinutes && now < endMinutes;
  }
  // overnight window: e.g. 22:00 → 07:00
  return now >= startMinutes || now < endMinutes;
}
