# PMMC Website: Build Plan

**Version:** 2.3, 31 December 2026
**Built from:** SRS v1.5, [database design](database-design.md), [tech stack](tech-stack.md), and the approved screens in the [design](https://claude.ai/artifact/7eVMgZ1DhuWGWtBK4wub7S).

One feature at a time: the server part, then its page, then testing. The next feature starts only when the client says so.

## Order

| Feature | What works at the end | Status |
| --- | --- | --- |
| 1. Setup | Empty server and page in Docker, server connected to Supabase | Done |
| 2. Login | Google login, only for the PMMC account and the team list | Done |
| 3. Calendar | The Events page, a calendar of events | Done |
| 4. Events and fests | Adding, editing and deleting them | Done |
| 5. Event and fest pages | Who is covering, clash warnings | Done |
| 6. SD cards | Cards holding an event, transfer to drives | Done |
| 7. Folders and Work page | Who edits or sorts what, progress, ready to mail | Done |
| 8. Old events and search | Finding which drive holds an event | Done |
| 9. Equipment | Where each item is, moving bags and drives | Done |
| 10. Team and settings | Members, handing over, restoring deleted items, backup | Done |

## New design

On 25 December 2026 the pages moved from Next.js to React with Vite, on the branch `feature/react-frontend`. Every page now follows the design, on laptops and phones, in light and dark.

| Page | Status |
| --- | --- |
| Login, menu, Overview (for the PMMC account and for a member) | Done |
| Events, Data Management, Work Management, Emails, Inventory, Team | Done |
| Event and fest pages, and the forms | Done. The design has no screen for these, so they use its cards, buttons and colours |

Where the site differs from the design on purpose:

- Equipment has icons, not photos, and there is no account button at the top right on laptops (asked for on 30 December 2026). The account is at the bottom of the menu.
- There is no Admin and Member switch. The page follows the account that logged in.
- Pressing an item or "Move bag" opens a window with every place, which also moves only some of a counted item.
- "Who has what" scrolls on its own, so every name can be reached while dragging.
- Added because the design had no place for them: "All items" with search in Inventory, "Undo" for a mailed event, deleting an old event, and past members, deleted items and the backup under Team.

## Bug hunt

On 30 and 31 December 2026 the whole site was tested in three rounds: break it, list what is wrong, fix it, test again. [bugs.md](bugs.md) has all 92 bugs, what was rejected and why, and what the client decided. One is open, B-021: the database going silent can only be tried on Linux.

`npm test` in `web` checks the main steps of the pages in Chrome, with made-up answers from the server. The server's own tests are in [its README](../server/README.md).

Not tested yet, because it needs the real thing: real phones, Safari and Firefox, a screen reader, Docker and the hosting.

Going online on Vercel and testing with the core team come next, by about 16 January 2027.

Before going online:

- Google's login prompt shows the Supabase address instead of the site's. Change it once the site has its own address.
- Tell Vercel to send `/api` to the server and every other address to `index.html`. Next.js did this by itself. A missing file in `/assets` must answer 404, not `index.html`.
- Give the preview picture in `web/index.html` its full address.
- Let `vercel.json` send `Content-Security-Policy`, `X-Content-Type-Options: nosniff` and `Referrer-Policy: same-origin` with every page, so no foreign script runs on it. It must allow `img-src 'self' data:`, or members' pictures don't show. HEIC photos need `worker-src 'self' blob:` and `script-src` with `'wasm-unsafe-eval'` (tried). Check with `curl -I`.
- End the database address in the hosted settings with `?sslmode=require`, as in `server/.env.example`.
- Look at Supabase > Authentication > Sign In / Providers: Email and anonymous sign-ins are off.
- Repeat B-021 on Linux.
- Set up the free service that keeps the server awake.
- Publish the Google app, so new members don't have to be added as test users.

## Rules for every feature

- Pages and server run in Docker. The database and Google login are on Supabase.
- Each feature adds only the database tables it needs.
- The browser never reads the tables. Every request goes through the server, which checks who is asking.
- Passwords and keys live only in `.env`, which is never saved to GitHub.
- Times are India Standard Time.
- Pages match the approved screens, on laptops and phones, in light and dark.
