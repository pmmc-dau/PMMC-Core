import { useEffect, useState } from "react";
import { Link, Navigate, Outlet, ScrollRestoration, useLocation } from "react-router";
import { Face } from "@/components/face";
import { Icon } from "@/components/icon";
import { MyPicture } from "@/components/picture";
import { ThemeButton } from "@/components/theme-button";
import { NoPage, Problem } from "@/components/ui";
import { logOut, stored } from "@/lib/api";
import { waiting } from "@/lib/cards";
import { longDate, useToday } from "@/lib/dates";
import { type Item, withMember } from "@/lib/equipment";
import { lastPerson, type Person, PersonContext, pictureId, PicturesContext, useIsPmmc } from "@/lib/person";
import { type Notice, preload, useLive, useLoad } from "@/lib/use-load";
import type { CardOrDrive } from "@/lib/cards";
import { CamerasContext, type EventWork, readyToMail } from "@/lib/work";

const newEvent = { to: "/events/new", text: "Add event" };
const noteCard = { to: "/cards/note", text: "Note a card" };

// data: what the page asks for first. It starts loading when someone points at the link.
// add: the blue button while this page is open.
const pages = {
  overview: { to: "/", name: "Overview", short: "Overview", mine: "My Overview", icon: "dashboard", data: [], add: newEvent },
  events: { to: "/events", name: "Events", short: "Events", mine: "My Events", icon: "calendar", data: [], add: newEvent },
  cards: { to: "/cards", name: "Data Management", short: "Data", mine: "SD Cards", icon: "card", data: ["/cards-and-drives", "/equipment"], add: noteCard },
  work: { to: "/work", name: "Work Management", short: "Work", mine: "My Work", icon: "work", data: ["/work"], add: { to: "/work/new", text: "Add folder" } },
  emails: { to: "/emails", name: "Emails", short: "Emails", mine: "", icon: "mail", data: ["/work"], add: { to: "https://mail.google.com", text: "Open Gmail" } },
  inventory: { to: "/inventory", name: "Inventory", short: "Gear", mine: "My Gear", icon: "bag", data: ["/equipment", "/members"], add: { to: "/inventory/new", text: "Add equipment" } },
  team: { to: "/team", name: "Team", short: "Team", mine: "Team", icon: "people", data: ["/members/team", "/deleted"], add: { to: "/team/new", text: "Add member" } },
} as const;
type Page = (typeof pages)[keyof typeof pages];

/** Around every page of the team area: checks the login, then shows the menu and the page. */
export function Layout() {
  const me = useLive<Person>("/me");
  const [known] = useState(lastPerson);
  const person = me.data ?? known;
  const { data: cameras = [] } = useLive<{ name: string }[]>("/cameras");
  const { data: pictures = {}, again } = useLoad<Record<string, string>>("/members/pictures");

  useEffect(() => {
    if (!me.data) return;
    const before = lastPerson();
    sessionStorage.person = JSON.stringify(me.data);
    if (before && (before.kind !== me.data.kind || before.member_id !== me.data.member_id)) location.reload(); // nothing of the other person stays
  }, [me.data]);

  // Another tab logged in, maybe as someone else.
  useEffect(() => {
    const changed = ({ key }: StorageEvent) => { if (key === stored || key === null) me.again(); }; // null: everything was cleared
    addEventListener("storage", changed);
    return () => removeEventListener("storage", changed);
  }, [me.again]);

  if (!person) return <div className="flex min-h-svh text-sm text-(--tx)"><NoPage loads={[me]}>Can't reach the site right now</NoPage></div>;
  return <PersonContext value={person}><CamerasContext value={cameras}><PicturesContext value={pictures}><Frame person={person} newPicture={again} /></PicturesContext></CamerasContext></PersonContext>;
}

/** Around the forms, which are for the PMMC account. Opening one again, as from the menu, empties it. */
export function Forms({ forMembers }: { forMembers?: boolean }) {
  const { key } = useLocation();
  return useIsPmmc() || forMembers ? <Outlet key={key} /> : <Navigate to="/" replace />;
}

