# PMMC Website

Website for PMMC (Photography and Movie Making Club), a hobby-based university club.
Built by one student, following a proper SDLC process.

## Current status

- [x] Elicitation interview
- [x] SRS v1.5
- [x] Database design v1.4 (docs/database-design.md). docs/database-diagram.html still shows v1.1
- [x] Tech stack v1.2 (docs/tech-stack.md)
- [x] Screen design: the blue and white design, chosen 25 December 2026: https://claude.ai/artifact/7eVMgZ1DhuWGWtBK4wub7S. It replaces every earlier design (glass, brown Stitch look)
- [ ] Development  <- all features work and every page follows the new design, see docs/build-plan.md. Tested in three rounds, see docs/bugs.md. Online since 31 December 2026: https://pmmc-core.vercel.app
- [ ] Testing with the core team, launch

Tech stack chosen by the user: React with Vite (pages, chosen 25 December 2026 because Next.js felt slow), FastAPI (server), Supabase (Postgres and Google login), hosted free on Vercel. Claude writes the code and explains the main parts. The user knows React, FastAPI and Supabase.

The code goes in a repository on the PMMC GitHub account, with the user as a collaborator. The site is online on Vercel, the database is a Supabase cloud project, and both belong to the PMMC account (see docs/build-plan.md). For development the pages and server also run in Docker on the user's computer (compose.yaml), with the same database. The university is in India: database in Mumbai, times in India Standard Time.

## Full documents (Notion)

- SRS v1.5: https://app.notion.com/p/438f326e453381678917e94ed5ee533c
- Database design: https://app.notion.com/p/438f326e4533817891d0c2616d9e41ab (same content as docs/database-design.md; keep both in step)
- Tech stack: https://app.notion.com/p/438f326e4533814fa6addb189c0ae984 (same content as docs/tech-stack.md; keep both in step)
- Interview notes: https://app.notion.com/p/438f326e45338122bffbcc066e94fd9c

These pages are private to the user. Read them through a Notion connection if there is one;
otherwise ask the user to paste them. The SRS is the source of truth. Update it when requirements change.

## How the user likes to work

- Build one feature at a time: endpoints, then its page, then testing, then stop until the user says to go on.
- After each endpoint, or a few small ones, stop and explain them. The user reviews them before the next part starts.
- Keep the server in folders with one file per feature: routes, models, services, core, commands (see server/README.md). Any developer should find their way around.
- Write as little code as fully does the job: follow the ponytail skill (.claude/skills/ponytail) for all code.
- Git workflow: `main` is the live site, `dev` holds finished and tested features, and each feature gets its own branch from `dev` (such as `feature/login`), merged into `dev` by pull request. Claude says when to commit and suggests the message; the user commits, pushes and merges unless they ask Claude to.
- Acts as the client; Claude is the developer in charge.
- Ask questions as clickable multiple choice, in small steps, not as long lists in text.
- Keep notes in Notion up to date as decisions are made.

## Constraints

- Zero budget: free tools and free hosting only.
- First version (team area) due about 16 January 2027.
- Tools: Notion (documents, tasks), GitHub (code), Figma (screens).

## Scope

This project is the team area only: the private site for the core team, with coverage planning, data and editing tracker, and inventory.

The public site (about, workshops, contests, photowalks, event links) is a completely separate project with its own hosting. Do not build or plan it here.

The site tracks where photos and videos are. It never stores event photos or videos.

## Accounts and permissions

Login is Google only, limited to the PMMC account and accounts on the team list.

| Action | PMMC account (shared) | Personal account (7 core members) |
| --- | --- | --- |
| View events, coverage, data, progress, inventory | Yes | Yes |
| Workload page | Everyone's | Own only |
| Update status of editing or sorting work | All | Own only |
| Update SD card transfers and equipment holders | Yes | Yes |
| Create events, plan coverage, assign work, add equipment | Yes | No |
| Add, edit, remove team members | Yes | No |
| Add, change, remove a profile picture | Own only | Own only |

- Convenor and Dy. Convenor have no special rights.
- Editors' names are visible to everyone on the event page.
- Members may see each other's email address and how much work each one has left (decided on 31 December 2026).
- General club members have no accounts.

## Domain rules

Structure:

    Event -> camera folders (R10, R6, ...) + one Videos folder
    Fest -> Day 0, 1, 2, ... -> Event -> camera folders + one Videos folder

