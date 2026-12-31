import { type SubmitEvent, useState } from "react";
import { Link } from "react-router";
import { hidden, Labelled, main, pill, Saved, second } from "@/components/form";
import { Empty, NoPage, Title } from "@/components/ui";
import { useCardsAndDrives } from "@/lib/cards";
import { earliest, today } from "@/lib/dates";
import { useChange } from "@/lib/use-load";

const back = "/cards";

/** Adds an event from before this site, with the drives that hold its data. */
export function OldEventForm({ again }: { again: () => void }) {
  const [values, setValues] = useState({ name: "", date: "", drives: [] as number[] });
  const { saving, problem, setProblem, change } = useChange();
  const [saved, setSaved] = useState(false);
  const items = useCardsAndDrives();
  const drives = items.data?.filter(({ type }) => type === "Drive");

  async function submit(submitted: SubmitEvent) {
    submitted.preventDefault();
    if (!values.drives.length) return setProblem("Choose the drive it is on");
    if (await change("POST", "/old-events", { name: values.name, date: values.date, drive_ids: values.drives })) setSaved(true);
  }

  if (!drives) return <NoPage loads={[items]}>Couldn't open the form</NoPage>;

  return (
    <main className="w-full p-4">
      <div className="panel mx-auto max-w-[720px] p-4 lg:p-6">
        {saved ? (
          <Saved title={`${values.name.trim()} is saved`}>
              <button onClick={again} className={second}>Add another</button>
              <Link to={back} className={main}>Done</Link>
          </Saved>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-5 md:gap-4">
            <Title tab>Add old event</Title>
            <Labelled text="Name"><input required className="field" placeholder="Garba Night" value={values.name} onChange={({ target }) => setValues({ ...values, name: target.value })} /></Labelled>
            <Labelled text="Date"><input required type="date" min={earliest} max={today()} className="field" value={values.date} onChange={({ target }) => setValues({ ...values, date: target.value })} /></Labelled>
            <fieldset>
              <legend className="mb-1 font-semibold">Which drive is it on?</legend>
              {!drives.length && <Empty>No drives yet</Empty>}
              <div className="flex flex-wrap gap-2">
                {drives.map(({ id, name }) => (
                  <label key={id} className={pill}>
                    <input type="checkbox" className={hidden} checked={values.drives.includes(id)} onChange={({ target }) => (setValues({ ...values, drives: target.checked ? [...values.drives, id] : values.drives.filter((other) => other !== id) }), setProblem(""))} />
                    {name}
                  </label>
                ))}
              </div>
            </fieldset>
            {problem && <p role="alert" className="rounded-2xl bg-(--warn) px-4 py-3 text-(--warnt)">{problem}</p>}
            <div className="flex flex-wrap justify-end gap-2 border-t border-(--line) pt-4">
              <Link to={back} className={second}>Cancel</Link>
              <button disabled={saving || !drives.length} className={main}>Save</button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
