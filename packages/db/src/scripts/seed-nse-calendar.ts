import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

// NSE 2026 holidays (https://www.nseindia.com/resources/exchange-communication-holidays).
// Update from official source if list changes before launch.
const holidays2026: { date: string; name: string }[] = [
  { date: "2026-01-26", name: "Republic Day" },
  { date: "2026-03-03", name: "Mahashivratri" },
  { date: "2026-03-19", name: "Holi" },
  { date: "2026-03-31", name: "Eid-ul-Fitr" },
  { date: "2026-04-03", name: "Good Friday" },
  { date: "2026-04-14", name: "Dr. Ambedkar Jayanti" },
  { date: "2026-05-01", name: "Maharashtra Day" },
  { date: "2026-05-27", name: "Eid-ul-Adha" },
  { date: "2026-08-15", name: "Independence Day" },
  { date: "2026-08-26", name: "Ganesh Chaturthi" },
  { date: "2026-10-02", name: "Gandhi Jayanti" },
  { date: "2026-10-21", name: "Dussehra" },
  { date: "2026-11-09", name: "Diwali Laxmi Pujan" },
  { date: "2026-11-10", name: "Diwali Balipratipada" },
  { date: "2026-12-25", name: "Christmas" },
];

// 2027 — populated as a best-effort placeholder; replace with official list when published.
const holidays2027: { date: string; name: string }[] = [
  { date: "2027-01-26", name: "Republic Day" },
  { date: "2027-03-23", name: "Holi" },
  { date: "2027-03-26", name: "Good Friday" },
  { date: "2027-04-14", name: "Dr. Ambedkar Jayanti" },
  { date: "2027-05-01", name: "Maharashtra Day" },
  { date: "2027-08-15", name: "Independence Day" },
  { date: "2027-10-02", name: "Gandhi Jayanti" },
  { date: "2027-10-29", name: "Diwali Laxmi Pujan" },
  { date: "2027-12-25", name: "Christmas" },
];

const allHolidays = new Map<string, string>();
for (const h of [...holidays2026, ...holidays2027]) allHolidays.set(h.date, h.name);

const start = new Date("2026-01-01T00:00:00Z");
const end = new Date("2027-12-31T00:00:00Z");

const rows: { date: string; isHoliday: boolean; holidayName: string | null }[] = [];

for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
  const isoDate = d.toISOString().slice(0, 10);
  const day = d.getUTCDay(); // 0 = Sun, 6 = Sat
  const isWeekend = day === 0 || day === 6;
  const holidayName = allHolidays.get(isoDate) ?? null;
  rows.push({
    date: isoDate,
    isHoliday: isWeekend || holidayName !== null,
    holidayName: isWeekend ? "Weekend" : holidayName,
  });
}

await sql.begin(async (tx) => {
  for (const r of rows) {
    // Session times: 09:15 IST → 15:30 IST. Stored as UTC: 03:45 → 10:00 UTC.
    const sessionOpen = r.isHoliday ? null : `${r.date}T03:45:00Z`;
    const sessionClose = r.isHoliday ? null : `${r.date}T10:00:00Z`;
    await tx`
      INSERT INTO nse_trading_calendar (trading_date, is_holiday, holiday_name, session_open, session_close)
      VALUES (${r.date}, ${r.isHoliday}, ${r.holidayName}, ${sessionOpen}, ${sessionClose})
      ON CONFLICT (trading_date) DO UPDATE SET
        is_holiday = EXCLUDED.is_holiday,
        holiday_name = EXCLUDED.holiday_name,
        session_open = EXCLUDED.session_open,
        session_close = EXCLUDED.session_close;
    `;
  }
});

await sql.end();
console.log(`seeded ${rows.length} trading calendar days (2026–2027)`);
