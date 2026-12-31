import type { ReactNode } from "react";
import { Link } from "react-router";
import { Title } from "@/components/ui";
import { dates, hours, type TeamEvent } from "@/lib/events";
import { useIsPmmc } from "@/lib/person";

/** The top of an event or fest page: its name, when and where it is, and the buttons. */
export function EventHeader({ event, children, buttons }: { event: TeamEvent; children?: ReactNode; buttons?: ReactNode }) {
  return (
    <header className="panel flex flex-wrap items-center justify-between gap-3 p-4 lg:p-6">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2"><Title tab>{event.name}</Title>{children}</div>
        <p className="mt-1 text-base text-(--tx2)">{[dates(event), hours(event), event.venue].filter(Boolean).join(", ")}</p>
      </div>
      {useIsPmmc() && (
        <span className="flex gap-2">
          <Link to={`/events/${event.id}/edit`} className="press-small">Edit event</Link>
          {buttons}
        </span>
      )}
    </header>
  );
}