/** How many cards hold data, and how many events are ready to mail. A member sees only the cards with them. */
function useCounts({ kind, member_id }: Person): Record<string, number | undefined> {
  const { pathname } = useLocation();
  const cards = useLive<CardOrDrive[]>("/cards-and-drives");
  const gear = useLive<Item[]>(kind === "member" ? "/equipment" : "");
  const work = useLive<EventWork[]>(kind === "pmmc" ? "/work" : "");
  useEffect(() => [cards, gear, work].forEach(({ again }) => again()), [pathname]);

  const holding = waiting(cards.data);
  return {
    "/cards": (kind === "pmmc" ? holding : holding.filter(({ id }) => withMember(gear.data, id, member_id))).length,
    "/emails": work.data?.filter(readyToMail).length,
  };
}

/** Says that something was saved, for screen readers, and shows when a save failed after its page was left. */
function Notices() {
  const { pathname, search } = useLocation();
  const here = pathname + search;
  const [notice, setNotice] = useState<Notice & { at: string }>(); // at: where it came up. It goes with that page

  useEffect(() => {
    const show = (event: Event) => setNotice({ ...(event as CustomEvent<Notice>).detail, at: location.pathname });
    addEventListener("notice", show);
    return () => removeEventListener("notice", show);
  }, []);

  return (
    <>
      <p role="status" className="sr-only">{!notice?.from && notice?.text}</p>
      {notice?.from && notice.at === pathname && (
        <div className="mx-auto w-full max-w-[1120px] px-4 pt-4 lg:px-8"><Problem>{notice.text} {notice.from !== here && <Link to={notice.from} className="press-small text-(--tx)">Go back</Link>}</Problem></div>
      )}
    </>
  );
}

