# PMMC Team Area: Brief for Designers

This brief explains what the site is, who uses it, and everything it does. It says nothing about how the site looks now. Design it from scratch.

## 1. The project in short

PMMC (Photography and Movie Making Club) is a hobby club at a university in India. A core team of 7 students photographs and films college events, then edits the photos, sorts the videos and uploads them to Google Drive.

The **Team Area** is a private website for that core team. Today the team keeps track of things in chats and in their heads, so things get lost:

- Who is covering which event?
- Which SD cards still hold photos that haven't been copied to a drive?
- Who is editing which photos, and are they done yet?
- Where is the R10 camera, the tripod, the spare batteries?

The site answers these four questions in one place, and stays correct when several people update it from their phones during a busy fest.

**The site tracks where photos and videos are. It never stores the photos or videos themselves.**

### Who uses it

| User | Who they are | How they use it |
| --- | --- | --- |
| PMMC account | The club's shared Google account, used by whoever is running things | Plans events, assigns people, adds equipment, manages the team. Can do everything |
| Core members | 7 students, each with their own Google account | Check what they're covering and editing, update their own progress, note SD card transfers, move equipment |

- The Convenor and Dy. Convenor are core members with no extra rights. Their role is only shown as a label.
- General club members have no accounts and never see the site.
- People use it on **phones** (at events, on the go) and on **laptops** (when editing, planning). Both matter equally.
- Times are India Standard Time.

### What success looks like

- The team no longer needs a separate sheet or chat to know where any data is.
- No photos are forgotten on an SD card.
- Changing a status takes 3 taps or fewer.
- Pages open within 3 seconds.

## 2. Words used in this brief

| Word | Meaning |
| --- | --- |
| Event | Something the club covers: a talk, a concert, a sports final. Has a name, date, time, venue and the members covering it |
| Fest | A big event over several days with other events inside it, such as Concours'26, Tarang'26 or Ifest. Its days are called Day 0, Day 1, Day 2... |
| Covering | Being assigned to shoot an event |
| Folder | One unit of work on an event: the photos from one camera (R10, R6...) or the event's videos |
| Part | A piece of a folder, when one folder is split between editors, such as "photos 1 to 400" |
| Editor / sorter | The person doing a part. Photos are edited; videos are only sorted |
| SD card | Memory card from a camera. Has a name, such as L1, L2, Prograde, Sandisk |
| Drive | Hard drive or SSD where data is copied, such as Pibox 1 TB, Seagate 5 TB, Seagate 2 TB |
| Transfer | Copying a card's data to one or more drives. After that the card is free |
| Ready to mail | Every folder of an event is uploaded to Google Drive. Someone then emails the organisers the link (in Gmail, outside the site) |
| Mailed | The email has been sent |
| Old event | An event from before the site existed, kept only so its data can be found |
| In storage | The club's one storage place, for equipment nobody is carrying |

## 3. Logging in

- Login is **Google only**. There are no passwords.
- Only the PMMC account and active members on the team list can get in. Anyone else sees that they don't have access.
- Logging out is available from any page.

**Login page contents:** the PMMC logo, one line saying who the site is for, and the "Continue with Google" button. Nothing else.

**Logo:** the logo files are black and white only, with transparent versions for light and dark backgrounds. The club has no fixed colours.

## 4. Who can do what

| Action | PMMC account | Core member |
| --- | --- | --- |
| See events, coverage, data, progress, equipment | Yes | Yes |
| See the Work page | Everyone's work | Only their own |
| Change the status of editing or sorting work | All work | Only work assigned to them |
| Note SD cards, mark them transferred, add drives to events | Yes | Yes |
| Move equipment between people, bags and storage | Yes | Yes |
| Create, edit and delete events and fests | Yes | No |
| Choose who covers an event | Yes | No |
| Add folders and assign editors | Yes | No |
| Mark an event as mailed | Yes | No |
| Add, edit, delete equipment | Yes | No |
| Add, edit, remove team members | Yes | No |
| Restore deleted items, download backup | Yes | No |

Things a member can't do should not appear for them at all, rather than appearing and failing.

## 5. Pages and features

### 5.1 Calendar (first page after login)

- A month calendar of events. Move to the previous and next month, and back to today.
- **Hover** over an event on a laptop, or **tap** it on a phone, to see its details: name, date, time, venue, fest (if any) and who's covering it. From there, open the event's page.
- Events lasting several days span those days.
- Fests are shown so it's clear which events belong to them.
- **Needs cover:** an upcoming event with nobody covering it must stand out, in words and not only by colour. A fest that has events inside it is not flagged itself; its events are checked one by one.
- Alongside the calendar, short lists help the team act:
  - **Needs cover:** upcoming events with nobody assigned.
  - **Still on cards:** SD cards holding data not yet copied to a drive, with which event and how long it's been waiting.
  - **Ready to mail:** events where everything is uploaded but nobody has sent the email.
- The PMMC account has a way to add a new event from here.

### 5.2 Adding and editing an event (PMMC account only)

Fields:

