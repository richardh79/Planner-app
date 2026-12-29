// The new app (planner.html) in real Chromium with a fake GitHub API and made-up data.
// Every section draws at phone and PC width with no sideways scroll and no script error, and each kind of write
// lands in the right file: an answer, a date clean-up, a block assignment and a to-do. A decision card also takes his
// own typed answer, shows "Sent: ..." with the time, and can be answered again.
//
//   node tests/planner.e2e.js [app folder]        SHOTS=<folder> saves screenshots
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const APP = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const MIME = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".webmanifest":"application/json", ".png":"image/png" };
const server = http.createServer((q, s) => {
  let p = decodeURIComponent(q.url.split("?")[0]); if (p === "/") p = "/planner.html";
  const f = path.join(APP, p);
  if (!f.startsWith(APP) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "text/plain" }); s.end(fs.readFileSync(f));
});
const day = n => { const d = new Date(Date.now() + n * 86400000); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const wk = [];
for (let d = 0; d < 7; d++) wk.push([["09:00–11:00", "Deep work", "", "--c1", 540, 660, 1], ["13:00–14:00", "Lecture", "Room 2", "--c2", 780, 840, 0]]);
const BOARD = {
  updated: day(0), headline: "x", apex: "", domains: [{ id: "research", n: "Research", c: "--research" }, { id: "teaching", n: "Teaching", c: "--teaching" }],
  goals: [{ id: "papers", n: "Ten papers submitted", c: "--research", now: 6, target: 10, counts: "Submitted", by: day(40) }],
  threads: [
    { id: "p1", n: "Paper one", dom: "research", st: ["Drafting", "Submitted", "Accepted"], at: 0, c: "--research", goal: "papers", next: "Write results" },
    { id: "old", n: "An old idea with a passed date", dom: "research", st: ["Idea", "Done"], at: 0, c: "--research" },
    { id: "wait", n: "Data from a colleague", dom: "research", st: ["Asked", "Received"], at: 0, c: "--research", who: "Dr Someone", since: day(-20) },
    { id: "course", n: "A course file", dom: "teaching", st: ["Draft", "Done"], at: 0, c: "--teaching" }
  ],
  events: [], open: [{ id: "q-one", q: "Small project: what happens next?", why: "Nothing moved for weeks.", opts: [{ a: "Give it a day" }, { a: "Drop it" }] }],
  week: wk
};
/* a window's last-seen stamp the way the PC writes it: local time, to the minute */
/* A window heard from a few minutes ago is heard from today: just after midnight the stamp stops at midnight, not yesterday. */
function lastSeen(msAgo, now = Date.now()){ const m = new Date(now); m.setHours(0, 0, 0, 0); const d = new Date(msAgo <= 12 * 3600000 ? Math.max(now - msAgo, m.getTime()) : now - msAgo), p = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes()); }
const PORT = {
  at: new Date().toISOString(), richard: { at: new Date().toISOString(), kind: "evening", lines: ["Moved today: Paper one 50% to 58%", "Due soon: Paper one"] },
  projects: [{ id: "aaaa1111", name: "Paper one", thread: "p1", type: "paper", health: "red", why: ["EXCEPTION: late"], phase: "1. Analysis", progress: 58,
    next: "Draft the results", p85: day(8), due: day(2), window: { state: "working" },
    rec: { status: "active", passed: 7, total: 12, dates: { started: day(-9), due: day(2), due_confirmed: true, p50: day(3), p85: day(8) },
      phases: [{ title: "0. Design", status: "passed", gate: true, gate_passed: day(-7), done: 4, total: 4 }, { title: "1. Analysis", status: "active", gate: true, done: 3, total: 8 }],
      trend: [0, 5, 10, 20, 30, 35, 40, 45, 50, 55, 58, 58, 58, 58], risk_count: 2, next3: [{ title: "Draft the results", owner: "assistant" }],
      top_risks: [{ score: 12, title: "a risk" }], tasks: [{ id: "read", title: "Final read of the full draft", blocks: 2, critical: true }],
      decisions: [], doc_status: "# Status", doc_plan: "## Plan" } },
  /* automatic stages: invented projects, journals and numbers */
  { id: "bbbb2222", name: "Paper A", type: "paper", health: "green", why: [], phase: "2. Review", progress: 100, next: "Wait", p85: day(-5),
    stage: { key: "submitted", label: "Submitted", date: day(-3), journal: "Journal X", ms: "JX-2026-0001", due: null, confirmed: true, pending: false },
    window: { state: "idle", name: "Paper A", last_seen: lastSeen(3 * 60000) },
    rec: { status: "active", passed: 9, total: 9, dates: { started: day(-60), due: day(-10), p50: day(-8), p85: day(-5) }, phases: [],
      done_recent: [{ date: day(-3), title: "Submission to Journal X" }], next_step: { title: "Journal decision", owner: "journal", date: day(20) },
      waits_on: [{ kind: "journal", since: day(-3), until: day(20) }], tasks: [] } },
  { id: "cccc3333", name: "Paper B", type: "paper", health: "amber", why: [], phase: "1. Data", progress: 30, next: "Collect", p85: day(320),
    stage: { key: "in_work", label: "In work", date: day(-12), journal: null, ms: null, due: null, confirmed: false, pending: true },
    window: { state: "working", name: "Paper B", last_seen: lastSeen(600000) },
    rec: { status: "active", passed: 3, total: 10, dates: { started: day(-30), due: day(200), p50: day(300), p85: day(320) }, phases: [],
      done_recent: [], next_step: { title: "Collect the data", owner: "author", date: null }, waits_on: [], tasks: [] } },
  { id: "dddd4444", name: "Paper C", type: "paper", health: "green", why: [], phase: "3. Revision", progress: 80, next: "Reply", p85: day(10),
    stage: { key: "revision", label: "Revision", date: day(-6), journal: null, ms: null, due: day(14), confirmed: true, pending: false },
    window: { state: "off", name: "Paper C", last_seen: null },
    rec: { status: "active", passed: 8, total: 10, dates: { started: day(-90), due: day(14), p50: day(8), p85: day(10), forecast_hidden: false }, phases: [],
      done_recent: [], next_step: null, waits_on: [{ kind: "co-author", since: day(-2), until: null }], tasks: [] } },
  { id: "eeee5555", name: "Paper D", type: "paper", health: "green", why: [], phase: "1. Draft", progress: 40, next: "Draft", p85: day(5),
    stage: { key: "in_work", label: "In work", date: day(-1), journal: null, ms: null, due: null, confirmed: true, pending: false },
    window: { state: "idle", name: "Paper D", last_seen: lastSeen(30 * 3600000) },
    rec: { status: "active", passed: 4, total: 10, dates: { started: day(-20), due: day(9), p50: day(4), p85: day(5), forecast_hidden: true }, phases: [], tasks: [] } },
  { id: "ffff6666", name: "Bank E", type: "teaching", health: "green", why: [], phase: "2. Hand-in", progress: 100, next: "Wait", p85: null,
    stage: { key: "submitted", label: "Submitted", date: day(-6), journal: null, ms: null, due: null, confirmed: true, pending: false },
    window: { state: "off", name: "Bank E", last_seen: null },
    rec: { status: "active", passed: 5, total: 5, dates: { started: day(-30), due: null, p50: null, p85: null, forecast_hidden: true }, phases: [], tasks: [], waits_on: [{ kind: "journal", since: day(-6), until: null }] } }],
  dormant: [{ name: "Some idea", status: "dormant" }, { name: "Paper Q", status: "active", thread: null, stage: { key: "submitted", label: "Submitted", date: day(-1), journal: "Journal B" } }], signoffs: []
};
const BRIEF = { at: new Date().toISOString(),
  needs: [{ q: "ask-1", kind: "ask", project: "Paper one", pid: "aaaa1111", text: "Which interval for the figure?", options: ["keep", "switch"], rec: "keep", detail: { why: "Reviewers asked" } },
          { q: "ask-2", kind: "ask", project: "Paper one", pid: "aaaa1111", text: "Which journal next?", options: ["Journal A", "Journal B"], detail: { why: "The first one said no" } },
    { q: "so-title", kind: "signoff", project: "Paper one", pid: "aaaa1111", text: "Which title do we use for the paper?",
      options: ["A: A long first title that names the design, the population and the main result in full words", "B: A second title that is just as long and wraps over more than one line on a phone screen, with the reason it is better", "C: Third title, shorter", "Reject"],
      rec: "B", detail: { why: "B names the outcome the editors asked for.", what: ["Evidence line one"], undo: "Titles can change until submission", raised: new Date().toISOString() } },
    { q: "ask-4", kind: "ask", project: "Paper C", pid: "dddd4444", text: "Reply to the reviewers in one file?", options: ["Yes", "No"], rec: "Yes", detail: { why: "Format" } },
    { q: "stage-cccc3333-0a1b2c3d", kind: "ask", project: "Paper B", pid: "cccc3333", text: "Is Paper B now at stage Submitted?", options: ["Yes", "No"], rec: "Yes",
      stage: { key: "submitted", label: "Submitted" }, detail: { why: "A log line suggests it", raised: new Date().toISOString() } }],
  tiles: [{ id: "aaaa1111", name: "Paper one", pct: 60, flag: "red", state: "working", next: "Running", you: [] }] };
const b64 = t => Buffer.from(t, "utf8").toString("base64");
let files, puts, posts, clash = 0;
function reset() {
  const lifeAt = new Date().toISOString();
  files = { "data/life.jsonl": JSON.stringify({ op: "set", id: "walk", n: "Morning walk", area: "health", kind: "routine", days: [0,1,2,3,4,5,6], start: "07:00", end: "07:30", at: lifeAt }) + "\n" +
      JSON.stringify({ op: "set", id: "read", n: "Evening reading", area: "health", kind: "routine", days: [1,3], start: "21:00", at: lifeAt }) + "\n",
    "data/game.jsonl": JSON.stringify({ op: "rank", year: 1, area: "health", r: 0, at: lifeAt, via: "phone" }) + "\n",
    "data/board.json": JSON.stringify(BOARD), "desktop/portfolio.json": JSON.stringify(PORT), "desktop/brief.json": JSON.stringify(BRIEF),
            "data/dates.jsonl": JSON.stringify({ thread: "old", do: day(-10), at: "x" }) + "\n",
            "data/todos.jsonl": JSON.stringify({ id: "td-stale", text: "Renew the old licence", due: day(-30), at: "x" }) + "\n" };
  puts = []; posts = [];
}
let fails = 0;
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const wideOf = pg => pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth > 0);

