import { useState } from "react";
import { Link } from "react-router";
import { Confirm } from "@/components/form";
import { PartRow } from "@/components/part-row";
import { box, Empty, Pill, Problem, Section, stay } from "@/components/ui";
import { timeDate } from "@/lib/dates";
import type { Member, TeamEvent } from "@/lib/events";
import { useIsPmmc } from "@/lib/person";
import { useChange, useLoad } from "@/lib/use-load";
import { type Folder, type Part, partName, progress, useNames } from "@/lib/work";

type Props = { event: TeamEvent; folders: Folder[]; again: () => unknown };

/** The folders of an event: how the work is divided, and who does each part. */
export function Folders({ event, folders, again }: Props) {
  const isPmmc = useIsPmmc();
  const { folderName, fullName } = useNames();
  const { data: team } = useLoad<Member[]>(isPmmc ? "/members" : "");
  const { saving, problem, change } = useChange(again);
  const [removing, setRemoving] = useState<{ name: string; path: string }>();

  return (
    <Section title="Folders" action={isPmmc && <Link to={`/work/new?event=${event.id}`} className="press-blue">Add folder</Link>}>
      {problem && <Problem look={stay}>{problem}</Problem>}
      {folders.length === 0 && <Empty>No folders yet</Empty>}
      {folders.map((folder) => {
        const name = folderName(folder);
        const last = folder.parts.at(-1)!;
        const split = folder.parts.length > 1;
        return (
          <div key={folder.id} className={box}>
            <div className="flex min-h-9 flex-wrap items-center gap-2">
              <h3 className="min-w-0 grow text-base font-semibold">{name}</h3>
              <span className="flex gap-2">
              {isPmmc && folder.camera && (
                <button onClick={() => change("POST", `/folders/${folder.id}/parts`)} disabled={saving} aria-label={`${split ? "Add a part" : "Split"}, ${name}`} className="press-small">{split ? "Add a part" : "Split"}</button>
              )}
              {isPmmc && (
                <button onClick={() => setRemoving(split ? { name: fullName(folder, last), path: `/parts/${last.id}` } : { name, path: `/folders/${folder.id}` })} disabled={saving} aria-label={`${split ? "Remove last part" : "Remove"}, ${name}`} className="press-small">{split ? "Remove last part" : "Remove"}</button>
              )}
              </span>
            </div>
            <div>
              {folder.parts.map((part) => (
                <PartRow key={part.id} event={event.name} folder={folder} part={part} team={team} saving={saving} change={change}>
                  <div className="min-w-0 flex-1 first-letter:uppercase max-md:basis-full">
                    {isPmmc && split ? (
                      <PartText key={part.description} part={part} />
                    ) : (
                      partName(part) || (folder.camera ? "All photos" : "All videos")
                    )}
                  </div>
                </PartRow>
              ))}
            </div>
          </div>
        );
      })}
      {removing && (
        <Confirm title={`Remove ${removing.name}?`} yes="Remove" action={() => change("DELETE", removing.path)} close={() => setRemoving(undefined)}>
          Its person and status go with it. You can restore it for 30 days.
        </Confirm>
      )}
    </Section>
  );
}

/** Which photos a part has. Saved when leaving the box, apart from other changes: the click that leaves it must still count. */
function PartText({ part }: { part: Part }) {
  const { problem, change } = useChange();

  return (
    <>
      <input
        aria-label={`Photos in part ${part.number}`}
        placeholder={`Part ${part.number}, such as photos 1 to 400`}
        defaultValue={part.description}
        onBlur={({ target }) => target.value.trim() !== part.description && change("PATCH", `/parts/${part.id}`, { description: target.value })}
        onKeyDown={({ key, currentTarget }) => key === "Enter" && currentTarget.blur()}
        className="field md:h-8 md:max-w-72"
      />
      {problem && <Problem>{problem}</Problem>}
    </>
  );
}

/** How much of an event is uploaded, and whether its email was sent. */
export function Progress({ event, folders, again }: Props) {
  const isPmmc = useIsPmmc();
  const { saving, problem, change } = useChange(again);
  const { finished, share, text } = progress(folders);
  const url = `/events/${event.id}/mailed`;

  return (
    <Section title="Progress">
      {folders.length === 0 ? (
        <Empty>No folders yet</Empty>
      ) : (
        <div className="flex items-center gap-3">
          <div aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-(--hover)"><div className="h-full bg-(--ac)" style={{ width: `${share * 100}%` }} /></div>
          <span>{text}</span>
        </div>
      )}
      {problem && <Problem>{problem}</Problem>}
      {event.mailed_at && (
        <div className="flex items-center justify-between">
          <Pill>Mailed {timeDate(event.mailed_at)}</Pill> {isPmmc && <button onClick={() => change("DELETE", url)} disabled={saving} aria-label="Undo mailed" className="press-small">Undo</button>}
        </div>
      )}
      {finished && !event.mailed_at && (isPmmc ? <button onClick={() => change("PUT", url)} disabled={saving} className="press-blue">Mark as mailed</button> : <span><Pill look="full">Ready to mail</Pill></span>)}
    </Section>
  );
}
