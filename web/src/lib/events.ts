import { daysBetween, format, longDate, today } from "./dates";
import { useLive } from "./use-load";

export type Member = { id: number; name: string };

export type TeamEvent = {
  id: number;
  name: string;
  venue: string;
  is_fest: boolean;
  parent_event_id: number | null;
  starts_on: string;
  ends_on: string;
  start_time: string | null;
  end_time: string | null;
  covering: Member[];
  mailed_at: string | null;
};

/** Everyone once, in the order they come in. */
export const unique = (members: Member[]) => [...new Map(members.map((member) => [member.id, member])).values()];

/** The ids of some who are not among the others. */
export const without = (some: Member[], others: Member[]) => some.map(({ id }) => id).filter((id) => others.every((other) => other.id !== id));

/** The fest an event is part of: enough to name its day. */
export type Fest = Pick<TeamEvent, "name" | "starts_on">;

/** Another event that someone is covering at the same time. */
export type Clash = { event_id: number | null; member_id: number; event: string; starts_on: string; start_time: string | null };

/** The events from start to end. Live, because others choose who covers them. */
export function useEvents(start: string, end?: string) {
  const { data: events, ...rest } = useLive<TeamEvent[]>(`/events?start=${start}${end ? `&end=${end}` : ""}`);
  return { events, ...rest };
}

export const isPast = (event: TeamEvent) => event.ends_on < today();
export const needsCover = (event: TeamEvent) => !event.is_fest && !event.covering.length && !isPast(event);

/** The fests on a day, and the other events on it. */
export function onDay(events: TeamEvent[], day: string) {
  const all = events.filter((event) => event.starts_on <= day && day <= event.ends_on);
  return { fests: all.filter((event) => event.is_fest), list: all.filter((event) => !event.is_fest) };
}

/** When an event keeps someone busy. The same rule as BUSY in server/app/services/coverage.py. */
function busy({ starts_on, ends_on, start_time, end_time }: TeamEvent) {
  const hour = 36e5;
  if (ends_on > starts_on || !start_time) return [Date.parse(`${starts_on}T00:00`), Date.parse(`${ends_on}T00:00`) + 24 * hour];
  const start = Date.parse(`${starts_on}T${start_time}`);
  if (!end_time || end_time === start_time) return [start, start + 2 * hour];
  return [start, Date.parse(`${starts_on}T${end_time}`) + (end_time < start_time ? 24 * hour : 0)]; // after midnight
}

/** The other events at the same time. */
export function during(event: TeamEvent, events: TeamEvent[]) {
  const [start, end] = busy(event);
  return events.filter((other) => !other.is_fest && other.id !== event.id && busy(other)[0] < end && busy(other)[1] > start);
}

/** "Asha is also at Robo Race", for everyone who is on two of these events at once. Only a warning. */
export const clashesOf = (event: TeamEvent, events: TeamEvent[]) =>
  during(event, events).flatMap((other) => event.covering.filter(({ id }) => other.covering.some((member) => member.id === id)).map(({ name }) => `${name} is also at ${other.name}`));

/** "18:30:00" becomes "6:30 pm", and "18:00:00" becomes "6 pm" */
export function clock(time: string) {
  const [hours, minutes] = time.split(":");
  return `${+hours % 12 || 12}${minutes === "00" ? "" : `:${minutes}`} ${+hours < 12 ? "am" : "pm"}`;
}

/** "6 pm to 8:30 pm" */
export const hours = (event: TeamEvent) =>
  [event.start_time, event.end_time].filter((time) => time !== null).map(clock).join(" to ");

/** "Sat 19 December", "Wed 9 to Fri 11 December" or "Thu 31 December to Sat 2 January 2027" */
export function dates({ starts_on, ends_on }: Pick<TeamEvent, "starts_on" | "ends_on">) {
  if (starts_on === ends_on) return longDate(starts_on);
  const sameMonth = starts_on.slice(0, 7) === ends_on.slice(0, 7);
  return `${sameMonth ? `${format(starts_on, { weekday: "short" })} ${+starts_on.slice(8)}` : longDate(starts_on)} to ${longDate(ends_on)}`;
}

/** "Auditorium, Concours'26, Day 1" */
export function place(event: TeamEvent, events: TeamEvent[]) {
  const fest = events.find(({ id }) => id === event.parent_event_id);
  return [event.venue, fest && festDay(fest, event.starts_on)].filter(Boolean).join(", ");
}

/** "Tomorrow" */
export function soon({ starts_on }: TeamEvent) {
  const days = daysBetween(today(), starts_on);
  return days < 0 ? "Now" : days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`;
}

/** "Tarang'26, Day 1" */
export const festDay = (fest: Fest, day: string) => `${fest.name}, Day ${daysBetween(fest.starts_on, day)}`;
