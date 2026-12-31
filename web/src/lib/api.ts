import { AuthClient } from "@supabase/auth-js";

// Only the login part of Supabase, which keeps the site small. All data comes from our own server, through api().
const key = import.meta.env.VITE_SUPABASE_KEY;
export const stored = "supabase.auth.token"; // where the browser keeps the login
export const auth = new AuthClient({
  url: `${import.meta.env.VITE_SUPABASE_URL}/auth/v1`,
  headers: { apikey: key, Authorization: `Bearer ${key}` },
  flowType: "pkce",
  storageKey: stored,
});

/** Whether someone is logged in here, though the login may have to be renewed first. */
export const hasLogin = () => !!localStorage.getItem(stored);

/** Ends the login on this computer, also when Supabase takes long or doesn't answer. */
export async function endLogin() {
  await Promise.race([auth.signOut({ scope: "local" }), new Promise((done) => setTimeout(done, 1000))]).catch(() => {});
  localStorage.removeItem(stored);
}

export async function logOut() {
  await endLogin();
  location.replace("/login"); // a full load, so nothing of this person stays in memory
}

/** Why something could not be loaded or saved. The message is for the person. */
export class Failure extends Error {
  constructor(message: string, readonly status?: number, readonly sent = true) {
    super(message);
  }
}

/** Asks our server something, as the person who is logged in. Gives up after some seconds. */
export async function api(path: string, options?: RequestInit, seconds = 15) {
  const signal = AbortSignal.timeout(seconds * 1000);
  const late = new Promise<never>((_, stop) => signal.addEventListener("abort", () => stop(signal.reason)));
  const { data } = await Promise.race([auth.getSession(), late]).catch(() => ({ data: { session: null } }));
  if (!data.session && hasLogin()) throw new Failure("Couldn't renew the login", undefined, false); // only for now: the login is still there
  const headers = { ...(data.session && { Authorization: `Bearer ${data.session.access_token}` }), "Content-Type": "application/json" };
  return fetch(`/api${path}`, { ...options, headers, signal });
}

/** Reads something for a page. Anyone who is not logged in, or not on the team list, goes to the login page. */
export async function load<T>(path: string): Promise<T> {
  const answer = await api(path);
  const filling = answer.status === 401 && document.querySelector("main form"); // leaving would throw away what someone is typing. Saving it says that they are logged out
  if ((answer.status === 401 || answer.status === 403) && !filling) {
    const { error } = await auth.initialize(); // a login with Google that failed at its last step
    location.replace(error ? "/login?error=failed" : "/login");
    return new Promise(() => {}); // the page is leaving
  }
  if (!answer.ok) throw new Failure((await answer.json().catch(() => null))?.detail, answer.status);
  return answer.json();
}

/** Adds, changes or deletes something. When it cannot, the error has a message for the person. */
export async function save<T>(method: "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<T> {
  const failed = "Couldn't save. Try again in a minute.";
  let answer: Response, text: string;
  try {
    answer = await api(path, { method, body: JSON.stringify(body) });
    text = await answer.text();
  } catch (error) {
    if (error instanceof Failure && !error.sent) throw new Failure(failed);
    dispatchEvent(new Event("saved")); // it may be
    throw new Failure("No answer. Check if it was saved before you save again");
  }
  if (answer.status === 401) throw new Failure("You are logged out. Log in in another tab, then save again", 401);
  let data;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    throw new Failure(failed); // a web page, so not from our server
  }
  if (!answer.ok) throw new Failure(typeof data?.detail === "string" ? data.detail : failed, answer.status);
  dispatchEvent(new Event("saved"));
  return data;
}
