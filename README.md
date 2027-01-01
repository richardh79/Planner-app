# Planner

A small installable app that runs entirely in the browser and talks to one
GitHub repository of your own. There is no server, no database and no account
to create. The page is static; everything it shows comes from a repository you
name, fetched with a token you make.

This repository holds the code only. It contains no data of any kind.

## One app

`planner.html` is the app, on a phone and on a wide screen alike. It has five
sections:

- **Today.** The block of the timetable you are in, what waits on you, what is
  moving, the dates to watch and who you are waiting on.
- **Projects.** Every project as one card, and one page per project.
- **Week.** The timetable, with a project assigned to a block by one tap.
- **For you.** Decisions, your own tasks and your to-dos for the projects in
  work. A decision card has its option buttons and a box for your own answer;
  what you send stays on the card as "Sent: ..." with the time, listed under
  Sent for a week, and can be answered again. Past dates, reminders and items from parked work sit folded under
  "Not for today".
- **More.** The connection, notifications, the send queue and Repair.

Offline capable. Writes queue locally and send when the signal returns.

`index.html`, `desktop.html`, `brief.html` and `projects.html` are not screens.
Each is a few lines that open `planner.html`, kept only so old links and icons
installed earlier still work. Nothing else may be added to them.

## The star

Two skies for a while. Today's one is described here. A new one is on trial, off until it is turned on under More, "The sky", and
only on that device: `skypick.js` loads `sky2.js`, `trail2.js`, `star2.js`, `star2.css` and `cosmos.js` in place of `sky.js`, `trail.js`,
`star.js` and `star.css`. In the new one a star opens into its planets (a phase, his to-dos, what waits for him) with their steps as
moons, each orbit is a clock that is full at 12, a finished step is tied to the past and shows what comes next, and the sky lies behind
every page. A slow device gives up the blur of the glass first, then some sharpness of the gas, and remembers it. When one of the two
has won, the other set and `skypick.js` go; this is the one exception to the rule at the end of this file.

The app opens on the star page (`star.js`, `star.css`): the whole life as one sky. The goal is one bright star, the eight
areas are bands of light, every project, aim and routine is a line in its area, and every step is a star with a time: lit when
it is done, a ring when it is ahead, beating when it waits for today. Fine dust is the routines kept, day by day.

`trail.js` gives every step its time. A due day, an event, a tick, a reading or a gate with a known day is used as it is. A
step of a plan has no day of its own, so it gets an estimated one between the start and the likely finish, and its card says so.

`sky.js` draws it in two shapes over the same data, and the switch under the sky is remembered on the device. River: the past
comes in from the left, today is a line of light, the goal stands on the far right. Spiral: the goal is the centre, today is a
ring, the past lies outside it and the future runs in to the goal. Time is stretched near today and squeezed far away. The
stars are drawn at the full sharpness of the screen on a 2D canvas; the gas behind them is one WebGL picture, without a
library, and is only missing where WebGL is. The sky rests when nobody has touched it for 20 seconds, while another page or a
form is open, and stands still when the device asks for less motion. This page is always night; the other pages keep the look
he chose.

A tap on a name, a line or a star, or a pinch and a drag, go nearer. What is there stands in a glass panel over the sky: the
numbers, the phase it is in, what waits, the steps, and the timeline, tasks, links and files of a project, each folded. A job
done from the panel lights its star, with a short sound (none for faith, and it can be turned off). The address holds the place
(`#star/work/Papers/<id>`), so Back, Escape or a tap on empty sky goes up one level. `flight.js` holds the steps of a
project and the moves of today.

Today shows the prayers, routines, events and work blocks on one line of time, and Week shows the events and the routines
that take time beside the blocks.

Work, and any project that belongs to another area, is read from the same list as the Projects page. Everything else
(routines, aims, a number to move, the place for prayer times, the goal) is one append-only file in the private
repository, `data/life.jsonl`, read and written by `life.js`, where the line format is described. No routine, place or
goal is ever kept in this public repository.

Prayer times are worked out on the device by the Umm al-Qura rule; no outside service is asked. `cloud/life.py` does
the same sums for reminders. A routine can fall on weekdays, on days of the Hijri month and in whole Hijri months
(Umm al-Qura); an event has one date. "Remind me" rings at the start, or at the times given, such as
`start-45, eve 22:00` (45 minutes before, and at 22:00 the evening before).

`cloud/alarm.py` is the alarm clock: a small program on the PC that makes the day's list once, makes it again when
something changes, and rings each reminder at its minute. While the PC is quiet the cloud job sends them instead, less
exactly: GitHub often starts that job late, and a badly late run misses them.

Projects can be hidden from the star ("Hide for now") and shown again from the end of the Projects page.

Three looks: Dark, Bright and Parchment, or Follow device (dark or bright, as the phone or PC is set).

## The board

Beside the star (`dash.js`, `dash.css`, `#board`): the whole life on glass panels, figures first and the details below. Home shows what is
left today, what waits for an answer, what is late, the eight areas, the last seven days and what comes next. An area (`#board/<area>`) has
its habits, its days, its aims and its projects. A project (`#board/p/<id>`) is one page with its overview, Gantt, tasks, links and files.
A ring is the percent the star shows. An area needs care when less than six in ten of its habits were done in seven days, with at least
three due. It stores nothing of its own: every tick, to-do, link and answer goes through the same buttons as everywhere else.

## The balance

Under More (`balance.js`, `balance.css`, `#balance`): the same eight areas as a hanging mobile, for reading at a glance. A shape
fills with the percent the star shows, an arm leans to the side that is further along, an empty area is an outline without weight, and
the dots under a shape are what waits today. The line at the top is the day with its prayers, and the wall takes the colour of the
hour. It stores nothing of its own except the sound switch: a tick, a to-do and an answer go through the same buttons as everywhere else.

