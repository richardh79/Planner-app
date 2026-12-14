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

`.github/workflows/planner-cloud.yml` runs every ten minutes on this public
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
