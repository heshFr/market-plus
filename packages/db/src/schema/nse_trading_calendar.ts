import { pgTable, date, boolean, text, timestamp } from "drizzle-orm/pg-core";

export const nseTradingCalendar = pgTable("nse_trading_calendar", {
  tradingDate: date("trading_date").primaryKey(),
  isHoliday: boolean("is_holiday").notNull().default(false),
  holidayName: text("holiday_name"),
  sessionOpen: timestamp("session_open", { withTimezone: true }),
  sessionClose: timestamp("session_close", { withTimezone: true }),
});
