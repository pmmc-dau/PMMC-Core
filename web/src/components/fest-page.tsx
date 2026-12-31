import { Link } from "react-router";
import { Covering } from "@/components/covering";
import { EventHeader } from "@/components/event-header";
import { Face } from "@/components/face";
import { box, Empty, Lines, List, Loading, Main, Pill, Problem, Row, Section } from "@/components/ui";
import { daysFrom, longDate } from "@/lib/dates";
import { type Clash, hours, isPast, type Member, needsCover, type TeamEvent, unique, useEvents } from "@/lib/events";
import { useLive, useLoad } from "@/lib/use-load";

export function FestPage({ fest }: { fest: TeamEvent }) {
  const { events, failed, again } = useEvents(fest.starts_on, fest.ends_on);
  const clashes = useLive<Clash[]>(`/events/${fest.id}/clashes`);
  const team = useLoad<Member[]>("/members");

  const inside = events?.filter((event) => event.parent_event_id === fest.id);
  const toCover = inside?.filter(needsCover).length ?? 0;
  const twice = new Set(clashes.data?.map(({ member_id }) => member_id)).size;

  return (
    <Main>
      <EventHeader event={fest} buttons={<Link to={`/events/new?fest=${fest.id}`} className="press-blue">Add event inside</Link>}>
        {toCover > 0 && <Pill look="need">{toCover} to cover</Pill>}
        {twice > 0 && <Pill look="part">{twice === 1 ? "1 person" : `${twice} people`} on two events at once</Pill>}
      </EventHeader>
      {(failed || clashes.failed || team.failed) && <Problem again={() => [again, clashes.again, team.again].forEach((again) => again())}>Couldn't load all of this event</Problem>}
      {!inside && !failed && <Loading />}
      <div className="grid items-start gap-6 md:grid-cols-[repeat(auto-fit,minmax(300px,1fr))]">
        {inside && daysFrom(fest.starts_on, fest.ends_on).map((day, i) => {
          const today = inside.filter((event) => event.starts_on === day);
          return (
            <Section key={day} title={`Day ${i}`} action={<span className="text-xs text-(--tx2)">{longDate(day)}</span>}>
              {today.length === 0 && <Empty>No events yet</Empty>}
              {today.map((event) => (
                <article key={event.id} className={`${box} flex flex-col gap-2`}>
                  <Lines title={<h3><Link to={`/events/${event.id}`} className="event-link">{event.name}</Link></h3>} lines={[[hours(event), event.venue].filter(Boolean).join(", ")]} />
                  <div className="text-xs"><Covering event={event} clashes={clashes.data} again={again} /></div>
                </article>
              ))}
            </Section>
          );
        })}
      </div>
      {inside && team.data && (
        <Section title="Who covers what">
          <List look="grid gap-3 md:grid-cols-2">
            {unique([...team.data, ...inside.flatMap(({ covering }) => covering)]).map(({ id, name }) => (
              <Row key={id} icon={<Face id={id} name={name} look="size-10 text-xs" />} title={name} lines={[inside.filter((event) => event.covering.some((member) => member.id === id)).map((event) => event.name).join(", ") || (isPast(fest) ? "Nothing" : "Nothing yet")]} />
            ))}
          </List>
        </Section>
      )}
    </Main>
  );
}
