import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Confirm } from "@/components/form";
import { Icon } from "@/components/icon";
import { Empty, List, Pill, Problem, Row, Section, stay } from "@/components/ui";
import { type CardOrDrive, namesOf, type StoredEvent } from "@/lib/cards";
import { longDate } from "@/lib/dates";
import { festDay } from "@/lib/events";
import { useIsPmmc } from "@/lib/person";
import { useChange } from "@/lib/use-load";

type Found = StoredEvent & { when: string; cards: CardOrDrive[]; drives: CardOrDrive[] };

/** Every event on a card or drive, newest first. */
function storedEvents(items: CardOrDrive[]) {
  const found = new Map<number, Found>();
  for (const item of items) {
    for (const event of item.events) {
      const when = [longDate(event.starts_on), event.fest && festDay(event.fest, event.starts_on)].filter(Boolean).join(", ");
      if (!found.has(event.id)) found.set(event.id, { ...event, when, cards: [], drives: [] });
      found.get(event.id)![item.type === "SD card" ? "cards" : "drives"].push(item);
    }
  }
  return [...found.values()].sort((a, b) => b.starts_on.localeCompare(a.starts_on));
}

const plain = (text: string) => text.toLowerCase().replace(/['‘’-]/g, "");

/** Whether every word is somewhere in the text: "concours 2025" finds Concours'25, and "lp e6" an LP-E6. */
export const matches = (text: string, words: string) => plain(words).split(/\s+/).every((word) => plain(text).includes(word));

/** Shows the old events, and finds any event by its name, year or fest. */
export function FindData({ items, again }: { items: CardOrDrive[]; again: () => unknown }) {
  const isPmmc = useIsPmmc();
  const { saving, problem, change } = useChange(again);
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);
  const [deleting, setDeleting] = useState<Found>();

  const wanted = query.trim();
  const events = useMemo(() => storedEvents(items), [items]);
  const hits = events.filter(({ name, when, starts_on, is_old }) => (wanted ? matches(`${name} ${when} ${starts_on.slice(0, 4)}`, wanted) : is_old));
  const shown = all || wanted ? hits : hits.slice(0, 6);

  return (
    <Section title="Find old data" action={isPmmc && <Link to="/cards/old-event" className="press-small">Add old event</Link>}>
      <input type="search" value={query} onChange={({ target }) => setQuery(target.value)} aria-label="Search by event name or year" placeholder="Event name or year" className="h-11 w-full rounded-full bg-(--base) px-4 text-base placeholder:text-(--tx2) max-md:text-[max(16px,1rem)] md:h-9" />
      {problem && <Problem look={stay}>{problem}</Problem>}
      {!hits.length && <Empty>{wanted ? "Not on any card or drive" : "No old events yet"}</Empty>}
      <List look="flex flex-col gap-2 empty:hidden">
        {shown.map((event) => (
          <Row key={event.id} title={event.is_old ? event.name : <Link to={`/events/${event.id}`} className="event-link">{event.name}</Link>} lines={[event.when]}>
            {event.cards.length > 0 && <Pill look="part">Still on {namesOf(event.cards)}</Pill>}
            {event.drives.length > 0 && <Pill>{event.drives.map(({ name }) => name).join(", ")}</Pill>}
            {isPmmc && event.is_old && <button onClick={() => setDeleting(event)} disabled={saving} aria-label={`Delete ${event.name}`} title="Delete" className="press -my-1 -mr-1 grid size-11 place-items-center rounded-full text-(--tx2) md:size-9"><Icon name="bin" className="size-4.5" /></button>}
          </Row>
        ))}
      </List>
      {shown.length < hits.length && <button onClick={() => setAll(true)} className="press-small self-center">Show all {hits.length} events</button>}
      {deleting && (
        <Confirm title={`Delete ${deleting.name}?`} yes="Delete" action={() => change("DELETE", `/events/${deleting.id}`)} close={() => setDeleting(undefined)}>
          It will no longer be found here. You can restore it for 30 days.
        </Confirm>
      )}
    </Section>
  );
}
