import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";
import type { Horizon, AssetClass } from "./types";

const HORIZON_TRADING_DAYS: Record<Horizon, number> = {
  intraday: 0,
  short: 5,
  medium: 20,
  long: 90,
};

const CLOSE_HOURS_UTC: Record<AssetClass, number> = {
  equity: 10,
  index: 10,
  fx: 17,
  commodity: 18,
};

interface CalDay { trading_date: string; is_holiday: boolean; }

export async function resolveHorizonEnd(args: {
  startUtc: Date;
  horizon: Horizon;
  assetClass: AssetClass;
}): Promise<Date> {
  const { startUtc, horizon, assetClass } = args;
  const tradingDaysToAdd = HORIZON_TRADING_DAYS[horizon];

  const fromIso = startUtc.toISOString().slice(0, 10);
  const cal = (await db.execute(sql`
    SELECT trading_date::text, is_holiday
    FROM nse_trading_calendar
    WHERE trading_date >= ${fromIso}::date
    ORDER BY trading_date
    LIMIT 200;
  `)) as unknown as CalDay[];

  const useTradingDays = assetClass === "equity" || assetClass === "index";
  let targetDate: string;

  if (tradingDaysToAdd === 0) {
    if (useTradingDays) {
      const today = cal.find((d) => !d.is_holiday);
      targetDate = today?.trading_date ?? fromIso;
    } else {
      targetDate = fromIso;
    }
  } else if (useTradingDays) {
    const non = cal.filter((d) => !d.is_holiday);
    const target = non[tradingDaysToAdd];
    if (!target) throw new Error(`horizon: not enough trading days in calendar from ${fromIso}`);
    targetDate = target.trading_date;
  } else {
    const dt = new Date(`${fromIso}T00:00:00Z`);
    dt.setUTCDate(dt.getUTCDate() + tradingDaysToAdd);
    targetDate = dt.toISOString().slice(0, 10);
  }

  const closeHourUtc = CLOSE_HOURS_UTC[assetClass];
  return new Date(`${targetDate}T${String(closeHourUtc).padStart(2, "0")}:00:00Z`);
}