// A page with a stand-in for the GitHub API that reads and writes `files`.
async function openWith(ctx, noHandler) {
    const page = await ctx.newPage();
    /* a promotion moment covers the page until it is tapped, as it should: every test taps it away */
    page.moments = 0;
    if (!noHandler) await page.addLocatorHandler(page.locator("#gov"), async () => { page.moments++; await page.locator("#gov").click(); });
    await page.route("https://api.github.com/**", route => {
      const req = route.request(), p = new URL(req.url()).pathname.replace(/^\/repos\/[^/]+\/[^/]+/, "");
      const json = (code, o) => route.fulfill({ status: code, contentType: "application/json", body: JSON.stringify(o) });
      if (p === "/issues" && req.method() === "POST") { posts.push(JSON.parse(req.postData())); return json(201, { number: 1 }); }
      if (!p.startsWith("/contents/")) return json(200, []);
      const fp = decodeURIComponent(p.slice(10));
      if (req.method() === "GET") return files[fp] != null ? json(200, { sha: "s1", size: files[fp].length, content: b64(files[fp]), encoding: "base64" }) : json(404, { message: "Not Found" });
      const body = JSON.parse(req.postData()), text = Buffer.from(body.content, "base64").toString("utf8");
      if (clash > 0) { clash--; return json(409, { message: "is at x but expected y" }); }
      puts.push({ path: fp, text, b64: body.content }); files[fp] = text; return json(200, { content: { sha: "s2" } });
    });
    /* on the context, not the page: once the service worker controls the page its requests go past a page route to the real network,
       and a reload then waits on the fonts' servers (measured: 2.3 s against 0.3 s with those servers unreachable; on a slow network, up to the 30 s limit) */
    await ctx.route(/fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
    await page.addInitScript(() => { if (!sessionStorage.getItem("set")) { localStorage.clear(); localStorage.setItem("planner.token", JSON.stringify("t")); localStorage.setItem("planner.repo", "me/p"); sessionStorage.setItem("set", "1"); } });
    return page;
}

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  { const at = (h, m) => new Date(2026, 11, 23, h, m, 0).getTime(), same = s => s.slice(0, 10) === "2026-12-23";
    ok(same(lastSeen(3 * 60000, at(0, 1))) && same(lastSeen(10 * 60000, at(0, 4))) && !same(lastSeen(30 * 3600000, at(0, 1))) && lastSeen(3 * 60000, at(12, 0)) === "2026-12-23T11:57", "lastSeen at a fixed clock: just after midnight a few minutes ago is still today, and 30 hours ago is not"); }
  const base = "http://127.0.0.1:" + server.address().port + "/planner.html";
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  for (const vp of [{ name: "phone", width: 390, height: 844 }, { name: "pc", width: 1366, height: 900 }]) {
    reset();
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, locale: "en-GB", colorScheme: "dark" });
    const page = await openWith(ctx), errors = [];
    page.on("pageerror", e => errors.push(String(e)));
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const broken = () => page.evaluate(() => /could not be drawn/.test(document.body.innerText));
    const shot = n => process.env.SHOTS ? page.screenshot({ path: path.join(process.env.SHOTS, vp.name + "-" + n + ".png"), fullPage: true }) : null;
    const wrote = (file, re) => puts.some(x => x.path === file && re.test(x.text));
    const settle = () => page.waitForTimeout(500);

    // Old addresses and installed icons must land on the one app, and must never draw a screen of their own.
    for (const old of ["index.html", "desktop.html", "brief.html", "projects.html"]) {
      const src = fs.readFileSync(path.join(__dirname, "..", old), "utf8");
      ok(src.length < 800 && !/<script src=/.test(src) && /<body[^>]*><\/body>/.test(src), vp.name + ": " + old + " holds no screen of its own");
      await page.goto(base.replace("planner.html", old)); await page.waitForSelector(".now, #main"); await settle();
      ok(/\/planner\.html/.test(page.url()), vp.name + ": " + old + " opens the app");
    }
    await page.goto(base.replace("planner.html", "index.html#now")); await page.waitForSelector(".now"); await settle();
    ok(/#now$/.test(page.url()), vp.name + ": a notification's link keeps its place through the old address");
    await page.goto(base + "#today"); await page.waitForSelector(".now"); await settle();
    ok(!(await broken()) && (await wide()) <= 0, vp.name + ": Today draws, no sideways scroll");
    ok(/Richard/.test(await page.textContent("main")), vp.name + ": Today shows Richard's brief");
    await shot("today");
    for (const r of ["projects", "week", "you", "more"]) {
      await page.goto(base + "#" + r); await settle();
      ok(!(await broken()) && (await wide()) <= 0, vp.name + ": " + r + " draws, no sideways scroll");
      await shot(r);
    }
    // Theme: follows the phone by default, can be set to Bright or Dark, and the choice survives a reload.
    {
      const th = () => page.evaluate(() => document.documentElement.dataset.theme);
      ok(await th() === "dark", vp.name + ": dark scheme gives the dark theme");
      await page.emulateMedia({ colorScheme: "light" }); await settle();
      ok(await th() === "light", vp.name + ": light scheme gives the bright theme at once");
      await page.goto(base + "#more"); await page.waitForSelector("[data-look]"); await settle();
      ok(await page.getAttribute('[data-look="auto"]', "aria-pressed") === "true", vp.name + ": More shows Follow device as chosen");
      await page.click('[data-look="dark"]'); await settle();
      ok(await th() === "dark" && await page.getAttribute('[data-look="dark"]', "aria-pressed") === "true", vp.name + ": choosing Dark under a light scheme gives dark");
      await page.reload(); await page.waitForSelector("[data-look]");
      ok(await th() === "dark", vp.name + ": the Dark choice survives a reload");
      await page.click('[data-look="auto"]'); await settle();
      ok(await th() === "light", vp.name + ": Follow device returns to the light scheme");
      await page.click('[data-look="light"]'); await page.emulateMedia({ colorScheme: "dark" }); await settle();
      ok(await th() === "light", vp.name + ": Bright holds under a dark scheme");
      await page.click('[data-look="auto"]'); await settle();
      ok(await th() === "dark", vp.name + ": Follow device returns to the dark scheme");
    }
    // The header control: on every screen, four choices, 44 px tall on the phone, in step with the Look box in More.
    {
      const th = () => page.evaluate(() => document.documentElement.dataset.theme);
      await page.emulateMedia({ colorScheme: "dark" });
      for (const r of ["today", "projects", "week", "you", "more"]) {
        await page.goto(base + "#" + r); await settle();
        ok(await page.isVisible("#theme"), vp.name + ": the theme control shows on " + r);
      }
      ok((await page.$$eval("#theme option", o => o.map(e => e.value))).join() === "auto,light,mid,dark" && await page.getAttribute("#theme", "aria-label") === "Theme", vp.name + ": the control offers Follow device, Bright, Parchment, Dark");
      if (vp.name === "phone") ok((await page.$eval("#theme", e => e.getBoundingClientRect().height)) >= 44, vp.name + ": the control is at least 44 px tall");
      await page.selectOption("#theme", "mid"); await settle();
      ok(await th() === "mid" && await page.evaluate(() => document.querySelector("meta[name=theme-color]").content) === "#d9c794", vp.name + ": choosing Parchment sets the mid theme and its colour");
      await page.reload(); await page.waitForSelector("#theme"); await settle();
      ok(await th() === "mid" && await page.inputValue("#theme") === "mid", vp.name + ": the Parchment choice survives a reload");
      await page.goto(base + "#more"); await page.waitForSelector("[data-look]"); await settle();
      ok(await page.getAttribute('[data-look="mid"]', "aria-pressed") === "true", vp.name + ": the Look box shows Parchment after the header choice");
      await page.click('[data-look="light"]'); await settle();
      ok(await th() === "light" && await page.inputValue("#theme") === "light", vp.name + ": a Look button updates the header control");
      await page.selectOption("#theme", "auto"); await settle();
      ok(await th() === "dark" && await page.getAttribute('[data-look="auto"]', "aria-pressed") === "true", vp.name + ": Follow device from the header follows a dark phone");
      await page.emulateMedia({ colorScheme: "light" }); await settle();
      ok(await th() === "light", vp.name + ": Follow device follows a light phone");
      await page.emulateMedia({ colorScheme: "dark" }); await settle();
    }
    // Today: sessions at work, and everything waiting on others.
    {
      await page.goto(base + "#today"); await page.waitForSelector(".now"); await settle();
      const box = h => page.evaluate(h => { const b = [...document.querySelectorAll(".box")].find(e => e.querySelector("h3") && e.querySelector("h3").textContent.startsWith(h)); return b ? b.textContent : ""; }, h);
      const wt = await box("Working today"), wg = await box("Waiting");
      ok(/Working today · 3/.test(wt) && /Paper one/.test(wt) && /Paper A/.test(wt) && /Paper B/.test(wt) && !/Paper C|Paper D|Bank E/.test(wt), vp.name + ": Working today lists the busy windows and the idle ones heard today, not an idle one from yesterday");
      ok(await page.$('main a[href="#p/bbbb2222"] .light.idle') !== null && /Idle · \d+m ago/.test(wt) && /Submitted/.test(wt) && /Running/.test(wt), vp.name + ": an idle row says Idle with its time, a busy one Working");
      ok(/Waiting · 4/.test(wg) && /Paper A/.test(wg) && /Journal X/.test(wg) && /Paper C/.test(wg) && /Revision/.test(wg), vp.name + ": Waiting lists the papers at journals");
      ok(/Co-author/.test(wg) && /Dr Someone/.test(wg) && !/Bank E/.test(wg) && !/Waiting on others/.test(await page.textContent("main")), vp.name + ": Waiting adds other waits and board threads, not the teaching bank");
      ok(await page.$('main a[href="#t/wait"]') !== null, vp.name + ": a board thread still links to its page");
      ok((await wg.match(/Paper A/g)).length === 1, vp.name + ": a journal wait is not repeated");
      ok(!(await broken()) && (await wide()) <= 0, vp.name + ": Today with the new boxes draws, no sideways scroll");
    }
    await page.goto(base + "#projects"); await settle();
    ok(await page.$('.card[href="#p/aaaa1111"]') !== null, vp.name + ": the PC project and its Planner path are one card");
    ok((await page.$$('.card[href="#t/p1"]')).length === 0, vp.name + ": no second card for the same project");
    await page.click('[data-pf="all"]'); await settle();
    ok(await page.$('.card[href="#t/course"]') !== null, vp.name + ": paths without a PC plan are listed");
    await page.goto(base + "#p/aaaa1111"); await settle();
    ok(!(await broken()) && (await wide()) <= 0 && (await page.$(".sched svg")) !== null, vp.name + ": project page with schedule and Planner path");
    await shot("project");
    /* automatic stages */
    await page.goto(base + "#projects"); await settle();
    const pj = await page.textContent("main");
    ok(/Running now/.test(pj) && (await page.$$(".srun")).length === 2, vp.name + ": Running now strip lists the busy windows only");
    ok(await page.$('.srun[href="#p/cccc3333"] .light.working') !== null && await page.$('.srun[href="#p/bbbb2222"]') === null && await page.$('.srun[href="#p/eeee5555"]') === null, vp.name + ": strip shows the state dot, no idle window in it");
    ok(await page.$('.srun[href="#p/dddd4444"]') === null, vp.name + ": a shut window is not in the strip");
    ok(/In work/.test(await page.textContent('.card[href="#p/eeee5555"] .hw')) && !/In work/.test(await page.textContent('.card[href="#p/eeee5555"] .stg')) && /\d/.test(await page.textContent('.card[href="#p/eeee5555"] .stg')), vp.name + ": the card's top-right word is the stage, its stage line keeps only the date");
    ok(/last seen/.test(await page.textContent('.srun[href="#p/cccc3333"]')) === false && /\d+m ago/.test(await page.textContent('.srun[href="#p/cccc3333"]')), vp.name + ": strip chips are compact");
    const order = await page.$$eval(".srun", els => els.map(e => e.getAttribute("href")));
    ok(order.length === 2 && order[0] === "#p/cccc3333", vp.name + ": the strip holds working windows only, newest first");
    if (vp.name === "phone") ok(await page.$eval(".srow", e => e.scrollWidth <= e.clientWidth || getComputedStyle(e).overflowX === "auto"), vp.name + ": strip is one scrolling row");
    ok(/to confirm/.test(await page.textContent('.card[href="#p/cccc3333"]')) && !/to confirm/.test(await page.textContent('.card[href="#p/eeee5555"]')), vp.name + ": only a pending stage carries the marker");
    const wjText = await page.textContent(".wj");
    ok(/Waiting on journals · 3/.test(wjText) && /Paper A/.test(wjText) && /Journal X/.test(wjText) && /JX-2026-0001/.test(wjText) && /Paper C/.test(wjText) && /Revision/.test(wjText), vp.name + ": Waiting on journals groups submitted, review and revision rows");
    ok(/Paper Q/.test(wjText) && /Journal B/.test(wjText), vp.name + ": a registry-only submitted paper is listed under Waiting on journals");
    ok(!/Paper Q/.test(await page.textContent(".fold")) && /Some idea/.test(await page.textContent(".fold")), vp.name + ": and it leaves the Dormant fold");
    ok(!/Bank E/.test(wjText), vp.name + ": a submitted non-paper with no journal stays out of Waiting on journals");
    ok(!/Journal X · JX-2026-0001.*null|null/.test(wjText) && /due /.test(wjText), vp.name + ": missing journal and ms are left out, the revision date is shown");
    ok(/Needs you/.test(await page.textContent('.wj a[href="#p/dddd4444"]')) && /Needs you/.test(await page.textContent('.grid .card[href="#p/dddd4444"] .hw')), vp.name + ": a journal-waiting row that needs you stays in the grid and says so");
    ok(await page.$('.grid .card[href="#p/bbbb2222"]') === null && await page.$('.grid .card[href="#p/aaaa1111"]') !== null, vp.name + ": grouped rows leave the grid, the rest stays");
    ok(!/likely/.test(await page.textContent('.card[href="#p/cccc3333"]')), vp.name + ": a forecast more than 183 days out is hidden (flag absent)");
    ok(!/likely/.test(await page.textContent('.card[href="#p/eeee5555"]')), vp.name + ": forecast_hidden true hides the date");
    ok(/likely/.test(await page.textContent('.card[href="#p/aaaa1111"]')), vp.name + ": a near forecast is still shown");
    await page.goto(base + "#p/bbbb2222"); await settle();
    let pg = await page.textContent("main");
    ok(/Window/.test(pg) && !/<h3>Running now/.test(await page.innerHTML("main")) && /Done recently/.test(pg) && /Submission to Journal X/.test(pg) && /Journal decision/.test(pg) && /The journal/.test(pg) && /Waits on/.test(pg) && /A journal/.test(pg) && /since /.test(pg) && /until /.test(pg), vp.name + ": project page shows the four blocks");
    ok(!(await broken()) && (await wide()) <= 0, vp.name + ": stage project page draws, no sideways scroll");
    await shot("project-stage");
    await page.goto(base + "#p/cccc3333"); await settle();
    pg = await page.textContent("main");
    ok(/Nothing passed in the last 7 days/.test(pg) && /Collect the data/.test(pg) && /You/.test(pg), vp.name + ": empty done list and a next step without a date");
    await page.goto(base + "#p/dddd4444"); await settle();
    pg = await page.textContent("main");
    ok(/No window open/.test(pg) && /A co-author/.test(pg) && !/>Next</.test(await page.innerHTML("main")), vp.name + ": shut window, co-author wait, no next-step block when null");
    await page.goto(base + "#p/aaaa1111"); await settle();
    pg = await page.innerHTML("main");
    ok(!/Done recently|Waits on|<h3>Running now/.test(pg), vp.name + ": older data without the new fields draws as before");
    await page.goto(base + "#t/wait"); await settle();
    ok(/Waiting on Dr Someone/.test(await page.textContent("main")), vp.name + ": path page shows who it waits on");

    await page.goto(base + "#you"); await settle();
    ok(await page.$('.drow[data-d="stage-cccc3333-0a1b2c3d"]') !== null, vp.name + ": a stage card shows in For you");
    await page.click('.drow[data-d="stage-cccc3333-0a1b2c3d"]');
    ok(/Is Paper B now at stage Submitted\?/.test(await page.textContent(".sheet.on")) && (await page.$$('.sheet.on .opts button[data-a]')).length === 2, vp.name + ": the stage card offers Yes and No");
    await page.click('.sheet.on .opts button[data-a="Yes"]'); await page.waitForTimeout(800);
    ok(wrote("data/answers.jsonl", /"q":"stage-cccc3333-0a1b2c3d","a":"Yes"/), vp.name + ": a stage answer goes to answers.jsonl");
    ok(await page.locator('.drow[data-d="stage-cccc3333-0a1b2c3d"]').count() === 0, vp.name + ": the answered stage card is gone");
    await page.click('.drow[data-d="ask-1"]'); await page.click('.sheet.on .opts button[data-a="keep"]'); await page.waitForTimeout(800);
    ok(wrote("data/answers.jsonl", /"q":"ask-1","a":"keep"/), vp.name + ": an answer goes to answers.jsonl");
    ok(await page.locator('.drow[data-d="date-old"]').isHidden(), vp.name + ": past dates are folded away under Not for today");
    ok(await page.locator('.drow[data-d="td-stale"]').isHidden() && !/Your to-dos/.test(await page.textContent("main")), vp.name + ": a to-do more than 14 days past its date is folded away, not listed as a to-do");
    await page.click('.fold[data-fold] > b');
    ok(/Past dates to clean up · 2/.test(await page.textContent("main")) && await page.locator('.drow[data-d="td-stale"]').isVisible(), vp.name + ": the old to-do sits with the past dates to clean up");
    await page.click('.drow[data-d="date-old"]'); await page.click('.sheet.on .opts button[data-a="In 4 weeks"]'); await page.waitForTimeout(800);
    ok(wrote("data/dates.jsonl", /"thread":"old","do":"\d{4}-\d\d-\d\d"/), vp.name + ": a past date is re-dated in dates.jsonl");
    await page.goto(base + "#week"); await settle();
    await page.click('.wd.show [data-blk], .wd.today [data-blk]'); await page.click('.sheet.on [data-pick="course"]'); await page.waitForTimeout(800);
    ok(wrote("data/plan.jsonl", /"thread":"course"/), vp.name + ": a project goes on a block in plan.jsonl");
    // The decision card shows the question, each option's full text on its own button, one why line; the rest is behind Details.
    await page.goto(base + "#you"); await settle();
    await page.click('.drow[data-d="so-title"]');
    const optTxt = await page.$$eval(".sheet.on .opts button[data-a]", bs => bs.map(b => ({ a: b.dataset.a, t: b.textContent, w: Math.round(b.getBoundingClientRect().width), top: Math.round(b.getBoundingClientRect().top) })));
    ok(optTxt.length === 4 && optTxt[0].a.indexOf("B: A second title that is just as long and wraps over more than one line on a phone screen, with the reason it is better") === 0 && optTxt[0].t.indexOf("A second title that is just as long and wraps over more than one line on a phone screen, with the reason it is better") >= 0 && optTxt[3].a === "Reject" && /None of these/.test(optTxt[3].t) && optTxt.every((o, i) => i === 0 || o.top > optTxt[i - 1].top), vp.name + ": each option's full text is its own button, one per line; the recommended one comes first and Reject last as None of these (the value stays Reject)");
    ok(new Set(optTxt.map(o => o.w)).size === 1, vp.name + ": the option buttons are full width");
    ok(await page.locator('.sheet.on .opts button.rec').count() === 1 && /^B:/.test(await page.getAttribute('.sheet.on .opts button.rec', "data-a")), vp.name + ": the recommended option is marked when rec is a bare label");
    ok(/Which title do we use for the paper\?/.test(await page.textContent(".sheet.on .sh-t")) && await page.locator(".sheet.on .why").isVisible() && /B names the outcome/.test(await page.textContent(".sheet.on .why")), vp.name + ": the question and the why line are visible");
    ok(await page.evaluate(() => { const d = document.querySelector(".sheet.on details.more"); return !!d && !d.open && /Details/.test(d.querySelector("summary").textContent); }) && await page.locator(".sheet.on details.more dl.kv").isHidden(), vp.name + ": Details is collapsed by default");
    ok(await page.evaluate(() => { const s = document.querySelector(".sheet.on"); return s.scrollWidth <= s.clientWidth + 1 && [...s.querySelectorAll(".opts button")].every(b => b.getBoundingClientRect().right <= innerWidth); }) && (await wide()) <= 0, vp.name + ": the card fits the " + vp.name + " width with no sideways scroll");
    await page.click('.sheet.on .opts button[data-a^="B:"]'); await page.waitForTimeout(800);
    ok(wrote("data/answers.jsonl", /"q":"so-title","a":"B: A second title that is just as long and wraps over more than one line on a phone screen, with the reason it is better"/), vp.name + ": tapping B writes the full option text into answers.jsonl");
    // A decision card takes his own words as well as a button: same stream, with the card id, the project and the text.
    await page.goto(base + "#you"); await settle();
    const sentN = async () => +((/Sent · (\d+)/.exec(await page.textContent("main")) || [])[1] || 0);
    const sent0 = await sentN();
    ok(sent0 >= 1, vp.name + ": the button answer already given is listed under Sent");
    await page.click('.drow[data-d="ask-2"]');
    ok(await page.locator("#ownText").isVisible() && await page.locator('[data-own="ask-2"]').isVisible(), vp.name + ": the card has an 'Other / my own answer' box and a Send button");
    ok(/Other \/ my own answer/.test(await page.textContent(".sheet.on")) && await page.locator('.sheet.on .opts button[data-a="Journal A"]').isVisible(), vp.name + ": the option buttons are still there");
    let n0 = puts.length; await page.click('[data-own="ask-2"]'); await settle();
    ok(puts.length === n0, vp.name + ": Send with an empty box writes nothing");
    await page.fill("#ownText", "Use the second journal, and say why in the cover letter"); await shot("card-typed");
    const boxIn = await page.evaluate(() => { const r = document.getElementById("ownText").getBoundingClientRect(), b = document.querySelector("[data-own]").getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && b.right <= innerWidth && r.width > 150; });
    ok(boxIn && (await wide()) <= 0, vp.name + ": the box and Send fit the " + vp.name + " width with no sideways scroll");
    await page.click('[data-own="ask-2"]'); await page.waitForTimeout(800);
    ok(wrote("data/answers.jsonl", /"q":"ask-2"[^\n]*"a":"Use the second journal, and say why in the cover letter"[^\n]*"project":"Paper one"[^\n]*"custom":true/), vp.name + ": a typed answer is one line in answers.jsonl with the card id, the project and the text");
    const sl = await page.textContent('.sheet.on .sentline');
    ok(/^Sent: Use the second journal/.test(sl) && /\d\d:\d\d/.test(sl), vp.name + ": the card shows 'Sent: ...' with the time (" + sl.trim().slice(-22) + ")");
    ok((await page.inputValue("#ownText")) === "", vp.name + ": the box is cleared and ready for a correction");
    await shot("card-sent");
    await page.click(".sheet.on .sh-x"); await settle();
    ok((await sentN()) === sent0 + 1 && /Sent: Use the second journal/.test(await page.textContent("main")), vp.name + ": the Sent list shows the typed answer");
    ok(await page.locator('.drow[data-d="ask-2"]').count() === 0, vp.name + ": the answered card no longer counts as waiting");
    await page.click('.drow[data-s="ask-2"]'); await page.fill("#ownText", "Correction: Journal B"); await page.click('[data-own="ask-2"]'); await page.waitForTimeout(800);
    ok(puts.filter(x => x.path === "data/answers.jsonl").pop().text.split("\n").filter(l => /"q":"ask-2"/.test(l)).length === 2 &&
       /Sent: Correction: Journal B/.test(await page.textContent('.sheet.on .sentline')), vp.name + ": a card can be answered again from the Sent list");
    await page.click(".sheet.on .sh-x");
    await page.click('.fold[data-fold] > b'); await page.click('.drow[data-d="q-one"]'); await page.fill("#ownText", "Give it a day, but not before Thursday"); await page.click('[data-own="q-one"]'); await page.waitForTimeout(800);
    ok(wrote("data/answers.jsonl", /"q":"q-one"[^\n]*"custom":true/) && posts.some(p => /^Answer: Small project/.test(p.title) && /Give it a day, but not before Thursday/.test(p.body)), vp.name + ": a typed answer to a board question also opens its Answer issue");
    await page.click(".sheet.on .sh-x");
    await page.click("#fab"); await page.fill("#aText", "Buy printer ink"); await page.click('[data-addgo="todo"]'); await page.waitForTimeout(800);
    ok(wrote("data/todos.jsonl", /Buy printer ink/), vp.name + ": a to-do goes to todos.jsonl");
    // The flight: a project is a road of steps to the star, and today's own moves are one too.
    {
      const hash = () => page.evaluate(() => location.hash), txt = s => page.textContent(s), fly = () => page.evaluate(() => [FLY.done, FLY.steps.length, FLY.to].join()), was = files["data/answers.jsonl"] || "";
      await page.goto(base + "#star"); await page.waitForTimeout(900);
      ok(await page.locator("#sThread, .s-thread").count() === 0, vp.name + ": no line runs from a crystal to the cards");
      const sum = await txt(".s-moves"); ok(/\d+ done · \d+ ahead/.test(sum), vp.name + ": the star says how many moves are done and ahead (" + sum + ")");
      await page.click(".s-moves"); await page.waitForTimeout(1200);
      ok(await hash() === "#star/next" && !(await broken()) && (await wide()) <= 0 && await page.locator(".f-card.on .f-go").isVisible(), vp.name + ": Your moves opens the road with the next job and its button");
      ok(await page.locator(".f-card.on").evaluate(e => { const b = e.getBoundingClientRect(), p = document.querySelector("#sPanel").getBoundingClientRect(); return b.left >= 0 && b.top > 90 && (b.bottom <= p.top + 1 || b.right <= p.left + 1); }), vp.name + ": the job in hand is clear of the cards and the bar");
      await page.evaluate(() => { const r = PORT.projects.find(z => z.id === "cccc3333").rec; r.doc_plan = "## 0. Data (active)\n- [x] Get the approval (author)\n- [ ] Read ten cases <img src=x onerror=boom()> (author)\n- [~] Clean the tables (assistant)\n## 1. Write (planned)\n- [ ] Send it (external:lab)"; r.tasks = [{ id: "ten", title: "Read ten cases <img src=x onerror=boom()>", blocks: 2, status: "planned" }]; plDraw(); location.hash = "#star/work/Papers/cccc3333"; });
      await page.waitForTimeout(1300);
      ok(await fly() === "1,4,1" && await txt("#sGoal") === "25%" && await page.locator("#sFly img, #sPanel img").count() === 0, vp.name + ": a plan becomes four stops, one behind, and its text stays text (" + await fly() + ")");
      const s0 = await page.evaluate(() => SKY.to.s);
      await page.mouse.move(60, 200); await page.mouse.wheel(0, -200); await page.waitForTimeout(900);
      ok(await fly() === "1,4,2" && /Ask for it now/.test(await txt(".f-card.on")), vp.name + ": zooming in moves one step up the road, to a step of the assistant (" + await fly() + ")");
      await page.click(".f-card.on .f-go"); await page.waitForTimeout(700);
      ok(posts.some(p => /^Richard: Paper B/.test(p.title) && /Clean the tables/.test(p.body)) && await page.locator(".f-card.on .f-go").isDisabled(), vp.name + ": asking for a step sends one note to Richard and says so");
      await page.mouse.move(60, 200); await page.mouse.wheel(0, 200); await page.waitForTimeout(900); ok(await fly() === "1,4,1" && await hash() === "#star/work/Papers/cccc3333", vp.name + ": zooming out comes back down the road first");
      await page.dblclick(".f-card.on .f-go"); await page.waitForFunction(() => /Sent, the PC records it/.test((document.getElementById("sFly") || {}).textContent || ""), null, { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(400);
      const add = (files["data/answers.jsonl"] || "").slice(was.length).trim().split("\n").filter(l => /task-cccc3333/.test(l));
      ok(add.length === 1 && /"q":"task-cccc3333-ten","a":"Done"/.test(add[0]) && /Sent, the PC records it/.test(await txt("#sFly")), vp.name + ": Done on the road writes one answer line, also on a double tap (" + add.length + ")");
      /* Undo: a later line that reverses the earlier one; nothing is edited */
      const ansl = () => (files["data/answers.jsonl"] || "").split("\n").filter(l => /task-cccc3333/.test(l)).map(l => JSON.parse(l)), before = (files["data/answers.jsonl"] || "");
      ok(await page.locator(".f-card.on [data-flyundo]").count() === 1, vp.name + ": a step marked done and not yet recorded offers Undo");
      await page.click(".f-card.on [data-flyundo]"); await page.waitForFunction(() => !!document.querySelector(".f-card.on [data-flydone]"), null, { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(400);
      const al = ansl();
      ok(al.length === 2 && al[0].a === "Done" && al[1].a === "Undo" && al[1].q === al[0].q && (files["data/answers.jsonl"] || "").startsWith(before), vp.name + ": Undo adds one later line that reverses the first, and the file only grows (" + al.map(z => z.a) + ")");
      ok(await page.locator(".f-card.on [data-flydone]").count() === 1 && await page.locator(".f-card.on [data-flyundo]").count() === 0, vp.name + ": the step is open again and offers Done");
      await page.evaluate(() => { ANS = {}; put("brief.answered", ANS); return pullAnswers().then(() => { sSig = ""; plDraw(); }); }); await page.waitForTimeout(900);
      ok(await page.evaluate(() => !answers["task-cccc3333-ten"]) && await page.locator("#sFly [data-flydone='task-cccc3333-ten']").count() === 1 && await page.locator("#sFly [data-flyundo]").count() === 0, vp.name + ": read again from the file (Done, then Undo) the step is still open");
      { const rr = await page.evaluate(async () => { var q0 = queue, L = o => ({ kind: "answer", line: JSON.stringify(o) });
          queue = [L({ q: "task-zq-1", a: "Done", at: "x" })]; await pullAnswers(); var a = !!answers["task-zq-1"];
          queue = [L({ q: "task-zq-1", a: "Done", at: "x" }), L({ q: "task-zq-1", a: "Undo", at: "y" })]; await pullAnswers(); var b = !!answers["task-zq-1"];
          queue = [L({ q: "plain-zq", a: "Done", at: "x" }), L({ q: "plain-zq", a: "Undo", at: "y" })]; await pullAnswers(); var c = !!answers["plain-zq"];
          queue = q0; await pullAnswers(); return [a, b, c].join(); });
        ok(rr === "true,false,true", vp.name + ": an answer or Undo waiting to be sent is applied on reload (" + rr + "), and Undo is honoured only for a step of a project"); }
      await page.click(".f-card.on [data-flydone]"); await page.waitForFunction(() => /Sent, the PC records it/.test((document.getElementById("sFly") || {}).textContent || ""), null, { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(400);
      /* the road's cards take the keyboard: one stop for Tab, the arrow keys move along the road and the focus goes with them */
      ok(await page.locator("#sFly .f-card[tabindex='0']").count() === 1 && await page.locator("#sFly .f-card.on[tabindex='0']").count() === 1, vp.name + ": one card of the road is a stop of the Tab key, the current one");
      await page.focus(".f-card.on"); const ix0 = await page.evaluate(() => document.activeElement.getAttribute("data-fly"));
      ok(await page.evaluate(() => document.activeElement.classList.contains("f-card")), vp.name + ": a card of the road can take the focus");
      await page.keyboard.press("ArrowUp"); await page.waitForTimeout(500);
      const ix1 = await page.evaluate(() => document.activeElement.getAttribute("data-fly") + ":" + document.activeElement.classList.contains("on"));
      ok(ix1 === (+ix0 + 1) + ":true", vp.name + ": the arrow key moves along the road and the focus goes with it (" + ix0 + " to " + ix1 + ")");
      ok(/Done|Reached|Ask|Sent|Ahead|You|In work|Waiting|Helper|Assistant|Other/i.test(await page.evaluate(() => document.activeElement.getAttribute("aria-label") || "")), vp.name + ": a card is read out with its state and its words");
      await page.keyboard.press("ArrowDown"); await page.waitForTimeout(400);
      await page.evaluate(() => { const r = PORT.projects.find(z => z.id === "cccc3333").rec; r.doc_plan = r.doc_plan.replace("[ ] Read", "[x] Read"); plDraw(); }); await page.waitForTimeout(900);
      ok(await fly() === "2,4,2" && await page.evaluate(() => SKY.to.s) > s0, vp.name + ": when the step is recorded the road moves on and the star is nearer");
      await shot("star-flight");
      if (vp.width < 900) { await page.click(".s-grip"); await page.waitForTimeout(500); }
      await page.fill("#flyTell", "send the tables to the lab"); await page.press("#flyTell", "Enter"); await page.waitForTimeout(600);
      ok(posts.some(p => /^Richard: Paper B: send the tables to the lab/.test(p.title)), vp.name + ": a line typed beside a project reaches Richard with the project's name");
      if (vp.width < 900 && !(await page.evaluate(() => sSheet.open))) { await page.click(".s-grip"); await page.waitForTimeout(500); }
      await page.fill("#flyTell", "half a line"); await page.evaluate(() => { document.activeElement.blur(); sSig = ""; plDraw(); }); await page.waitForTimeout(300);
      ok(await page.inputValue("#flyTell") === "half a line", vp.name + ": a half-written line survives a redraw"); await page.fill("#flyTell", "");
      const un = await page.evaluate(() => {
        const st = r => flyStat(flySteps({ c: "#888888", x: { id: "z", name: "Z", p: { rec: r } } })), l = flySteps({ c: "#888888", x: { id: "z", name: "Z", p: { rec: { doc_plan: "## A\n- [ ] Same (author)\n- [ ] Same (author)", tasks: [{ id: "a", title: "Same" }, { id: "b", title: "Same" }] } } } });
        const aim = flySteps({ c: "#888888", it: { id: "q", kind: "aim", st: ["a", "b", "c", "d"], stage: 1 } });
        return [st({ phases: [{ title: "Long", total: 100, done: 60 }] }).pct, st({ phases: [{ title: "Longer", total: 400, done: 399 }] }).left, l.map(s => s.act).join() !== l.map(() => l[0].act).join(), aim.filter(s => s.act && !s.done).length, flyDays(7)[6] === flyStat(flyToday(plModel())).done].join(); });
      ok(un === "60,1,true,1,true", vp.name + ": long phases keep their share, twin steps stay two, one stage at a time, and the two counts of today agree (" + un + ")");
      await page.evaluate(() => { localStorage.removeItem("pl.asked"); const r = PORT.projects.find(z => z.id === "cccc3333").rec; delete r.doc_plan; r.tasks = []; plDraw(); });
    }
    // The star: every level opens, Back goes one level, and each life write lands in data/life.jsonl.
    {
      const hash = () => page.evaluate(() => location.hash), txt = s => page.textContent(s);
      /* wait for the address to reach a state (or leave one), not for a fixed time: a slow machine takes longer, never differently */
      const until = async (want, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms && (await hash()) !== want) await page.waitForTimeout(40); await page.waitForTimeout(250); };
      const leave = async (was, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms && (await hash()) === was) await page.waitForTimeout(40); await page.waitForTimeout(250); };
      await page.goto(base + "#today"); await page.goto(base); await page.evaluate(() => { location.hash = ""; }); await page.waitForSelector("#sStage"); await page.waitForTimeout(1100);
      ok(!(await broken()) && (await wide()) <= 0, vp.name + ": the app opens on the star, no sideways scroll");
      ok(await page.locator(".s-lab").count() === 8, vp.name + ": eight areas are named around the star");
      ok(/Morning walk/.test(await txt("#sPanel")), vp.name + ": today's routine shows in the panel");
      const full = await page.evaluate(() => { const r = document.querySelector("#sStage").getBoundingClientRect(); return [r.left, r.top, r.width - innerWidth, r.height - innerHeight, document.documentElement.scrollHeight - innerHeight].map(Math.round); });
      ok(full.slice(0, 4).every(n => n === 0) && await page.evaluate(() => getComputedStyle(document.body).overflow) === "hidden", vp.name + ": the star covers the whole screen (" + full + ")");
      ok(await page.evaluate(() => !!SKY.gl), vp.name + ": the 3D scene is drawing");
      const foc = () => page.evaluate(() => [sFoc.today, sFoc.i, ((Math.round(SKY.to.spin) % 360) + 360) % 360].join());
      if (vp.width < 900) {
        ok(await page.evaluate(() => { const c = document.querySelector(".s-tod").getBoundingClientRect(), n = document.querySelector("#nav").getBoundingClientRect(); return c.bottom <= n.top + 1 && c.top > innerHeight / 2; }), vp.name + ": the Today card floats over the star, above the bar");
        await page.evaluate(() => { const d = document.querySelector("#sDeck"), c = d.querySelectorAll(".s-ac")[2]; d.scrollLeft = c.offsetLeft - (d.clientWidth - c.offsetWidth) / 2; }); await page.waitForTimeout(500);
        ok(await foc() === "false,2,90", vp.name + ": the card in hand turns the star to its area (" + await foc() + ")");
        const c = await page.evaluate(() => [SKY.now.cx, SKY.now.cy]); await page.mouse.move(c[0] + 120, c[1]); await page.mouse.down(); for (let k = 1; k <= 9; k++) { await page.mouse.move(c[0] + 120 * Math.cos(k * Math.PI / 18), c[1] + 120 * Math.sin(k * Math.PI / 18)); await page.waitForTimeout(16); } await page.waitForTimeout(150); await page.mouse.up(); await page.waitForTimeout(1000);
        const at = await page.evaluate(() => { const d = document.querySelector("#sDeck"); return Math.round(d.scrollLeft / (d.querySelector(".s-tod").offsetWidth + 10)); });
        ok(await foc() === "false,0,180" && at === 1 + await page.evaluate(() => document.querySelectorAll(".s-gc").length) && await hash() === "", vp.name + ": turning the star by hand brings the card of the area at the bottom (" + [await foc(), at] + ")");
        await page.evaluate(() => { document.querySelector("#sDeck").scrollLeft = 0; }); await page.waitForTimeout(500);
        await page.dblclick(".s-more"); await page.waitForTimeout(700); ok(await hash() === "", vp.name + ": a double tap on All of today opens nothing else"); ok(await page.evaluate(() => document.querySelector("#sPanel").classList.contains("open")), vp.name + ": All of today opens the list over the star");
        await page.click(".s-grip"); await page.waitForTimeout(500); ok(!(await page.evaluate(() => document.querySelector("#sPanel").classList.contains("open"))), vp.name + ": the grip closes it again");
      } else { await page.hover('.g-row[data-fa="4"]'); ok(/^false,4/.test(await foc()), vp.name + ": looking at a card lifts its tile"); await page.mouse.move(5, 400); }
      await page.waitForTimeout(700); const tile = await page.evaluate(() => { const R = sRadii(), q = pol(0, 0, (R[0] + R[1]) / 2, -90); return skyAt(q[0], q[1], 8); });
      await page.mouse.click(tile[0], tile[1]); await page.waitForTimeout(1100);
      ok(await hash() === "#star/work" && /Papers/.test(await txt("#sFront")), vp.name + ": the Work tile opens Work with its kinds");
      await page.locator('#sFront .s-col').first().dispatchEvent("click"); await page.waitForTimeout(1000);
      ok(await hash() === "#star/work/Papers" && await page.locator("#sFront .s-col").count() > 3, vp.name + ": Papers opens one column per paper");
      await page.click('#sPanel .s-row:has-text("Paper one")'); await page.waitForTimeout(500);
      ok(/Next step/.test(await txt("#sPanel")) && await page.locator('#sPanel [data-stage="p1:1"]').count() === 1, vp.name + ": a paper shows its next step and its stages");
      if (vp.width < 900) {
        const was = Object.values(files).join("").length, at = await hash(), g = async () => { const b = await page.locator(".s-grip").boundingBox(); return [b.x + b.width / 2, b.y + 18]; }, two = async ms => { const [x, y] = await g(); await page.mouse.click(x, y); await page.waitForTimeout(ms); await page.mouse.click(x, y); await page.waitForTimeout(600); };
        for (const ms of [0, 40, 150, 250]) { await two(ms); if (!(await page.evaluate(() => sSheet.open))) { const [x, y] = await g(); await page.mouse.click(x, y); await page.waitForTimeout(600); } }
        ok(await hash() === at && Object.values(files).join("").length === was, vp.name + ": a double tap on the grip changes nothing and goes nowhere (" + await hash() + ")");
      }
      ok((await wide()) <= 0, vp.name + ": the open paper has no sideways scroll");
      await shot("star-paper");
      const small = await page.$$eval("#sPanel button, #sPanel a.btn, .s-top button, .s-top .s-back", l => l.filter(e => e.offsetParent && e.getBoundingClientRect().height < 40).length);
      ok(small === 0, vp.name + ": every button on the star page is tall enough to tap (" + small + " too small)");
      ok(await page.evaluate(() => typeof cFilter === "undefined" || !cFilter), vp.name + ": using the star leaves the Projects filter alone");
      await page.mouse.move(12, 180);
      const lv = []; for (let i = 0; i < 3; i++) { const was = await hash(); await page.mouse.wheel(0, 200); await leave(was); await page.waitForTimeout(600); lv.push(await hash()); }
      ok(lv.join() === "#star/work/Papers,#star/work,#star", vp.name + ": zooming out goes back one level at a time (" + lv.join() + ")");
      await page.goto(base + "#star/work/Papers"); await page.waitForSelector("#sFront .s-col", { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(700);
      for (let i = 0; i < 25; i++) { await page.mouse.wheel(0, 40); await page.waitForTimeout(30); } await until("#star/work"); await page.waitForTimeout(600);
      ok(await hash() === "#star/work", vp.name + ": one long trackpad swipe goes back one level only (" + await hash() + ")");
      /* a slow draw in the middle of one swipe: the events were made together, the page gets round to the rest 900 ms later, past the 700 ms rest after a step; it is still one swipe */
      await page.goto(base + "#star/work/Papers"); await page.waitForSelector("#sFront .s-col", { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(700);
      await page.evaluate(() => { const st = document.getElementById("sStage"), evs = Array.from({ length: 25 }, () => new WheelEvent("wheel", { deltaY: 40, bubbles: true, cancelable: true })); for (let i = 0; i < 10; i++) st.dispatchEvent(evs[i]); const t = Date.now(); while (Date.now() - t < 900) {} for (let i = 10; i < 25; i++) st.dispatchEvent(evs[i]); });
      await until("#star/work"); await page.waitForTimeout(700);
      ok(await hash() === "#star/work", vp.name + ": a long swipe with a slow draw in the middle is still one swipe: one level up (" + await hash() + ")");
      await page.keyboard.press("ArrowRight"); await until("#star/know"); ok(await hash() === "#star/know", vp.name + ": the right arrow goes to the area beside it (" + await hash() + ")");
      await page.mouse.move(60, 250); await page.mouse.down(); await page.mouse.move(120, 252); await page.mouse.move(190, 254); await page.mouse.up(); await until("#star/work"); ok(await hash() === "#star/work", vp.name + ": a sideways swipe goes back to the one before (" + await hash() + ")");
      await page.keyboard.press("Escape"); await until("#star"); ok(await hash() === "#star", vp.name + ": Escape goes up");
      await page.goto(base + "#star/constructor/toString"); await page.waitForTimeout(500);
      ok(!(await broken()), vp.name + ": an address that names nothing draws the star");
      await page.goto(base + "#star/health"); await page.waitForTimeout(900);
      await page.goto(base + "#star/health/Morning%20walk"); await page.waitForTimeout(500);
      await page.click('#sPanel .btn[data-lifetick="walk"]'); await page.waitForTimeout(700);
      ok(wrote("data/life.jsonl", /"op":"done","id":"walk","day":"\d{4}/) && /Done today/.test(await txt("#sPanel")), vp.name + ": marking a routine done writes to life.jsonl");
      await page.click('#sPanel [data-lifeedit]'); await page.fill("#lfN", "Morning <b>walk"); await page.click("[data-lifesave]"); await page.waitForTimeout(700);
      ok(wrote("data/life.jsonl", /Morning <b>walk/) && await page.locator("#sPanel h1 b, #sFront b").count() === 0, vp.name + ": a renamed routine is saved and shown as plain text");
      await page.goto(base + "#star/own"); await page.waitForTimeout(700); await page.click("#sPanel [data-lifeadd]");
      await page.fill("#lfN", "Learn to sail"); await page.selectOption("#lfK", "aim"); await page.click("[data-lifesave]"); await page.waitForTimeout(700);
      ok(wrote("data/life.jsonl", /"n":"Learn to sail","area":"own","kind":"aim"/) && /Learn to sail/.test(await txt("#sPanel")), vp.name + ": an aim added in an empty area is saved and shown");
      const last = re => { const l = files["data/life.jsonl"].trim().split("\n").filter(s => re.test(s)); return l.length ? JSON.parse(l[l.length - 1]) : {}; };
      await page.goto(base + "#today"); await page.waitForTimeout(400);
      ok(/Your day/.test(await txt("#main")) && await page.locator('.day [data-lifetick="walk"], .early [data-lifetick="walk"]').count() === 1, vp.name + ": Today shows the routine on the line of the day");
      { const n0 = files["data/life.jsonl"].length; await page.evaluate(() => document.querySelectorAll(".early").forEach(e => { e.open = true; })); await page.dblclick('[data-lifetick="walk"]'); await page.waitForTimeout(700); const nw = files["data/life.jsonl"].slice(n0).trim().split("\n"); ok(nw.length === 1 && /"walk"/.test(nw[0]), vp.name + ": a double tap on Today marks one routine once (" + nw.length + ")"); 
        const tt = await page.evaluate(() => { const b = document.querySelector("[data-lifetick]"); if(!b) return "none"; $("toast").textContent = ""; sTickAt = Date.now(); b.click(); return $("toast").textContent; });
        ok(/Counted once/.test(tt), vp.name + ": the tap that is not counted says so in a toast (" + tt + ")"); }
      {
        const r = await page.evaluate(() => {
          const keep = [LS, nowMin], at = new Date().toISOString(), all = [0, 1, 2, 3, 4, 5, 6], out = {};
          LS = lifeState([{ op: "set", id: "night", n: "Night watch", area: "own", kind: "routine", days: all, start: "23:00", end: "01:00", at }, { op: "set", id: "exam", n: "Exam", area: "own", kind: "event", date: localDay(), start: "10:00", at }]);
          nowMin = () => 600; let d = document.createElement("div"); d.innerHTML = dayLine(null, 600); out.day = !!d.querySelector('.day:not(.early .day) [data-lifetick="night"]') && /until 01:00/.test(d.textContent);
          nowMin = () => 1390; vToday(plModel()); out.now = /now/.test(document.querySelector(".now .k").textContent) && /Night watch/.test(document.querySelector(".now .t").textContent);
          const w = weekLife(localDay()); out.week = w.length === 2 && w.some(x => x.at === 600 && /event/.test(x.h));
          LS = keep[0]; nowMin = keep[1]; plDraw(); return out;
        });
        ok(r.day && r.now && r.week, vp.name + ": a routine that runs past midnight shows on Today and Week, and an event in the Week (" + JSON.stringify(r) + ")");
      }
      ok(await page.locator("#nav svg").count() === 7 && await page.locator('#nav [aria-current="page"]').count() === 1, vp.name + ": seven places in the bar, each with its sign");
      await page.goto(base + "#star/know"); await page.waitForTimeout(700); await page.click("#sPanel [data-lifeadd]");
      await page.fill("#lfN", "Test day"); await page.selectOption("#lfK", "event"); await page.fill("#lfD", day(5)); await page.fill("#lfS", "10:00"); await page.check("#lfR"); await page.fill("#lfAl", "whenever");
      await page.click("[data-lifesave]"); await page.waitForTimeout(200); ok(await page.locator("#lfAl").isVisible(), vp.name + ": a reminder time it cannot read is refused");
      await page.fill("#lfAl", "start-45, eve 22:00"); await page.click("[data-lifesave]"); await page.waitForTimeout(700);
      const ev = last(/Test day/); ok(ev.kind === "event" && ev.date === day(5) && ev.al === "start-45, eve 22:00" && ev.remind, vp.name + ": an event is saved with its date and reminders");
      await page.goto(base + "#star/health"); await page.waitForTimeout(700); await page.click("#sPanel [data-lifeadd]"); await page.fill("#lfN", "Night rest"); await page.fill("#lfS", "late"); await page.click("[data-lifesave]"); await page.waitForTimeout(3200);
      ok(await page.locator("#sheet .f-bad").isVisible() && await page.inputValue("#lfN") === "Night rest" && !last(/Night rest/).id, vp.name + ": a time it cannot read says so beside the field, stays there, and keeps what was typed");
      for (const c of await page.$$("#sheet .s-days label")) await c.click();
      await page.fill("#lfS", "11 p.m."); await page.click("[data-lifesave]"); await page.waitForTimeout(200);
      ok(await page.locator("#sheet .f-bad").isVisible() && /Pick at least one day/.test(await txt("#sheet .f-bad")), vp.name + ": a routine with no day says so where it can be seen");
      for (const c of await page.$$("#sheet .s-days label")) await c.click();
      await page.evaluate(() => { document.getElementById("lfHd").value = "40"; document.querySelector("#sheet details").open = false; });
      await page.click("[data-lifesave]"); await page.waitForTimeout(200);
      ok(await page.locator("#sheet .f-bad").isVisible() && await page.locator("#lfHd").isVisible(), vp.name + ": a wrong Hijri day opens its folded part and says so");
      await page.fill("#lfHd", ""); await page.check("#lfR"); await page.fill("#lfAl", "eve"); await page.click("[data-lifesave]"); await page.waitForTimeout(200);
      ok(/A reminder is like/.test(await txt("#sheet .f-bad")), vp.name + ": a reminder of only eve is refused"); await page.fill("#lfAl", "");
      await page.fill("#lfE", "7:30 a.m."); clash = 2; await page.click("[data-lifesave]"); await page.waitForTimeout(4000);
      const nr = last(/Night rest/); ok(nr.start === "23:00" && nr.end === "07:30" && clash === 0 && files["data/life.jsonl"].split("Night rest").length === 2, vp.name + ": 11 p.m. to 7:30 a.m. is saved once, although another writer got in twice");
      await page.goto(base + "#star"); await page.waitForTimeout(700); ok(/Coming up[^]*Test day/.test(await txt("#sPanel")), vp.name + ": the star shows the event under Coming up");
      await page.goto(base + "#star/faith"); await page.waitForTimeout(700); await page.click("#sPanel [data-lifeadd]"); await page.fill("#lfN", "Fast");
      for (const c of await page.$$("#sheet .s-days label")) await c.click();
      await page.click("#sheet summary"); await page.fill("#lfHd", "7, 22"); await page.click("#sheet .s-mon label:nth-child(2)"); await page.check("#lfF"); await page.click("[data-lifesave]"); await page.waitForTimeout(700);
      const fs1 = last(/"n":"Fast"/); ok(fs1.days.length === 0 && fs1.hd.join() === "7,22" && fs1.hm.join() === "2" && fs1.fast, vp.name + ": Hijri days and months are saved");
      await page.goto(base + "#star/work/Papers"); await page.waitForTimeout(700);
      const go1 = await page.getAttribute("#sPanel a[href^='#star/work/Papers/']", "href"); await page.goto(base + go1); await page.waitForTimeout(700);
      const hn = (await page.textContent("#sPanel h1")).trim(); await page.selectOption("[data-lifemap]", "hide"); await page.waitForTimeout(900);
      const gone = !(await txt("#sPanel")).includes(hn); await page.goto(base + "#projects"); await page.waitForTimeout(700);
      await page.click("[data-fold]:has([data-lifeshow]) > b"); const listed = (await txt("[data-fold]:has([data-lifeshow])")).includes(hn);
      await page.evaluate(() => document.querySelector("[data-lifeshow]").click()); await page.waitForTimeout(700);      // the button itself: a toast may lie over it for a moment
      ok(gone && listed && await page.locator("[data-lifeshow]").count() === 0, vp.name + ": a hidden project leaves the star and can be shown again (" + [gone, listed] + ")");
      await page.goto(base + "#star"); await page.waitForTimeout(500);
      for (const t of ["light", "mid", "dark"]) { await page.goto(base + "#today"); await page.selectOption("#theme", t); await page.goto(base + "#star"); await page.waitForTimeout(400); ok(!(await broken()), vp.name + ": the star draws in the " + t + " look"); }
      await page.goto(base + "#today"); await page.selectOption("#theme", "auto"); await page.waitForTimeout(200);
      ok(await page.evaluate(() => getComputedStyle(document.body).overflowY) !== "hidden" && await page.evaluate(() => !SKY.cv.isConnected), vp.name + ": the other pages scroll as before and the scene rests");
    }
    await page.click("#fresh"); await page.waitForTimeout(800);
    ok(wrote("data/refresh.jsonl", /"at":"\d{4}-/), vp.name + ": Refresh asks the PC through refresh.jsonl");
    ok(/Asking the PC/.test(await page.textContent("#fresh")), vp.name + ": Refresh shows that it waits for the PC");
    ok(errors.length === 0, vp.name + ": no script errors" + (errors.length ? " (" + errors.slice(0, 3).join("; ") + ")" : ""));
    await ctx.close();
  }
  // A notification subscription ended by the push service is replaced when the app opens.
  {
    reset();
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await openWith(ctx);
    await page.addInitScript(() => {
      localStorage.setItem("planner.pushon", "true"); localStorage.setItem("planner.pushid", JSON.stringify("phone-x"));
      Object.defineProperty(Notification, "permission", { get: () => "granted" });
      const mk = e => ({ unsubscribe: async () => true, toJSON: () => ({ endpoint: e, keys: { p256dh: "a", auth: "b" } }) });
      PushManager.prototype.getSubscription = async () => mk("https://push.example/dead"); PushManager.prototype.subscribe = async () => mk("https://push.example/new");
    });
    await page.goto(base); await page.waitForTimeout(2500);
    const sent = () => puts.filter(x => x.path === "data/push.jsonl").length, n1 = sent();
    ok(n1 === 1 && /push\.example\/new/.test(files["data/push.jsonl"]), "opening the app replaces an old notification subscription");
    await page.reload(); await page.waitForTimeout(2000); ok(sent() === n1, "and not again on the next open");
    await ctx.close();
  }
  // Lines nobody typed in the app: a job with write access could add them. Run without the page policy, so the code itself is tested.
  {
    reset();
    const x = 'x"><img src=x onerror="window.HIT=1">', day0 = [0,1,2,3,4,5,6], L = o => JSON.stringify(Object.assign({ at: new Date().toISOString() }, o)) + "\n";
    files["data/life.jsonl"] += L({ op: "set", id: "h1", n: "Area", area: x, kind: "routine", days: day0, start: "23:59", al: x, remind: true, hd: x, hm: [x], date: x }) + L({ op: "set", id: "h4", n: x, area: "own", kind: "event", date: day(2), start: x, al: x, remind: true }) + L({ op: "set", id: "h2", n: "Number", area: "own", group: "G", kind: "measure", target: x, unit: x }) +
      L({ op: "log", id: "h2", day: day(0), v: x }) + L({ op: "done", id: "walk", day: { toString: 1, valueOf: 1 } }) + '{"op":"set","id":"__proto__","n":"P","onpointerover":"window.HIT=1"}\n{"op":"log","id":"__proto__","day":"2026-01-01","v":1}\n{"op":"set","id":"constructor","n":"C"}\n' +
      L({ op: "set", id: x, n: x, area: "own", group: x, kind: "aim", st: [x, 5], stage: x, next: x }) + L({ op: "map", id: "p1", area: x }) + L({ op: "conf", v: { place: x, goal: x, lat: x } }) + L({ op: "set", id: "h3", n: "Days", area: "own", kind: "routine", days: x });
    const b2 = JSON.parse(files["data/board.json"]); b2.threads.concat(b2.goals, b2.domains).forEach(t => { t.c = x; }); JSON.stringify(b2.week || {}, (k, v) => { if (Array.isArray(v) && typeof v[0] === "string" && v.length > 3) v[3] = x; return v; }); b2.goals.forEach(g => { g.target = x; }); files["data/board.json"] = JSON.stringify(b2);
    const f2 = JSON.parse(files["desktop/portfolio.json"]); f2.projects.forEach(p => { const r = p.rec || {}; r.passed = r.total = r.risk_count = x; (r.phases || []).forEach(h => { h.done = h.total = x; }); (r.tasks || []).forEach(k => { k.blocks = x; }); }); files["desktop/portfolio.json"] = JSON.stringify(f2);
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, bypassCSP: true });
    const page = await openWith(ctx), seen = [];
    for (const r of ["#star", "#star/own", "#star/own/G/h2", "#star/own/" + encodeURIComponent(x), "#star/own/Days", "#star/work", "#today", "#week", "#you", "#more", "#projects", "#t/p1", "#p/aaaa1111"]) {
      await page.goto(base + r); await page.waitForTimeout(700); await page.mouse.move(500, 400); await page.mouse.move(700, 450);
      if (await page.evaluate(() => window.HIT || document.querySelector("img[src=x]") || ({}).onpointerover || document.querySelector("[onpointerover]") ? 1 : 0)) seen.push(r + " " + await page.evaluate(() => { const i = document.querySelector("img[src=x]"); return i ? i.parentElement.outerHTML.slice(0, 160) : ""; }));
    }
    ok(!seen.length, "hostile lines in the data never become markup or code" + (seen.length ? " (" + seen.join(", ") + ")" : ""));
    await page.goto(base + "#star/own/G/h2"); await page.waitForTimeout(600);
    ok(/Not set/.test(await page.textContent("#sPanel")), "a target that is not a number counts as not set");
    await ctx.close();
    const c2 = await browser.newContext(), p2 = await openWith(c2); await p2.goto(base + "#star"); await p2.waitForTimeout(600);
    const blocked = await p2.evaluate(async () => { const d = document.createElement("div"); d.innerHTML = '<img src=x onerror="window.HIT=1">'; document.body.appendChild(d); await new Promise(r => setTimeout(r, 400)); let out = 0; try { await fetch("https://example.com/"); out = 1; } catch (e) {} return !window.HIT && !out; });
    const html = fs.readFileSync(path.join(__dirname, "..", "planner.html"), "utf8"), inl = /<script>([\s\S]*?)<\/script>/.exec(html)[1];
    ok(html.includes("'sha256-" + require("crypto").createHash("sha256").update(inl).digest("base64") + "'"), "the page policy names the theme script as it is now");
    ok(blocked, "the page policy stops injected code and any call to another site");
    await c2.close();
  }

  /* ---------- the game: ranks, the star, the cards, promotions and proof ---------- */
  for (const vp of [{ name: "phone", width: 390, height: 844 }, { name: "pc", width: 1366, height: 900 }]) {
    const phone = vp.width < 900, G = (s) => vp.name + " game: " + s;
    const lifeAt = new Date().toISOString();
    const L = o => JSON.stringify(o) + "\n";
    /* ticks that leave Health just under Glass, so that one more tick today lifts it */
    const gctx = {}; require("vm").createContext(gctx); require("vm").runInContext(fs.readFileSync(path.join(__dirname, "..", "game.js"), "utf8"), gctx);
    const dueAll = gctx.gDueDays({ made: day(-40), done: {}, dueFn: () => true }, gctx.gameRing(day(-30), day(0))).list.length, pre = Math.ceil(.06 * dueAll) - 1;
    const seed = () => {
      reset();
      files["data/life.jsonl"] = L({ op: "conf", v: { began: day(-30), place: "Test", lat: 21.4, lng: 39.8 }, at: lifeAt }) +
        L({ op: "set", id: "walk", n: "Morning walk", area: "health", kind: "routine", days: [0, 1, 2, 3, 4, 5, 6], start: "07:00", end: "07:30", at: day(-40) + "T08:00:00.000Z" }) +
        Array.from({ length: pre }, (_, i) => L({ op: "done", id: "walk", day: day(-pre + i), at: lifeAt })).join("") +
        L({ op: "set", id: "fajr", n: "Dawn prayer", area: "faith", kind: "routine", days: [0, 1, 2, 3, 4, 5, 6], start: "05:00", at: day(-3) + "T08:00:00.000Z" }) +
        L({ op: "set", id: "course", n: "Short course", area: "know", kind: "aim", st: ["Start", "Half", "Done"], stage: 1, at: lifeAt });
      delete files["data/game.jsonl"];
    };
    const reportsOf = () => puts.filter(x => x.path === "data/game.jsonl");
    const rankLines = () => (files["data/game.jsonl"] || "").split("\n").filter(Boolean).map(l => JSON.parse(l));
    const evLines = () => (files["data/evidence.jsonl"] || "").split("\n").filter(Boolean).map(l => JSON.parse(l));
    const jpegSize = b64 => { const b = Buffer.from(b64, "base64"); for (let i = 2; i < b.length - 9;) { if (b[i] !== 0xFF) { i++; continue; } const m = b[i + 1]; if (m === 0xC0 || m === 0xC2) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + b.readUInt16BE(i + 2); } return null; };

    /* the first run of a year: one welcome and every rank written at once */
    seed();
    let ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, locale: "en-GB", colorScheme: "dark" });
    let page = await openWith(ctx, true), errs = [];
    page.on("pageerror", e => errs.push(String(e)));
    await page.goto(base + "#star"); await page.waitForSelector("#sStage"); await page.waitForTimeout(2500);
    ok(await page.locator("#gov").count() === 1 && /Your year has begun/.test(await page.textContent("#gov")), G("the first run of a year shows one welcome, not a promotion"));
    ok(await page.locator("#gov").getAttribute("role") === "dialog" && await page.locator("#gov").getAttribute("aria-modal") === "true" && await page.locator("#gov").getAttribute("aria-labelledby") === "govT" && await page.locator("#govT").count() === 1, G("the moment is a modal dialog with a title"));
    ok(await page.evaluate(() => document.activeElement && document.activeElement.closest("#gov") !== null) && await page.locator("#gLive").getAttribute("aria-live") === "polite" && /Your year has begun/.test(await page.textContent("#gLive")), G("focus is on its button and a polite live region says it"));
    await page.keyboard.press("Tab"); await page.keyboard.press("Shift+Tab");
    ok(await page.evaluate(() => document.activeElement && document.activeElement.closest("#gov") !== null), G("Tab does not leave the dialog"));
    await page.evaluate(() => putRaw("planner.healthok", "1"));
    await page.mouse.click(40, 300); await page.waitForTimeout(300);
    ok(await page.locator("#gov").count() === 0, G("one tap closes it"));
    ok(rankLines().length >= 2 && rankLines().every(r => r.year === 1 && r.r >= 1 && r.r <= 4), G("every rank earned above Stone is written, and no Stone (" + rankLines().length + " lines)"));
    ok(reportsOf().length === 1 && puts.filter(x => x.path === "data/game.jsonl").length === 1, G("all of them in one write, one commit"));
    ok(new Set(rankLines().map(r => r.area)).size === rankLines().length, G("one line for each area"));
    const star = await page.evaluate(() => [GAME.G.star, LIFE_AREAS.map(a => GAME.G.areas[a.k].rank)].join("|"));
    ok(await page.locator(".s-lab").count() === 8 && (await page.locator(".s-lab").first().textContent()).match(/Stone|Glass|Crystal|Gold|Crown|empty/), G("the names carry their rank (" + star + ")"));
    ok(await page.locator(".s-lab .gp i").count() === 4 * (await page.evaluate(() => GAME.G.held.length)), G("four pips for each area that holds something"));
    ok(await page.locator(".s-lab.g-lab").first().getAttribute("aria-label") !== null, G("a label is read with its rank"));
    ok(await page.evaluate(() => SKY.lvl === GAME.G.star || SKY.lvl === 2) && await page.evaluate(() => LIFE_AREAS[0].c === "#7384ea" && SKY_LOOK.dark.b0 === "#1a4a5a"), G("the space follows the star rank and LIFE_AREAS and SKY_LOOK are left as they were"));
    ok(await page.locator(".s-gc").count() === 3 && await page.evaluate(() => document.querySelector("#sDeck .box").classList.contains("s-tod")), G("Today stays first, then three cards"));
    ok(phone ? await page.locator(".g-slim").isHidden() : (await page.textContent(".g-slim")).match(/^\S+ ?\d+ stars? earned . Your star: \w+$/) && await page.evaluate(() => document.querySelector("#sDeck").firstElementChild.classList.contains("g-slim")), G(phone ? "the slim line is for the wide screen only" : "one slim line with the stars and the rank sits above Today"));
    const heads = await page.evaluate(() => [].map.call(document.querySelectorAll(".s-gc h3"), h => h.firstChild.textContent.trim()));
    ok(heads.join() === "Your year,Your areas,Waiting for proof", G("Your year, Your areas, Waiting for proof (" + heads + ")"));
    const yr = await page.evaluate(() => [lifeYear(), GAME.G.ring.n, (document.querySelector(".g-year .s-hj").textContent.match(/\d+/) || [])[0], GAME.G.ring.start, GAME.G.ring.end, SKY.year]);
    ok(yr[0] === yr[1] && String(yr[1]) === yr[2] && yr[5] === yr[0], G("the year label, lifeYear() and the ring of the rules are the same (" + yr + ")"));
    ok(yr[3] === day(-30) && yr[4] === day(-30).replace(/^\d{4}/, y => +y + 1), G("year 1 runs from the start day to its next anniversary (" + yr[3] + " to " + yr[4] + ")"));
    ok(/Your star: \w+\./.test(await page.textContent(".g-line")) && (await page.textContent(".g-line")).split(/ and | do/).length < 5, G("the star line names its rank"));
    ok(!(await wideOf(page)) , G("no sideways scroll"));
    /* a second device sees the same ranks and shows nothing */
    const ctxB = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, locale: "en-GB" }); const pageB = await openWith(ctxB, true);
    await pageB.goto(base + "#star"); await pageB.waitForSelector("#sStage"); await pageB.waitForTimeout(2500);
    ok(await pageB.locator("#gov").count() === 0, G("a second device does not show the welcome again"));
    ok(reportsOf().length === 1, G("opening the app with nothing new writes nothing"));
    await ctxB.close();
    /* How the game works: at most eight plain sentences */
    await page.evaluate(() => gameHowSheet());
    const how = await page.evaluate(() => [].map.call(document.querySelectorAll("#sheet .g-how li"), l => l.textContent));
    ok(how.length === 8 && how.every(s => /[.]$/.test(s) && !/[\u2014\u2013]/.test(s) && s.split(/[.!?] /).length === 1), G("How the game works is eight plain sentences"));
    await page.evaluate(() => closeSheet());

    /* a promotion: the tick that lifts an area, once, and never over a sheet or while typing */
    await page.evaluate(() => { location.hash = "#star"; }); await page.waitForTimeout(600);
    await page.evaluate(() => { document.body.insertAdjacentHTML("beforeend", '<input id="tmpIn" style="position:fixed;left:0;bottom:0">'); document.getElementById("tmpIn").focus(); GAME.moments.push({ t: "promo", area: "health", to: 3 }); gameMoment(); });
    ok(await page.locator("#gov").count() === 0, G("nothing is shown while typing"));
    await page.evaluate(() => { document.getElementById("tmpIn").remove(); openSheet("<p>A form</p>"); gameMoment(); });
    ok(await page.locator("#gov").count() === 0, G("nothing is shown over an open sheet"));
    await page.evaluate(() => { closeSheet(); gameMomentSoon(); }); await page.waitForTimeout(1700);
    ok(await page.locator("#gov").count() === 1 && /Health is now Gold/.test(await page.textContent("#gov")), G("it shows once the form is closed"));
    await page.keyboard.press("Escape"); await page.waitForTimeout(200);
    ok(await page.locator("#gov").count() === 0, G("Escape closes it too"));
    /* the keys stay with the dialog: nothing moves behind it, and focus goes back where it was */
    await page.evaluate(() => { location.hash = "#star/work"; }); await page.waitForTimeout(900);
    await page.evaluate(() => { document.querySelector(".s-add").focus(); GAME.moments.push({ t: "promo", area: "health", to: 3 }); gameMoment(); });
    const h0 = await page.evaluate(() => location.hash);
    await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowLeft"); await page.waitForTimeout(500);
    ok(await page.evaluate(() => location.hash) === h0 && await page.locator("#gov").count() === 1, G("the arrow keys do nothing behind the dialog"));
    await page.keyboard.press("Escape"); await page.waitForTimeout(500);
    ok(await page.evaluate(() => location.hash) === h0 && await page.locator("#gov").count() === 0, G("Escape closes the dialog and does not go up behind it"));
    ok(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains("s-add")), G("focus goes back to where it was"));
    await page.evaluate(() => { location.hash = "#star"; }); await page.waitForTimeout(600);
    const before = reportsOf().length;
    await page.evaluate(() => { const b = document.querySelector('[data-lifetick="walk"]'); b.click(); }); await page.waitForTimeout(1800);
    const toast = await page.evaluate(() => [$("toast").style.display, !!$("toast").querySelector("button.t-link"), $("toast").textContent]);
    ok(toast[1], G("a tick carries a quiet Add proof link in the toast"));
    const promoted = await page.evaluate(() => GAME.G.areas.health.rank);
    ok(promoted === 1 && rankLines().some(r => r.area === "health" && r.r === 1), G("the tick lifts Health to Glass and the rank is written (" + promoted + ")"));
    await page.waitForTimeout(1500);
    ok(await page.locator("#gov").count() === 1 && /Health is now Glass/.test(await page.textContent("#gov")) && rankLines().filter(r => r.area === "health").length === 1, G("one moment for one promotion, written once"));
    if (await page.locator("#gov").count()) await page.click("#gov");
    await page.waitForTimeout(300);
    const reload = await page.evaluate(() => { const o = GAME.moments.length; return o; });
    ok(reload === 0, G("nothing is left over to show"));
    /* proof: on the item, in the toast, and in the Add menu */
    await page.evaluate(() => { location.hash = "#star/health/" + encodeURIComponent("Morning walk") + "/walk"; }); await page.waitForTimeout(900);
    ok(await page.locator("#sPanel [data-gproof]").count() === 1 && /Add proof|Counts half/.test(await page.textContent("#sPanel")), G("an item offers Add proof and says it counts half"));
    await page.evaluate(() => { location.hash = "#star/faith"; }); await page.waitForTimeout(700);
    ok(await page.locator("#sPanel [data-gproof]").count() === 0 && await page.evaluate(() => !gameProofable("fajr")), G("faith has no proof button"));
    await page.evaluate(() => { location.hash = "#star"; }); await page.waitForTimeout(500);
    await page.click("#sTop .s-add, .s-add"); await page.waitForTimeout(300);
    ok(await page.locator('[data-addtab="win"]').count() === 1, G("the Add menu has an extra win"));
    await page.click('[data-addtab="win"]'); await page.waitForTimeout(300);
    ok(await page.locator("#gpSend").count() === 1 && await page.locator(".g4 button").count() === 4, G("the sheet has Photo, File, Link, Note"));
    ok(/Never send patient, student or patent files/.test(await page.textContent("#sheet")) && /for patent work say only that a step is done/.test(await page.textContent("#sheet")) && !/Write a short note instead/.test(await page.textContent("#sheet")), G("the sheet warns about private files and never invites a note about patent work"));
    const tt = await page.evaluate(() => [].map.call(document.querySelectorAll("#sheet .g4 .btn, #sheet #gpSend"), b => Math.round(b.getBoundingClientRect().height)));
    ok(tt.every(h => h >= 44), G("touch targets are 44 px or more (" + tt + ")"));
    await page.fill("#gpName", "Helped a neighbour move a cupboard"); await page.selectOption("#gpArea", "comm");
    await page.click('[data-gk="link"]'); await page.fill("#gpLink", "http://example.org/x"); await page.fill("#gpLinkNote", "The page lists the finished move"); await page.click("#gpSend"); await page.waitForTimeout(300);
    ok(/https/.test(await page.textContent("#gpMsg")) && !evLines().length, G("a link that is not https is refused and nothing is sent"));
    await page.fill("#gpLink", "https://example.org/x"); await page.fill("#gpLinkNote", "short"); await page.click("#gpSend"); await page.waitForTimeout(300);
    ok(/what the link shows/i.test(await page.textContent("#gpMsg")) && !evLines().length, G("a link without a note is refused and nothing is sent"));
    ok(/PDF keeps its own details/.test(await page.textContent("#sheet")), G("the sheet says a PDF keeps its own details"));
    await page.fill("#gpLinkNote", "The page lists the finished move"); await page.click("#gpSend"); await page.waitForTimeout(900);
    ok(evLines().length === 1 && evLines()[0].kind === "link" && evLines()[0].extra === true && evLines()[0].area === "comm" && evLines()[0].ref === "win" && evLines()[0].text === "The page lists the finished move", G("an extra win is one line in data/evidence.jsonl, with its note"));
    ok(/The assistant checks it next/.test(await page.textContent("#sheet")), G("the sheet says what happens next"));
    await page.click("[data-gdone]"); await page.waitForTimeout(300);
    ok(await page.evaluate(() => GAME.G.sends.length === 1 && GAME.G.sends[0].st === "sent"), G("it waits for its check"));
    /* a note on an item, a photo made smaller, a file too big, and no connection */
    await page.evaluate(() => gameProofSheet("walk")); await page.waitForTimeout(300);
    await page.click('[data-gk="note"]'); await page.fill("#gpNote", "Short"); await page.click("#gpSend"); await page.waitForTimeout(200);
    ok(/short note/i.test(await page.textContent("#gpMsg")) && evLines().length === 1, G("a note that says nothing is not sent"));
    await page.click('[data-gk="photo"]');
    ok(await page.evaluate(() => { document.getElementById("gpPhoto").focus(); return document.activeElement.id === "gpPhoto"; }), G("the picture chooser can be reached from the keyboard"));
    const png = await page.evaluate(() => { const c = document.createElement("canvas"); c.width = 3000; c.height = 2000; const x = c.getContext("2d"); x.fillStyle = "#c33"; x.fillRect(0, 0, 3000, 2000); x.fillStyle = "#3c3"; x.fillRect(500, 400, 900, 700); return c.toDataURL("image/png").split(",")[1]; });
    await page.setInputFiles("#gpPhoto", { name: "pic.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") }); await page.waitForTimeout(1200);
    ok(/ready to send/.test(await page.textContent("#gpInfo")), G("a photo is made ready on the device"));
    await ctx.setOffline(true); await page.click("#gpSend"); await page.waitForTimeout(300);
    ok(/no connection/i.test(await page.textContent("#gpMsg")) && await page.locator("#sheet.on").count() === 1 && evLines().length === 1, G("with no connection the sheet stays open and says so"));
    await ctx.setOffline(false);
    const putsBefore = puts.length; await page.click("#gpSend"); await page.waitForTimeout(1500);
    const up = puts.slice(putsBefore).filter(x => /^evidence\/\d{4}\/e[a-z0-9]+\.jpg$/.test(x.path));
    ok(up.length === 1, G("the photo goes to evidence/<year>/<id>.jpg"));
    const dim = up[0] && jpegSize(up[0].b64);
    ok(dim && Math.max(dim[0], dim[1]) === 1600, G("it is a JPEG of 1600 px on its long side (" + dim + ")"));
    ok(up[0] && !Buffer.from(up[0].b64, "base64").includes("Exif") && Buffer.from(up[0].b64, "base64")[0] === 0xFF, G("it carries no picture details"));
    ok(up[0] && Buffer.from(up[0].b64, "base64").length <= 3 * 1024 * 1024, G("it is under 3 MB"));
    const idx = puts.findIndex(x => x === up[0]), lineIdx = puts.findIndex((x, i) => i > putsBefore && x.path === "data/evidence.jsonl");
    ok(idx >= 0 && lineIdx > idx && evLines().length === 2 && evLines()[1].path === up[0].path.replace(/^/, ""), G("the file goes first, then the line"));
    await page.click("[data-gdone]");
    await page.evaluate(() => gameProofSheet("walk")); await page.waitForTimeout(300); await page.click('[data-gk="file"]');
    await page.setInputFiles("#gpFile", { name: "big.pdf", mimeType: "application/pdf", buffer: Buffer.concat([Buffer.from("%PDF-1.4 "), Buffer.alloc(3 * 1024 * 1024 + 10)]) }); await page.waitForTimeout(500);
    ok(/3 MB/.test(await page.textContent("#gpMsg")), G("a file over 3 MB is refused"));
    await page.setInputFiles("#gpFile", { name: "x.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf at all") }); await page.waitForTimeout(500);
    ok(/PDF/.test(await page.textContent("#gpMsg")), G("a file that is not a PDF is refused"));
    await page.evaluate(() => closeSheet());
    ok(errs.length === 0, G("no script error (" + errs.slice(0, 2) + ")"));
    await ctx.close();

    /* answers: accepted, not accepted with its reason, waiting */
    seed();
    files["data/game.jsonl"] = L({ op: "rank", year: 1, area: "health", r: 0, at: lifeAt, via: "phone" });
    files["data/evidence.jsonl"] = L({ op: "send", id: "ea1", ref: "walk", area: "health", n: "Morning walk", day: day(0), kind: "note", text: "Walked the long loop and logged it afterwards.", at: lifeAt, via: "phone" }) +
      L({ op: "check", id: "ea1", ok: false, why: "The note does not say what came of it.", at: lifeAt, by: "pc" }) +
      L({ op: "send", id: "ea2", ref: "course", area: "know", n: "Short course", day: day(0), kind: "note", text: "Finished the second module and passed its quiz.", at: lifeAt, via: "phone" }) +
      L({ op: "send", id: "ea3", ref: "win", area: "own", n: "Fixed a shelf", day: day(0), kind: "note", text: "Fixed the shelf in the hall with new brackets.", extra: true, at: lifeAt, via: "phone" }) +
      L({ op: "check", id: "ea3", ok: true, why: "A specific job with a result.", at: lifeAt, by: "pc" }) +
      L({ op: "check", id: "zz9", ok: true, why: "A check for nothing.", at: lifeAt, by: "pc" }) +
      L({ op: "send", id: "ea5", ref: "walk3", area: "health", n: "Old walk", day: day(-4), kind: "note", text: "Walked a long loop on a hot day.", at: new Date(Date.now() - 4 * 86400000).toISOString(), via: "phone" }) +
      L({ op: "send", id: "ea4", ref: "walk2", area: "health", n: "Evening walk", day: day(0), kind: "note", text: "Walked the short loop after supper.", at: lifeAt, via: "phone" }) +
      L({ op: "check", id: "ea4", ok: false, why: "The check could not read this proof after 3 tries. Send it again.", at: lifeAt, by: "pc" }) +
      L({ op: "send", id: "../bad", ref: "walk", area: "health", n: "x", day: day(0), kind: "note", text: "x" }) + "{broken\n";
    ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, locale: "en-GB", colorScheme: "light" }); page = await openWith(ctx); errs = [];
    page.on("pageerror", e => errs.push(String(e)));
    await page.goto(base + "#star"); await page.waitForSelector("#sStage"); await page.waitForTimeout(2500);
    const wt = await page.evaluate(() => document.querySelector(".g-wait").textContent);
    ok(/Not accepted: The note does not say what came of it/.test(wt) && /Send another/.test(wt), G("a send that was not accepted shows its reason and Send another"));
    ok(/Waiting for the check/.test(wt), G("a send waiting for its check says so"));
    ok(!/Fixed a shelf/.test(wt), G("an accepted one is not waiting"));
    ok(await page.evaluate(() => GAME.G.areas.own.stars === 1 && GAME.G.areas.own.n === 0), G("an accepted proof is a star, a check for nothing is not"));
    ok(await page.evaluate(() => GAME.G.sends.length === 5), G("a line with a bad id or broken text is ignored"));
    ok(/Old walk/.test(wt) && /The check has not run yet\. Look at the PC\./.test(wt) && /Waiting for the check/.test(wt), G("a proof that has waited over three days says the check has not run; a fresh one says it is waiting"));
    ok(/Evening walk/.test(wt) && /Could not be read\. Send it again\./.test(wt) && !/Not accepted: The check could not read/.test(wt), G("a send the checker set aside says it could not be read and offers to send again"));
    const sizes = await page.evaluate(() => [].map.call(document.querySelectorAll(".g-wait .g-go, .g-row"), b => Math.round(b.getBoundingClientRect().height)).filter(h => h > 0));
    ok(sizes.every(h => h >= 44), G("rows and buttons in the cards are 44 px or more (" + [...new Set(sizes)] + ")"));
    await page.evaluate(() => gameProofSheet("walk")); await page.waitForTimeout(300);
    ok(/Not accepted/.test(await page.textContent("#sheet .g-past")) && /does not say what came of it/.test(await page.textContent("#sheet .g-past")), G("the sheet shows the result and the reason"));
    await page.evaluate(() => closeSheet());
    ok(errs.length === 0 && !(await wideOf(page)), G("light theme: no error, no sideways scroll"));
    await ctx.close();

    /* private work offers the note only */
    seed();
    files["data/game.jsonl"] = L({ op: "rank", year: 1, area: "health", r: 0, at: lifeAt, via: "phone" });
    const pj = JSON.parse(files["desktop/portfolio.json"]); pj.projects.push({ id: "priv1111", name: "Private matter", type: "patent", private: true, health: "green", why: [], phase: "1", progress: 40, next: "Wait", p85: null, thread: null, window: { state: "idle", name: "x", last_seen: null } }); files["desktop/portfolio.json"] = JSON.stringify(pj);
    pj.projects.push({ id: "pub22222", name: "A course file", thread: "course", type: "teaching", health: "green", why: [], phase: "1", progress: 10, next: "Draft", p85: null, rec: { status: "active", passed: 0, total: 0, dates: {} }, window: { state: "idle", name: "x", last_seen: null } }); files["desktop/portfolio.json"] = JSON.stringify(pj);
    ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, locale: "en-GB" }); page = await openWith(ctx); await page.goto(base + "#star"); await page.waitForSelector("#sStage"); await page.waitForTimeout(2200);
    /* J1: the same cases the audit named, against the rule of the last commit (a mutant) and the rule now */
    const j1 = await page.evaluate(() => {
      const oldRule = x => { if (!x || !PORT || !PORT.projects) return true; if (starDom(x) === "patents") return true; if (!x.p && !x.th) return true; return isPrivate(x); };
      const row = { id: "r", thread: "t", type: "paper", health: "green", rec: {} }, th = { id: "t", n: "T", dom: "research" }, keep = PORT, res = [];
      const cases = [["a private row dropped for want of a record leaves its thread alone", { p: null, th }, null], ["a dormant row leaves its thread alone", { p: null, th }, null],
        ["type patent-filing", { p: Object.assign({}, row, { type: "patent-filing" }), th: Object.assign({}, th, { dom: "products" }) }, null], ["domain Patents", { p: null, th: Object.assign({}, th, { dom: "Patents" }) }, null],
        ["domain missing", { p: null, th: { id: "t", n: "T" } }, null], ["type missing", { p: { id: "r", health: "green", rec: {} }, th }, null], ["an empty project list", { p: null, th }, { projects: [], dormant: [] }]];
      cases.forEach(c => { PORT = c[2] || { projects: [{ id: "z", type: "paper", health: "green", rec: {} }], dormant: [] }; res.push([c[0], oldRule(c[1]), gamePrivateX(c[1])]); });
      PORT = { projects: [row], dormant: [] }; const okRow = [oldRule({ p: row, th }), gamePrivateX({ p: row, th })]; PORT = keep;
      return { res, okRow };
    });
    const tys = await page.evaluate(() => { const ok = ["admin-report", "app", "chapter", "congress", "marketing", "paper", "research-pipeline", "sr", "teaching", " Paper "], no = ["review", "peer-review", "papers", "patent", "", null, 5, ["paper"]], keep = PORT, th = { id: "t", n: "T", dom: "research" }; PORT = { projects: [{ id: "z", type: "paper", health: "g", rec: {} }], dormant: [] };
      const f = ty => gamePrivateX({ p: { type: ty, health: "green", rec: {} }, th }); const r = [ok.map(f).join(), no.map(f).join()]; PORT = keep; return r; });
    ok(tys[0] === "false,false,false,false,false,false,false,false,false,false" && tys[1] === "true,true,true,true,true,true,true,true", G("every allowed project type is public and review, peer-review, papers, patent, empty and non-string types are private (" + tys + ")"));
    const ar = await page.evaluate(() => { const keep = PORT, th = { id: "t", n: "T", dom: "research" }; PORT = { projects: [{ id: "z", type: "paper", health: "g", rec: {} }], dormant: [] };
      const f = (n, tn) => gamePrivateX({ p: { name: n, type: "paper", health: "g", rec: {} }, th: Object.assign({}, th, { n: tn }) });
      const r = [f("\u0628\u0631\u0627\u0621\u0629", "T"), f("x", "\u0627\u0644\u0628\u0631\u0627\u0621\u0629"), f("\u0628\u0631\u0627\u0621\u0647", "T"), f("x", "\u0627\u0644\u0628\u0631\u0627\u0621\u0647"), f("\u0648\u0631\u0642\u0629", "T")]; PORT = keep; return r.join(); });
    ok(ar === "true,true,true,true,false", G("the Arabic word for a patent in a name or a thread title makes it private (" + ar + ")"));
    const AR = ["\u0628\u0631\u0627\u0621\u0629", "\u0627\u0644\u0628\u0631\u0627\u0621\u0629", "\u0628\u0631\u0627\u0621\u0627\u062a \u0627\u062e\u062a\u0631\u0627\u0639", "\u0628\u0631\u0627\u0621\u062a\u0627\u0646", "\u0628\u064e\u0631\u064e\u0627\u0621\u064e\u0629", "\u0628\u0640\u0640\u0631\u0627\u0621\u0629", "\u0628\u0631\u0627\u0647", "\u0628\u0631\u0627\u0626\u0629",
      "\u0628\u0631\u0627\u0629", "\u0628\u0631\u0623\u0629", "\u0628\u0631\u0625\u0629", "\u0628\u0631\u0627\u0621\u0627\u062a", "\u0628\u0631\u0627\u0627\u062a", "\u0628\u200d\u0631\u0627\u0621\u0629", "\u0628\u200b\u0631\u0627\u0629", "\ufe8f\ufeae\ufe8d\ufe80\ufe94"];
    const KEEP = ["\u0628\u0631\u0627\u0647\u064a\u0646", "\u0628\u0631\u0627\u0639\u0629", "\u0628\u0631\u0627\u0645\u062c", "\u0628\u0631\u0627\u0647\u064a\u0646 \u0627\u0644\u0646\u0638\u0631\u064a\u0629"];
    const k1 = await page.evaluate(([ar, KEEP]) => { const keep = PORT, th = { id: "t", n: "T", dom: "research" }, self = { id: "z", type: "paper", health: "g", rec: {}, thread: "t" }, res = {};
      const x = (name, extra, thr) => ({ p: Object.assign({ name: name, type: "paper", health: "green", rec: {}, thread: "t" }, extra || {}), th: thr === undefined ? th : thr });
      PORT = { projects: [self], dormant: [] };
      res.ar = ar.map(n => gamePrivateX(x(n))).join(); res.other = gamePrivateX(x("\u0628\u0631\u0627\u0647\u064a\u0646 \u0627\u0644\u0646\u0638\u0631\u064a\u0629")); res.keep = KEEP.map(n => gamePrivateX(x(n))).join();
      res.missing = gamePrivateX(x("A", {}, null));
      res.sib = ["review", "student", "hr", "patent", 5].map(t => { PORT = { projects: [self, { id: "q", thread: "t", type: t }], dormant: [] }; return gamePrivateX(x("A")); }).join();
      res.sibok = ["", null, "paper", " Teaching "].map(t => { PORT = { projects: [self, { id: "q", thread: "t", type: t }], dormant: [] }; return gamePrivateX(x("A")); }).join();
      PORT = keep; return res; }, [AR, KEEP]);
    ok(k1.ar === "true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true" && k1.keep === "false,false,false,false" && k1.other === false, G("K1: the Arabic word for a patent in its forms (plural, dual, vowel marks, a stretched letter, the common misspelling) is private; an unrelated word is not (" + k1.ar + "," + k1.other + ")"));
    ok(k1.missing === true, G("K1: a row that names a thread the board does not hold is private"));
    ok(k1.sib === "true,true,true,true,true" && k1.sibok === "false,false,false,false", G("K1: a sibling row for the thread whose type is given and not on the list makes it private; no type or an allowed one changes nothing (" + k1.sib + " | " + k1.sibok + ")"));
    j1.res.forEach(r => ok(r[1] === false && r[2] === true, G("J1: " + r[0] + ": the old rule said public, the new one says private")));
    ok(j1.okRow[1] === false, G("J1: a readable row with a record, health, known type and domain stays public"));
    const fxc = await page.evaluate(() => { const oldRule = x => { if (!x || !PORT || !PORT.projects) return true; if (starDom(x) === "patents") return true; if (!x.p && !x.th) return true; return isPrivate(x); }; const m = starModel(plModel()); let all = 0, ch = 0; LIFE_AREAS.forEach(d => m[d.k].items.forEach(n => { if (!n.x) return; all++; if (!oldRule(n.x) && gamePrivateX(n.x)) ch++; })); return [all, ch]; });
    console.log("FIXTURE " + vp.name + ": of " + fxc[0] + " project or thread items, " + fxc[1] + " change from public to private under the new rule");
    await page.evaluate(() => gameProofSheet("priv1111")); await page.waitForTimeout(300);
    ok(await page.locator(".g4").count() === 0 && await page.locator("#gpNote").count() === 0 && /Private item/.test(await page.textContent("#sheet")) && !/Private matter/.test(await page.textContent("#sheet")) && /Write no names or details/.test(await page.textContent("#sheet")), G("a private project asks for no words and shows no name"));
    await page.click("#gpSend"); await page.waitForTimeout(900);
    const pl = evLines()[0] || {};
    ok(evLines().length === 1 && pl.priv === true && pl.n === "Private item" && pl.kind === "note" && pl.text === "Kept private." && /^x[0-9a-z]{16}$/.test(pl.ref) && !/Private matter|priv1111/.test(files["data/evidence.jsonl"]), G("a private send carries a marker, a neutral name, fixed words and a ref that spells no name"));
    await page.click("[data-gdone]"); await page.waitForTimeout(300);
    ok(await page.evaluate(() => GAME.G.sends.length === 1 && GAME.G.sends[0].st === "ok") && !/Waiting for the check/.test(await page.textContent(".g-wait")), G("a private send counts as accepted at once and waits for no check"));
    /* what is private fails closed */
    const pv = await page.evaluate(() => { var s = PORT; var r = [gamePrivateX({th:{dom:"patents", id:"a"}}), gamePrivateX({}), gamePrivateX({p:{type:"paper", health:"green", rec:{}}, th:{dom:"research", id:"t"}}), gamePrivateX({p:{}, th:null}), gamePrivateX(null)]; PORT = null; r.push(gamePrivateX({p:{type:"paper", health:"green", rec:{}}, th:{dom:"research", id:"t"}})); PORT = {}; r.push(gamePrivateX({p:{type:"paper", health:"green", rec:{}}, th:{dom:"research", id:"t"}})); PORT = s; return r.join(); });
    ok(pv === "true,true,false,true,true,true,true", G("a patent thread, a tile with no record, an unread portfolio and the board's own privacy are private; a thread with a full readable row is not (" + pv + ")"));
    const tref = await page.evaluate(() => { for (const k of GAME_AREAS) for (const it of GAME.G.areas[k].items) if (/^thread:/.test(it.ref) && it.kind !== "pack" && !GAME_FULL[k] && !it.priv) return it.ref; return ""; });
    ok(tref && await page.evaluate(r => !gameFind(r).it.priv, tref), G("a thread with a readable row, a record, a health, a known type and domain is public (" + tref + ")"));
    await page.evaluate(r => { window.__port = PORT; PORT = null; gameProofSheet(r); }, tref); await page.waitForTimeout(300);
    ok(await page.locator(".g4").count() === 0 && await page.locator("#gpSend").count() === 0 && /could not be loaded/.test(await page.textContent("#sheet")) && await page.locator("[data-gprefresh]").count() === 1, G("with the projects not loaded a project item takes no proof: it says so and offers Refresh, never a private send"));
    await page.click("[data-gprefresh]"); await page.waitForTimeout(600);
    ok(/at/.test(files["data/refresh.jsonl"] || ""), G("Refresh asks for the projects again"));
    await page.evaluate(r => { PORT = null; GAME.portTried = false; gameProofSheet(r); }, tref); await page.waitForTimeout(300);
    ok(/Waiting for your projects/.test(await page.textContent("#sheet")) && await page.locator("[data-gprefresh]").count() === 0 && await page.locator("#gpSend").count() === 0, G("before they have been tried the sheet says it is waiting, and Send is off"));
    await page.evaluate(() => plLoad()); await page.waitForTimeout(1500);
    ok(await page.locator(".g4 button").count() === 4, G("when the projects load the waiting sheet opens by itself"));
    await page.evaluate(() => closeSheet());
    /* K5: an offline phone keeps working on the saved copy, and says so until the fresh list arrives */
    await page.evaluate(r => { GAME.portFresh = false; gameProofSheet(r); }, tref); await page.waitForTimeout(300);
    ok(await page.evaluate(() => gamePortState()) === "saved" && /saved on this phone/.test(await page.textContent("#sheet")) && await page.locator(".g4 button").count() === 4, G("K5: a saved copy of the projects keeps the phone usable and the sheet says it is the saved copy"));
    { const m = await page.evaluate(() => { GP.kind = "photo"; GP.blob = { b64: "AAAA", ext: "jpg" }; gameSend(); return $("gpMsg").textContent; });
      ok(/saved copy.*fresh list/.test(m) && !/evidence\//.test(Object.keys(files).join()), G("from the saved copy a photo or file waits for the fresh list and nothing is uploaded")); }
    await page.evaluate(() => closeSheet());
    await page.evaluate(() => plLoad()); await page.waitForTimeout(1500);
    await page.evaluate(r => gameProofSheet(r), tref); await page.waitForTimeout(300);
    ok(await page.evaluate(() => gamePortState()) === "ok" && await page.locator("#gpSaved").count() === 0, G("K5: once the list has been read in this session the note goes"));
    await page.evaluate(() => closeSheet());
    ok(await page.evaluate(() => { var s = PORT; PORT = { projects: [{ id: "z", health: "g", rec: {} }] }; GAME.portTried = true; GAME.portFresh = true; var r = [gamePortState(), gamePrivateX({ p: { rec: {} } })]; PORT = s; return r.join(); }) === "ok,true", G("loaded but without a record for the item is private, which is not the same as not loaded"));
    ok(await page.evaluate(() => { var f = starModel; starModel = function(){ throw new Error("x"); }; gameFresh(); var r = GAME.fail; starModel = f; gameFresh(); return r && !GAME.fail; }), G("an error while deciding is private (it sets the failure), and clears when it works again"));
    /* the sheet was opened as public, and what is private changes before Send: nothing is sent */
    await page.evaluate(r => { PORT = window.__port; gameProofSheet(r); }, tref); await page.waitForTimeout(300);
    ok(await page.locator(".g4 button").count() === 4, G("with the portfolio read again the same thread offers the four kinds"));
    await page.click('[data-gk="note"]'); await page.fill("#gpNote", "Wrote the first section and sent it round."); const evBefore = evLines().length;
    await page.evaluate(() => { PORT = null; }); await page.click("#gpSend"); await page.waitForTimeout(400);
    ok(/not loaded/i.test(await page.textContent("#gpMsg")) && evLines().length === evBefore, G("a send opened as public is refused at Send when it has become private"));
    await page.evaluate(() => { PORT = window.__port; closeSheet(); });
    await ctx.close();

    /* round three: Health said once, a first-write race, a lost upload reply, a photo's own details, a damaged file never lowers a rank */
    seed();
    ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, locale: "en-GB" }); page = await openWith(ctx); errs = [];
    page.on("pageerror", e => errs.push(String(e)));
    await page.goto(base + "#star"); await page.waitForSelector("#sStage"); await page.waitForTimeout(2500);
    await page.evaluate(() => gameProofSheet("walk")); await page.waitForTimeout(300);
    await page.click('[data-gk="note"]'); await page.fill("#gpNote", "Walked the long loop and the reading fell."); await page.click("#gpSend"); await page.waitForTimeout(400);
    ok(/may hold health data/.test(await page.textContent("#gpMsg")) && evLines().length === 0, G("the first proof in Health says once that it may hold health data, and sends nothing yet"));
    await page.click("#gpSend"); await page.waitForTimeout(900);
    ok(evLines().length === 1, G("pressing Send again goes on"));
    await page.click("[data-gdone]"); await page.evaluate(() => gameProofSheet("walk")); await page.waitForTimeout(300);
    await page.click('[data-gk="note"]'); await page.fill("#gpNote", "Walked again the next day, the same loop."); await page.click("#gpSend"); await page.waitForTimeout(900);
    ok(evLines().length === 2, G("the notice is not shown a second time"));
    await page.click("[data-gdone]");
    /* a lost reply: the first upload never answers, the second finds the same file already there */
    let tries = [], got = null;
    await page.route("**/contents/evidence/**", r => {
      const req = r.request(), pth = decodeURIComponent(new URL(req.url()).pathname.replace(/^\/repos\/[^/]+\/[^/]+\/contents\//, ""));
      if (req.method() === "PUT") {
        tries.push(pth);
        if (tries.length === 1) return r.fulfill({ status: 502, contentType: "application/json", body: JSON.stringify({ message: "Bad gateway" }) });
        got = JSON.parse(req.postData()).content;
        return r.fulfill({ status: 422, contentType: "application/json", body: JSON.stringify({ message: "Invalid request.\n\n\"sha\" wasn't supplied." }) });
      }
      return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ sha: "s9", size: 99, content: (got || "").replace(/(.{60})/g, "$1\n"), encoding: "base64" }) });
    });
    await page.evaluate(() => gameProofSheet("walk")); await page.waitForTimeout(300); await page.click('[data-gk="file"]');
    await page.setInputFiles("#gpFile", { name: "x.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 a small invented page") }); await page.waitForTimeout(500);
    await page.click("#gpSend"); await page.waitForTimeout(600);
    ok(/Not sent/.test(await page.textContent("#gpMsg")) && evLines().length === 2, G("a lost reply: the first try says not sent and keeps the sheet"));
    await page.click("#gpSend"); await page.waitForTimeout(1200);
    ok(tries.length === 2 && tries[0] === tries[1] && evLines().length === 3 && evLines()[2].path === tries[0], G("the retry keeps the same id and path, and a file that is already there with the same content counts as done"));
    await page.click("[data-gdone]"); await page.unroute("**/contents/evidence/**");
    /* a photo's own details: a JPEG with Exif and a comment goes up without either */
    const jpg = Buffer.from(await page.evaluate(() => { const c = document.createElement("canvas"); c.width = 300; c.height = 200; const x = c.getContext("2d"); x.fillStyle = "#38c"; x.fillRect(0, 0, 300, 200); return c.toDataURL("image/jpeg", .9).split(",")[1]; }), "base64");
    const seg = (m, body) => Buffer.concat([Buffer.from([0xFF, m, (body.length + 2) >> 8, (body.length + 2) & 255]), body]);
    const dirty = Buffer.concat([jpg.slice(0, 2), seg(0xE1, Buffer.concat([Buffer.from("Exif\0\0MM\0*\0\0\0\b\0\0", "latin1"), Buffer.from("GPSLATITUDE-SECRET", "latin1")])), seg(0xFE, Buffer.from("COMMENT-SECRET-TEXT", "latin1")), jpg.slice(2)]);
    ok(dirty.includes("GPSLATITUDE-SECRET") && dirty.includes("COMMENT-SECRET-TEXT"), G("the test photo does carry Exif and a comment"));
    await page.evaluate(() => gameProofSheet("walk")); await page.waitForTimeout(300); await page.click('[data-gk="photo"]');
    await page.setInputFiles("#gpPhoto", { name: "dirty.jpg", mimeType: "image/jpeg", buffer: dirty }); await page.waitForTimeout(1200);
    const pb = puts.length; await page.click("#gpSend"); await page.waitForTimeout(1500);
    const dj = puts.slice(pb).filter(x => /^evidence\/\d{4}\/e[a-z0-9]+\.jpg$/.test(x.path))[0], dbuf = dj && Buffer.from(dj.b64, "base64");
    ok(dbuf && dbuf[0] === 0xFF && dbuf[1] === 0xD8 && !dbuf.includes("Exif") && !dbuf.includes("SECRET") && !dbuf.includes("GPS") && !dbuf.includes("COMMENT"), G("the upload carries neither the Exif block nor the comment"));
    await page.click("[data-gdone]");
    ok(errs.length === 0, G("no script error in the proof flows (" + errs.slice(0, 2) + ")"));
    await ctx.close();

    /* a first write that races another device: the file did not exist, and then it did */
    seed();
    let raced = 0;
    ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, locale: "en-GB" }); page = await openWith(ctx);
    await page.route("**/contents/data/game.jsonl", r => { if (r.request().method() === "PUT" && !raced++) return r.fulfill({ status: 422, contentType: "application/json", body: JSON.stringify({ message: "Invalid request.\n\n\"sha\" wasn't supplied." }) }); return r.fallback(); });
    await page.goto(base + "#star"); await page.waitForSelector("#sStage"); await page.waitForTimeout(4500);
    ok(raced >= 2 && rankLines().length >= 2 && await page.evaluate(() => (get("planner.dead", []) || []).length === 0 && queue.length === 0), G("a 422 about the missing sha is read again and tried again, not set aside (" + raced + " tries)"));
    await ctx.close();

    /* a damaged copy of the file never takes a rank away */
    seed();
    files["data/game.jsonl"] = L({ op: "rank", year: 1, area: "health", r: 1, at: lifeAt, via: "phone" }) + L({ op: "rank", year: 1, area: "know", r: 1, at: lifeAt, via: "phone" });
    ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, locale: "en-GB" }); page = await openWith(ctx);
    await page.goto(base + "#star"); await page.waitForSelector("#sStage"); await page.waitForTimeout(2200);
    await page.evaluate(() => { var l = GAME.log.filter(o => o.area !== "health"); l.push({ op: "rank", year: 1, area: "health", r: 4, at: new Date().toISOString(), via: "phone" }); put("planner.game", l); });
    files["data/game.jsonl"] = "{damaged\n" + L({ op: "rank", year: 1, area: "know", r: 1, at: lifeAt, via: "phone" });
    const w0 = reportsOf().length; await page.reload(); await page.waitForSelector("#sStage"); await page.waitForTimeout(2500);
    ok(await page.evaluate(() => GAME.G.areas.health.rank) === 4 && reportsOf().length === w0, G("a rank held on this device stays when the file comes back damaged, and nothing is written"));
    await ctx.close();

    /* a file that is broken, over 1 MB or missing: the star looks as it does today and nothing is written */
    for (const [label, body] of [["broken", "not json at all\n{oops\n"], ["over 1 MB", null]]) {
      seed();
      if (body) files["data/game.jsonl"] = body; else files["data/game.jsonl"] = "x";
      ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, locale: "en-GB" }); page = await openWith(ctx);
      if (!body) await page.route("https://api.github.com/**/contents/data/game.jsonl", r => r.request().method() === "GET" ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ sha: "s1", size: 2000000 }) }) : r.fallback());
      errs = []; page.on("pageerror", e => errs.push(String(e)));
      await page.goto(base + "#star"); await page.waitForSelector("#sStage"); await page.waitForTimeout(2500);
      ok(await page.locator(".s-gc").count() === 0 && await page.locator(".s-lab .gp").count() === 0 && await page.locator("#gov").count() === 0, G("a " + label + " game file: the star looks as it does today"));
      ok(/\d+%|thing|empty/.test(await page.textContent(".s-lab")) && await page.evaluate(() => SKY.lvl === null && SKY.col === null), G("a " + label + " game file: the percent labels and the plain colours stay"));
      ok(files["data/game.jsonl"] === (body || "x") && reportsOf().length === 0, G("a " + label + " game file is never overwritten"));
      ok(errs.length === 0, G("a " + label + " game file: no script error"));
      await ctx.close();
    }
    /* reduced motion: the moment does not animate */
    seed(); files["data/game.jsonl"] = "";
    ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, locale: "en-GB", reducedMotion: "reduce" }); page = await openWith(ctx, true);
    await page.goto(base + "#star"); await page.waitForSelector("#sStage"); await page.waitForTimeout(2500);
    ok(await page.locator("#gov").count() === 1 && await page.evaluate(() => getComputedStyle(document.getElementById("gov")).animationName === "none"), G("with reduced motion the moment does not animate"));
    await ctx.close();
  }
  /* the phone's closed card: the next routine slides into the place of the one just ticked, and a tap soon after must not tick it */
  {
    reset();
    const lifeAt = new Date().toISOString(), L = o => JSON.stringify(o) + "\n";
    files["data/life.jsonl"] = ["a", "b", "c"].map((id, i) => L({ op: "set", id: "r" + id, n: "Routine " + id.toUpperCase(), area: "work", kind: "routine", days: [0, 1, 2, 3, 4, 5, 6], at: lifeAt })).join("");      // no times: all three are "any time today", whatever the hour
    delete files["data/game.jsonl"];
    const cc = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-GB" }), pc = await openWith(cc), ce = [];
    pc.on("pageerror", e => ce.push(String(e)));
    await pc.goto(base + "#star"); await pc.waitForSelector("#sStage"); await pc.waitForTimeout(2500);
    const dones = () => (files["data/life.jsonl"] || "").split("\n").filter(Boolean).map(l => JSON.parse(l)).filter(o => o.op === "done");
    const first = pc.locator(".s-panel .s-tod .s-up .s-tick").first(), box = await first.boundingBox();
    ok(box && await pc.locator(".s-panel .s-tod .s-up .s-tick").count() === 2, "phone: the closed Today card shows the next two routines (" + (box ? "found" : "missing") + ")");
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await pc.mouse.click(cx, cy); await pc.waitForTimeout(950);
    await pc.mouse.click(cx, cy); await pc.waitForTimeout(900);
    ok(dones().length === 1 && dones()[0].id === "ra", "phone: a second tap soon after, in the place where the next routine slid in, does not tick it (" + dones().map(d => d.id + (d.undo ? "-undo" : "")) + ")");
    await pc.waitForTimeout(1200);
    await pc.locator(".s-panel .s-tod .s-up .s-tick").first().click(); await pc.waitForTimeout(900);
    ok(dones().length === 2 && dones()[1].id === "rb", "phone: a tap after a pause counts again (" + dones().length + ")");
    ok(ce.length === 0, "phone: no script error on the closed card");
    await cc.close();
  }
  /* without WebGL the star is drawn flat and keeps its ranks and colours */
  {
    reset();
    const b2 = await chromium.launch(Object.assign(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}, { args: ["--disable-gpu", "--disable-webgl", "--disable-3d-apis"] }));
    const c3 = await b2.newContext({ viewport: { width: 390, height: 844 }, locale: "en-GB" }), p3 = await openWith(c3, true), e3 = [];
    p3.on("pageerror", e => e3.push(String(e)));
    await p3.goto(base + "#star"); await p3.waitForSelector("#sStage"); await p3.waitForTimeout(2500);
    if (await p3.locator("#gov").count()) await p3.click("#gov");
    await p3.waitForTimeout(500);
    const fl = await p3.evaluate(() => ({ gl: skyOk(), tiles: document.querySelectorAll("#sFlat .s-tile").length, on: document.querySelectorAll("#sFlat .s-tile.on").length, gold: document.getElementById("sStage").style.getPropertyValue("--s-gold"), bg: document.getElementById("sStage").style.getPropertyValue("--s-bg"),
      col: [].slice.call(document.querySelectorAll("#sFlat .s-tile")).slice(0, 8).map(t => t.style.getPropertyValue("--a")), pips: document.querySelectorAll(".s-lab .gp i").length, held: GAME.G.held.length, ranks: LIFE_AREAS.map(a => GAME.G.areas[a.k].rank) }));
    ok(!fl.gl && fl.tiles === 24, "flat fallback: the star is drawn without WebGL (" + fl.tiles + " tiles)");
    ok(fl.pips === 4 * fl.held && fl.held > 0, "flat fallback: labels carry rank and four pips");
    ok(fl.gold !== "" && /radial-gradient/.test(fl.bg), "flat fallback: the space colours come from the star rank");
    ok(fl.col.some(c => /^#/.test(c) && c !== "#7384ea") && fl.col[0] !== "", "flat fallback: crystals follow their area's rank (" + fl.ranks + ")");
    ok(e3.length === 0 && !(await wideOf(p3)), "flat fallback: no script error, no sideways scroll");
    await c3.close(); await b2.close();
  }
  await browser.close(); server.close();
  console.log(fails ? fails + " FAILED" : "all passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