## Setup

1. Enable Pages on this repository: Settings, Pages, deploy from a branch,
   `main`, root. Wait a minute, then open `<your pages url>/planner.html`.
2. Make a fine-grained personal access token at github.com, Settings, Developer
   settings, Personal access tokens. Give it access to your data repository
   only, with **Contents** and **Issues** set to read and write. Nothing else.
3. In the app, open More, enter the repository as `owner/name`, paste the
   token and save. The token stays on that device.
4. Install it: in Chrome or Edge use the install button in the address bar; on
   a phone use Add to Home Screen.

## What it expects in your repository

`data/board.json`:

```
updated   "YYYY-MM-DD"
headline  one sentence
threads[] {id, n, c, st[], at, tag, why}
week[7][] [label, title, sub, colourVar, startMin, endMin, isWorkBlock]
open[]    questions waiting on you
```

`startMin` and `endMin` are minutes past midnight. A block whose start equals
its end is a marker rather than a block and never counts as the current one.
`c` and `colourVar` are CSS custom property names defined in `planner.css`.

The app also writes `data/log.jsonl`, one JSON object per tracked session,
`data/status.jsonl` when a stage is set by hand, and `data/plan.jsonl` when a
block is assigned to a thread. All three are append-only: the last line for a
key wins, and nothing is ever rewritten in place.

Threads may also carry `dom` (which category they belong to), `files` (repo
paths), `next`, `who` and `critical`. `domains[]`
gives each category its name and colour.

**`final`** is optional and names where a path ends: `"Accepted"`, `"Granted"`,
`"Launched"`. Leave it out and the last entry in `st[]` is used, so no board
needs migrating. **`next`** is the step under your feet right now.

The app reads a thread as a path: `st[]` are the stones, the current
stage is where you stand, and `final` is the flag at the end. `next` is the
one step after this one. Nothing about that is stored differently; it is the
same board read as a walk rather than a table.

### Project tools (`pm.js`)

Every project page has five tabs: Overview, Gantt, Tasks, Links and Files.
They read what is already there (`phases`, `tasks`, `dates` in
`desktop/portfolio.json`) and add nothing the PC must write.

To-dos in `data/todos.jsonl` may now carry optional fields. Old lines need no
change:

```
project  the project id the to-do belongs to
start    "YYYY-MM-DD", when work on it begins
after[]  ids of to-dos it waits on (no loops: the app refuses them)
dropped  true when removed
edited   time of an edit line (an edit has no `text`, so `at` stays the creation)
```

`data/files.jsonl` holds links filed from the Files tab:
`{id, project, title, url, at}`, with `dropped: true` to remove one. Only
https links are kept, and never on patent projects.

`desktop/receipts.jsonl` is optional and written by the PC runner, one line
`{q, at, project}` when it has delivered an answer to the project. Until it
exists the app infers the third step of a receipt from the question leaving
`brief.json`, `board.json` and `portfolio.json`.

A red bar shows when the PC's last beat is more than 33 minutes old.

### The cloud job (`cloud/run.py`)

`.github/workflows/planner-cloud.yml` is set for every ten minutes (GitHub may start it hours late, so `cloud/alarm.py`
on the PC rings the reminders and this job is their spare) on this public
repository's free Actions, so it works when the PC is off. It checks out the
private data repository with the `PLANNER_TOKEN` secret and:

- files the boxes ticked in open briefs,
- sends the morning brief from 06:37 Riyadh and the Saturday one from 07:37,
  once a day, skipping a day that already has one,
- sends one notification when the PC has been quiet for more than 33 minutes,
  never between 23:00 and 07:00.

It writes `data/cloud.jsonl` in the data repository. Because this repository is
public, the job prints no data: every script's output is swallowed. Until the
secret exists it does nothing. `PLANNER_TOKEN` is a fine-grained token for the
data repository only, with Contents and Issues read and write.

## Files

| File | What it is |
|---|---|
| `planner.html` | The page: the frame, the navigation and the two scripts. |
| `planner.js`, `planner.css` | The five sections and how they look. |
| `pm.js` | Project tools: Gantt, to-dos with dependencies, the link map, files, receipts and the old-data alert. Loaded before `planner.js`. |
| `core.js` | Shared logic: reading the repository, the write queue, the timetable, dates, to-dos, notifications, the version check. |
| `sw.js` | The service worker: keeps the app's own files for offline use and shows notifications. It never caches data. |
| `update.html` | The repair page: clears a stale install and reopens the app. |
| `version.json` | The published build. The app compares it with its own and repairs itself when it moves. |
| `manifest.webmanifest`, `desktop.webmanifest` | The install manifests (phone and wide screen). |
| `index.html`, `desktop.html`, `brief.html`, `projects.html` | Redirects to `planner.html`, nothing more. |
| `tests/` | See `tests/README.md`. |

## Changing it

1. Edit `planner.js`, `planner.css` or `core.js`.
2. Run the tests: `node tests/logic.unit.js`, `node tests/names.js`, `node tests/pm.unit.js`, `python3 tests/cloud.unit.py`,
   `node tests/planner.e2e.js` (see `tests/README.md` for what they need).
3. Bump the version in every place together: `build` in `version.json`,
   `BUILD` in `core.js`, the `?v=` numbers in `planner.html` and in the `SHELL`
   list of `sw.js`, and `CACHE` in `sw.js`.
4. Push. Pages publishes in about a minute; check `version.json` on the site.
   A device that still shows an older build: More, then Repair this app.

One rule keeps it from growing sideways: a new screen replaces the old one in
the same commit. No second page, no "classic" copy and no switch between two
versions.
