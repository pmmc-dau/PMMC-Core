import { type ReactNode, type SubmitEvent, useState } from "react";
import { Link } from "react-router";
import { Face } from "@/components/face";
import { Choice, hidden, Labelled, main, pill, Saved, second, Stepper } from "@/components/form";
import { NoPage, Title } from "@/components/ui";
import { type Item, oneOfAKind, type Type, TYPES, useEquipment } from "@/lib/equipment";
import type { Member } from "@/lib/events";
import { useChange, useLoad } from "@/lib/use-load";

const back = "/inventory";

/** Adds an item, or with item, changes its name and type. More of a counted item, under the same name, joins its line. */
export function EquipmentForm({ item, again }: { item?: Item; again?: () => void }) {
  const [values, setValues] = useState({ type: item?.type ?? "", name: item?.name ?? "", quantity: 1, place: "" }); // place: "", "member 3" or "bag 12"
  const [before] = useState(values); // only what is changed here is sent: someone else may have changed the rest
  const { saving, problem, change } = useChange();
  const [saved, setSaved] = useState(false);
  const equipment = useEquipment();
  const members = useLoad<Member[]>("/members");
  const { data: items } = equipment;
  const { data: team } = members;
  const counted = values.type && !oneOfAKind(values.type as Type);

  async function submit(submitted: SubmitEvent) {
    submitted.preventDefault();
    const [kind, id] = values.place.split(" ");
    const { name, type } = values;
    const saved = await (item ? change("PUT", `/equipment/${item.id}`, { name: name === before.name ? undefined : name, type: type === before.type ? undefined : type }) : change("POST", "/equipment", {
      name,
      type,
      quantity: counted ? values.quantity : 1,
      member_id: kind === "member" ? Number(id) : null,
      inside_id: kind === "bag" ? Number(id) : null,
    }));
    if (saved) setSaved(true);
  }

  if (!items || !team) return <NoPage loads={[equipment, members]}>Couldn't open the form</NoPage>;

  const bags = items.filter(({ type }) => type === "Bag");
  const place = (value: string, text: ReactNode) => (
    <label key={value} className={pill}>
      <input type="radio" className={hidden} name="place" checked={values.place === value} onChange={() => setValues({ ...values, place: value })} />
      {text}
    </label>
  );

  return (
    <main className="w-full p-4">
      <div className="panel mx-auto max-w-[720px] p-4 lg:p-6">
        {saved ? (
          <Saved title={`${values.name.trim()} is saved`}>
              {again && <button onClick={again} className={second}>Add another</button>}
              <Link to={back} replace className={main}>Done</Link>
          </Saved>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-5 md:gap-4">
            <Title tab>{item ? `Edit ${before.name}` : "Add equipment"}</Title>
            <Choice label="Type" name="type" required value={values.type} options={Object.keys(TYPES).map((type) => [type, type])}
              onChange={({ target }) => setValues({ ...values, type: target.value, place: target.value === "Bag" && values.place.startsWith("bag") ? "" : values.place })} />
            <Labelled text="Name"><input required className="field" placeholder="LP-E17 battery, Digitek" value={values.name} onChange={({ target }) => setValues({ ...values, name: target.value })} /></Labelled>
            {counted && !item && (
              <Stepper value={values.quantity} set={(quantity) => setValues({ ...values, quantity })}>
                <span className="block font-semibold">How many</span>
              </Stepper>
            )}
            {!item && <fieldset>
              <legend className="mb-1 font-semibold">Where is it now?</legend>
              <div className="flex flex-wrap gap-2">
                {place("", "In storage")}
                {team.map(({ id, name }) => place(`member ${id}`, <><Face id={id} name={name} /> {name}</>))}
              </div>
            </fieldset>}
            {!item && values.type !== "Bag" && bags.length > 0 && (
              <fieldset>
                <legend className="mb-1 font-semibold">Or in a bag</legend>
                <div className="flex flex-wrap gap-2">{bags.map(({ id, name }) => place(`bag ${id}`, name))}</div>
              </fieldset>
            )}
            {problem && <p role="alert" className="rounded-2xl bg-(--warn) px-4 py-3 text-(--warnt)">{problem}</p>}
            <div className="flex flex-wrap justify-end gap-2 border-t border-(--line) pt-4">
              <Link to={back} className={second}>Cancel</Link>
              <button disabled={saving} className={main}>Save</button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
