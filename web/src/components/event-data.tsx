import { useState } from "react";
import { type Transfer, type Transferring, TransferPopup, Undo } from "@/components/transfer";
import { Empty, List, Loading, Pill, Problem, Round, Row, Section } from "@/components/ui";
import { type CardOrDrive, holds, namesOf, useCardsAndDrives } from "@/lib/cards";
import type { TeamEvent } from "@/lib/events";
import { useChange } from "@/lib/use-load";

/** Which SD cards still hold an event, and which drives it is on. Anyone on the team can change it. */
export function EventData({ event }: { event: TeamEvent }) {
  const { data: items, failed, again } = useCardsAndDrives();
  const [changing, setChanging] = useState(false);
  const { saving, problem, setProblem, change } = useChange(again);
  const [transferring, setTransferring] = useState<Transferring>();
  const [last, setLast] = useState<Transfer>();

  const pick = (item: CardOrDrive) => change(holds(item, event) ? "DELETE" : "PUT", `/events/${event.id}/${item.type === "Drive" ? "drives" : "cards"}/${item.id}`);

  const cards = items?.filter(({ type }) => type === "SD card") ?? [];
  const drives = items?.filter(({ type }) => type === "Drive") ?? [];
  const here = items?.filter((item) => holds(item, event)) ?? [];

  const choose = (question: string, choices: CardOrDrive[], none: string) => (
    <fieldset disabled={saving}>
      <legend className="mb-2 font-semibold">{question}</legend>
      {!choices.length && <Empty>{none}</Empty>}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-2">
        {choices.map((item) => {
          const others = item.type === "SD card" ? item.events.filter(({ id }) => id !== event.id) : [];
          return (
            <button key={item.id} onClick={() => pick(item)} aria-pressed={holds(item, event)} className="press min-h-14 rounded-[20px] border border-(--line) px-3 py-2 aria-pressed:border-(--ac) aria-pressed:bg-(--here)">
              <span className="block truncate font-semibold">{item.name}</span>
              <span className={`block text-xs whitespace-normal ${others.length ? "text-(--warnt)" : "text-(--tx2)"}`}>
                {others.length ? `${holds(item, event) ? "Also holds" : "Holds"} ${namesOf(others)}` : holds(item, event) ? "Added" : item.type === "Drive" ? "Not added" : "Free"}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );

  return (
    <Section title="Where the data is" action={items && <button onClick={() => (setChanging(!changing), setLast(undefined), setProblem(""))} aria-expanded={changing} className="press-small">{changing ? "Done" : here.length ? "Change" : "Add SD card"}</button>}>
      {failed && <Problem again={again}>Couldn't load the SD cards and drives</Problem>}
      {!items && !failed && <Loading />}
      {problem && <Problem>{problem}</Problem>}
      {items && last && <Undo key={last.card.id} transfer={last} items={items} undone={() => (setLast(undefined), again())} />}
      {changing && choose("Which SD cards hold this event?", cards, "No SD cards yet")}
      {changing && <p className="text-xs text-(--tx2)">Remove a card only if you added it by mistake. Once its data is copied, use Mark transferred.</p>}
      {changing && choose("Which drives have a copy?", drives, "No drives yet")}
      {items && !here.length && !changing && <Empty>No SD cards or drives yet</Empty>}
      {!changing && here.length > 0 && (
        <List>
          {here.filter(({ type }) => type === "SD card").map((card) => (
            <Row key={card.id} icon={<Round icon="card" />} title={card.name} lines={["Not copied yet"]}>
              <button onClick={() => setTransferring({ card, events: [event] })} aria-label={`Mark transferred, ${card.name}`} className="press-blue">Mark transferred</button>
            </Row>
          ))}
          {here.filter(({ type }) => type === "Drive").map(({ id, name }) => <Row key={id} icon={<Round icon="drive" />} title={name} lines={["Drive"]}><Pill look="full">Copied</Pill></Row>)}
        </List>
      )}
      {transferring && <TransferPopup what={transferring} drives={drives} done={(transfer) => (setLast(transfer), setTransferring(undefined), again())} close={() => (setTransferring(undefined), again())} />}
    </Section>
  );
}
