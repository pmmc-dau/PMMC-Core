import type { ChangeEvent, ReactNode } from "react";
import { Face } from "@/components/face";
import { Icon } from "@/components/icon";
import { type PillLook, pillLook } from "@/components/ui";
import type { Member } from "@/lib/events";
import { usePerson } from "@/lib/person";
import type { Change } from "@/lib/use-load";
import { type Folder, type Part, type Status, statusNames, useNames } from "@/lib/work";

const looks: Record<Status, PillLook> = { pending: "plain", in_progress: "part", uploaded: "full" };

type Props = { event: string; folder: Folder; part: Part; saving: boolean; change: Change };

/** How far a part is. Whoever does it, and the PMMC account, can change it here. */
export function StatusPill({ event, folder, part, saving, change }: Props) {
  const { kind, member_id } = usePerson();
  const { fullName } = useNames();
  const names = statusNames(folder);
  const look = pillLook(looks[part.status]);
  if (!part.assignee || (kind !== "pmmc" && part.assignee.id !== member_id)) return <span className={look}>{names[part.status]}</span>;
  return (
    <Picker label={`Status of ${event}, ${fullName(folder, part)}`} value={part.status} disabled={saving} onChange={({ target }) => change("PUT", `/parts/${part.id}/status`, target.value)} look={`${look} pr-2`} text={names[part.status]}>
      {Object.entries(names).map(([value, name]) => <option key={value} value={value}>{value === "uploaded" ? "Uploaded to Google Drive" : name}</option>)}
    </Picker>
  );
}

/** Who does a part. The PMMC account can change it here. */
export function Assignee({ event, folder, part, team = [], saving, change, children }: Props & { team?: Member[]; children?: ReactNode }) {
  const { fullName } = useNames();
  const { assignee, status } = part;
  const text = children ?? assignee?.name ?? "Nobody assigned";
  if (usePerson().kind !== "pmmc") return text;
  const people = assignee && team.every(({ id }) => id !== assignee.id) ? [assignee, ...team] : team; // someone who left can still be on it
  return (
    <Picker label={`Who does ${event}, ${fullName(folder, part)}`} value={assignee?.id ?? ""} disabled={saving} onChange={({ target }) => change("PATCH", `/parts/${part.id}`, { assignee_id: +target.value || null })} look="rounded-full hover:text-(--tx)" text={text}>
      {status === "pending" && <option value="">Nobody yet</option>}
      {people.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
    </Picker>
  );
}

/** One part of a folder on the event page: its name, who does it, and how far it is. */
export function PartRow({ children, ...props }: Props & { team?: Member[]; children: ReactNode }) {
  const { assignee } = props.part;
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2 py-1">
      {children}
      <span className="flex w-38 max-md:flex-1"><Assignee {...props}>{assignee && <span className="flex min-w-0 items-center gap-2"><Face id={assignee.id} name={assignee.name} /> <span className="truncate">{assignee.name}</span></span>}</Assignee></span>
      <span className="flex justify-end md:w-32"><StatusPill {...props} /></span>
    </div>
  );
}

type PickerProps = { label: string; value: string | number; disabled: boolean; onChange: (change: ChangeEvent<HTMLSelectElement>) => void; look: string; text: ReactNode; children: ReactNode };

/** Text that opens a list. An invisible select lies over it, a little bigger for fingers, so keyboards and phones work as they always do. */
function Picker({ label, value, disabled, onChange, look, text, children }: PickerProps) {
  return (
    <span className={`relative inline-flex min-w-0 items-center gap-0.5 outline-offset-2 outline-(--link) has-focus-visible:outline-2 ${look}`}>
      {text} <Icon name="down" className="size-4" />
      <select aria-label={label} value={value} disabled={disabled} onChange={onChange} className="absolute -inset-y-2 inset-x-0 w-full cursor-pointer text-base opacity-0 max-md:inset-y-auto max-md:top-1/2 max-md:h-11 max-md:-translate-y-1/2">{children}</select>
    </span>
  );
}
