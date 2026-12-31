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

The hosted site was tested on 31 December 2026 as the PMMC account: every feature worked, with no errors. A member's pages and phone sizes were tested on a copy with the same code.

Not tested yet: a member on the hosted site, real phones, Safari and Firefox, a screen reader, and Docker.

Testing with the core team comes next, by about 16 January 2027.

## Hosting

Online since 31 December 2026 at https://pmmc-core.vercel.app. Everything belongs to the PMMC account.

| Part | Where | Good to know |
| --- | --- | --- |
| Pages and server | Vercel project `pmmc-core` | `main` is the live site. Other branches get a test version that uses the same database |
| Database and login | Supabase project `PMMC Core Site`, Mumbai | A new site address must be added under Authentication > URL Configuration |
| Google login | Google Cloud project of the PMMC account | Internal: only `@dau.ac.in` accounts can log in, and nothing has to be published |

- `vercel.json` has the addresses, the region, the security rules and one job. The secret settings are in Vercel, named as in the two `.env.example` files.
- The job `keep-database-awake` opens `/api/health/database` every 4 hours, because Supabase pauses a free project after a week with little use.
- A new outside address the pages load from must be added to the `Content-Security-Policy` in `vercel.json`, or the browser refuses it.

Left to do:

- See in Vercel > Observability > Schedules that the job runs.
- Delete the temporary site and the old Supabase project, about a week after going online.
- Google's login prompt shows the Supabase address instead of the site's. Changing it needs an address of our own.
- Repeat B-021 on Linux.

## Rules for every feature

- Pages and server run in Docker. The database and Google login are on Supabase.
- Each feature adds only the database tables it needs.
- The browser never reads the tables. Every request goes through the server, which checks who is asking.
- Passwords and keys live only in `.env`, which is never saved to GitHub.
- Times are India Standard Time.
- Pages match the approved screens, on laptops and phones, in light and dark.
