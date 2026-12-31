import { type SubmitEvent, useState } from "react";
import { Link, useNavigate } from "react-router";
import { PickMembers } from "@/components/covering";
import { type Change, Choice, Confirm, Labelled, main, type Option, Saved, second } from "@/components/form";
import { NoPage, Title } from "@/components/ui";
import { type CardOrDrive, namesOf } from "@/lib/cards";
import { addMonths, daysFrom, earliest, longDate, today } from "@/lib/dates";
import { festDay, type TeamEvent, useEvents, without } from "@/lib/events";
import { keep, useChange, useLoad } from "@/lib/use-load";

type Props = {
  event?: TeamEvent; // the one to edit
  start?: { fest: string; day: string }; // what a new one begins with
  again?: (fest: string, day: string) => void;
};

/** Adds or edits an event or a fest. */
export function EventForm({ event, start, again }: Props) {
  const navigate = useNavigate();
  const [values, setValues] = useState({
    fest: String(event?.parent_event_id ?? start?.fest ?? ""),
    name: event?.name ?? "",
    venue: event?.venue ?? "",
    from: event?.starts_on ?? start?.day ?? "",
    to: event && (event.is_fest || event.ends_on > event.starts_on) ? event.ends_on : "",
    starts: event?.start_time?.slice(0, 5) ?? "",
    ends: event?.end_time?.slice(0, 5) ?? "",
  });
  const [covering, setCovering] = useState(event?.covering ?? []);
  const [picked] = useState(covering); // who was on it at first
  const { saving, problem, change } = useChange();
  const [added, setAdded] = useState<TeamEvent>();
  const [asking, setAsking] = useState(false);
  const upcoming = useEvents(event && event.starts_on < today() ? event.starts_on : today());
  const { events } = upcoming;
  const url = `/events/${event?.id}`;

  const festId = event?.parent_event_id ?? start?.fest;
  const own = useLoad<TeamEvent>(festId ? `/events/${festId}` : ""); // the fest it began with, which may be over

  const isFest = event?.is_fest;
  const long = ({ starts_on, ends_on, parent_event_id }: TeamEvent) => ends_on > starts_on && !parent_event_id; // another event can go inside
  const fests = events?.filter((one) => (one.is_fest || long(one)) && one.id !== event?.id && one.ends_on >= today()) ?? [];
  if (own.data && own.data.ends_on < today()) fests.unshift(own.data);
  const fest = isFest ? undefined : fests.find((one) => String(one.id) === values.fest);
  const lastDay = !isFest && values.fest ? values.from : values.to || values.from;
  const inside = events?.filter((one) => one.parent_event_id === event?.id) ?? [];
  const { data: items } = useLoad<CardOrDrive[]>(event ? "/cards-and-drives" : "");
  const full = items?.filter((item) => item.type === "SD card" && item.events.some(({ id }) => id === event?.id || inside.some((one) => one.id === id))) ?? [];

  // Where Cancel and Done go. An event in a fest goes back to the fest.
  const back = event ? `/events/${event.id}` : fest ? `/events/${fest.id}` : `/events${added ? `?day=${added.starts_on}` : ""}`;
  const times = { starts_on: values.from, ends_on: lastDay, start_time: values.starts || null, end_time: values.ends || null };

  /** Connects an input to one of the values. */
  const field = (name: keyof typeof values) => ({
    name,
    value: values[name],
    onChange: ({ target }: Change) => setValues({ ...values, [name]: target.value }),
  });

  const details = {
    name: values.name,
    venue: values.venue,
    parent_event_id: (!isFest && +values.fest) || null,
    ...times,
  };
  const [before] = useState(details);

  async function submit(submitted: SubmitEvent) {
    submitted.preventDefault();
    const pressed = !isFest && covering !== picked;
    if (event) {
      // Only what is changed here: someone else may have changed the rest.
      const changed = Object.fromEntries(Object.entries(details).filter(([name, value]) => value !== before[name as keyof typeof before]));
      const saved = await change<TeamEvent>("PUT", url, { ...changed, covering: pressed ? { add: without(covering, picked), remove: without(picked, covering) } : undefined });
      if (!saved) return;
      keep(url, saved.answer);
      navigate(back, { replace: true }); // so Back does not open the form again
    } else {
      const saved = await change<TeamEvent>("POST", "/events", { ...details, covering: pressed ? covering.map(({ id }) => id) : undefined });
      if (saved) setAdded(saved.answer);
    }
  }

  async function remove() {
    if (!(await change("DELETE", url))) return;
    navigate(`/events?day=${event!.starts_on}`, { replace: true });
    keep(url, undefined);
  }

  if (!events || (festId && !own.data)) return <NoPage loads={[upcoming, own]}>Couldn't open the form</NoPage>;

  return (
    <main className="w-full p-4">
      <div className="panel mx-auto max-w-[720px] p-4 lg:p-6">
        {added ? (
          <Saved title={`${added.name} is saved`} detail={fest && `It is in ${festDay(fest, added.starts_on)}.`}>
              {long(added) && <button onClick={() => again!(String(added.id), added.starts_on)} className={second}>Add event inside</button>}
              <button onClick={() => again!(values.fest, fest ? added.starts_on : "")} className={second}>{fest ? `Add another to ${fest.name}` : "Add another"}</button>
              <Link to={back} className={main}>Done</Link>
          </Saved>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-5 md:gap-4">
            <Title tab>{event ? "Edit event" : "Add event"}</Title>
            {!isFest && fests.length > 0 && (
              <Choice label="Is it inside another event?" options={[["", "No"], ...fests.map((one): Option => [String(one.id), one.name])]} {...field("fest")} />
            )}
            <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
              <Labelled text="Name"><input className="field" required {...field("name")} /></Labelled>
              <Labelled text="Venue"><input className="field" required {...field("venue")} /></Labelled>
            </div>
            {fest ? (
              <Choice label="Which day?" required options={daysFrom(fest.starts_on, fest.ends_on).map((day, i) => [day, `Day ${i}, ${longDate(day)}`])} {...field("from")} />
            ) : (
              <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
                <Labelled text="Date"><input type="date" className="field" required min={earliest} max={latest} {...field("from")} /></Labelled>
                <Labelled text="Last day" optional><input type="date" className="field" min={values.from || earliest} max={latest} {...field("to")} /></Labelled>
              </div>
            )}
            {fest && !fest.is_fest && fest.covering.length > 0 && <p className="text-(--tx2)">{namesOf(fest.covering)} will no longer cover {fest.name} itself. Choose who covers each event inside it.</p>}
            <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
              <Labelled text="Starts" optional={isFest || lastDay > values.from}><input type="time" className="field" required={(!isFest && lastDay === values.from) || !!values.ends} {...field("starts")} /></Labelled>
              <Labelled text="Ends" optional>
                <input type="time" className="field" {...field("ends")} />
                {lastDay === values.from && values.ends && values.ends < values.starts && <span className="mt-1 block text-xs text-(--tx2)">After midnight, on the next day</span>}
              </Labelled>
            </div>
            {!isFest && (
              <fieldset>
                <legend className="mb-1 font-semibold">Who is covering it? <span className="font-normal text-(--tx2)">(optional)</span></legend>
                <PickMembers when={{ ...times, id: event?.id }} chosen={covering} setChosen={setCovering} />
              </fieldset>
            )}
            {problem && <p role="alert" className="rounded-2xl bg-(--warn) px-4 py-3 text-(--warnt)">{problem}</p>}
            <div className="flex flex-wrap gap-2 border-t border-(--line) pt-4">
              {event && <button type="button" onClick={() => setAsking(true)} className={second}>Delete</button>}
              <Link to={back} className={`${second} ml-auto`}>Cancel</Link>
              <button disabled={saving} className={main}>Save</button>
            </div>
          </form>
        )}
      </div>
      {event && asking && (
        <Confirm title={`Delete ${event.name}?`} yes="Delete" action={remove} close={() => setAsking(false)}>
          {inside.length > 0 && `Its ${inside.length === 1 ? "event goes" : `${inside.length} events go`} with it. `}
          {!items ? "Couldn't check its SD cards. " : full.length > 0 && `${namesOf(full)} still ${full.length === 1 ? "holds" : "hold"} its photos or videos. `}
          You can restore {inside.length ? "everything" : "it"} for 30 days.
        </Confirm>
      )}
    </main>
  );
}

const latest = addMonths(today(), 24); // a year with a wrong digit would be an event of thousands of days
