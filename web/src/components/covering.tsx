import { useState } from "react";
import { Face } from "@/components/face";
import { Pill } from "@/components/ui";
import { longDate } from "@/lib/dates";
import { type Clash, clock, isPast, type Member, needsCover, type TeamEvent, without } from "@/lib/events";
import { useIsPmmc } from "@/lib/person";
import { useChange, useLoad } from "@/lib/use-load";

type Props = {
  event: TeamEvent;
  clashes?: Clash[]; // of this event, or of all events of its fest
  again: () => unknown;
  startOpen?: boolean;
  closed?: () => void;
};

const focus = (place: HTMLElement | null) => (place?.querySelector("button") ?? place)?.focus();

/** Who is covering an event. The PMMC account can change it. */
export function Covering({ event, clashes = [], again, startOpen, closed }: Props) {
  const isPmmc = useIsPmmc();
  const [before, setBefore] = useState(event.covering); // when the choosing began
  const [chosen, setChosen] = useState(isPmmc && startOpen ? event.covering : undefined); // only while choosing
  const [used, setUsed] = useState(false); // then the focus goes to what comes in place of the pressed button
  const { saving, problem, setProblem, change } = useChange(again);

  function choose(members?: Member[]) {
    setChosen(members);
    setUsed(true);
    if (!members) closed?.();
  }

  async function finish() {
    // Only what was changed here: someone else may be choosing too.
    if (await change("PUT", `/events/${event.id}/covering`, { add: without(chosen!, before), remove: without(before, chosen!) })) choose();
  }

  if (chosen) {
    return (
      <div ref={used ? focus : undefined} className="flex flex-col gap-3">
        <PickMembers when={event} chosen={chosen} setChosen={setChosen} />
        {problem && <p role="alert" className="rounded-2xl bg-(--warn) px-4 py-3 text-(--warnt)">{problem}</p>}
        <div className="flex justify-end gap-2">
          <button onClick={() => (choose(), setProblem(""))} className="press-small">Cancel</button>
          <button onClick={finish} disabled={saving} className="press-blue">Save</button>
        </div>
      </div>
    );
  }
  return (
    <div>
      <div className="flex min-h-9 flex-wrap items-center gap-2">
        {event.covering.length > 0 ? (
          <>
            <span className="flex gap-1">{event.covering.map(({ id, name }) => <Face key={id} id={id} name={name} look="size-8 text-xs" />)}</span>
            <span className="min-w-24 flex-1">{event.covering.map(({ name }) => name).join(", ")}</span>
          </>
        ) : (
          <span className="flex-1">{needsCover(event) ? <Pill look="need">Needs cover</Pill> : <span className="text-(--tx2)">{isPast(event) ? "Nobody covered this" : "Nobody yet"}</span>}</span>
        )}
        {isPmmc && <button ref={used ? focus : undefined} onClick={() => (setBefore(event.covering), choose(event.covering))} aria-label={`Change who is covering ${event.name}`} className="press-small">Change</button>}
      </div>
      <ClashNote clashes={clashes.filter((clash) => clash.event_id === event.id)} members={event.covering} />
    </div>
  );
}

type Times = Pick<TeamEvent, "starts_on" | "ends_on" | "start_time" | "end_time"> & { id?: number };
type PickProps = { when: Times; chosen: Member[]; setChosen: (members: Member[]) => void };

/** Buttons with everyone on the team, saying who is busy at that time. */
export function PickMembers({ when, chosen, setChosen }: PickProps) {
  const team = useLoad<Member[]>("/members");
  const known = when.starts_on && when.ends_on >= when.starts_on && (when.start_time || when.ends_on > when.starts_on);
  const asked = Object.entries({ starts_on: when.starts_on, ends_on: when.ends_on, start_time: when.start_time, end_time: when.end_time, event_id: when.id });
  const busy = useLoad<Clash[]>(known ? `/events/busy?${new URLSearchParams(asked.flatMap(([name, value]) => (value ? [[name, String(value)]] : [])))}` : "");
  const clashes = busy.data ?? [];

  const isChosen = (member: Member) => chosen.some(({ id }) => id === member.id);
  const everyone = [...(team.data ?? []), ...chosen.filter(({ id }) => team.data?.every((member) => member.id !== id))]; // someone who left can still be on it

  return (
    <div>
      {(team.failed || busy.failed) && <p role="alert" className="mb-2 rounded-2xl bg-(--warn) px-4 py-3 text-(--warnt)">{team.failed ? "Couldn't load the team" : "Couldn't check who is busy"}. Try again in a minute.</p>}
      {team.data?.length === 0 && <p className="text-(--tx2)">No one on the team yet</p>}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(76px,1fr))] gap-2">
        {everyone.map((member) => {
          const clash = clashes.find(({ member_id }) => member_id === member.id);
          return (
            <button
              key={member.id}
              type="button"
              aria-pressed={isChosen(member)}
              onClick={() => setChosen(isChosen(member) ? chosen.filter(({ id }) => id !== member.id) : [...chosen, member])}
              className="press flex min-h-15 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl border border-(--line) px-1 py-1.5 text-center text-xs aria-pressed:border-(--ac) aria-pressed:bg-(--here) aria-pressed:font-semibold"
            >
              <Face id={member.id} name={member.name} />
              <span className="max-w-full truncate">{member.name}</span>
              {clash && <span className="max-w-full font-normal wrap-anywhere whitespace-normal text-(--warnt)">Busy: {clash.event}</span>}
            </button>
          );
        })}
      </div>
      <ClashNote clashes={clashes} members={chosen} />
    </div>
  );
}

/** Says which of these members are on two events at once. Only a warning. */
function ClashNote({ clashes, members }: { clashes: Clash[]; members: Member[] }) {
  const notes = members.flatMap(({ id, name }) =>
    clashes.filter(({ member_id }) => member_id === id).map(({ event, starts_on, start_time }) => `${name} is also on ${event} (${longDate(starts_on)}${start_time ? `, ${clock(start_time)}` : ""}).`),
  );
  return notes.length > 0 && <p role="status" className="mt-2 rounded-2xl bg-(--warn) px-4 py-2 text-xs text-(--warnt)">{notes.join(" ")}</p>;
}
