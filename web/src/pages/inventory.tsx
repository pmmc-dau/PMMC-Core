import { type DragEvent, type HTMLAttributes, type ReactNode, useState } from "react";
import { Face } from "@/components/face";
import { matches } from "@/components/find-data";
import { isBig, ItemIcon, times } from "@/components/gear";
import { Icon } from "@/components/icon";
import { MoveItem, type Moving } from "@/components/move-item";
import { box, Empty, Lines, Main, NoPage, Problem, Stats, stay, Title } from "@/components/ui";
import { namesOf, useCardsAndDrives } from "@/lib/cards";
import { ICONS, type Place, type Thing, thingsAt, type Type, TYPES, useEquipment, whereIs } from "@/lib/equipment";
import { type Member, unique } from "@/lib/events";
import { useChange, useLoad } from "@/lib/use-load";

const drop = "outline-offset-2 outline-(--link) data-over:outline-2";
const shadow = "shadow-[0_0_20px_rgb(0_0_0/.04)]";

export default function Inventory() {
  const equipment = useEquipment();
  const { data: items, failed, again } = equipment;
  const { data: cards } = useCardsAndDrives(); // what each SD card holds
  const { data: team } = useLoad<Member[]>("/members"); // anyone can be given something, not only those who have things
  const { saving, problem, change } = useChange(again);
  const [show, setShow] = useState("bags");
  const [query, setQuery] = useState("");
  const [moving, setMoving] = useState<Moving>();
  const [dragged, setDragged] = useState<Moving>();
  const [over, setOver] = useState(""); // the place it would be dropped on

  if (!items) return <NoPage loads={[equipment]}>Couldn't load the inventory</NoPage>;

  const at = (here: (place: Place) => boolean) => thingsAt(items, here);

  const move = ({ place }: Moving, member_id: number | null, inside_id: number | null) => change("POST", `/equipment/places/${place.id}/move`, { member_id, inside_id, quantity: place.quantity });

  // On a computer, items and bags can be dragged to a bag, a person, storage, or (for SD cards) a drive.
  // A press opens every choice, also for moving only some of a counted item.
  const drag = (moving: Moving) => ({
    draggable: true,
    onDragStart: (event: DragEvent) => (event.stopPropagation(), (event.dataTransfer.effectAllowed = "move"), setDragged(moving)),
    onDragEnd: () => (setDragged(undefined), setOver("")),
  });
  const target = (key: string, member_id: number | null, inside_id: number | null, fits = true) => {
    const fine = !!dragged && fits && dragged.item.id !== inside_id;
    return {
      "data-over": over === key || undefined,
      // A drive takes only SD cards. Anything else falls through to the bag or person around it.
      onDragOver: (event: DragEvent) => fine && (event.preventDefault(), event.stopPropagation(), setOver(key)),
      onDragLeave: (event: DragEvent) => !event.currentTarget.contains(event.relatedTarget as Node) && setOver(""),
      onDrop: (event: DragEvent) => {
        if (!fine) return;
        event.preventDefault();
        event.stopPropagation();
        setOver("");
        const { place } = dragged!;
        if (member_id !== (place.member?.id ?? null) || inside_id !== place.inside_id) move(dragged!, member_id, inside_id);
      },
    };
  };

  const total = (places: Place[]) => places.reduce((sum, { quantity }) => sum + quantity, 0);
  const stat = (icon: Parameters<typeof Icon>[0]["name"], name: string, type?: Type): Parameters<typeof Stats>[0]["stats"][number] => {
    const places = items.filter((item) => !type || item.type === type).flatMap((item) => item.places);
    return [icon, name, total(places.filter((place) => whereIs(items, place).member)), `of ${total(places)}`];
  };

  /** Everything needed to press, drag and drop on one thing. */
  const handle = ({ item, place }: Thing) => ({
    ...drag({ item, place }),
    ...(item.type === "Drive" && target(`drive ${item.id}`, null, item.id, dragged?.item.type === "SD card")),
    onClick: () => setMoving({ item, place }),
    "data-item": item.id,
  });
  const hint = ({ place }: Thing) => <span className="sr-only">, {whereIs(items, place).text}. Change where it is</span>;

  const tile = (thing: Thing, line?: string) => {
    const { item, place, drive } = thing;
    const held = cards?.find(({ id }) => id === item.id)?.events;
    const sub = item.type === "SD card" && held ? (held.length ? `Holds ${namesOf(held)}` : "Free") : item.type;
    return (
      <button key={place.id} {...handle(thing)} className={`${box} press flex w-full items-center gap-3 whitespace-normal active:scale-[.98] ${drop}`}>
        <ItemIcon type={item.type} />
        <span className="min-w-0 flex-1"><Lines title={times(item.name, place.quantity)} lines={[line ?? (drive ? `${sub}, in ${drive.name}` : sub)]} /></span>
        <Icon name="drag" className="size-6 text-(--tx2)" />
        {hint(thing)}
      </button>
    );
  };

  const chip = (thing: Thing, look: string, back?: boolean) => {
    const { item, place, drive } = thing;
    return (
      <span key={place.id} className={`flex max-w-full items-center rounded-full text-xs ${look}`}>
        <button {...handle(thing)} className={`press flex h-11 min-w-0 items-center gap-1 rounded-full pr-3 pl-2 md:h-8 ${drop}`}>
          <Icon name={ICONS[item.type]} /> <span>{times(item.name, place.quantity)}{drive && `, in ${drive.name}`}</span>{hint(thing)}
        </button>
        {back && !drive && <button onClick={() => move(thing, null, null)} disabled={saving} aria-label={`Put ${item.name} in storage`} title="Put in storage" className="press grid size-11 shrink-0 place-items-center rounded-full text-(--tx2) md:-ml-2 md:size-6"><Icon name="close" className="size-3.5" /></button>}
      </span>
    );
  };

  const bags = items
    .filter(({ type, places }) => type === "Bag" && places[0])
    .map((bag) => ({ bag, place: bag.places[0], things: at(({ inside_id }) => inside_id === bag.id) }))
    .filter(({ place }) => show === "bags" || (show === "out") === !!place.member)
    .sort((a, b) => +!!b.place.member - +!!a.place.member);

  const kinds = Object.entries(TYPES)
    .map(([type, title]) => ({ title, list: items.filter((item) => item.type === type).flatMap((item) => item.places.map((place) => ({ item, place }))).filter(({ item, place }) => matches(`${item.name} ${type} ${title} ${whereIs(items, place).text}`, query)) }))
    .filter(({ list }) => list.length);

  const zone = (key: string, name: string, badge: ReactNode, things: Thing[], props: HTMLAttributes<HTMLDivElement>, back: boolean) => (
    <div key={key} {...props} className={`${box} flex flex-col gap-2 ${drop}`}>
      <h3 className="flex items-center gap-2 text-xs font-semibold">{badge} {name}</h3>
      <div className="flex flex-wrap gap-1">
        {things.map((thing) => chip(thing, "bg-(--card)", back))}
        {!things.length && <span className="text-xs text-(--tx2)">No equipment</span>}
      </div>
    </div>
  );
  const direct = at(({ member, inside_id }) => !!member && !inside_id);
  const holders = direct.filter(({ drive }) => !drive).map(({ place }) => place.member!);
  const people = unique([...(team ?? []), ...holders]); // someone who left can still have something

  return (
    <Main>
      {failed && <Problem>This list may be old. Try again in a minute.</Problem>}
      {problem && <Problem look={stay}>{problem}</Problem>}
      <Stats stats={[stat("bag", "Bags out", "Bag"), stat("camera", "Cameras out", "Camera"), stat("aperture", "Lenses out", "Lens"), stat("people", "All items out")]} />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_320px]">
        <section aria-label={show === "types" ? "All items" : "Bags"} className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Title>{show === "types" ? "All items" : "Bags"}</Title>
            <select aria-label="Show" value={show} onChange={({ target }) => setShow(target.value)} className={`press-small min-w-36 justify-between bg-(--card) ${shadow}`}>
              <option value="bags">All bags</option>
              <option value="out">With a member</option>
              <option value="in">In storage</option>
              <option value="types">All items</option>
            </select>
          </div>
          {show !== "types" && !bags.length && <Empty>{show === "out" ? "No bags with a member" : show === "in" ? "No bags in storage" : "No bags yet"}</Empty>}
          {show !== "types" && bags.map(({ bag, place, things }) => (
            <div key={bag.id} {...target(`bag ${bag.id}`, null, bag.id, dragged?.item.type !== "Bag")} className={`panel flex flex-col gap-4 p-4 lg:p-6 ${drop}`}>
              <div {...drag({ item: bag, place })} className="flex flex-wrap items-center justify-between gap-3 lg:cursor-grab">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={`grid size-10 shrink-0 place-items-center rounded-full ${place.member ? "bg-(--fest) text-(--festt)" : "bg-(--hover)"}`}><Icon name="bag" /></span>
                  <Lines title={<h2>{bag.name}</h2>} lines={[whereIs(items, place).text]} />
                </div>
                <button onClick={() => setMoving({ item: bag, place })} data-item={bag.id} aria-label={`Move bag, ${bag.name}`} className="press-small">Move bag</button>
              </div>
              {!things.length && <Empty>Nothing in it</Empty>}
              <div className="grid gap-3 empty:hidden md:grid-cols-2">{things.filter(({ item }) => isBig(item)).map((thing) => tile(thing))}</div>
              <div className="flex flex-wrap gap-1 empty:hidden">{things.filter(({ item }) => !isBig(item)).map((thing) => chip(thing, "bg-(--base)"))}</div>
            </div>
          ))}
          {show === "types" && (
            <>
              <input type="search" value={query} onChange={({ target }) => setQuery(target.value)} aria-label="Search by item, bag or person" placeholder="Item, bag or person" className={`h-11 w-full rounded-full bg-(--card) px-4 text-base placeholder:text-(--tx2) max-md:text-[max(16px,1rem)] md:h-9 ${shadow}`} />
              {!kinds.length && <Empty>{query.trim() ? "No item found" : "No items yet"}</Empty>}
              {kinds.map(({ title, list }) => (
                <section key={title} className="panel flex flex-col gap-3 p-4 lg:p-6">
                  <h2 className="text-base font-semibold">{title}</h2>
                  <div className="grid gap-3 md:grid-cols-2">{list.map((thing) => tile(thing, whereIs(items, thing.place).text))}</div>
                </section>
              ))}
            </>
          )}
        </section>
        <aside aria-label="Who has what" className="panel flex min-w-0 flex-col gap-3 p-4 xl:sticky xl:top-6 xl:max-h-[calc(100svh-3rem)] xl:overflow-y-auto xl:[scrollbar-width:thin]">
          <div>
            <h2 className="text-base font-semibold">Who has what</h2>
            <p className="text-xs text-(--tx2) max-xl:hidden">Drop equipment on a name to move it</p>
          </div>
          {people.map((member) => {
            const things = at((place) => place.member?.id === member.id && !place.inside_id);
            return zone(`${member.id}`, member.name, <Face id={member.id} name={member.name} look="size-8 text-xs" grey={!things.length} />, things, target(`member ${member.id}`, member.id, null), true);
          })}
          {zone("storage", "In storage", <span className="grid size-8 place-items-center rounded-full bg-(--hover)">S</span>, at(({ member, inside_id }) => !member && !inside_id), target("storage", null, null), false)}
        </aside>
      </div>
      {moving && <MoveItem moving={moving} items={items} close={() => setMoving(undefined)} again={again} />}
    </Main>
  );
}
