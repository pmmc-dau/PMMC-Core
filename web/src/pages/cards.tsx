import { useState } from "react";
import { Link } from "react-router";
import { FindData } from "@/components/find-data";
import { MoveItem, type Moving } from "@/components/move-item";
import { type Transfer, type Transferring, TransferPopup, Undo } from "@/components/transfer";
import { Empty, List, Main, NoPage, Pill, Problem, Round, Row, Section } from "@/components/ui";
import { type CardOrDrive, count, namesOf, stillOn, useCardsAndDrives, waiting } from "@/lib/cards";
import { placeOf, useEquipment } from "@/lib/equipment";

/** "Garba Night, Alumni Meet": the last ones, and "and 12 more" for a full drive. */
function few(events: { name: string }[]) {
  const names = events.slice(-5).reverse().map(({ name }) => name).join(", ");
  return events.length > 5 ? `${names} and ${events.length - 5} more` : names;
}

export default function CardsAndDrives() {
  const stored = useCardsAndDrives();
  const { data: items, failed, again } = stored;
  const { data: gear, again: againGear } = useEquipment(); // where each card and drive is
  const [transferring, setTransferring] = useState<Transferring>();
  const [last, setLast] = useState<Transfer>();
  const [moving, setMoving] = useState<Moving>();

  if (!items) return <NoPage loads={[stored]}>Couldn't load the SD cards and drives</NoPage>;

  const holding = waiting(items);
  const cards = [...holding, ...items.filter((item) => item.type === "SD card" && !holding.includes(item))];
  const drives = items.filter(({ type }) => type === "Drive");
  /** Pressing a card or drive asks where it is now. */
  const move = ({ id }: CardOrDrive) => {
    const item = gear?.find((one) => one.id === id);
    return item?.places[0] && { press: () => setMoving({ item, place: item.places[0] }), hint: "Change where it is" };
  };

  return (
    <Main>
      {failed && <Problem>This list may be old. Try again in a minute.</Problem>}
      <Section title="Still on cards" first count={`${holding.length} of ${count(cards.length, "card")}`} action={<Link to="/cards/note" className="press-small">Note a card</Link>}>
        {last && <Undo key={`${last.card.id} ${last.events[0].id}`} transfer={last} items={items} undone={() => (setLast(undefined), again())} />}
        {!holding.length && <Empty>{cards.length ? "All SD cards are free" : "No SD cards yet"}</Empty>}
        <List look="flex flex-col gap-2 empty:hidden">
          {holding.map((card) => (
            <Row key={card.id} icon={<Round icon="card" />} title={stillOn(card)} lines={[namesOf(card.events), placeOf(gear, card.id)]}>
              <button onClick={() => setTransferring({ card, events: card.events })} aria-label={`Mark transferred, ${card.name}`} className="press-blue">Mark transferred</button>
            </Row>
          ))}
        </List>
      </Section>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Section title="SD cards">
          {!cards.length && <Empty>No SD cards yet</Empty>}
          <List look="flex flex-col gap-2 empty:hidden">
            {cards.map((card) => (
              <Row key={card.id} {...move(card)} icon={<Round icon="card" />} title={card.name} lines={[placeOf(gear, card.id)]}>
                <Pill look={card.events.length ? "part" : "full"}>{card.events.length ? "Holds data" : "Free"}</Pill>
              </Row>
            ))}
          </List>
        </Section>
        <Section title="Drives">
          {!drives.length && <Empty>No drives yet</Empty>}
          <List look="flex flex-col gap-2 empty:hidden">
            {drives.map((drive) => {
              const old = drive.events.filter(({ is_old }) => is_old);
              return <Row key={drive.id} {...move(drive)} icon={<Round icon="drive" />} title={drive.name} lines={[placeOf(gear, drive.id), few(drive.events.filter(({ is_old }) => !is_old)), old.length > 0 && `Old events: ${few(old)}`]} />;
            })}
          </List>
        </Section>
      </div>
      <FindData items={items} again={again} />
      {transferring && <TransferPopup what={transferring} drives={drives} done={(transfer) => (setLast(transfer), setTransferring(undefined), again())} close={() => (setTransferring(undefined), again())} />}
      {moving && gear && <MoveItem moving={moving} items={gear} close={() => setMoving(undefined)} again={() => Promise.all([againGear(), again()])} />}
    </Main>
  );
}
