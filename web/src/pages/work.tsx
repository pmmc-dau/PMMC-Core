import { useState } from "react";
import { Link } from "react-router";
import { Face } from "@/components/face";
import { Assignee, StatusPill } from "@/components/part-row";
import { box, Empty, Lines, List, Main, NoPage, Problem, Section, stay } from "@/components/ui";
import { holds, namesOf, useCardsAndDrives } from "@/lib/cards";
import { type Member, unique } from "@/lib/events";
import { useIsPmmc } from "@/lib/person";
import { useChange, useLive, useLoad } from "@/lib/use-load";
import { type EventWork, openParts, type Part, type Status, useNames } from "@/lib/work";

const nobody: Member = { id: 0, name: "Nobody" };
const isFor = (person: Member) => ({ part }: { part: Part }) => (part.assignee ?? nobody).id === person.id;
const columns: [Status, string][] = [["pending", "Not started"], ["in_progress", "In progress"], ["uploaded", "Uploaded to Google Drive"]];

/** What is left to edit and sort. Everyone's for the PMMC account, a member's own for a member. */
export default function Work() {
  const isPmmc = useIsPmmc();
  const { fullName } = useNames();
  const work = useLive<EventWork[]>("/work");
  const { data: events, failed, again } = work;
  const { data: team } = useLoad<Member[]>(isPmmc ? "/members" : "");
  const { data: items = [] } = useCardsAndDrives();
  const { saving, problem, change } = useChange(again);
  const [person, setPerson] = useState<Member>(); // shows only this one's work

  if (!events) return <NoPage loads={[work]}>Couldn't load the work</NoPage>;

  const all = openParts([...events].reverse()); // the oldest first
  const left = all.filter(({ part }) => part.status !== "uploaded");
  const people = team ? unique([...team, ...left.flatMap(({ part }) => part.assignee ?? []), ...(person ? [person] : []), nobody]) : [nobody]; // someone who left can still have work
  const shown = person ? all.filter(isFor(person)) : all;

  /** For a member: where the photos or videos are that they need. */
  const where = (event: EventWork) => {
    const here = items.filter((item) => holds(item, event));
    const cards = here.filter(({ type }) => type === "SD card");
    return cards.length ? `Still on ${namesOf(cards)}` : here.length > 0 && `On ${namesOf(here)}`;
  };

  return (
    <Main>
      {failed && <Problem>This list may be old. Try again in a minute.</Problem>}
      {problem && <Problem look={stay}>{problem}</Problem>}
      <Section title={isPmmc ? "Who has what" : "My work"} first count={`${left.length} to do`} action={isPmmc && <Link to="/work/new" className="press-blue">Add folder</Link>}>
        {isPmmc && (
          <div className="grid grid-cols-2 gap-3 max-[22rem]:grid-cols-1 xl:grid-cols-4">
            {people.map((one) => {
              const count = left.filter(isFor(one)).length;
              return (
                <button key={one.id} onClick={() => setPerson(person?.id === one.id ? undefined : one)} aria-pressed={person?.id === one.id} className={`${box} press flex items-center gap-3 whitespace-normal max-[390px]:gap-2 max-[390px]:px-2 aria-pressed:outline-2 aria-pressed:outline-(--link)`}>
                  <Face id={one.id} name={one.name} look="size-10 text-xs" grey={one === nobody} />
                  <Lines title={one.name} lines={[count ? `${count} to do` : "Nothing to do"]} />
                </button>
              );
            })}
          </div>
        )}
        {!all.length && <Empty>{!isPmmc ? "Nothing for you to finish" : events.some(({ folders }) => folders.length) ? "Nothing to do" : "No folders yet"}</Empty>}
      </Section>
      {all.length > 0 && (
        <section aria-label={person ? `Work of ${person.name}` : "Work"} className="grid items-start gap-4 xl:grid-cols-3">
          {columns.map(([status, title]) => {
            const parts = shown.filter(({ part }) => part.status === status);
            return (
              <div key={status} className="panel flex min-w-0 flex-col gap-3 p-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold">{title}</h2>
                  <span className="min-w-6 rounded-full bg-(--hover) px-2 py-1 text-center text-xs font-semibold tabular-nums">{parts.length}</span>
                </div>
                <List look="flex flex-col gap-3 empty:hidden">{parts.map(({ event, folder, part }) => {
                  const props = { event: event.name, folder, part, saving, change };
                  return (
                    <div key={part.id} role="listitem" className={`${box} flex flex-wrap items-start justify-between gap-2`}>
                      <span className="min-w-0 flex-1 basis-28"><Lines title={<Link to={`/events/${event.id}`} className="event-link">{event.name}</Link>} lines={[fullName(folder, part), isPmmc ? <Assignee {...props} team={team} /> : status !== "uploaded" && where(event)]} /></span>
                      <StatusPill {...props} />
                    </div>
                  );
                })}</List>
              </div>
            );
          })}
        </section>
      )}
    </Main>
  );
}
