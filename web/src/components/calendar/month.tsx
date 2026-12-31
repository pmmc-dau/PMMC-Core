import { format, longDate, today } from "@/lib/dates";
import { needsCover, onDay, type TeamEvent } from "@/lib/events";

type Props = { weeks: string[][]; day: string; choose: (day: string) => void; events?: TeamEvent[] };

const small = "w-full leading-[0.8125rem] whitespace-normal max-lg:hidden";
const Dot = ({ look }: { look: string }) => <span className={`size-4 rounded-full ${look}`} />;

/** The month, pale until its events are there. A day names its event, or says how many there are. On phones a dot marks it. */
export function Month({ weeks, day, choose, events: loaded }: Props) {
  const events = loaded ?? [];
  return (
    <>
      <div aria-busy={!loaded} className="grid grid-cols-7 gap-1 text-center text-xs aria-busy:opacity-50 aria-busy:transition-opacity aria-busy:delay-300">
        {weeks[0].map((day) => <span key={day} className="pb-3 text-(--tx2)">{format(day, { weekday: "short" })}</span>)}
        {weeks.flat().map((shown) => {
          const { fests, list } = onDay(events, shown);
          const names = fests.map(({ name }) => name).join(", ");
          const toCover = list.some(needsCover);
          const count = list.length === 1 ? "1 event" : `${list.length} events`;
          const label = list.length > 1 ? count : list[0]?.name;
          const look = shown === today() ? "bg-(--ac) text-(--onac)" : names || list.length ? "bg-(--ev)" : shown.slice(0, 7) === day.slice(0, 7) ? "press" : "press text-(--tx2)";
          return (
            <button
              key={shown}
              onClick={() => choose(shown)}
              aria-pressed={shown === day}
              aria-current={shown === today() ? "date" : undefined}
              aria-label={[longDate(shown), names, loaded && (label ?? count), toCover && "needs cover"].filter(Boolean).join(", ")}
              className={`flex h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-[14px] text-center tabular-nums aria-pressed:outline-2 aria-pressed:outline-(--link) lg:h-16 lg:justify-start lg:px-0.5 lg:pt-2 ${look} ${toCover ? `border border-dashed ${shown === today() ? "border-current" : "border-(--link)"}` : ""}`}
            >
              <span className="font-semibold">{+shown.slice(8)}</span>
              {names && <span className={`${small} text-[0.625rem] tracking-tight ${label && fests.length === 1 ? "line-clamp-1" : "line-clamp-2"}`}>{names}</span>}
              {fests.length < 2 && <span className={`${small} text-[0.6875rem] ${names ? "line-clamp-1" : "line-clamp-2"}`}>{label}</span>}
              {(names || list.length > 0) && <span className="size-1 rounded-full bg-current lg:hidden" />}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-(--tx2) *:flex *:items-center *:gap-2">
        <span><Dot look="bg-(--ac)" /> Today</span>
        <span><Dot look="bg-(--ev)" /> Events</span>
        <span><Dot look="border border-dashed border-(--link)" /> Needs cover</span>
      </div>
    </>
  );
}
