import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { box, Empty, Lines, List, Pill, pillLook, Section } from "@/components/ui";
import type { CardOrDrive } from "@/lib/cards";
import { count } from "@/lib/cards";
import { clashesOf, dates, hours, isPast, needsCover, place, soon, type TeamEvent } from "@/lib/events";
import { useIsPmmc } from "@/lib/person";
import { type EventWork, stateOf } from "@/lib/work";

/** Upcoming events with nobody covering them. */
export function NeedsCover({ events, action }: { events: TeamEvent[]; action?: ReactNode }) {
  const [all, setAll] = useState(false);
  const isPmmc = useIsPmmc();
  const open = events.filter(needsCover);
  if (!open.length) return null;

  return (
    <Section title="Needs cover" count={count(open.length, "event")} action={action ?? (open.length > 3 && <button onClick={() => setAll(!all)} className="press-small">{all ? "Show less" : "Show all"}</button>)}>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {open.slice(0, all ? undefined : 3).map((event) => (
          <article key={event.id} className={`${box} flex flex-col justify-between gap-3`}>
            <div className="flex items-start justify-between gap-2">
              <Lines title={<h3>{event.name}</h3>} lines={[dates(event), hours(event), place(event, events)]} />
              <Pill look="need">{soon(event)}</Pill>
            </div>
            <Link to={`/events/${event.id}${isPmmc ? "?assign" : ""}`} className="press-small">{isPmmc ? "Choose who covers" : "Open event"}</Link>
          </article>
        ))}
      </div>
    </Section>
  );
}

/** One event of the chosen day, or of what is coming up. Pressing it opens its page. */
export function EventCard({ event, events, work }: { event: TeamEvent; events: TeamEvent[]; work?: EventWork[] }) {
  const names = event.covering.map(({ name }) => name).join(", ");
  const clashes = isPast(event) ? [] : clashesOf(event, events);
  const [look, state] = stateOf(event, work);
  return (
    <div role="listitem"><Link to={`/events/${event.id}`} className={`${box} press flex flex-col gap-1 text-xs whitespace-normal text-(--tx2) active:scale-[.98]`}>
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0 text-base font-semibold text-(--tx)">{event.name}</span>
        {!event.is_fest && <span className={`${pillLook(look)} ${look === "plain" ? "text-(--tx)" : ""}`}>{state}</span>}
      </span>
      <span>{[dates(event), hours(event)].filter(Boolean).join(", ")}</span>
      <span>{place(event, events)}</span>
      {!event.is_fest && (names || needsCover(event)) && <span className="text-(--tx)">{names ? `Covering: ${names}` : "Nobody is covering this yet"}</span>}
      {clashes.map((clash) => <span key={clash} className="font-semibold text-(--link)">{clash}</span>)}
    </Link></div>
  );
}

/** What is going on now: the last events that still need something, and the next ones. */
export function EventTable({ events, work, items }: { events: TeamEvent[]; work?: EventWork[]; items?: CardOrDrive[] }) {
  const own = events.filter((event) => !event.is_fest);
  const past = own.filter((event) => isPast(event) && !event.mailed_at).slice(-3);
  const shown = [...past, ...own.filter((event) => !isPast(event)).slice(0, 6 - past.length)];
  const cell = "px-4 py-3 text-base first:pl-0 last:pr-0 last:text-right";

  const rows = shown.map((event) => {
    const [look, state] = stateOf(event, work, items);
    return { event, name: <Link to={`/events/${event.id}`} className="event-link">{event.name}</Link>, who: event.covering.map(({ name }) => name).join(", ") || (isPast(event) ? "Nobody covered this" : "Nobody yet"), pill: <Pill look={look}>{state}</Pill> };
  });
  if (!rows.length) return <Empty>No events right now</Empty>;
  return (
    <>
      <List look="flex flex-col gap-2 lg:hidden">
        {rows.map(({ event, name, who, pill }) => (
          <div key={event.id} role="listitem" className={`${box} flex flex-wrap items-center justify-between gap-3`}><Lines title={name} lines={[[dates(event), hours(event)].filter(Boolean).join(", "), who]} />{pill}</div>
        ))}
      </List>
      <table className="w-full text-left max-lg:hidden">
        <thead>
          <tr>{["Event", "Covering", "When", "Status"].map((title) => <th key={title} scope="col" className="px-4 py-2 text-xs font-normal text-(--tx2) first:pl-0 last:pr-0 last:text-right">{title}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map(({ event, name, who, pill }) => (
            <tr key={event.id}>
              <td className={cell}><Lines title={name} lines={[place(event, events)]} /></td>
              <td className={cell}>{who}</td>
              <td className={cell}>{dates(event)}<span className="block text-xs text-(--tx2)">{hours(event)}</span></td>
              <td className={cell}>{pill}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
