import { Link } from "react-router";
import { Pill, Round, Row } from "@/components/ui";
import { dates } from "@/lib/events";
import type { Change } from "@/lib/use-load";
import { type EventWork, type Folder, progress, useNames } from "@/lib/work";

type Props = { event: EventWork; saving: boolean; change: Change; short?: boolean };

/** An event that is ready to mail, or what is left before it is. short: as on the Overview. */
export function MailRow({ event, saving, change, short }: Props) {
  const { id, name, venue, folders } = event;
  const { fullName } = useNames();
  const { finished, text } = progress(folders);
  const left = folders.flatMap((folder) => folder.parts.filter(({ status }) => status !== "uploaded").map((part) => `${fullName(folder, part).replace(",", "")} (${part.assignee?.name ?? "nobody"})`));
  const title = <Link to={`/events/${id}`} className="event-link">{name}</Link>;

  if (!finished) {
    return <Row icon={!short && <Round icon="mail" />} title={title} lines={[text, !short && `Left: ${left.join(", ")}`]}><Pill look="part">{left.length} left</Pill></Row>;
  }
  return (
    <Row icon={!short && <Round icon="mailed" look="bg-(--fest) text-(--festt)" />} title={title} lines={[allUploaded(folders), !short && [dates(event), venue].filter(Boolean).join(", ")]}>
      {!short && <Pill look="full">Ready to mail</Pill>}
      <button onClick={() => change("PUT", `/events/${id}/mailed`)} disabled={saving} aria-label={`Mark as mailed, ${name}`} className="press-blue">Mark as mailed</button>
    </Row>
  );
}

export const allUploaded = ({ length }: Folder[]) => (length === 1 ? "1 folder uploaded" : `All ${length} folders uploaded`);
