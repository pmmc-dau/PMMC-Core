import { useState } from "react";
import { Link } from "react-router";
import { EventTable, NeedsCover } from "@/components/calendar/lists";
import { isBig, ItemIcon, times } from "@/components/gear";
import { Icon } from "@/components/icon";
import { MailRow } from "@/components/mail-row";
import { StatusPill } from "@/components/part-row";
import { type Transfer, type Transferring, TransferPopup, Undo } from "@/components/transfer";
import { box, Empty, Lines, List, Main, NoPage, Pill, Problem, Round, Row, Section, Stats, stay, Title } from "@/components/ui";
import { count, namesOf, since, stillOn, useCardsAndDrives, waiting } from "@/lib/cards";
import { addMonths, useToday } from "@/lib/dates";
import { ICONS, type Item, type Place, placeOf, thingsAt, useEquipment, whereIs, withMember } from "@/lib/equipment";
import { dates, during, festDay, hours, isPast, needsCover, soon, useEvents } from "@/lib/events";
import { useIsPmmc, usePerson } from "@/lib/person";
import { useChange, useLive } from "@/lib/use-load";
import { type EventWork, openParts, readyToMail, useNames } from "@/lib/work";

const open = (to: string, text: string, blue?: boolean) => <Link to={to} className={blue ? "press-blue" : "press-small"}>{text}</Link>;

/** The first page after logging in. */
export default function Overview() {
  const Page = useIsPmmc() ? ForPmmc : ForMember;
  const events = useEvents(addMonths(useToday(), -2));
  const cards = useCardsAndDrives();
  const gear = useEquipment();
  const work = useLive<EventWork[]>("/work"); // a member gets only their own
  const all = [events, cards, gear, work];
  const failed = all.some(({ failed }) => failed);

  if (!events.events || !cards.data || !gear.data || !work.data) return <NoPage loads={all}>Couldn't load the overview</NoPage>;
  return (
    <Main>
      {failed && <Problem>This page may be old. Try again in a minute.</Problem>}
      <Page events={events.events} items={cards.data} gear={gear.data} work={work.data} again={() => Promise.all(all.map(({ again }) => again()))} />
    </Main>
  );
}

type Props = { events: NonNullable<ReturnType<typeof useEvents>["events"]>; items: NonNullable<ReturnType<typeof useCardsAndDrives>["data"]>; gear: Item[]; work: EventWork[]; again: () => unknown };

function ForPmmc({ events, items, gear, work, again }: Props) {
  const { saving, problem, change } = useChange(again);
  const holding = waiting(items);
  const unmailed = work.filter(({ mailed_at }) => !mailed_at).reverse(); // the oldest first
  const parts = openParts(work);
  const emails = [...unmailed.filter(readyToMail), ...unmailed.filter((event) => !readyToMail(event))].slice(0, 3);
  const toCover = events.filter(needsCover).length;
  const places = gear.flatMap((item) => item.places);
  const total = (places: Place[]) => places.reduce((sum, { quantity }) => sum + quantity, 0);

  return (
    <>
      <Title look="sr-only">Overview</Title>
      <NeedsCover events={events} action={open("/events", "Open events", true)} />
      <Stats
        stats={[
          ["card", "Cards with data", holding.length, `of ${items.filter(({ type }) => type === "SD card").length}`],
          ["uncovered", "Need cover", toCover, toCover === 1 ? "event" : "events"],
          ["photo", "Folders to finish", parts.filter(({ part }) => part.status !== "uploaded").length, `of ${parts.length}`],
          ["camera", "Equipment out", total(places.filter((place) => whereIs(gear, place).member)), `of ${total(places)}`],
        ]}
      />
      <Section title="Events" action={open("/events", "Calendar", true)}>
        <EventTable events={events} work={work} items={items} />
      </Section>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Section title="Still on cards" action={open("/cards", "Open cards")}>
          <List look="flex flex-col gap-2 empty:hidden">
            {holding.map((card) => (
              <Row key={card.id} icon={<Round icon="card" />} title={card.name} lines={[namesOf(card.events), placeOf(gear, card.id)]}>
                <Pill look="part">{since(card) > 0 ? count(since(card), "day") : since(card) ? "Holds data" : "Today"}</Pill>
              </Row>
            ))}
          </List>
          {!holding.length && <Empty>{items.some(({ type }) => type === "SD card") ? "All SD cards are free" : "No SD cards yet"}</Empty>}
        </Section>
        <Section title="Emails" action={open("/emails", "Open emails")}>
          {problem && <Problem look={stay}>{problem}</Problem>}
          {emails.length ? <List>{emails.map((event) => <MailRow key={event.id} short event={event} saving={saving} change={change} />)}</List> : <Empty>No events to mail</Empty>}
        </Section>
      </div>
    </>
  );
}

