import { Link, useSearchParams } from "react-router";
import { Covering } from "@/components/covering";
import { EventData } from "@/components/event-data";
import { EventHeader } from "@/components/event-header";
import { Folders, Progress } from "@/components/folders";
import { Loading, Main, pillLook, Problem, Section } from "@/components/ui";
import { holds, useCardsAndDrives } from "@/lib/cards";
import { type Clash, festDay, type TeamEvent } from "@/lib/events";
import { useLive, useLoad } from "@/lib/use-load";
import type { Folder } from "@/lib/work";

export function EventPage({ event, again }: { event: TeamEvent; again: () => unknown }) {
  const [address, setAddress] = useSearchParams();
  const assign = address.has("assign");
  const clashes = useLive<Clash[]>(`/events/${event.id}/clashes`);
  const folders = useLive<Folder[]>(`/events/${event.id}/folders`);
  const { data: fest } = useLoad<TeamEvent>(event.parent_event_id ? `/events/${event.parent_event_id}` : "");
  const { data: items } = useCardsAndDrives();
  const empty = folders.data?.length === 0 && items?.every((item) => !holds(item, event));
  const canHold = !event.parent_event_id && event.ends_on > event.starts_on && empty; // then it becomes a fest

  return (
    <Main>
      <EventHeader event={event} buttons={canHold && <Link to={`/events/new?fest=${event.id}`} className="press-blue">Add event inside</Link>}>
        {fest && <Link to={`/events/${fest.id}`} className={pillLook("full")}>{festDay(fest, event.starts_on)}</Link>}
      </EventHeader>
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
        <div className="flex min-w-0 flex-col gap-6 xl:order-last">
          <Section title="Covering">
            <Covering event={event} clashes={clashes.data} again={again} startOpen={assign} closed={() => assign && setAddress({}, { replace: true, preventScrollReset: true })} />
          </Section>
          {folders.data && <Progress event={event} folders={folders.data} again={() => Promise.all([again(), folders.again()])} />}
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <EventData event={event} />
          {folders.failed && <Problem again={folders.again}>Couldn't load the folders</Problem>}
          {folders.data ? <Folders event={event} folders={folders.data} again={folders.again} /> : !folders.failed && <Loading />}
        </div>
      </div>
    </Main>
  );
}
