import { useParams } from "react-router";
import { EventForm } from "@/components/event-form";
import { NoPage } from "@/components/ui";
import type { TeamEvent } from "@/lib/events";
import { useLoad } from "@/lib/use-load";

export default function EditEvent() {
  const { id } = useParams();
  const event = useLoad<TeamEvent>(`/events/${id}`);

  if (!event.data || !event.fresh) return <NoPage loads={[event]}>Couldn't open this event</NoPage>;
  return <EventForm key={id} event={event.data} />;
}
