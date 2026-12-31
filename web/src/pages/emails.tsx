import { useState } from "react";
import { Link, Navigate } from "react-router";
import { allUploaded, MailRow } from "@/components/mail-row";
import { Empty, List, Main, NoPage, Pill, Problem, Round, Row, Section, stay } from "@/components/ui";
import { count } from "@/lib/cards";
import { timeDate } from "@/lib/dates";
import { dates } from "@/lib/events";
import { useIsPmmc } from "@/lib/person";
import { useChange, useLive } from "@/lib/use-load";
import { type EventWork, progress, readyToMail } from "@/lib/work";

/** Which events can be mailed, what the others wait for, and what was mailed. The emails themselves are sent in Gmail. */
export default function Emails() {
  const isPmmc = useIsPmmc();
  const work = useLive<EventWork[]>(isPmmc ? "/work" : "");
  const { data: events, failed, again } = work;
  const { saving, problem, change } = useChange(again);
  const [all, setAll] = useState(false);

  if (!isPmmc) return <Navigate to="/" replace />; // a member gets only their own work, so it can't say what is ready
  if (!events) return <NoPage loads={[work]}>Couldn't load the emails</NoPage>;

  const mailed = events.filter(({ mailed_at }) => mailed_at).sort((a, b) => b.mailed_at!.localeCompare(a.mailed_at!));
  const waiting = events.filter(({ mailed_at }) => !mailed_at).reverse(); // the oldest first
  const ready = waiting.filter(readyToMail);
  const notReady = waiting.filter((event) => !readyToMail(event));

  return (
    <Main>
      {failed && <Problem>This list may be old. Try again in a minute.</Problem>}
      {problem && <Problem look={stay}>{problem}</Problem>}
      <Section title="Ready to mail" first count={count(ready.length, "event")}>
        {ready.length ? <List>{ready.map((event) => <MailRow key={event.id} event={event} saving={saving} change={change} />)}</List> : <Empty>No events are ready</Empty>}
      </Section>
      {notReady.length > 0 && (
        <Section title="Not ready" count={count(notReady.length, "event")}>
          <List>{notReady.map((event) => <MailRow key={event.id} event={event} saving={saving} change={change} />)}</List>
        </Section>
      )}
      {mailed.length > 0 && (
        <Section title="Mailed" count={count(mailed.length, "event")} action={mailed.length > 5 && <button onClick={() => setAll(!all)} className="press-small">{all ? "Show less" : "Show all"}</button>}>
          <List>
            {mailed.slice(0, all ? undefined : 5).map((event) => (
              <Row key={event.id} icon={<Round icon="mailed" />} title={<Link to={`/events/${event.id}`} className="event-link">{event.name}</Link>} lines={[progress(event.folders).finished ? allUploaded(event.folders) : progress(event.folders).text, [dates(event), event.venue].filter(Boolean).join(", ")]}>
                <Pill>Mailed {timeDate(event.mailed_at!)}</Pill>
                <button onClick={() => change("DELETE", `/events/${event.id}/mailed`)} disabled={saving} aria-label={`Undo mailed for ${event.name}`} className="press-small">Undo</button>
              </Row>
            ))}
          </List>
        </Section>
      )}
    </Main>
  );
}
