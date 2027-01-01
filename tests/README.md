# Tests

Three small scripts, no framework. They exist because each one pins a bug that
shipped and was found by a person instead of by a check.

| Script | What it pins |
|---|---|
| `logic.unit.js` | A block assignment survives the timetable being edited. |
| `names.js` | Every name a page uses is defined by its scripts or the browser. Run it after moving code between files. Needs `npm i acorn eslint-scope`. |
| `planner.e2e.js` | The app (planner.html) at phone and PC width: every section draws with no sideways scroll, the PC project and its Planner path are one card, and an answer, a date clean-up, a block assignment and a to-do each land in the right file; the old addresses (index, desktop, brief, projects) hold no screen of their own and open the app. A decision card takes his own typed answer into `answers.jsonl` with the card id, the project and the text, shows "Sent: ..." with the time, fits both widths, and can be answered again. A decision card shows the question, each option's full text as its own full-width button (the recommended one marked, also when `rec` is a bare label), one why line, and the rest behind a collapsed Details; tapping an option writes its full text. |

Also: `game.unit.js` pins the rules of the game (shares, ranks that never fall, the balance, stars, year edges, two devices writing one rank, a missing or broken file, what jobs may write); `evidence.unit.py` runs the proof checker (cloud/evidence_check.py) with a fake command line and a fake GitHub (`py tests/evidence.unit.py`); `contrast.js` covers the game's colours in all three themes. The end-to-end script also draws the star with ranks, the cards, the promotion moment and the proof sheet, and sends a note, a link and a photo; it also covers private proof that fails closed, one write for all ranks, a first-write race, a lost upload reply, a photo that carries its own details, and a dialog for the promotion.

`balance.unit.js` pins the rules of the balance page (the lean of an arm, an empty area without weight, the days of a week, ink that can be read at every hour); `balance.e2e.js` opens it from More at three sizes with invented data and checks that it shows the star's own percents and that a tick, its undo, a to-do and a decision go where they always went (`node tests/balance.e2e.js`).

Run them before publishing:

```
node tests/logic.unit.js && node tests/names.js
node tests/planner.e2e.js
```

The end-to-end script needs Playwright (`npm i playwright`, or set
`PLAYWRIGHT_PATH`) and a Chromium (`CHROMIUM_PATH` if it is not the one
Playwright installs). It serves the repository from a local port and
intercepts `api.github.com`, so nothing leaves the machine.

`learn.unit.js` pins the learning path (share, word at every step, pace, links, rest, digits, the push words); `learn.e2e.js` runs decision cards, the path from empty to Passed, the timer over a reload, links that open and return, starters, rest and the pill's place, in real Chromium with a fake GitHub (`node tests/learn.e2e.js`).

`dash.unit.js` pins the rules of the board (the seven days, when an area needs care, where a to-do belongs, the headline) and reads the contrast of its words over every colour of the scene in the three looks; `dash.e2e.js` opens the board, its areas and its project pages in five views with invented data (`node tests/dash.e2e.js . [phone|small|pc|parchment|pcdark]` runs one of them).

`trail.unit.js` pins the times of the stars (real days stay, estimated ones are spread between them, a finished step is never after today, eight lanes always fill the sky); `sky.e2e.js` opens the star page as a river and as a spiral in four views with invented data: the same stars in both, names that do not cover each other, a tap on a name, a star, the goal and empty sky, everything about a project in the glass, a job done that lights its star and lands in the right file, sleep, sound, and an empty planner (`node tests/sky.e2e.js . [phone|small|pc|still|odd|new|new-phone|new-pc]` runs one of them). `new` turns on the sky that is on trial: the switch there and back, the way into a star and out as one movement, two fingers and the wheel, a finished step that joins the past, the sky behind the other pages.