| Field | Rules |
| --- | --- |
| Name | Required |
| Fest | Optional. Pick an existing fest if this event is part of one. Dates alone never put an event in a fest |
| Is this a fest? | Yes or no |
| Start date | Required |
| End date | Same as start for a one-day event. Never before the start |
| Start time | Required for a one-day event, optional for longer events |
| End time | Optional. Earlier than the start time means it ends after midnight |
| Venue | Required |
| Who is covering | Pick any number of active members |

Rules and messages:

- An event in a fest must fall within the fest's dates. A fest can't be inside another fest.
- Moving a fest to new dates moves all its events by the same number of days. Making it only longer or shorter leaves them where they are.
- **Clash warning:** if a chosen member is already covering another event at the same time, show a warning naming the other event. It never blocks saving. An event with no end time counts as 2 hours; an event over several days counts as busy all day.
- Deleting an event asks for confirmation, and warns if its data is still on SD cards.

### 5.3 Event page

Shows everything about one event:

- **Facts:** name, fest and Day number (if in a fest), dates, time, venue.
- **Covering:** the members covering it. The PMMC account can change them, with the clash warning above.
- **Folders and progress:**
  - Each camera folder (R10, R6...) and the one Videos folder.
  - Who edits or sorts each folder or part, and its status.
  - Overall progress, such as "5 of 7 uploaded".
- **Where the data is:**
  - The SD cards still holding this event's data, and who has each card right now.
  - The drives with a copy of the data, and where each drive is.
- **Mail:** shows "Ready to mail" when everything is uploaded. The PMMC account can then mark it as mailed, which shows the date. If work is added after mailing, the mailed date stays and the page also shows what's left.
- **Actions:** edit and delete (PMMC account), add a folder (PMMC account), note an SD card, mark a card transferred, add or remove a drive.

### 5.4 Fest page

- The fest's own facts, coverage, cards, drives and folders. A fest can have its own folders for photos that belong to no single event.
- Its events grouped by day: Day 0, Day 1, Day 2...
- For each event: time, venue, who's covering, progress, and whether it needs cover.
- Quick view of how much of the fest's work is done.

### 5.5 Folders and parts (PMMC account adds them; assignees update them)

- **Add a camera folder:** pick a camera from the equipment list. The same camera can have more than one folder at an event, told apart by a label such as "stage".
- **Add the Videos folder:** an event has at most one.
- **Assign** an editor (photos) or sorter (videos).
- **Split a photo folder into parts**, each with its own editor, description (such as "photos 1 to 400") and status. Without a description, parts show as Part 1, Part 2. A Videos folder is never split.
- Folders can be added before or after the cards are transferred.
- **Statuses:**

| Photos | Videos |
| --- | --- |
| Not started | Not sorted |
| Editing | Sorted |
| Uploaded to Google Drive | Uploaded to Google Drive |

- Status can be moved back to fix mistakes.
- Status can't go past the first step until someone is assigned.
- The last part of a folder can't be deleted on its own. Deleting a folder asks for confirmation.
- Changing a status must take 3 taps or fewer, on a phone too.

### 5.6 Work page

A separate page for editing and sorting work.

- **PMMC account:** sees everyone's work and can filter by person. Effectively a workload view per member.
- **Core member:** sees only their own work ("My work").
- Work is grouped by what's left to do: not started, in progress, uploaded.
- Each item shows the event, the folder (camera or Videos), the part description if any, and the status, which can be changed right there.
- Opening an item goes to its event.
- Events that are ready to mail are easy to spot.
- When there's nothing to do, say so plainly.

### 5.7 SD cards and drives page

**SD cards:**

- Every card, with which events' data it still holds and for how long.
- Cards holding data not yet copied must stand out, with the urgency shown in words (such as "Still on L1 for 6 days").
- **Note a card on an event:** after an event, choose which cards hold its data. A card can hold several events. Choosing a card that still has data from another event shows a warning but is allowed.
- **Mark as transferred:**
  1. Asks which drive or drives it went to. At least one is required.
  2. In one step, adds those drives to the event and frees the card.
  3. Offers Undo, in case it was a mistake.
- An event can be ready to mail while one of its cards isn't transferred yet; it keeps showing the card.
- Card names can be edited.

**Drives:**

- Each drive with its current place (with a person, in a bag, in storage) and which events are on it.

**Find old data (search):**

- Search by event name or year to find which drive holds an event, including old events.
- **Add an old event:** only a name, a date and the drive or drives it's on. Old events don't appear on the calendar or Work page and have no page of their own. They are only found through this search.

### 5.8 Equipment (inventory)

Tracks only where each item is **right now**. No history, condition or booking.

**Types:** cameras, lenses, batteries, chargers, SD cards, drives, bags, tripods, gimbals, lights, flashes, mics, filters, adapters, other.

**Two kinds of item:**

- **Named items:** cameras, SD cards, drives, bags. Each one is tracked on its own (such as "R10", "R6 bag", "L1").
- **Counted items:** everything else. Identical items share a name and are counted per place, such as "LP-E17 battery: 2 in R10 bag, 2 in R50 bag, 3 in storage".

