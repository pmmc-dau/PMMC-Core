import type { Member } from "./events";
import type { IconName } from "@/components/icon";
import { useLive } from "./use-load";

/** Every type, and what a list of them is called, in the order the pages show them. */
export const TYPES = {
  Bag: "Bags", Camera: "Cameras", Lens: "Lenses", Drive: "Drives", "SD card": "SD cards", Adapter: "Adapters", Battery: "Batteries", Charger: "Chargers",
  Flash: "Flashes", Filter: "Filters", Light: "Lights", Mic: "Mics", Tripod: "Tripods", Gimbal: "Gimbals", Other: "Other",
} as const;
export type Type = keyof typeof TYPES;

/** The small picture of each type. */
export const ICONS: Record<Type, IconName> = {
  Camera: "camera", Lens: "aperture", Battery: "battery", Charger: "charger", "SD card": "card", Drive: "drive", Bag: "bag",
  Flash: "flash", Light: "sun", Mic: "mic", Filter: "filter", Adapter: "adapter", Tripod: "tripod", Gimbal: "gimbal", Other: "other",
};

/** With a person, inside a bag or a drive's case, or neither: In storage. */
export type Place = { id: number; quantity: number; member: Member | null; inside_id: number | null };
export type Item = { id: number; name: string; type: Type; places: Place[] };

/** These each have their own name, so there is one of each, in one place. Other types are counted. */
export const oneOfAKind = (type: Type) => ["Camera", "SD card", "Drive", "Bag"].includes(type);

/** Live, so a moved bag shows where it is now. */
export const useEquipment = () => useLive<Item[]>("/equipment");

/** The things right at a place, by type. The SD cards in the case of a drive come along, with that drive. */
export function thingsAt(items: Item[], here: (place: Place) => boolean) {
  const order = Object.keys(TYPES);
  const found = items.flatMap((item) => item.places.filter(here).map((place): Thing => ({ item, place }))).sort((a, b) => order.indexOf(a.item.type) - order.indexOf(b.item.type));
  const inCases = found.filter(({ item }) => item.type === "Drive").flatMap(({ item: drive }) => items.flatMap((item) => item.places.filter(({ inside_id }) => inside_id === drive.id).map((place): Thing => ({ item, place, drive }))));
  return [...found, ...inCases];
}
export type Thing = { item: Item; place: Place; drive?: Item };

/** Follows the bag or drive case up to whoever has it, as in "in Pibox 1 TB, in R6 bag, with Asha". */
export function whereIs(items: Item[], place: Place) {
  const via: string[] = [];
  let at: Place | undefined = place;
  for (let holder: Item | undefined; (holder = items.find(({ id }) => id === at?.inside_id)); at = holder.places[0]) {
    via.push(holder.name);
  }
  const member = at?.member ?? null;
  return { member, via: via.map((name) => `in ${name}`).join(", "), text: [...via.map((name) => `in ${name}`), member ? `with ${member.name}` : "in storage"].join(", ") };
}

/** Where a card or drive is: "in R6 bag, with Asha". Empty while the inventory is loading. */
export function placeOf(items: Item[] | undefined, id: number) {
  const place = items?.find((item) => item.id === id)?.places[0];
  return place ? whereIs(items!, place).text : "";
}

export function withMember(items: Item[] | undefined, id: number, member_id: number | null) {
  const place = items?.find((item) => item.id === id)?.places[0];
  return !!place && whereIs(items!, place).member?.id === member_id;
}
