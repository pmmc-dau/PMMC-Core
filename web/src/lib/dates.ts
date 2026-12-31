import { useSyncExternalStore } from "react";

// Days are kept as text, like "2026-12-23", so no time zone can shift them.
const at = (day: string) => new Date(`${day}T12:00`);
const writers = new Map<string, Intl.DateTimeFormat>(); // kept, because making one is slow

function write(date: Date, language: string, options: Intl.DateTimeFormatOptions) {
  const key = language + JSON.stringify(options);
  if (!writers.has(key)) writers.set(key, new Intl.DateTimeFormat(language, options));
  return writers.get(key)!.format(date);
}
const text = (date: Date, timeZone?: string) => write(date, "sv-SE", { timeZone }); // Sweden writes 2026-12-23

export const earliest = "2000-01-01"; // for date boxes: without it, typing 26 as the year means the year 26

export const today = () => text(new Date(), "Asia/Kolkata");

/** Today, for a page that may still be open after midnight. */
export const useToday = () => useSyncExternalStore(watchClock, today);
function watchClock(look: () => void) {
  const events = ["focus", "visibilitychange"];
  const timer = setInterval(look, 60_000);
  events.forEach((event) => addEventListener(event, look));
  return () => {
    clearInterval(timer);
    events.forEach((event) => removeEventListener(event, look));
  };
}

/** Whether it is a real day of this century, written like 2026-12-23. */
export const isDay = (day: string) => day.startsWith("20") && !Number.isNaN(+at(day)) && text(at(day)) === day;

export const format = (day: string, options: Intl.DateTimeFormatOptions) => write(at(day), "en-GB", options);

/** "Wed 23 December", and "Sat 6 December 2025" when it is not this year. */
export const longDate = (day: string) =>
  `${format(day, { weekday: "short" })} ${format(day, { day: "numeric", month: "long", year: day.slice(0, 4) === today().slice(0, 4) ? undefined : "numeric" })}`;

/** The same, for a moment from the server. */
export const timeDate = (time: string) => longDate(text(new Date(time), "Asia/Kolkata"));

export const daysBetween = (from: string, to: string) => Math.round((+at(to) - +at(from)) / 864e5);

/** Every day from one to another. */
export const daysFrom = (from: string, to: string) =>
  Array.from({ length: daysBetween(from, to) + 1 }, (_, i) => {
    const date = at(from);
    date.setDate(date.getDate() + i);
    return text(date);
  });

/** The first day of the month that many months later, or earlier. */
export function addMonths(day: string, months: number) {
  const date = at(`${day.slice(0, 7)}-01`);
  date.setMonth(date.getMonth() + months);
  return text(date);
}

/** The weeks of a month, Monday first, filled up with days of the months around it. */
export function monthWeeks(day: string) {
  const date = at(addMonths(day, 0));
  const end = addMonths(day, 1);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  const weeks: string[][] = [];
  while (text(date) < end) {
    weeks.push(Array.from({ length: 7 }, () => {
      const shown = text(date);
      date.setDate(date.getDate() + 1);
      return shown;
    }));
  }
  return weeks;
}
