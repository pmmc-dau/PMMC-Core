import type { ComponentProps, ReactNode } from "react";
import { Icon, type IconName } from "@/components/icon";

let opened = location.pathname;

/** Puts the focus on the title of a page that opens after another one, so it is read out. */
function arrive(title: HTMLElement | null) {
  if (!title || opened === location.pathname) return;
  opened = location.pathname;
  if (!document.activeElement?.closest("main")) title.focus({ preventScroll: true });
}

/** The title of a page. tab: also of its browser tab. The layout names the tabs of the pages in the menu. */
export const Title = ({ tab, look = "text-title", children }: { tab?: boolean; look?: string; children: string }) => (
  <>
    {tab && <title>{`${children} - PMMC`}</title>}
    <h1 ref={arrive} tabIndex={-1} className={`outline-none ${look}`}>{children}</h1>
  </>
);

/** The pieces every page is made of. */
export const Main = ({ children }: { children: ReactNode }) => (
  <main className="mx-auto flex w-full max-w-[1120px] flex-col gap-6 px-4 pt-4 pb-8 lg:px-8 lg:pt-6">{children}</main>
);

const pills = {
  full: "bg-(--fest) text-(--festt)",
  part: "border border-(--warnline) bg-(--warn) text-(--festt)",
  plain: "bg-(--hover)",
  need: "border border-dashed border-current text-(--link)",
};
export type PillLook = keyof typeof pills;
export const pillLook = (look: PillLook) => `shrink-0 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap ${pills[look]}`;
export const Pill = ({ look = "plain", children }: { look?: PillLook; children: ReactNode }) => <span className={pillLook(look)}>{children}</span>;

type SectionProps = { title: string; count?: string; first?: boolean; action?: ReactNode; className?: string; children: ReactNode };

