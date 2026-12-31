import { useState } from "react";
import { useSearchParams } from "react-router";
import { EventCard, NeedsCover } from "@/components/calendar/lists";
import { Month } from "@/components/calendar/month";
import { Icon } from "@/components/icon";
import { Empty, List, Loading, Main, Problem, Section, Title } from "@/components/ui";
import { addMonths, format, isDay, longDate, monthWeeks, useToday } from "@/lib/dates";
import { onDay, useEvents } from "@/lib/events";
import { useIsPmmc } from "@/lib/person";
import { useLoad } from "@/lib/use-load";
import type { EventWork } from "@/lib/work";

export default function Events() {
  const [address, setAddress] = useSearchParams();
  const today = useToday();
  const asked = address.get("day") ?? "";
  const day = isDay(asked) ? asked : today; // the chosen day, which also decides the month. In the address, so going back finds it
  const [show, setShow] = useState("day");
  const weeks = monthWeeks(day);
  const month = useEvents(weeks[0][0], weeks.at(-1)![6]);
  const upcoming = useEvents(today);
  const { data: work } = useLoad<EventWork[]>(useIsPmmc() ? "/work" : ""); // a member gets only their own, which says little about an event

  function choose(day: string) {
    setAddress(day === today ? {} : { day }, { replace: true, preventScrollReset: true });
    setShow("day");
  }

  function move(months: number) {
    const first = addMonths(day, months);
    choose(first === addMonths(today, 0) ? today : first);
  }

  const { events: loaded, failed: missing } = show === "day" ? month : upcoming;
  const events = loaded ?? [];
  const { fests, list } = show === "day" ? onDay(events, day) : { fests: [], list: events.filter((event) => !event.is_fest || !events.some((one) => one.parent_event_id === event.id)) };
  const cards = [...fests, ...list];
  const round = "press-small w-9 px-0 max-md:after:inset-[-4px] md:size-8";

  return (
    <Main>
      <Title look="sr-only">Events</Title>
      {(month.failed || upcoming.failed) && <Problem again={() => [month, upcoming].forEach(({ again }) => again())}>Couldn't load the events</Problem>}
      <div className="grid items-start gap-6 xl:grid-cols-[7fr_5fr]">
        <Section
          title={format(day, { month: "long", year: "numeric" })}
          action={
            <div className="flex items-center gap-2">
              <button onClick={() => choose(today)} className="press-small md:h-8">Today</button>
              <button onClick={() => move(-1)} aria-label="Previous month" className={round}><Icon name="left" /></button>
              <button onClick={() => move(1)} aria-label="Next month" className={round}><Icon name="right" /></button>
            </div>
          }
        >
          <Month weeks={weeks} day={day} choose={choose} events={month.events} />
        </Section>
        <Section
          title={show === "next" ? "Coming up" : day === today ? "Today" : longDate(day)}
          action={
            <select aria-label="Show" value={show} onChange={({ target }) => setShow(target.value)} className="press-small">
              <option value="day">Chosen day</option>
              <option value="next">Coming up</option>
            </select>
          }
        >
          <List look="flex flex-col gap-2 empty:hidden">{cards.map((event) => <EventCard key={event.id} event={event} events={events} work={work} />)}</List>
          {!loaded && !missing && <Loading />}
          {loaded && !cards.length && <Empty>{show === "day" ? "No events on this day" : "No events coming up"}</Empty>}
        </Section>
      </div>
      <NeedsCover events={upcoming.events ?? []} />
    </Main>
  );
}
