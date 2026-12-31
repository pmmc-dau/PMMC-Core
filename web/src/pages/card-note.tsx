import { type SubmitEvent, useState } from "react";
import { Link } from "react-router";
import { Choice, main, type Option, Saved, second } from "@/components/form";
import { Empty, NoPage, Problem, Title } from "@/components/ui";
import { namesOf, useCardsAndDrives } from "@/lib/cards";
import { addMonths, longDate, today } from "@/lib/dates";
import { useEvents } from "@/lib/events";
import { useChange } from "@/lib/use-load";

/** Notes that an SD card holds an event, right after the event. Anyone on the team can. */
export default function NoteCard() {
  const [card, setCard] = useState("");
  const [event, setEvent] = useState("");
  const [saved, setSaved] = useState(false);
  const stored = useCardsAndDrives();
  const { data: items } = stored;
  const { saving, problem, change } = useChange(stored.again);
  const recent = useEvents(addMonths(today(), -2), today());

  if (!items || !recent.events) return <NoPage loads={[stored, recent]}>Couldn't open the form</NoPage>;

  const cards = items.filter(({ type }) => type === "SD card");
  const events = recent.events.filter(({ is_fest }) => !is_fest).reverse(); // the last ones first
  const find = <T extends { id: number }>(list: T[], id: string) => list.find((one) => String(one.id) === id);

  async function submit(submitted: SubmitEvent) {
    submitted.preventDefault();
    if (await change("PUT", `/events/${event}/cards/${card}`)) setSaved(true);
  }

  return (
    <main className="w-full p-4">
      <div className="panel mx-auto max-w-[720px] p-4 lg:p-6">
        {saved ? (
          <Saved title={`${find(cards, card)?.name} holds ${find(events, event)?.name}`}>
            <button onClick={() => (setSaved(false), setCard(""))} className={second}>Note another</button>
            <Link to="/cards" className={main}>Done</Link>
          </Saved>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-5 md:gap-4">
            <Title tab>Note a card</Title>
            {!cards.length && <Empty>No SD cards yet</Empty>}
            {cards.length > 0 && <Choice label="SD card" name="card" required value={card} onChange={({ target }) => setCard(target.value)} options={cards.map(({ id, name, events }): Option => [String(id), <span key={id}>{name}{events.length > 0 && <span className="text-(--tx2)">, holds {namesOf(events)}</span>}</span>])} />}
            {events.length > 0 ? (
              <Choice label="Event on it" name="event" required first={12} value={event} onChange={({ target }) => setEvent(target.value)} options={events.map(({ id, name, starts_on }): Option => [String(id), `${name}, ${longDate(starts_on)}`])} />
            ) : (
              <p className="text-(--tx2)">No events in the last two months</p>
            )}
            {problem && <Problem>{problem}</Problem>}
            <div className="flex flex-wrap justify-end gap-2 border-t border-(--line) pt-4">
              <Link to="/cards" className={second}>Cancel</Link>
              <button disabled={saving || !events.length || !cards.length} className={main}>Save</button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
