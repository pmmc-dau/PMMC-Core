import { useContext } from "react";
import { PicturesContext } from "@/lib/person";

/** "AS" for Asha Shah, "A" for someone with one name. */
const initials = (name: string) => name.trim().split(/\s+/).filter((_, i, words) => i === 0 || i === words.length - 1).map(([first]) => first.toUpperCase()).join("");

/** A round badge with someone's picture, or their initials. Grey when they have nothing. */
export function Face({ id, name, look = "size-6 text-[0.6875rem]", grey }: { id?: number | string; name: string; look?: string; grey?: boolean }) {
  const picture = useContext(PicturesContext)[id!];
  if (picture) return <img src={picture} alt="" draggable={false} className={`shrink-0 rounded-full object-cover ${grey ? "grayscale" : ""} ${look}`} />;
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-full font-semibold ${grey ? "bg-(--hover)" : "bg-(--fest) text-(--festt)"} ${look}`}>
      {name === "Nobody" ? "?" : initials(name)}
    </span>
  );
}