function ForMember({ events, items, gear, work, again }: Props) {
  const { member_id } = usePerson();
  const { fullName } = useNames();
  const { saving, problem, change } = useChange(again);
  const [moving, setMoving] = useState<Transferring>();
  const [last, setLast] = useState<Transfer>();

  const parts = openParts(work);
  const left = parts.filter(({ part }) => part.status !== "uploaded");
  const shown = [...left, ...parts.filter((one) => !left.includes(one))].slice(0, Math.max(4, left.length));
  const mine = events.filter((event) => !isPast(event) && event.covering.some(({ id }) => id === member_id));
  const cards = waiting(items).filter(({ id }) => withMember(gear, id, member_id));

  // What is in each of their bags, and what they have without a bag.
  const own = thingsAt(gear, ({ member }) => member?.id === member_id);
  const bags = own.filter(({ item }) => item.type === "Bag").map(({ item }) => ({ title: item.name, things: thingsAt(gear, ({ inside_id }) => inside_id === item.id) }));
  const loose = own.filter(({ item }) => item.type !== "Bag");
  const groups = loose.length || !bags.length ? [...bags, { title: bags.length ? "Also with me" : "Equipment with me", things: loose }] : bags;

  return (
    <>
      <Section title="My work" first count={`${left.length} to do`} action={open("/work", "Open work", true)}>
        {problem && <Problem look={stay}>{problem}</Problem>}
        {!shown.length && <Empty>Nothing for you to finish</Empty>}
        {shown.length > 0 && (
          <List look="grid gap-3 md:grid-cols-2">
            {shown.map(({ event, folder, part }) => (
              <Row key={part.id} icon={<Round icon="photo" />} title={<><Link to={`/events/${event.id}`} className="event-link">{event.name}</Link>, {fullName(folder, part)}</>} lines={[[dates(event), event.venue].filter(Boolean).join(", ")]}>
                <StatusPill event={event.name} folder={folder} part={part} saving={saving} change={change} />
              </Row>
            ))}
          </List>
        )}
      </Section>
      <Section title="Events I’m covering" action={open("/events", "Calendar")}>
        <List look="flex flex-col gap-2 empty:hidden">
          {mine.map((event) => {
            const fest = events.find(({ id }) => id === event.parent_event_id);
            const others = event.covering.filter(({ id }) => id !== member_id).map(({ name }) => name);
            const day = ["Today", "Tomorrow"].includes(soon(event)) && event.starts_on === event.ends_on ? soon(event) : dates(event);
            return (
              <Row
                key={event.id}
                icon={<Round icon="event" look="bg-(--fest) text-(--festt)" />}
                title={<Link to={`/events/${event.id}`} className="event-link">{event.name}</Link>}
                lines={[[day, hours(event), event.venue].filter(Boolean).join(", "), [fest && festDay(fest, event.starts_on), others.length && `with ${others.join(", ")}`].filter(Boolean).join(", ")]}
              >
                {during(event, mine).length > 0 && <Pill look="need">Clashes with {namesOf(during(event, mine))}</Pill>}
              </Row>
            );
          })}
        </List>
        {!mine.length && <Empty>No events coming up</Empty>}
      </Section>
      <Section title="SD cards with me" action={open("/cards", "Open cards")}>
        {last && <Undo key={last.card.id} transfer={last} items={items} undone={() => (setLast(undefined), again())} />}
        {!cards.length && <Empty>No cards to transfer</Empty>}
        {cards.length > 0 && (
          <List look="grid gap-3 md:grid-cols-2">
            {cards.map((card) => (
              <Row key={card.id} icon={<Round icon="card" />} title={card.name} lines={[namesOf(card.events), stillOn(card)]}>
                <button onClick={() => setMoving({ card, events: card.events })} aria-label={`Mark transferred, ${card.name}`} className="press-small">Mark transferred</button>
              </Row>
            ))}
          </List>
        )}
      </Section>
      {groups.map(({ title, things }, i) => (
        <Section key={title} title={title} action={i === 0 && open("/inventory", "Open inventory")}>
          {!things.length && <Empty>{bags.length ? "Nothing in it" : "No equipment"}</Empty>}
          {things.some(({ item }) => isBig(item)) && (
            <div className="grid gap-3 md:grid-cols-3">
              {things.filter(({ item }) => isBig(item)).map(({ item, place }) => {
                const card = item.type === "SD card" && items.find(({ id }) => id === item.id);
                return (
                  <div key={place.id} className={`${box} flex items-center gap-3`}>
                    <ItemIcon type={item.type} size="size-14" />
                    <Lines title={times(item.name, place.quantity)} lines={[card ? (card.events.length ? `Holds ${namesOf(card.events)}` : "Free") : item.type]} />
                  </div>
                );
              })}
            </div>
          )}
          {things.some(({ item }) => !isBig(item)) && (
            <div className="flex flex-wrap gap-1">
              {things.filter(({ item }) => !isBig(item)).map(({ item, place }) => (
                <span key={place.id} className="flex h-8 items-center gap-1 rounded-full bg-(--base) px-3 text-xs"><Icon name={ICONS[item.type]} /> {times(item.name, place.quantity)}</span>
              ))}
            </div>
          )}
        </Section>
      ))}
      {moving && <TransferPopup what={moving} drives={items.filter(({ type }) => type === "Drive")} done={(transfer) => (setLast(transfer), setMoving(undefined), again())} close={() => (setMoving(undefined), again())} />}
    </>
  );
}
