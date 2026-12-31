import { useParams } from "react-router";
import { EventPage } from "@/components/event-page";
import { FestPage } from "@/components/fest-page";
import { NoPage } from "@/components/ui";
import type { TeamEvent } from "@/lib/events";
import { useLive } from "@/lib/use-load";

export default function OneEvent() {
  const { id } = useParams();
  const loaded = useLive<TeamEvent>(`/events/${id}`);
  const { data: event, failed, again } = loaded;

  if (!event) return <NoPage loads={[loaded]}>Couldn't open this event</NoPage>;
  return (
    <>
      {failed && <p role="alert" className="mx-4 mt-4 rounded-2xl bg-(--warn) px-4 py-3 text-(--warnt)">This page may be old. Try again in a minute.</p>}
      {event.is_fest ? <FestPage key={id} fest={event} /> : <EventPage key={id} event={event} again={again} />}
    </>
  );
}
