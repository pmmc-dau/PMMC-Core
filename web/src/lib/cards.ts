import { daysBetween, today } from "./dates";
import type { Fest, TeamEvent } from "./events";
import { useLive } from "./use-load";

/** An old event is from before this site. It has no page, only the drives it is on. */
export type StoredEvent = Pick<TeamEvent, "id" | "name" | "starts_on" | "ends_on"> & { is_old: boolean; fest: Fest | null };

/** Events on a card are not transferred yet. Events on a drive are copied to it. */
export type CardOrDrive = { id: number; name: string; type: "SD card" | "Drive"; events: StoredEvent[] };

/** Live, because a card that looks free by mistake could be formatted. */
export const useCardsAndDrives = () => useLive<CardOrDrive[]>("/cards-and-drives");

export const holds = (item: CardOrDrive, event: { id: number }) => item.events.some(({ id }) => id === event.id);
const list = new Intl.ListFormat("en-GB");
export const namesOf = (things: { name: string }[]) => list.format(things.map(({ name }) => name)); // "L1, L2 and Sandisk"

/** The SD cards that still hold something, the longest waiting first. */
export const waiting = (items: CardOrDrive[] = []) => items.filter(({ type, events }) => type === "SD card" && events.length).sort((a, b) => since(b) - since(a));

/** For how many days a card has held its oldest event. Below 0 when it is not over yet. */
export const since = ({ events }: CardOrDrive) => Math.max(...events.map(({ ends_on }) => daysBetween(ends_on, today())));

export const stillOn = (card: CardOrDrive) => (since(card) > 0 ? `Still on ${card.name} for ${count(since(card), "day")}` : `Still on ${card.name}`);

/** "1 day", "9 days" */
export const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
