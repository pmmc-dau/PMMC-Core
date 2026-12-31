import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Failure, load, save } from "./api";

type Kept = { data?: unknown; failed?: boolean; gone?: string }; // failed: the last try. gone: the server says it does not exist

// The last answer for each path, for everything on screen that shows it. A page opened again shows it at once, then loads the new one.
const kept = new Map<string, Kept>();
const asked = new Map<string, Promise<unknown>>(); // On their way. Whoever asks for the same shares them, until something is saved
const newest = new Map<string, Promise<unknown>>(); // The last request for each path. Answers of older ones are dropped
const watching = new Map<() => void, string>(); // Who shows which path
const isWatched = (path: string) => [...watching.values()].includes(path);

function set(path: string, now: Kept) {
  kept.set(path, now);
  watching.forEach((_, show) => show());
}

/** Puts in what is already known, such as the answer of a save. */
export const keep = (path: string, data: unknown) => set(path, { data });

// Every answer may be old now. What is on screen stays until its new one is there, see useLive.
addEventListener("saved", () => {
  asked.clear();
  for (const path of kept.keys()) if (!isWatched(path)) kept.delete(path);
});

/** Asks the server, or waits for the same question already asked. Done when the newest answer is in. Never fails: that is kept too. */
function ask(path: string) {
  const early = asked.get(path);
  if (early) return early;
  if (kept.has(path) && !kept.get(path)!.data) set(path, {}); // it failed before, and is loading now
  const answer: Promise<unknown> = load(path)
    .then(
      (data): Kept => ({ data }),
      (error): Kept => (error instanceof Failure && error.status === 404 ? { failed: true, gone: error.message } : { data: kept.get(path)?.data, failed: true }),
    )
    .then((now) => {
      if (asked.get(path) === answer) asked.delete(path);
      if (newest.get(path) !== answer) return newest.get(path);
      set(path, now);
    });
  asked.set(path, answer);
  newest.set(path, answer);
  return answer;
}

/** Starts loading a page's data before the page opens. Does nothing for data it already has. */
export function preload(path: string) {
  if (!kept.has(path)) ask(path); // the page asks again
}

/** Reads something for a page. While again() is loading, the last answer stays. An empty path reads nothing. */
export function useLoad<T>(path: string) {
  const watch = useCallback((show: () => void) => {
    watching.set(show, path);
    return () => {
      watching.delete(show);
      if (kept.get(path)?.failed && !isWatched(path)) kept.set(path, { data: kept.get(path)!.data }); // the next page tries again
    };
  }, [path]);
  const { data, failed = false, gone } = useSyncExternalStore(watch, () => kept.get(path)) ?? {};
  const before = useMemo(() => kept.get(path)?.data, [path]);
  const again = useCallback(async () => { if (path) await ask(path); }, [path]);

  useEffect(() => { again(); }, [again]);

  /** fresh: the data was loaded since the page opened, so a form can start from it. */
  return { data: data as T | undefined, fresh: data !== before, failed, gone, again };
}

/** Runs something each time one of these happens in the window, unless the page is hidden. */
function useWindow(events: string[], run: () => void) {
  const act = useEffectEvent(() => { if (document.visibilityState === "visible") run(); });

  useEffect(() => {
    const happened = () => act();
    events.forEach((event) => addEventListener(event, happened));
    return () => events.forEach((event) => removeEventListener(event, happened));
  }, []);
}

const back = ["focus", "visibilitychange"]; // from another window, or from another tab or a locked phone

/** Like useLoad, and loads again after every save and when someone comes back to the page. The team may have changed it meanwhile. */
export function useLive<T>(path: string) {
  const loaded = useLoad<T>(path);
  useWindow([...back, "saved"], loaded.again);
  return loaded;
}

/** What the layout says about a save. from: the page it was made on, when it failed after that page was left. */
export type Notice = { text: string; from?: string };
let said: Notice; // the last one
function say(notice: Notice) {
  said = notice;
  dispatchEvent(new CustomEvent("notice", { detail: notice }));
}

/** Saves changes, and then loads the page's data again. change() gives the answer, or nothing when it was not saved or the page was left. */
export function useChange(again?: () => unknown) {
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const here = useRef(true);
  const seen = useRef(Infinity); // since when the problem could be read

  useEffect(() => {
    here.current = true;
    return () => { here.current = false; };
  }, []);

  // Coming back loads the page again, so a problem from before is over. One that nobody could see yet stays.
  useWindow(back, () => {
    if (again && Date.now() - seen.current > 1000) setProblem("");
    seen.current = Math.min(seen.current, Date.now());
  });

  async function change<T>(...request: Parameters<typeof save>) {
    const started: Notice = { text: "" }; // so the same words are read out again
    const from = location.pathname + location.search;
    setSaving(true);
    setProblem("");
    say(started);
    try {
      const answer = await save<T>(...request);
      await again?.();
      // Later, when the popup is closed: a screen reader reads nothing behind it. Unless something else was said or saved meanwhile.
      setTimeout(() => said === started && say({ text: "Saved" }), 100);
      if (here.current) return { answer };
    } catch (error) {
      const { message, status } = error as Failure;
      if (here.current) setProblem(message);
      else say({ text: message, from });
      seen.current = document.hasFocus() ? Date.now() : Infinity;
      if (status !== 401) await again?.();
    } finally {
      setSaving(false);
    }
  }

  return { saving, problem, setProblem, change };
}

export type Change = ReturnType<typeof useChange>["change"];