/** A white card with a big title. first: it has the title of the page. */
export function Section({ title, count, first, action, className = "", children }: SectionProps) {
  return (
    <section aria-label={title} className={`panel flex min-w-0 flex-col gap-4 p-4 lg:p-6 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {first ? <Title look="min-w-0 text-title">{title}</Title> : <h2 className="min-w-0 text-title">{title}</h2>}
          {count && <Pill>{count}</Pill>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export const Round = ({ icon, look = "bg-(--card)" }: { icon: IconName; look?: string }) => (
  <span className={`grid size-9 shrink-0 place-items-center rounded-full ${look}`}><Icon name={icon} /></span>
);

/** A grey box inside a card. */
export const box = "rounded-[20px] bg-(--base) p-3";

/** A name, and small lines under it. Empty lines are left out. */
export const Lines = ({ title, lines }: { title: ReactNode; lines: ReactNode[] }) => (
  <span className="block min-w-0 text-xs text-(--tx2)">
    <span className="block text-base font-semibold text-(--tx)">{title}</span>
    {lines.map((line, i) => line && <span key={i} className="block first-letter:uppercase">{line}</span>)}
  </span>
);

/** Around rows, so they are read out as a list. */
export const List = ({ look = "flex flex-col gap-2", children }: { look?: string; children: ReactNode }) => <div role="list" className={look}>{children}</div>;

type RowProps = { icon?: ReactNode; title: ReactNode; lines: ReactNode[]; press?: () => void; hint?: string; children?: ReactNode };

/** One thing in a List, with its pill or buttons on the right. With press, the whole row is a button. hint: what it does, for screen readers. */
export function Row({ icon, title, lines, press, hint, children }: RowProps) {
  const Box = press ? "button" : "div";
  const row = (
    <Box onClick={press} role={press ? undefined : "listitem"} className={`${box} flex flex-wrap items-center justify-between gap-3 ${press ? "press w-full whitespace-normal active:scale-[.98]" : ""}`}>
      <span className="flex min-w-0 items-center gap-3">{icon}<Lines title={title} lines={lines} /></span>
      {children && <span className="flex max-w-full flex-wrap items-center gap-2 [&>span]:max-w-full [&>span]:whitespace-normal">{children}</span>}
      {hint && <span className="sr-only">{hint}</span>}
    </Box>
  );
  return press ? <div role="listitem">{row}</div> : row;
}

/** Four numbers at the top of a page. */
export const Stats = ({ stats }: { stats: [icon: IconName, name: string, number: number, of: string][] }) => (
  <section aria-label="Totals" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
    {stats.map(([icon, name, number, of]) => (
      <div key={name} className="flex items-center gap-3 max-[374px]:gap-2 rounded-[20px] bg-(--card) p-3 shadow-[0_0_20px_rgb(0_0_0/.04)]">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-(--hover)"><Icon name={icon} /></span>
        <span className="min-w-0 text-xs text-(--tx2)">
          <span className="block truncate">{name}</span>
          <span className="block tabular-nums"><b className="text-base font-semibold text-(--tx)">{number}</b> {of}</span>
        </span>
      </div>
    ))}
  </section>
);

/** Stays in view under the header while the page scrolls. */
export const stay = "sticky top-16 z-20 lg:top-4 short:top-4";

/** again: shows a button that tries again. */
export const Problem = ({ again, look = "", children }: { again?: () => void; look?: string; children: ReactNode }) => (
  <div role="alert" className={`flex flex-wrap items-center justify-between gap-2 rounded-[20px] bg-(--warn) px-4 py-3 text-(--warnt) ${look}`}>{children}{again && <button onClick={again} className="press-small text-(--tx)">Try again</button>}</div>
);
export const Empty = ({ children }: { children: ReactNode }) => <p className="text-base text-(--tx2)">{children}</p>;
export const Loading = () => <p role="status" className="loading text-(--tx2)">Loading</p>;

type NoPageProps = { loads: { failed: boolean; gone?: string; again: () => void }[]; gone?: string; children: ReactNode };

/** In place of a page without its data: it is loading, it couldn't (children say what), or it does not exist (gone). */
export function NoPage({ loads, gone = loads.find(({ gone }) => gone)?.gone, children }: NoPageProps) {
  const failed = loads.filter(({ failed }) => failed);
  return (
    <main className="m-auto flex flex-col items-center gap-4 p-4 text-center">
      {gone || failed.length ? <div role="alert"><h1 tabIndex={-1} className="text-base outline-none">{gone ?? children}</h1></div> : <Loading />}
      {!gone && failed.length > 0 && <button onClick={() => failed.forEach(({ again }) => again())} className="press-small">Try again</button>}
    </main>
  );
}

/** Opens a dialog. When it goes, the focus is back on what opened it, or on the same item in its new place. A button is disabled while something is saved. */
function open(dialog: HTMLDialogElement | null) {
  if (!dialog) return;
  const opener = document.activeElement as HTMLElement;
  dialog.showModal();
  return () => {
    dialog.close();
    if (!opener.checkVisibility() || opener.matches(":disabled")) (document.querySelector<HTMLElement>(`[data-item="${opener.dataset.item}"]`) ?? document.querySelector<HTMLElement>("main h1"))?.focus({ preventScroll: true });
  };
}

/** A window over the page. */
export const Dialog = ({ close, className = "", ...props }: { close: () => void } & ComponentProps<"dialog">) => (
  <dialog ref={open} onClose={({ currentTarget }) => currentTarget.open || close()} className={`m-auto bg-transparent p-4 text-(--tx) backdrop:bg-black/30 ${className}`} {...props} />
);

/** A small window over the page. Pressing outside it closes it. */
export const Popup = ({ title, close, children }: { title: string; close: () => void; children: ReactNode }) => (
  <Dialog close={close} onClick={({ target, currentTarget }) => target === currentTarget && currentTarget.close()} aria-label={title} className="w-104 max-w-full">
    <div className="panel popup flex flex-col gap-4 p-5">
      <h2 className="text-xl">{title}</h2>
      {children}
    </div>
  </Dialog>
);
