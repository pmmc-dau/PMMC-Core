// The main steps of the pages, in Chrome: npm test
// shortcut: the answers of the server are made up here, so this checks only the pages. Use the real server once there is a test version online.
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { readFileSync, rmSync } from "node:fs";
import { chromium } from "playwright-core";
import { build, createServer, preview } from "vite";

const home = "http://localhost:3100";
const asha = { id: 1, name: "Asha" };
let site, browser, events, cards, sent;

const event = (id, name, starts_on, ends_on, more) =>
  ({ id, name, venue: "Campus", is_fest: false, parent_event_id: null, starts_on, ends_on, start_time: null, end_time: null, covering: [], mailed_at: null, ...more });

before(async () => {
  Object.assign(process.env, { VITE_SUPABASE_URL: "https://example.supabase.co", VITE_SUPABASE_KEY: "x" });
  site = await createServer({ server: { port: 3100, watch: null }, logLevel: "error" });
  await site.listen();
  browser = await chromium.launch({ channel: "chrome" });
});
after(async () => {
  await browser?.close();
  await site?.close();
});
beforeEach(() => {
  sent = [];
  events = [
    event(1, "Concours", "2099-04-10", "2099-04-12", { is_fest: true }),
    event(2, "IEEE Bootcamp", "2099-04-11", "2099-04-13", { is_fest: true }),
    event(3, "Solo", "2099-04-11", "2099-04-11", { parent_event_id: 1, start_time: "18:00:00" }),
    event(4, "Hackout", "2099-05-01", "2099-05-03"),
  ];
  cards = [{ id: 7, name: "L1", type: "SD card", events: [] }, { id: 8, name: "Pibox", type: "Drive", events: [] }];
});

/** What the server would answer. */
function answer(method, path, body) {
  const id = +path.split("/")[2];
  if (method === "POST" && path === "/events") return events[events.push(event(9, body.name, body.starts_on, body.ends_on, { ...body, covering: [asha] })) - 1];
  if (path.endsWith("/transfer")) return ((cards[0].events = []), body);
  if (path === "/me") return { kind: "pmmc", name: "PMMC", role: null, member_id: null };
  if (path === "/members/pictures") return { pmmc: "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" };
  if (path === "/members") return [asha];
  if (path === "/events") return events;
  if (path === "/cards-and-drives") return cards;
  return /^\/events\/\d+$/.test(path) ? events.find((one) => one.id === id) : [];
}

async function open(path, width = 1280, url = home) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  page.setDefaultTimeout(10_000);
  page.on("pageerror", (error) => assert.fail(error));
  await page.addInitScript(() => localStorage.setItem("supabase.auth.token", JSON.stringify({ access_token: "a", refresh_token: "r", token_type: "bearer", expires_in: 36000, expires_at: Date.now() / 1000 + 36000, user: { id: "u" } })));
  await page.route(`${url}/api/**`, (route) => {
    const request = route.request(), body = request.postDataJSON(), path = new URL(request.url()).pathname.slice(4);
    if (request.method() !== "GET") sent.push([request.method(), path, body]);
    return route.fulfill({ json: answer(request.method(), path, body) });
  });
  await page.goto(url + path);
  return page;
}

for (const width of [1280, 375]) {
  test(`the calendar shows every event of a day, ${width} wide`, async () => {
    const page = await open("/events?day=2099-04-11", width);
    for (const name of ["Concours", "IEEE Bootcamp", "Solo"]) await page.getByRole("listitem").getByText(name, { exact: true }).first().waitFor();
    await page.getByRole("button", { name: "Concours, IEEE Bootcamp, Solo, needs cover" }).waitFor();
  });
}

test("add an event with someone covering it", async () => {
  const page = await open("/events/new");
  for (const [name, value] of Object.entries({ name: "Open mic", venue: "Hall", from: "2027-01-20", starts: "18:00" })) await page.locator(`input[name=${name}]`).fill(value);
  await page.getByRole("button", { name: "Asha" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByText("Open mic is saved").waitFor();
  const [[method, path, body]] = sent;
  assert.deepEqual([method, path, body.name, body.starts_on, body.ends_on, body.start_time, body.covering], ["POST", "/events", "Open mic", "2027-01-20", "2027-01-20", "18:00", [1]]);
});

test("an event with an SD card can't get events inside, until it is transferred", async () => {
  cards[0].events = [{ ...events[3], is_old: false, fest: null }];
  const page = await open("/events/4"), inside = page.getByRole("link", { name: "Add event inside" });
  await page.getByRole("button", { name: "Mark transferred, L1" }).click();
  assert.equal(await inside.count(), 0);
  await page.getByLabel("Pibox").check();
  await page.getByRole("button", { name: "Mark transferred", exact: true }).click();
  await page.getByText("Hackout from L1 is now on Pibox").waitFor();
  assert.deepEqual(sent, [["POST", "/events/4/cards/7/transfer", [8]]]);
  await inside.waitFor();
});

test("changing the menu in one tab doesn't make another ask the server", async () => {
  const page = await open("/events?day=2099-04-11");
  await page.getByRole("listitem").first().waitFor();
  await page.waitForLoadState("networkidle");
  let asked = 0;
  page.on("request", (request) => request.url().endsWith("/api/me") && asked++);
  const change = (key) => page.evaluate((key) => { dispatchEvent(new StorageEvent("storage", { key })); }, key);
  await change("menuWidth");
  await page.waitForTimeout(300);
  assert.equal(asked, 0);
  await Promise.all([page.waitForRequest(/\/api\/me$/), change("supabase.auth.token")]);
});

test("the built site works under the security rules of vercel.json", async (t) => {
  const outDir = "node_modules/.tests"; // out of the way, and ignored by git
  const headers = Object.fromEntries(JSON.parse(readFileSync("../vercel.json", "utf8")).headers[0].headers.map(({ key, value }) => [key, value]));
  await build({ build: { outDir }, logLevel: "error" });
  const built = await preview({ build: { outDir }, preview: { port: 3101, headers }, logLevel: "error" });
  t.after(async () => (await built.close(), rmSync(outDir, { recursive: true })));

  const page = await open("/events?day=2099-04-11", 1280, "http://localhost:3101");
  const refused = [];
  page.on("console", (message) => message.type() === "error" && refused.push(message.text()));
  await page.reload();
  await page.getByRole("listitem").first().waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.dataset.theme && document.fonts.ready.then((fonts) => [...fonts].some(({ status }) => status === "loaded"))));
  await page.locator('img[src^="data:"]').first().evaluate((picture) => picture.decode());
  assert.deepEqual(refused, []);
  await page.evaluate(() => document.body.append(Object.assign(document.createElement("script"), { textContent: "window.bad = 1" })));
  assert.equal(await page.evaluate(() => window.bad), undefined); // a foreign script does not run
});
