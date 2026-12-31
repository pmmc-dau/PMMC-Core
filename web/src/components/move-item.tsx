import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { Face } from "@/components/face";
import { Stepper } from "@/components/form";
import { Icon } from "@/components/icon";
import { Dialog } from "@/components/ui";
import { holds, namesOf, useCardsAndDrives } from "@/lib/cards";
import { type Item, type Place, whereIs } from "@/lib/equipment";
import type { Member } from "@/lib/events";
import { useIsPmmc } from "@/lib/person";
import { useChange, useLoad } from "@/lib/use-load";

export type Moving = { item: Item; place: Place };

const spot = "press flex items-center justify-center gap-1 rounded-2xl border border-(--line) px-2 text-center text-xs aria-pressed:border-(--ac) aria-pressed:font-semibold";

const show = (question: HTMLElement | null) => question?.scrollIntoView({ block: "nearest" }); // on a phone it opens below the screen

/** Asks where something is now. One tap on a place moves it there. The PMMC account can also delete it here. */
export function MoveItem({ moving, items, close, again }: { moving: Moving; items: Item[]; close: () => void; again: () => unknown }) {
  // As it is now: someone else may have moved it since this opened.
  const item = items.find(({ id }) => id === moving.item.id) ?? moving.item;
  const place = item.places.find(({ id }) => id === moving.place.id) ?? item.places[0] ?? moving.place;
  const { data: team, failed: teamFailed } = useLoad<Member[]>("/members");
  const [wanted, setQuantity] = useState(place.quantity);
  const quantity = Math.min(wanted, place.quantity);
  const stored = useCardsAndDrives();
  const { saving, problem, change } = useChange(() => Promise.all([again(), stored.again()]));
  const [deleting, setDeleting] = useState(false); // asking first
  const isPmmc = useIsPmmc();
  const bag = item.type === "Bag";
  const total = item.places.reduce((sum, { quantity }) => sum + quantity, 0);
  const all = quantity === total; // taking the last ones deletes the item
  // A drive with the only copy of an event can't be deleted until its events are on another drive.
  const events = (item.type === "Drive" && stored.data?.find(({ id }) => id === item.id)?.events) || [];
  const others = stored.data?.filter(({ id, type }) => type === "Drive" && id !== item.id) ?? [];
  const only = events.filter((event) => !others.some((drive) => holds(drive, event)));
  const onlyHere = namesOf([...only.slice(0, 3), ...(only.length > 3 ? [{ name: `${only.length - 3} more` }] : [])]);
  const [onto, setOnto] = useState<number>(); // the drive they go to
  const named = (type: Item["type"]) => items.filter((other) => other.type === type);

  async function moveTo(member_id: number | null, inside_id: number | null) {
    const here = member_id === (place.member?.id ?? null) && inside_id === place.inside_id;
    if (here || (await change("POST", `/equipment/places/${place.id}/move`, { member_id, inside_id, quantity }))) close();
  }

  async function remove() {
    if (await change("DELETE", `/equipment/places/${place.id}?quantity=${quantity}`)) close();
    setDeleting(false);
  }

  /** Only the events the question named. Then it asks again, if something else was noted on the drive meanwhile. */
  async function moveEvents() {
    if (await change("PUT", `/drives/${item.id}/events-to/${onto}`, only.map(({ id }) => id))) setOnto(undefined);
  }

  const button = (key: string, on: boolean, member_id: number | null, inside_id: number | null, children: ReactNode, tall = false) => (
    <button key={key} onClick={() => moveTo(member_id, inside_id)} disabled={saving} aria-pressed={on} className={`${spot} ${tall ? "h-15 flex-col" : "h-11"}`}>{children}</button>
  );
  const holders = (title: string, type: Item["type"]) => named(type).length > 0 && (
    <>
      <h3 className="mt-4 mb-2 font-semibold text-(--tx2)">{title}</h3>
      <div className="grid grid-cols-3 gap-2">{named(type).map((holder) => button(`${holder.id}`, place.inside_id === holder.id, null, holder.id, <span className="line-clamp-2 max-w-full whitespace-normal">{holder.name}</span>))}</div>
    </>
  );

  return (
    <Dialog close={close} onClick={({ target, currentTarget }) => target === currentTarget && currentTarget.close()} aria-labelledby="move" className="w-104 max-w-full">
      <div className="panel popup p-5">
        <h2 id="move" className="text-base font-semibold">{place.quantity > 1 ? `Move ${item.name}` : `Where is ${bag ? "the " : ""}${item.name}?`}</h2>
        <p className="text-(--tx2) first-letter:uppercase">{whereIs(items, place).text}{bag && ". Everything in it moves too"}</p>
        {place.quantity > 1 && (
          <div className="mt-3">
            <Stepper value={quantity} set={setQuantity} max={place.quantity}><span className="font-semibold">How many</span></Stepper>
          </div>
        )}
        <h3 className="mt-4 mb-2 font-semibold text-(--tx2)">With a person or in storage</h3>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {button("storage", !place.member && !place.inside_id, null, null, <><Icon name="storage" className="size-6 p-0.5 text-(--tx2)" /> <span className="max-w-full truncate">In storage</span></>, true)}
          {team?.map(({ id, name }) => button(`member ${id}`, place.member?.id === id && !place.inside_id, id, null, <><Face id={id} name={name} /> <span className="max-w-full truncate">{name}</span></>, true))}
        </div>
        {teamFailed && <p role="alert" className="mt-2 text-(--warnt)">Couldn't load the team. Try again in a minute.</p>}
        {!bag && holders("In a bag", "Bag")}
        {item.type === "SD card" && holders("In a drive's case", "Drive")}
        {problem && <p role="alert" className="mt-4 rounded-2xl bg-(--warn) px-4 py-3 text-(--warnt)">{problem}</p>}
        {isPmmc && (deleting && only.length > 0 ? (
          <div ref={show} className="mt-4 rounded-2xl bg-(--warn) p-3 text-(--warnt)">
            <p className="font-semibold">{onlyHere} {only.length === 1 ? "is" : "are"} only on this drive</p>
            <p>{others.length ? "Which drive are its events on now?" : "Add another drive first."}</p>
            <div className="mt-2 grid grid-cols-3 gap-2 text-(--tx)">
              {others.map(({ id, name }) => <button key={id} onClick={() => setOnto(id)} aria-pressed={onto === id} className={`${spot} h-11 bg-(--card)`}><span className="line-clamp-2 max-w-full whitespace-normal">{name}</span></button>)}
            </div>
            <div className="mt-2 flex justify-end gap-2">
              <button onClick={() => setDeleting(false)} className="press-small text-(--tx)">Keep it</button>
              {others.length > 0 && <button onClick={moveEvents} disabled={saving || !onto} className="press-blue">Move events</button>}
            </div>
          </div>
        ) : deleting ? (
          <div ref={show} className="mt-4 rounded-2xl bg-(--warn) p-3 text-(--warnt)">
            <p className="font-semibold">{all ? `Delete ${item.name}?` : `Remove ${quantity} ${item.name}?`}</p>
            <p>{all ? `You can restore it for 30 days.${events.length ? " Events stored on it will no longer show it." : ""}` : `Use this for lost or broken ones. ${total - quantity} will be left.`}</p>
            <div className="mt-2 flex justify-end gap-2">
              <button onClick={() => setDeleting(false)} className="press-small">Keep it</button>
              <button onClick={remove} disabled={saving} className="press-small">{all ? "Delete" : "Remove"}</button>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex justify-end gap-2 border-t border-(--line) pt-3">
            <Link to={`/inventory/${item.id}/edit`} className="press-small grid place-items-center">Edit</Link>
            <button onClick={() => setDeleting(true)} className="press-small">{all ? "Delete" : `Remove ${quantity}`}</button>
          </div>
        ))}
      </div>
    </Dialog>
  );
}
