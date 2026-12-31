import { useState } from "react";
import { Empty, Popup, Problem } from "@/components/ui";
import { save } from "@/lib/api";
import { type CardOrDrive, holds, namesOf, type StoredEvent } from "@/lib/cards";

type Shown = Pick<StoredEvent, "id" | "name">;

/** A transfer that was just made, and the drives it added to each event. */
export type Transfer = { card: CardOrDrive; drives: CardOrDrive[]; events: (Shown & { added: number[] })[] };
/** A card whose data someone is moving, and the events to choose from. */
export type Transferring = { card: CardOrDrive; events: Shown[] };

type Props = { what: Transferring; drives: CardOrDrive[]; done: (transfer: Transfer) => void; close: () => void };

/** Marks a card as transferred, for all of its events or some. Asks which drives the data is on now. */
export function TransferPopup({ what: { card, events }, drives, done, close }: Props) {
  const [made, setMade] = useState<Transfer["events"]>([]); // when only some could be saved
  const left = events.filter(({ id }) => made.every((event) => event.id !== id));
  const [chosen, setChosen] = useState(events.map(({ id }) => id));
  const [onto, setOnto] = useState(drives.filter((drive) => events.every((event) => holds(drive, event))).map(({ id }) => id));
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");

  const tell = (made: Transfer["events"]) => done({ card, drives: drives.filter(({ id }) => onto.includes(id)), events: made });
  const leave = () => (made.length ? tell(made) : close());

  async function finish() {
    setSaving(true);
    setProblem("");
    const all = [...made];
    try {
      for (const event of left.filter(({ id }) => chosen.includes(id))) {
        all.push({ ...event, added: await save<number[]>("POST", `/events/${event.id}/cards/${card.id}/transfer`, onto) });
      }
      tell(all);
    } catch (error) {
      setMade(all);
      setProblem((error as Error).message);
      setSaving(false);
    }
  }

  const choices = (question: string, things: Shown[], ids: number[], set: (ids: number[]) => void) => (
    <fieldset>
      <legend className="mb-1 font-semibold">{question}</legend>
      {!things.length && <Empty>No drives yet</Empty>}
      {things.map(({ id, name }) => (
        <label key={id} className="press -mx-3 flex min-h-11 cursor-pointer items-center gap-2 rounded-2xl px-3 md:min-h-10">
          <input type="checkbox" className="size-5 shrink-0 accent-(--ac)" checked={ids.includes(id)} onChange={({ target }) => set(target.checked ? [...ids, id] : ids.filter((other) => other !== id))} />
          {name}
        </label>
      ))}
    </fieldset>
  );
  const none = !onto.length || !left.some(({ id }) => chosen.includes(id));

  return (
    <Popup title={`Mark ${card.name} as transferred`} close={leave}>
      {events.length > 1 && choices("Which events did you copy?", left, chosen, setChosen)}
      {choices(events.length > 1 ? "Which drive are they on now?" : `Which drive is ${events[0].name} on now?`, drives, onto, setOnto)}
      {problem && <Problem>{problem}</Problem>}
      <div className="flex justify-end gap-2">
        <button onClick={leave} className="press-small">Cancel</button>
        <button onClick={finish} disabled={saving || none} className="press-blue">Mark transferred</button>
      </div>
    </Popup>
  );
}

const focus = (button: HTMLElement | null) => button?.focus({ preventScroll: true }); // the button pressed before goes with the row of the card

/** Says what was just transferred, and can take it back. */
export function Undo({ transfer: { card, drives, events }, items, undone }: { transfer: Transfer; items: CardOrDrive[]; undone: () => void }) {
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const now = items.find(({ id }) => id === card.id);
  const loaded = now && !events.some((event) => holds(now, event)); // until then the list is from before the transfer, so it cannot say what is free

  async function undo() {
    setSaving(true);
    try {
      for (const event of events) {
        await save("PUT", `/events/${event.id}/cards/${card.id}`); // first, so the data is always noted somewhere
        for (const drive of event.added) await save("DELETE", `/events/${event.id}/drives/${drive}`);
      }
      undone();
    } catch (error) {
      setProblem((error as Error).message);
      setSaving(false);
    }
  }

  return (
    <div role="status" className="flex items-center gap-3 rounded-[20px] bg-(--fest) p-3 pl-4 text-(--festt)">
      <span className="flex-1">{problem || `${namesOf(events)} from ${card.name} ${events.length > 1 ? "are" : "is"} now on ${namesOf(drives)}. ${loaded ? `${card.name} ${now.events.length ? `still holds ${namesOf(now.events)}` : "is free to use again"}.` : ""}`}</span>
      <button onClick={undo} disabled={saving} ref={focus} aria-label="Undo the last transfer" className="press-small text-(--tx)">Undo</button>
    </div>
  );
}
