import { useState } from "react";
import { Link } from "react-router";
import { Face } from "@/components/face";
import { Confirm, second } from "@/components/form";
import { box, Dialog, Empty, List, Main, NoPage, Pill, Popup, Problem, Row, Section, stay } from "@/components/ui";
import { api } from "@/lib/api";
import { count } from "@/lib/cards";
import { timeDate } from "@/lib/dates";
import { useIsPmmc } from "@/lib/person";
import { type Deleted, studentId, type TeamMember, toHandOver, useTeam } from "@/lib/team";
import { useChange, useLive } from "@/lib/use-load";

const small = "text-xs text-(--tx2)";
const daysLeft = ({ deleted_at }: Deleted) => Math.ceil((Date.parse(deleted_at) + 30 * 864e5 - Date.now()) / 864e5);
const named = ({ name, event }: Deleted) => (event ? `${name} at ${event}` : name);
const same = (one: Deleted, other?: Deleted) => one.kind === other?.kind && one.id === other.id;

export default function Team() {
  const team = useTeam();
  const deleted = useLive<Deleted[]>("/deleted");
  const { saving, problem, change } = useChange(() => Promise.all([team.again(), deleted.again()]));
  const [done, setDone] = useState("");
  const [opened, setOpened] = useState<TeamMember>(); // whose details are shown
  const [asking, setAsking] = useState<TeamMember>(); // who is being removed
  const [renaming, setRenaming] = useState<Deleted>(); // equipment whose name was given to another item meanwhile
  const [newName, setNewName] = useState("");
  const [all, setAll] = useState(false); // every deleted item, not only the last five
  const [backup, setBackup] = useState(""); // what the backup button is doing
  const isPmmc = useIsPmmc();

  if (!team.data || !deleted.data) return <NoPage loads={[team, deleted]}>Couldn't load this page</NoPage>;

  const active = team.data.filter(({ left_at }) => !left_at);
  const past = team.data.filter(({ left_at }) => left_at);

  async function act(path: string, success: string, body?: unknown) {
    setDone("");
    const saved = await change("POST", path, body);
    if (saved) setDone(success);
    return saved;
  }

  async function restore(item: Deleted, name?: string) {
    if (await act(`/deleted/${item.kind}/${item.id}/restore`, `${name || item.name} was restored`, name ? { name } : undefined)) setRenaming(undefined);
    else if (item.kind === "equipment") {
      setRenaming(item); // its name is most likely taken
      setNewName(item.name);
    }
  }

  async function download() {
    setBackup("Making the backup…");
    const answer = await api("/backup", {}, 60).catch(() => null);
    if (!answer?.ok) return setBackup("Couldn't make the backup. Try again in a minute.");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(await answer.blob());
    link.download = answer.headers.get("Content-Disposition")?.match(/filename="(.+)"/)?.[1] ?? "PMMC backup.xlsx";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    setBackup("");
  }

  const handOver = asking && toHandOver(asking);

  return (
    <Main>
      {done && <p role="status" className={`rounded-[20px] bg-(--fest) px-4 py-3 font-semibold text-(--festt) ${stay}`}>{done}</p>}
      {[team, deleted].some(({ failed }) => failed) && <Problem>This page may be old. Try again in a minute.</Problem>}
      {problem && <Problem look={stay}>{problem}</Problem>}
      <Section title="Team" first count={count(active.length, "member")} action={isPmmc && <Link to="/team/new" className="press-blue">Add member</Link>}>
        <List look="grid gap-3 md:grid-cols-2">
          {active.map((member) => {
            const Box = isPmmc ? "button" : "div";
            return (
              <div key={member.id} role="listitem" className="grid"><Box onClick={isPmmc ? () => (setDone(""), setOpened(member)) : undefined} className={`${box} flex items-start gap-3 whitespace-normal ${isPmmc ? "press active:scale-[.98]" : ""}`}>
                <Face id={member.id} name={member.name} look="size-10 text-xs" />
                <span className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-(--tx2)">
                  <span className="flex flex-wrap items-center justify-between gap-x-2 text-(--tx)"><span className="text-base font-semibold">{member.name}</span><Pill look={member.work ? "part" : "plain"}>{member.work ? `${member.work} to do` : "Nothing to do"}</Pill></span>
                  <span>{member.role}</span>
                  <span>{studentId(member.email)}</span>
                </span>
              </Box></div>
            );
          })}
        </List>
      </Section>

      {past.length > 0 && (
        <Section title="Past members" count={count(past.length, "member")}>
          <List look="grid gap-3 md:grid-cols-2">
            {past.map((member) => {
              const left = toHandOver(member); // things that came back to them, such as a restored folder
              return (
                <Row key={member.id} icon={<Face id={member.id} name={member.name} look="size-10 text-xs" grey />} title={member.name} lines={[`Left ${timeDate(member.left_at!)}`, left.length > 0 && <span className="text-(--warnt)">Still has {left.map(({ text }) => text).join(", ")}. Hand it over</span>]}>
                  {isPmmc && <button onClick={() => act(`/members/${member.id}/back`, `${member.name} is back on the team`)} disabled={saving} aria-label={`Bring back ${member.name}`} className="press-small">Bring back</button>}
                </Row>
              );
            })}
          </List>
        </Section>
      )}

      <Section title="Deleted items" count={deleted.data.length ? count(deleted.data.length, "item") : undefined} action={deleted.data.length > 5 && <button onClick={() => setAll(!all)} className="press-small">{all ? "Show less" : "Show all"}</button>}>
        {!deleted.data.length && <Empty>Nothing to restore</Empty>}
        <List look="flex flex-col gap-2 empty:hidden">
          {(all ? deleted.data : deleted.data.slice(0, 5)).map((item) => (
            <Row key={`${item.kind} ${item.id}`} title={named(item)} lines={[`${item.what}, ${count(daysLeft(item), "day")} left to restore`]}>
              {isPmmc && !same(item, renaming) && <button onClick={() => restore(item)} disabled={saving} aria-label={`Restore ${named(item)}`} className="press-small">Restore</button>}
              {same(item, renaming) && (
                <form onSubmit={(submitted) => (submitted.preventDefault(), restore(item, newName.trim()))} className="flex items-center gap-2">
                  <input required value={newName} onChange={({ target }) => setNewName(target.value)} aria-label={`New name for ${item.name}`} className="field min-w-0 flex-1" />
                  <button disabled={saving} className="press-small">Restore</button>
                </form>
              )}
            </Row>
          ))}
        </List>
      </Section>

      {isPmmc && (
        <Section title="Backup" action={<button onClick={download} disabled={!!backup && backup.endsWith("…")} className="press-small">Download backup</button>}>
          <p role="status" className="text-base text-(--tx2)">{backup || "Every record in one spreadsheet"}</p>
        </Section>
      )}

      {opened && (
        <Popup title={opened.name} close={() => setOpened(undefined)}>
          <p className="text-(--tx2)">{opened.role}, {studentId(opened.email)}</p>
          <div className="flex justify-end gap-2">
            <button onClick={() => (setAsking(opened), setOpened(undefined))} className="press-small">Remove from team</button>
            <Link to={`/team/${opened.id}/edit`} className="press-blue">Edit</Link>
          </div>
        </Popup>
      )}
      {asking && handOver!.length > 0 && (
        <Dialog close={() => setAsking(undefined)} aria-labelledby="blocked">
          <form method="dialog" className="panel popup w-104 max-w-full p-5">
            <h2 id="blocked" className="text-base font-semibold">{asking.name} can&apos;t be removed yet</h2>
            <p className="mt-1 text-(--tx2)">Hand these over to someone first.</p>
            <div className="mt-3">
              {handOver!.map(({ what, text, href }) => (
                <div key={what} className="flex min-h-14 items-center gap-3 border-t border-(--line) py-2">
                  <span className="flex-1"><span className="block font-semibold">{what}</span><span className={`block ${small}`}>{text}</span></span>
                  <Link to={href} className="press-small grid place-items-center">Hand over</Link>
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-end"><button className={second}>Close</button></div>
          </form>
        </Dialog>
      )}
      {asking && !handOver!.length && (
        <Confirm title={`Remove ${asking.name}?`} yes="Remove" no="Cancel" close={() => setAsking(undefined)} action={() => act(`/members/${asking.id}/remove`, `${asking.name} was removed`)}>
          They won't be able to log in. You can bring them back later.
        </Confirm>
      )}
    </Main>
  );
}
