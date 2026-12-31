import { createContext, useContext } from "react";

export type Person = { kind: "pmmc" | "member"; name: string; role: string | null; member_id: number | null };

/** Whoever is logged in. The layout fills it in. */
export const PersonContext = createContext<Person | undefined>(undefined);

/** Everyone's own picture, by member id, or "pmmc" for the PMMC account. Loaded once by the layout: they are much bigger than the team list. */
export const PicturesContext = createContext<Record<string, string>>({});

/** Under which name their picture is. */
export const pictureId = ({ member_id }: Person) => member_id ?? "pmmc";

/** Who used this tab last, so a page can load its data now instead of after /me. */
export function lastPerson(): Person | undefined {
  try {
    const person = JSON.parse(sessionStorage.person);
    if (person?.name) return person;
  } catch {} // nobody yet
}

// Only decide which buttons to show. The server checks again.
export const usePerson = () => useContext(PersonContext)!;
export const useIsPmmc = () => usePerson().kind === "pmmc";