function Frame({ person, newPicture }: { person: Person; newPicture: () => unknown }) {
  const { pathname } = useLocation();
  const [small, setSmall] = useState(!!localStorage.smallMenu); // the menu shows only icons
  const [width, setWidth] = useState(Number(localStorage.menuWidth) || 18); // of the menu with names, in rem
  const [picturing, setPicturing] = useState(false);
  const counts = useCounts(person);
  const day = useToday();

  const isPmmc = person.kind === "pmmc";
  const { overview, events, cards, work, emails, inventory, team } = pages;
  const menu: Page[] = isPmmc ? [overview, events, cards, work, emails, inventory, team] : [overview, events, cards, work, inventory, team];
  const here = Object.values(pages).find(({ to }) => to !== "/" && pathname.startsWith(to)) ?? overview;
  const bar: Page[] = [overview, events, cards, isPmmc && here !== work ? emails : work, inventory];
  const more = [work, emails, team].filter((page) => (isPmmc || page !== emails) && !bar.includes(page)); // not in the bar of a phone

  const add = isPmmc ? here.add : noteCard;
  const outside = add.to.startsWith("https") ? { target: "_blank", rel: "noreferrer" } : {};
  // Lazy, so only the one for these colours is loaded.
  const logo = [["black", "dark:hidden"], ["white", "hidden dark:block"]].map(([colour, look]) => <img key={colour} src={`/logo-${colour}-small.webp`} alt="PMMC" width={336} height={129} loading="lazy" className={`h-auto w-28 min-w-0 ${look}`} />);
  const link = (page: Page) => ({
    to: page.to,
    "aria-current": page === here ? ("page" as const) : undefined,
    onPointerEnter: () => page.data.forEach(preload),
    onFocus: () => page.data.forEach(preload),
  });

  function resize() {
    setSmall(!small);
    localStorage.smallMenu = small ? "" : "yes";
  }

  /** Only the icons when the edge is nearly at them, so a quick drag stops at the narrowest menu with names. */
  function resizeTo(rem: number) {
    if (small !== rem < 6) resize();
    if (rem < 6) return;
    localStorage.menuWidth = Math.min(26, Math.max(10, rem));
    setWidth(Number(localStorage.menuWidth));
  }

  return (
    <>
      <ScrollRestoration />
      {pathname === here.to && <title>{`${isPmmc ? here.name : here.mine} - PMMC`}</title>}
      <a href="#page" onClick={(click) => (click.preventDefault(), document.querySelector<HTMLElement>("main h1")?.focus())} className="press-blue sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-3">Skip to the page</a>
      <div className="flex min-h-svh text-sm text-(--tx) short:max-lg:flex-col">
        <aside style={{ width: small ? "4rem" : `${width}rem` }} className="@container sticky top-0 flex h-svh shrink-0 flex-col gap-6 overflow-y-auto bg-(--card) px-3 pt-4 pb-2 max-lg:hidden">
          <div className={`flex items-center gap-2 text-base font-semibold ${small ? "justify-center" : "pl-2"}`}>
            {!small && logo}
            <button onClick={resize} aria-label={small ? "Show the menu's names" : "Show only the menu's icons"} className={`press grid size-9 place-items-center rounded-full text-(--tx2) ${small ? "" : "mr-2 ml-auto @max-[11.4rem]:mr-0"}`}><Icon name="menu" /></button>
          </div>
          <nav aria-label="Main" className="flex flex-col gap-1">
            {menu.map((page) => {
              const name = isPmmc ? page.name : page.mine;
              return (
                <Link key={page.to} {...link(page)} aria-label={small ? name : undefined} title={small ? name : undefined} className={`press group flex min-h-8 items-center gap-3 rounded-full text-xs aria-[current=page]:bg-(--here) aria-[current=page]:font-semibold ${small ? "justify-center" : "px-2"}`}>
                  <Icon name={page.icon} /> {!small && name}
                  {!small && !!counts[page.to] && <span className="ml-auto min-w-6 @max-[11.4rem]:hidden rounded-full bg-(--hover) px-2 py-1 text-center leading-4 font-semibold tabular-nums group-aria-[current=page]:bg-(--card)">{counts[page.to]}</span>}
                </Link>
              );
            })}
          </nav>
          <div className="mt-auto flex flex-col gap-3">
            <Link to={add.to} {...outside} aria-label={add.text} title={small ? add.text : undefined} className="press-blue px-0">{small ? <Icon name="plus" /> : add.text}</Link>
            {small ? <button popoverTarget="account" aria-label={person.name} title={person.name} className="press mx-auto rounded-full"><Face id={pictureId(person)} name={person.name} look="size-8 text-xs" /></button> : (
              <div className="flex items-center justify-between gap-2 rounded-[20px] bg-(--base) p-2">
                <button onClick={() => setPicturing(true)} aria-label="Profile picture" title="Profile picture" className="press rounded-full"><Face id={pictureId(person)} name={person.name} look="size-8 text-xs" /></button>
                <span className={`min-w-0 flex-1 text-xs @max-[11.4rem]:sr-only ${isPmmc ? "pl-1.5 text-center" : ""}`}>
                  <span className="block truncate font-semibold">{person.name}</span>
                  {!isPmmc && <span className="block truncate text-(--tx2)">{person.role}</span>}
                </span>
                <span className="flex gap-1">
                  <ThemeButton className="press grid size-8 place-items-center rounded-full text-(--tx2)" />
                  <button onClick={logOut} aria-label="Log out" title="Log out" className="press grid size-8 place-items-center rounded-full text-(--tx2)"><Icon name="logout" /></button>
                </span>
              </div>
            )}
          </div>
        </aside>
        <div
          role="separator" aria-orientation="vertical" aria-label="Menu width" aria-valuemin={4} aria-valuemax={26} aria-valuenow={small ? 4 : Math.round(width)} tabIndex={0}
          onPointerDown={(press) => press.currentTarget.setPointerCapture(press.pointerId)}
          onPointerMove={(move) => move.currentTarget.hasPointerCapture(move.pointerId) && resizeTo(move.clientX / parseFloat(getComputedStyle(document.documentElement).fontSize))}
          onKeyDown={({ key }) => {
            if (key === "ArrowLeft") resizeTo(width > 10 ? width - 1 : 4);
            if (key === "ArrowRight") resizeTo(small ? 10 : width + 1);
          }}
          className="sticky top-0 z-20 -mx-1 h-svh w-2 shrink-0 cursor-col-resize border-x-3 border-transparent bg-clip-padding touch-none select-none hover:bg-(--ac) focus-visible:bg-(--ac) active:bg-(--ac) max-lg:hidden"
        />

        <div className="flex min-w-0 flex-1 flex-col max-lg:pb-20 short:pb-4">
          <header className="sticky top-0 z-30 flex items-center gap-1.5 bg-(--card) px-4 py-2.5 lg:hidden short:static">
            {here === overview ? <span className="mr-auto min-w-0">{logo}</span> : (
              <>
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-(--ac) text-(--onac)"><Icon name={here.icon} /></span>
                <span className="mr-auto text-base font-semibold whitespace-nowrap">{here === inventory ? here.name : here.short}</span>
              </>
            )}
            <button popoverTarget="account" className="press-small min-w-0 shrink-99 px-2.5 text-xs font-semibold max-[399px]:shrink-0 max-[399px]:px-0"><Face id={pictureId(person)} name={person.name} look="size-9 text-xs min-[400px]:hidden" /><span className="truncate max-[399px]:sr-only">{person.name}</span></button>
            {isPmmc && <Link to={add.to} {...outside} className="press-blue min-w-0 shrink"><span className="truncate">{add.text}</span></Link>}
          </header>
          <div className="flex h-12 shrink-0 items-center px-8 pt-3 max-lg:hidden">
            <span className="text-xs text-(--tx2)">{longDate(day)}</span>
          </div>
          <Notices />
          <Outlet />
        </div>

        <div popover="auto" id="account" onClick={({ currentTarget }) => currentTarget.hidePopover()} className="fixed inset-auto top-15 right-4 m-0 w-56 rounded-[20px] border border-(--line) bg-(--card) p-1 text-sm text-(--tx) shadow-[0_8px_24px_rgb(0_0_0/.12)] lg:top-auto lg:right-auto lg:bottom-2 lg:left-18">
          {more.map((page) => <Link key={page.to} {...link(page)} className={`${option} ${menu.includes(page) ? "lg:hidden" : ""}`}><Icon name={page.icon} /> {page.short}</Link>)}
          <button onClick={() => setPicturing(true)} className={option}><Icon name="camera" /> Profile picture</button>
          <ThemeButton className={option} text="Light or dark" />
          <button onClick={logOut} className={option}><Icon name="logout" /> Log out</button>
        </div>

        {picturing && <MyPicture person={person} again={newPicture} close={() => setPicturing(false)} />}

        <nav aria-label="Main" className="fixed inset-x-3 bottom-4 z-40 flex justify-around rounded-full bg-(--card) px-2 py-1 shadow-[0_2px_8px_-2px_rgb(0_0_0/.16)] lg:hidden dark:border dark:border-(--line) short:static short:mx-3 short:mb-4">
          {bar.map((page) => (
            <Link key={page.to} {...link(page)} className="press flex min-h-12 min-w-14 flex-col items-center justify-center gap-0.5 rounded-full px-3 text-xs whitespace-nowrap max-[22rem]:min-w-0 max-[22rem]:px-0 text-(--tx2) aria-[current=page]:bg-(--here) aria-[current=page]:font-semibold aria-[current=page]:text-(--tx)">
              <Icon name={page.icon} /> {page === overview && !isPmmc ? "Home" : page.short}
            </Link>
          ))}
        </nav>
      </div>
    </>
  );
}

const option = "press flex h-11 w-full items-center gap-3 rounded-2xl px-3";
