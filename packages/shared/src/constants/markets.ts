export interface MarketInfo {
  name: string;
  code: string;
  timezone: string;
  openHour: number;
  openMinute: number;
  closeHour: number;
  closeMinute: number;
  weekdays: number[];
  country: string;
  countryCode: string;
  lat: number;
  lng: number;
}

export const MARKETS: MarketInfo[] = [
  { name: "NYSE", code: "US", timezone: "America/New_York", openHour: 9, openMinute: 30, closeHour: 16, closeMinute: 0, weekdays: [1,2,3,4,5], country: "United States", countryCode: "US", lat: 40.7128, lng: -74.006 },
  { name: "NASDAQ", code: "US", timezone: "America/New_York", openHour: 9, openMinute: 30, closeHour: 16, closeMinute: 0, weekdays: [1,2,3,4,5], country: "United States", countryCode: "US", lat: 40.7128, lng: -74.006 },
  { name: "LSE", code: "L", timezone: "Europe/London", openHour: 8, openMinute: 0, closeHour: 16, closeMinute: 30, weekdays: [1,2,3,4,5], country: "United Kingdom", countryCode: "GB", lat: 51.5074, lng: -0.1278 },
  { name: "TSE", code: "T", timezone: "Asia/Tokyo", openHour: 9, openMinute: 0, closeHour: 15, closeMinute: 0, weekdays: [1,2,3,4,5], country: "Japan", countryCode: "JP", lat: 35.6762, lng: 139.6503 },
  { name: "SSE", code: "SS", timezone: "Asia/Shanghai", openHour: 9, openMinute: 30, closeHour: 15, closeMinute: 0, weekdays: [1,2,3,4,5], country: "China", countryCode: "CN", lat: 31.2304, lng: 121.4737 },
  { name: "HKEX", code: "HK", timezone: "Asia/Hong_Kong", openHour: 9, openMinute: 30, closeHour: 16, closeMinute: 0, weekdays: [1,2,3,4,5], country: "Hong Kong", countryCode: "HK", lat: 22.3193, lng: 114.1694 },
  { name: "Euronext", code: "PA", timezone: "Europe/Paris", openHour: 9, openMinute: 0, closeHour: 17, closeMinute: 30, weekdays: [1,2,3,4,5], country: "France", countryCode: "FR", lat: 48.8566, lng: 2.3522 },
  { name: "XETRA", code: "DE", timezone: "Europe/Berlin", openHour: 9, openMinute: 0, closeHour: 17, closeMinute: 30, weekdays: [1,2,3,4,5], country: "Germany", countryCode: "DE", lat: 50.1109, lng: 8.6821 },
  { name: "BSE", code: "BO", timezone: "Asia/Kolkata", openHour: 9, openMinute: 15, closeHour: 15, closeMinute: 30, weekdays: [1,2,3,4,5], country: "India", countryCode: "IN", lat: 18.9388, lng: 72.8354 },
  { name: "ASX", code: "AX", timezone: "Australia/Sydney", openHour: 10, openMinute: 0, closeHour: 16, closeMinute: 0, weekdays: [1,2,3,4,5], country: "Australia", countryCode: "AU", lat: -33.8688, lng: 151.2093 },
  { name: "TSX", code: "TO", timezone: "America/Toronto", openHour: 9, openMinute: 30, closeHour: 16, closeMinute: 0, weekdays: [1,2,3,4,5], country: "Canada", countryCode: "CA", lat: 43.6532, lng: -79.3832 },
  { name: "B3", code: "SA", timezone: "America/Sao_Paulo", openHour: 10, openMinute: 0, closeHour: 17, closeMinute: 0, weekdays: [1,2,3,4,5], country: "Brazil", countryCode: "BR", lat: -23.5505, lng: -46.6333 },
];

export const CRYPTO_MARKET: MarketInfo = {
  name: "Crypto", code: "CRYPTO", timezone: "UTC", openHour: 0, openMinute: 0, closeHour: 23, closeMinute: 59, weekdays: [0,1,2,3,4,5,6], country: "Global", countryCode: "GLOBAL", lat: 0, lng: 0,
};

export const FOREX_MARKET: MarketInfo = {
  name: "Forex", code: "FOREX", timezone: "UTC", openHour: 0, openMinute: 0, closeHour: 23, closeMinute: 59, weekdays: [1,2,3,4,5], country: "Global", countryCode: "GLOBAL", lat: 0, lng: 0,
};

export function isMarketOpen(market: MarketInfo, now: Date = new Date()): boolean {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: market.timezone,
    hour: "numeric", minute: "numeric", hour12: false, weekday: "short",
  });
  const parts = formatter.formatToParts(now);
  const hour = parseInt(parts.find(p => p.type === "hour")!.value);
  const minute = parseInt(parts.find(p => p.type === "minute")!.value);
  const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const weekday = dayMap[parts.find(p => p.type === "weekday")!.value]!;
  if (!market.weekdays.includes(weekday)) return false;
  const currentMinutes = hour * 60 + minute;
  const openMinutes = market.openHour * 60 + market.openMinute;
  const closeMinutes = market.closeHour * 60 + market.closeMinute;
  return currentMinutes >= openMinutes && currentMinutes < closeMinutes;
}
