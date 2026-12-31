import { type SubmitEvent, useState } from "react";
import { Link } from "react-router";
import { Face } from "@/components/face";
import { type Change, Choice, Labelled, main, type Option, Saved, second } from "@/components/form";
import { NoPage, Title } from "@/components/ui";
import { addMonths, daysBetween, longDate, today } from "@/lib/dates";
import { type Member, type TeamEvent, useEvents } from "@/lib/events";
import { useChange, useLoad } from "@/lib/use-load";
import { useNames } from "@/lib/work";

type Props = {
  event: string; // the id it begins with, or empty
  back: string;
  again: (event: string) => void;
};

/** Adds a folder to an event, and says who does it. */
export function FolderForm({ event, back, again }: Props) {
  const [values, setValues] = useState({ event, camera: "", label: "", who: "" });
  const { saving, problem, change } = useChange();
  const [saved, setSaved] = useState(false);
  const own = useLoad<TeamEvent>(event ? `/events/${event}` : ""); // may be from long ago
  const recent = useEvents(addMonths(today(), -6));
  const cameras = useLoad<{ id: number; name: string }[]>("/cameras");
  const team = useLoad<Member[]>("/members");

  const distance = ({ starts_on }: TeamEvent) => Math.abs(daysBetween(today(), starts_on));
  const events = recent.events?.filter(({ id, is_fest }) => !is_fest && id !== own.data?.id).sort((a, b) => distance(a) - distance(b)) ?? [];
  if (own.data) events.unshift(own.data);
  const { shortName } = useNames();
  const isVideos = values.camera === "videos";
  const camera = cameras.data?.find(({ id }) => String(id) === values.camera);

  /** Connects an input to one of the values. */
  const field = (name: keyof typeof values) => ({
    name,
    value: values[name],
    onChange: ({ target }: Change) => setValues({ ...values, [name]: target.value }),
  });

  async function submit(submitted: SubmitEvent) {
    submitted.preventDefault();
    if (await change("POST", `/events/${values.event}/folders`, { camera_id: isVideos ? null : camera!.id, label: isVideos ? "" : values.label, assignee_id: +values.who || null })) setSaved(true);
  }

  if (!recent.events || !cameras.data || !team.data || (event && !own.data)) return <NoPage loads={[own, recent, cameras, team]}>Couldn't open the form</NoPage>;

  return (
    <main className="w-full p-4">
      <div className="panel mx-auto max-w-[720px] p-4 lg:p-6">
        {saved ? (
          <Saved title={`${camera ? [shortName(camera.name), values.label.trim()].filter(Boolean).join(", ") : "Videos folder"} is saved`} detail={`It is in ${events.find(({ id }) => String(id) === values.event)?.name}.`}>
              <button onClick={() => again(values.event)} className={second}>Add another</button>
              <Link to={back} className={main}>Done</Link>
          </Saved>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-5 md:gap-4">
            <Title tab>Add folder</Title>
            {events.length > 0 ? (
              <Choice label="Event" required first={12} options={events.map((one): Option => [String(one.id), `${one.name}, ${longDate(one.starts_on)}`])} {...field("event")} />
            ) : (
              <p className="text-(--tx2)">There are no events yet. Add an event first, then give out its work here.</p>
            )}
            <Choice label="Camera or videos" required options={[...cameras.data.map(({ id, name }): Option => [String(id), shortName(name)]), ["videos", "Videos"]]} {...field("camera")} />
            {!isVideos && (
              <Labelled text="Label" optional><input className="field" placeholder="stage" {...field("label")} /></Labelled>
            )}
            <Choice label="Who will edit or sort it?" options={[["", "Nobody yet"], ...team.data.map(({ id, name }): Option => [String(id), <><Face id={id} name={name} /> {name}</>])]} {...field("who")} />
            {problem && <p role="alert" className="rounded-2xl bg-(--warn) px-4 py-3 text-(--warnt)">{problem}</p>}
            <div className="flex flex-wrap justify-end gap-2 border-t border-(--line) pt-4">
              <Link to={back} className={second}>Cancel</Link>
              <button disabled={saving || !events.length} className={main}>Save</button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