**Where an item can be:**

- With a core member
- Inside a bag (a bag can hold anything except another bag)
- Inside a drive's case (SD cards only)
- In storage (one place)

**Features:**

- List all equipment, filter by type and by who has it, and search by name.
- Each item shows where it is, following the chain, such as "L1, in Seagate 5 TB, in R6 bag, with Asha".
- **Move** an item to a person, bag, drive case or storage.
  - Moving a bag moves everything inside it.
  - Moving a drive moves the cards in its case.
- **Move some of a counted item**, such as 2 of 4 batteries into another bag. The total never changes when moving.
- Add equipment (PMMC account): name, type, and for counted items how many and where. Adding more of an existing counted item adds to its count.
- Edit and delete (PMMC account):
  - Removing some of a counted item, such as a dead battery, is a normal edit.
  - Can't delete an SD card that still holds data, or a bag or drive with things inside.
  - Deleting a drive warns which events are on it.
- Everyone can move equipment; only the PMMC account can add, edit or delete it.

### 5.9 Team page (PMMC account manages; everyone can view)

- List of active members: name, role (Convenor, Dy. Convenor, Core member) and Google email.
- Add a member: name, role, Google email. The email must be unique. They can then log in.
- Edit a member.
- **Remove a member** (they've left the club):
  - Blocked until they've handed over everything: equipment or bags they hold, work that isn't uploaded, and upcoming events they cover.
  - The page lists exactly what's blocking, so it can be reassigned.
- **Past members:** their records and finished work stay under their name. They can't log in. A past member can be brought back. The page shows anything a past member still has, such as restored work, so it can be reassigned.
- New work, coverage and equipment can only go to active members.
- The PMMC account itself is not a member and can't be removed.

### 5.10 Settings (PMMC account)

**Deleted items:**

- Everything deleted (events, fests, folders, parts, equipment) is listed, with how many days are left to restore it.
- Restore brings it back exactly as it was, including what was inside (an event's folders, for example).
- After 30 days items are erased for good.
- If the name was reused meanwhile, restoring asks for a new name.

**Backup:** download all the site's records as one Excel file.

## 6. Rules that apply everywhere

- **Every delete** asks for confirmation and can be restored for 30 days.
- **Warnings never block.** Clashes and reusing a card that has data are warnings; the user can still go ahead.
- **Real blocks** explain why and what to do: removing a member with things to hand over, deleting a card with data, deleting a full bag.
- **Urgency is always in words**, never only colour (needs cover, still on a card, ready to mail).
- **Empty states:** every list needs one. The site starts with no events, so first use matters.
- **Mistakes are fixable:** statuses can go back, transfers can be undone, deletes can be restored.
- Several people may update at the same time during a fest. Lists should reflect changes without confusion.

## 7. Requirements for the design

These are needs, not a style.

- Works fully on phones (from 360 px wide) and laptops. No sideways scrolling.
- Light and dark mode.
- Readable text: contrast of 4.5 or more, including small text.
- Every action reachable by keyboard, with a visible focus ring.
- Respects "reduce motion" on the device.
- Short, direct, active wording. No help lines or subtitles under titles.
- One date format everywhere, such as "Wed 23 December", adding the year only when it isn't this year.
- The menu has: Calendar, Work, Cards (SD cards and drives), Equipment, Team. Settings is for the PMMC account.

## 8. Example data to design with

**Members:** 7 core members, such as Asha (Convenor), Bela (Dy. Convenor), Chirag, Dev, Esha, Farhan, Gita (Core members).

**Fests:** Concours'26, Tarang'26, Ifest. **Events over several days, not fests:** IEEE Bootcamp, Hackout'26.

**Example fest:** Concours'26 over 3 days:

- Day 0: Battle of Bands, 6 pm, Open air theatre. Asha, Bela and Chirag covering.
- Day 1: Fashion Show, 7 pm, Auditorium.
- Day 2: Prize Ceremony, 5 pm, Auditorium. Nobody covering yet.

**Example event work (Battle of Bands):**

| Folder | Part | Who | Status |
| --- | --- | --- | --- |
| R6 | | Asha | Editing |
| R10 | Photos 1 to 400 | Chirag | Uploaded |
| R10 | Photos 401 to 820 | Dev | Editing |
| Videos | | Bela | Not sorted |

**SD cards:** L1, L2, Prograde, Sandisk. **Drives:** Pibox 1 TB, Seagate 5 TB, Seagate 2 TB.

**Equipment examples:** Canon R6, Canon R10, Canon R50, 24-70mm lens, 50mm f/1.8, LP-E6 battery x4, LP-E17 battery x5, R6 bag, R10 bag, tripod, gimbal, Rode mic.

## 9. Not in this project

Do not design these:

- The public club website (about, workshops, contests, photowalks). It is a separate project.
- Accounts for general club members, or registration forms.
- Uploading, storing or viewing photos and videos.
- Tracking video editing (videos are only sorted).
- Recording who shot a folder.
- Sending or drafting emails from the site.
- Equipment history, condition or booking.
- Notifications (possible later, not now).
