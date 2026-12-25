// Dates are plain YYYY-MM-DD strings, so everything here works in UTC.

const DAY_MS = 86_400_000;
const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });

/** The calendar day in a time zone. en-CA formats dates as YYYY-MM-DD. */
export const dayIn = (timezone: string, at: string | Date) =>
  new Date(at).toLocaleDateString("en-CA", { timeZone: timezone });

/** 24 Dec */
export const shortDate = (date: string) =>
  `${format(date, { day: "numeric" })} ${format(date, { month: "short" }).slice(0, 3)}`;
/** Thu 24 Dec */
export const dayDate = (date: string) => `${format(date, { weekday: "short" })} ${shortDate(date)}`;
/** 24 December */
export const longDate = (date: string) => format(date, { day: "numeric", month: "long" });

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

export const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/** "14 days late", or an empty string when the date has not passed. */
export function lateText(due: string, today: string) {
  const days = daysBetween(due, today);
  return days > 0 ? `${plural(days, "day")} late` : "";
}

/** In 4 days, Tomorrow, Today, Yesterday, 4 days ago */
export function relativeDay(date: string, today: string) {
  const days = daysBetween(today, date);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return days > 0 ? `In ${days} days` : `${-days} days ago`;
}