- A fest is a big event with other events inside it. The site never says "fest" and shows it like any other event (decided on 31 December 2026): add it as an event with a last day, then press "Add event inside" on its page. There is no separate fest table. The day number comes from the dates; the first day is Day 0.
- An event is in a fest only when the fest is chosen for it, never because of its dates.
- Real examples: fests are Concours'26, Tarang'26 and Ifest. Single events over several days are IEEE Bootcamp and Hackout'26.
- Event: name, date, time, venue, and the members covering it. Events outside a fest can last several days.
- Camera folder: its camera is selected from the inventory. The same camera can have more than one folder at an event, told apart by a label. Usually one editor; rarely split into parts, each with its own editor, description (e.g. photos 1 to 400) and status.
- Photo status: Not started -> Editing -> Uploaded to Google Drive.
- Video status: Not sorted -> Sorted -> Uploaded to Google Drive. Record who sorts. No video editing.
- SD cards and drives are recorded on the event, never on a folder. After an event, note which cards hold it. Marking a card as transferred asks for the drive (one or more), and the card is then free and no longer shown.
- Folders are only for dividing the work: a camera or Videos, and who edits or sorts it. They can be added before or after the transfer.
- SD cards have editable names. Current cards: L1, L2, Prograde, Sandisk. Show which cards still hold untransferred data.
- Drives (hard drives/SSDs) have a name and a current place. Current drives: Pibox 1 TB, Seagate 5 TB, Seagate 2 TB.
- A drive that holds the only copy of an event cannot be deleted (decided on 31 December 2026). Its events are moved to another drive first, on the site.
- Old events from before the site need only a name, a date and the drives they are on, so their data can be found by search.
- An event is "Ready to mail" when every camera folder, part and Videos folder is uploaded. It can then be marked as mailed. Emails are sent manually in Gmail.
- Inventory: cameras, lenses, batteries, chargers, SD cards, drives, bags, tripods, gimbals, lights, flashes, mics, filters, adapters, other.
- Track only where an item is now: with a core member, in a bag, or In storage (one place). An SD card can also be in a drive's case. No usual bag is recorded.
- Moving a bag or a drive moves everything inside it.
- Batteries, chargers and other small identical items are counted in each place, not tracked one by one.
- SD cards and drives are one record shared by inventory and data tracking.
- Highlight upcoming events nobody is covering.
- Events can clash. Warn, but never block, when the same member covers two events at the same time (confirmed by the user). With no end time, an event counts as 2 hours (proposed).
- Deletes need confirmation and can be restored for 30 days.
- Records of past members are kept. A member cannot be removed until their equipment, unfinished work and upcoming coverage are handed over.

## Screens

- First page after login: Overview. The PMMC account sees what needs cover, cards with data, events and emails; a member sees their own work, events, SD cards and gear.
- Events is a calendar. Pressing a day lists its events beside it, with who is covering them.
- Work and Emails (what is ready to mail, not ready, and mailed; PMMC account only) have their own pages.
- Logo files are in "PMMC Logos/": black and white only, with transparent versions for light and dark pages. No fixed club colours.

## Proposed, not formally confirmed

- Works well on phones; status change within 3 taps; pages open within 3 seconds
- Records can be exported as a backup
- Inventory filters by type and holder

## Out of scope (first version)

Club member accounts, registration forms, storing event media, video editing tracking,
recording who shot a folder, sending or drafting emails, equipment history, condition and booking.

## Visual theme (chosen by the user)

- The blue and white design, chosen on 25 December 2026 (https://claude.ai/artifact/7eVMgZ1DhuWGWtBK4wub7S): white cards with very round corners (28 px) on a light grey page, one deep blue (#0369a1) for main buttons and today, pale blue for highlights, a dashed outline for what needs cover. Light and dark mode. Colours are at the top of web/src/style.css.
- Font: Google Sans Flex everywhere, page titles large and light. Icons are drawn in web/src/components/icon.tsx.
- The layout stays simple and familiar, like Teams or Slack.
- Menu on the left on laptops (Overview, Events, Data Management, Work Management, Emails, Inventory, Team), a floating bar along the bottom on phones, where Work and Team are in the account menu. The edge of the laptop menu can be dragged: 160 px at the narrowest, then only icons (asked for on 31 December 2026).
- The design has no sample events (asked for on 17 December 2026): the user adds their own to test it. Added data is kept only in that browser. The team list and equipment stay.
- Login page: the logo and the Google button. No tagline or "Team area" title.
- Few, quick animations (changed on 18 December 2026: the user found them slow and mostly unneeded): buttons squeeze when pressed and popups open in 0.15 s. Nothing animates when a page opens. Off when the device asks for less motion.
- Small text must stay readable (contrast 4.5 or more).
