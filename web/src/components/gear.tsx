import { Icon } from "@/components/icon";
import { ICONS, type Item, type Type } from "@/lib/equipment";

/** Shown big. Everything else is a small chip. */
export const isBig = ({ type }: Item) => ["Camera", "Lens", "Drive", "SD card"].includes(type);

export const ItemIcon = ({ type, size = "size-12" }: { type: Type; size?: string }) => (
  <span className={`grid shrink-0 place-items-center rounded-[20px] bg-(--card) ${size}`}><Icon name={ICONS[type]} /></span>
);

/** "LP-E6 battery ×2" */
export const times = (name: string, quantity: number) => (quantity > 1 ? `${name} ×${quantity}` : name);
