// The board in real Chromium with a fake GitHub and invented data: it shows the star's own numbers, a tick, a card and a to-do go where
// they always went, an area opens as a page, and a project opens with everything it has.
//   node tests/dash.e2e.js [app folder] [phone|small|pc|parchment]        SHOTS=<folder> saves screenshots
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const APP = path.resolve(process.argv[2] || path.join(__dirname, "..")), MIME = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".webmanifest":"application/json" };
const server = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split("?")[0]); if (p === "/") p = "/planner.html"; const f = path.join(APP, p);
  if (!f.startsWith(APP) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "text/plain" }); s.end(fs.readFileSync(f)); });
const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"), day = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return iso(d); };
const all = [0,1,2,3,4,5,6], old = new Date(Date.now() - 40 * 864e5).toISOString(), EVIL = 'Read <img src=x onerror="window.hacked=1">';
const NAMES = ["Light and sleep", "Quiet rooms", "Night buses", "Paper maps", "Tea study", "Old bridges", "Bird count"];
const paper = (i, pct, more) => ({ id: "pp" + i, name: NAMES[i - 1], type: "paper", health: "green", why: [], phase: "2. Draft", progress: pct, next: "Write part " + i, window: { state: "working", name: "w", last_seen: null },
  rec: { status: "active", passed: pct / 10, total: 10, updated: day(-1), trend: [10, 20, 30, 40], dates: { started: day(-30), due: day(5 + i * 9), p50: day(4 + i * 9), p85: day((i === 3 ? 20 : 5) + i * 9) },
    phases: [{ title: "1. Plan", status: "passed", gate: true, gate_passed: day(-15), done: 3, total: 3 }, { title: "2. Draft", status: "active", gate: true, done: Math.max(0, pct / 10 - 3), total: 5 }, { title: "3. Submit", status: "planned", gate: false, done: 0, total: 2 }],
    tasks: [{ id: "figs", title: "Final figures", phase: "p1", blocks: 2, critical: true, status: "planned" }], top_risks: [{ score: 12, title: "Reviewers ask for more" }], risk_count: 1, decisions: [{ date: day(-9), call: "Keep the sample small", answer: "Yes" }], doc_plan: "## Plan\n- [x] Outline", doc_status: "# Status\nFine", ...(more || {}) } });
const tile = (id, name) => ({ id, name, state: "working", next: "Go on", you: [], n: 0 });
const PORT = { at: new Date().toISOString(), projects: [1,2,3,4,5,6,7].map(i => paper(i, i * 10)).concat([{ ...paper(7, 70), id: "tt1", name: "Spring course", type: "teaching" }, { ...paper(2, 100, { status: "done", closed: { date: day(-3), left: 0 } }), id: "old1", name: "Finished letter" }]), dormant: [], signoffs: [] };
const BRIEF = { at: new Date().toISOString(), needs: [{ q: "ask-9", kind: "ask", project: "Quiet rooms", pid: "pp2", text: "Which figure goes first?", options: ["The map", "The chart"], rec: "The map", detail: { why: "It is clearer" } }], tiles: [tile("pp2", "Quiet rooms"), tile("pp3", "Night buses")] };
const rt = (id, n, area, o, done) => [{ op: "set", id, n, area, kind: "routine", days: all, at: old, ...o }].concat((done || []).map(d => ({ op: "done", id, day: day(-d), at: old })));
const LIFE = [...rt("stretch", "Stretch", "health", {}, [1]), ...rt("walk", "Walk 30 minutes", "health", { start: "23:58" }, [2, 4]), ...rt("evil", EVIL, "faith", { start: "00:00" }, [1,2,3,4,5,6]), ...rt("dinner", "Dinner together", "family", { start: "19:15" }, [0,1,2,4,5]),
  ...rt("spend", "Write down spending", "wealth", { start: "21:00" }, [1,2,3,5]), ...rt("draw", "Draw for an hour", "own", { start: "22:00" }, [3]), ...rt("pages", "Read 20 pages", "know", { start: "21:30" }, [1,2,3,5,6]),
  { op: "set", id: "weight", n: "Weight", area: "health", kind: "measure", target: 70, unit: "kg", at: old }, { op: "log", id: "weight", day: day(-9), v: 80, at: old }, { op: "log", id: "weight", day: day(-1), v: 75, at: old },
  { op: "set", id: "talk", n: "A talk", area: "family", kind: "event", date: day(3), start: "18:00", at: old }, { op: "set", id: "lunch", n: "A lunch", area: "family", kind: "event", date: day(0), start: "23:50", at: old }, { op: "set", id: "far", n: "A far talk", area: "family", kind: "event", date: day(40), at: old }, { op: "map", id: "pp6", area: "hide", at: old }, { op: "conf", v: { lat: 20, lng: 40 }, at: old }];
const TH = { id: "th1", n: "Museum visit plan", dom: "teaching", st: ["Idea", "Draft", "Done"], at: 1, tag: "", why: "", goal: "", files: [], next: "Ask for a day", c: "--teaching" };
const BOARD = { updated: day(0), headline: "", apex: "", domains: [{ id: "research", n: "Research", c: "--research" }, { id: "teaching", n: "Teaching", c: "--teaching" }], goals: [], threads: [TH], events: [], open: [], week: all.map(() => []) };
const TODOS = [{ id: "td-1", text: "Buy the notebook", due: day(0), at: old }, { id: "td-2", text: "Late letter", project: "pp3", due: day(-2), at: old }, { id: "td-3", text: "Pay the bill", due: day(4), at: old }, { id: "td-4", text: "Some day", at: old }, { id: "td-5", text: "Of a hidden one", project: "pp6", due: day(0), at: old }];
let files, puts, fails = 0; const b64 = t => Buffer.from(t, "utf8").toString("base64"), ok = (c, m, d) => { console.log((c ? "PASS " : "FAIL ") + m + (c || d == null ? "" : "  " + d)); if (!c) fails++; };
const lines = l => l.map(o => JSON.stringify(o)).join("\n") + "\n";
function reset(empty){ puts = []; files = { "data/life.jsonl": empty ? "" : lines(LIFE), "data/board.json": JSON.stringify(empty ? { ...BOARD, threads: [] } : BOARD), "desktop/portfolio.json": JSON.stringify(empty ? { ...PORT, projects: [] } : PORT), "desktop/brief.json": JSON.stringify(empty ? { ...BRIEF, needs: [], tiles: [] } : BRIEF), "data/todos.jsonl": empty ? "" : lines(TODOS) }; }
async function open(browser, opt, look){
  const ctx = await browser.newContext({ locale: "en-GB", serviceWorkers: "block", ...opt }), page = await ctx.newPage(); page.errs = []; page.on("pageerror", e => page.errs.push(String(e))); page.setDefaultTimeout(8000);
  await page.addLocatorHandler(page.locator("#gov"), () => page.locator("#gov button").click());
  await ctx.route("https://api.github.com/**", r => { const q = r.request(), p = new URL(q.url()).pathname.replace(/^\/repos\/[^/]+\/[^/]+/, ""), json = (c, o) => r.fulfill({ status: c, contentType: "application/json", body: JSON.stringify(o) });
    if (!p.startsWith("/contents/")) return json(200, []); const f = decodeURIComponent(p.slice(10));
    if (q.method() === "GET") return files[f] != null ? json(200, { sha: "s", size: files[f].length, content: b64(files[f]), encoding: "base64" }) : json(404, {});
    const t = Buffer.from(JSON.parse(q.postData()).content, "base64").toString("utf8"); puts.push(f); files[f] = t; return json(200, { content: { sha: "s2" } }); });
  await ctx.route(/fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
  await page.addInitScript(l => { if (!localStorage.getItem("planner.token")) { localStorage.setItem("planner.token", '"t"'); localStorage.setItem("planner.repo", "me/p"); if (l) localStorage.setItem("pl.theme", l); } }, look);
  return page;
}
const recs = f => (files[f] || "").trim().split("\n").filter(Boolean).map(l => JSON.parse(l));
async function until(f, n = 60){ for (let i = 0; i < n; i++) { if (await f()) return true; await new Promise(r => setTimeout(r, 100)); } return false; }
async function run(browser, vp){
  const page = await open(browser, { viewport: { width: vp.w, height: vp.h }, ...(vp.opt || {}) }, vp.look), nm = m => vp.name + ": " + m, base = "http://127.0.0.1:" + server.address().port + "/planner.html", rest = ms => page.waitForTimeout(ms);
  const shot = async n => { if (!process.env.SHOTS) return; await page.screenshot({ path: path.join(process.env.SHOTS, "dash-" + vp.name + "-" + n + ".png") }); await page.screenshot({ fullPage: true, path: path.join(process.env.SHOTS, "dash-" + vp.name + "-" + n + "-full.png") }); };
  const fits = async n => ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && ![...document.querySelectorAll("#main .box *")].some(e => e.getClientRects().length && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest(".d-chips,.d-jump,svg,pre,.gscroll"))), nm(n + ": nothing runs off the side"));
  const bare = () => page.evaluate(() => { const w = document.createTreeWalker(document.querySelector("#main"), 4), l = []; while (w.nextNode()) { const e = w.currentNode.parentElement; if (w.currentNode.data.trim() && e.getClientRects().length && !e.closest(".box,.count,.fold,.d-hero,.d-back,.phead,.phead + *,.d-part > :has(> .pbar)")) l.push(w.currentNode.data.trim()); } return l.join(" | "); });
  const go = async h => { await page.evaluate(h => { location.hash = h; }, h); await rest(250); };
  await page.goto(base); await page.waitForSelector("#sStage", { state: "attached" }); ok(true, nm("the app still opens on the star"));
  const tabs = await page.$$eval("#nav a", l => l.map(a => a.textContent.trim().replace(/\d+$/, ""))); ok(tabs[1] === "Board" && tabs.length === 7, nm("the board stands beside the star"), tabs.join());
  ok(await page.$$eval("#nav a", l => l.every(a => a.scrollWidth <= a.clientWidth + 1)), nm("every name in the bar fits its place"));
  await page.waitForFunction(() => plModel().projects.length > 5 && Object.keys(LS.items).length > 5 && Object.keys(todos).length > 3);
  const pct = await page.evaluate(() => { const A = starModel(plModel()); return LIFE_AREAS.map(d => A[d.k].pct == null ? "–" : A[d.k].pct + "%"); });
  await page.click('#nav a[href="#board"]'); await page.waitForSelector("#dPage"); await rest(300); await shot("home"); await fits("home");
  ok(JSON.stringify(await page.$$eval(".d-area .d-ring", l => l.map(e => e.textContent))) === JSON.stringify(pct), nm("each ring holds the same percent as the star"), pct.join());
  const figs = async () => page.$$eval(".d-fig b", l => l.map(e => +e.textContent)), today = async () => page.$$eval("#dToday > .d-list > .d-row .d-t b", l => l.map(e => e.textContent)), f0 = await figs(), t0 = await today();
  ok(f0[0] === t0.length && t0.length === 9, nm("Today counts what is left: habits, a late and a due to-do"), JSON.stringify([f0, t0]));
  ok(t0[0] === "Late letter" && t0.includes(EVIL) && t0.includes("Buy the notebook") && !t0.includes("Dinner together") && !t0.includes("Pay the bill"), nm("the late one stands first, what is done or later is not in it"));
  ok(f0[1] === 1 && f0[2] === 2 && f0[3] === 2, nm("the other figures: one answer, a late project and a late to-do, two areas that need care"), f0.join());
  ok(!(await page.evaluate(() => window.hacked)) && !(await page.$("#main img")), nm("a name is shown as text, never as page code"));
  ok(await page.locator(".d-pray span").count() === 5 && await page.locator(".d-pray .nx").count() <= 1, nm("five prayer times, the next one marked"));
  ok((await page.innerText(".d-hero h1")).startsWith(t0.length + " things left today, 2 areas need care"), nm("the headline agrees with the figures"));
  await page.click('[data-donly="low"]'); ok((await page.$$eval(".d-area h3", l => l.map(e => e.textContent).join())) === "Health,Your own", nm("a figure shows only its areas")); await page.click('.d-fig[data-donly="low"]'); ok(await page.locator(".d-area").count() === 8, nm("and shows all again"));
  /* a tick and its way back */
  await rest(200); await page.click('#dToday [data-lifetick="stretch"]'); ok(await until(() => recs("data/life.jsonl").some(o => o.op === "done" && o.id === "stretch" && o.day === day(0))), nm("a tick lands in life.jsonl for today"));
  ok((await figs())[0] === f0[0] - 1 && !(await today()).includes("Stretch"), nm("the count falls by one"));
  await rest(1900); await page.click(".d-done summary"); await page.click('.d-done [data-lifetick="stretch"]'); ok(await until(() => recs("data/life.jsonl").some(o => o.id === "stretch" && o.undo)), nm("Done today takes it back")); ok((await figs())[0] === f0[0] && await page.locator(".d-done[open]").count() === 1, nm("and the list stays open"));
  /* a card and to-dos */
  const before = puts.length; await page.click('#dAsk [data-d="ask-9"]'); await page.waitForSelector("#sheet.on"); ok(/The map/.test(await page.innerText("#sheet")) && puts.length === before, nm("an answer opens its whole card, and nothing is written by opening it")); await page.click("#sheet [data-close]");
  await page.click('#dToday [data-pmtd2="td-2"]'); await page.waitForSelector("#sheet.on"); ok(/Night buses/i.test(await page.innerText("#sheet")) && await page.inputValue("#peDue") === day(-2), nm("a to-do opens with its project and its day")); await page.fill("#peStart", ""); await page.fill("#peDue", day(6)); await page.click("#sheet [data-pmsave]");
  ok(await until(() => recs("data/todos.jsonl").some(o => o.id === "td-2" && o.due === day(6))) && (await figs())[2] === 1, nm("a new day takes it out of Late"));
  await rest(1900); await page.click('#dToday [data-pmtick="td-1"]'); ok(await until(() => recs("data/todos.jsonl").some(o => o.id === "td-1" && o.done)), nm("a to-do is ticked in todos.jsonl"));
  /* areas */
  await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.click('.d-area[href="#board/health"]'); await rest(300); await shot("health"); await fits("health");
  ok(/Health and well-being/.test(await page.innerText("h1")) && await page.locator(".d-hab").count() === 2 && await page.locator(".d-hab .d-dot").count() === 14, nm("an area shows its habits with their seven days"));
  ok(await page.isVisible('.d-card[href="#star/health/Weight/weight"]'), nm("an aim leads to its place in the star"));
  await page.click('[data-lifeadd="health"]'); await page.waitForSelector("#sheet.on"); await page.fill("#lfN", "Swim"); await page.click("#sheet .s-days label >> nth=0").catch(() => {}); await page.click("#sheet [data-close]");
  await page.click(".d-back"); await rest(200); ok(await page.evaluate(() => location.hash) === "#board", nm("back leads home"));
  await go("#board/family"); const soon = await page.innerText(".d-grid"); ok(/A talk/.test(soon) && !/A far talk/.test(await page.$$eval(".d-list", l => l.map(e => e.textContent).join())), nm("the next 14 days, not further"));
  ok(/A lunch/.test(soon), nm("an event of today is on the page of its area"));
  await page.evaluate(() => addSheet("life")); ok(await page.inputValue("#lfA") === "family", nm("a new habit starts in the area he is in")); await page.click("#sheet [data-close]");
  await go("#board/comm"); await fits("an empty area"); ok(/Nothing here yet/.test(await page.innerText(".d-hero")) && await page.isVisible('[data-lifeadd="comm"]'), nm("an empty area says so and offers to add"));
  for (const k of ["know", "faith", "wealth", "own"]) { await go("#board/" + k); await fits(k); }
  await go("#board/work"); await shot("work"); await fits("work");
  ok(await page.locator(".d-card").count() === 8 && /Show 1 closed project/.test(await page.innerText("[data-dclosed]")), nm("work shows its open projects"), await page.locator(".d-card").count()); await page.click("[data-dclosed]"); ok(await page.locator(".d-card").count() === 9, nm("closed ones on request")); await page.click("[data-dclosed]");
  ok(!(await bare()), nm("no words stand on the bare scene"), await bare());
  await page.click('[data-dfold2="Teaching"]'); ok((await page.$$eval(".d-card b", l => l.map(e => e.textContent).sort().join())) === "Museum visit plan,Spring course", nm("a folder shows its own projects")); await page.click('[data-dfold2="All"]');
  await page.fill("#dFind", "buses"); ok(await page.locator(".d-card:visible").count() === 1, nm("search finds a project by name")); await page.fill("#dFind", "zzz"); ok(await page.isVisible("#dNone"), nm("and says when there is none")); await page.fill("#dFind", ""); await page.evaluate(() => document.activeElement.blur());
  ok(await page.$$eval(".d-tl a.tlr", l => l.length > 5 && l.every(a => /^#board\/p\//.test(a.getAttribute("href")))), nm("the timeline leads to the same project pages"));
  /* a project */
  await page.click('.d-card[href="#board/p/pp3"]'); await rest(400); await shot("project"); await fits("a project");
  ok(await page.$$eval("[id^=dP-]", l => l.map(e => e.id).join()) === "dP-o,dP-g,dP-k,dP-l,dP-f", nm("overview, Gantt, tasks, links and files on one page"));
  ok(await page.evaluate(() => { const i = [...document.querySelectorAll("[id]")].map(e => e.id); return i.length === new Set(i).size; }), nm("no id twice"), await page.evaluate(() => { const i = [...document.querySelectorAll("[id]")].map(e => e.id); return i.filter((x, n) => i.indexOf(x) !== n).join(); }));
  ok(!(await bare()), nm("no words of a project stand on the bare scene"), await bare());
  await page.click('[data-dgo="dP-f"]'); ok(await until(() => page.evaluate(() => { const r = document.querySelector("#dP-f").getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; })), nm("a name in the bar goes to its part"));
  await page.fill("#pmText", "Call the printer"); await page.fill("#pmDue", day(2)); await page.click("#dP-k [data-pmadd]"); ok(await until(() => recs("data/todos.jsonl").some(o => o.text === "Call the printer" && o.project === "pp3")) && /Call the printer/.test(await page.innerText("#dP-g")), nm("a new to-do belongs to this project and stands in its Gantt"));
  ok(await page.inputValue("#pmText") === "", nm("the form comes back empty once it is sent"));
  await page.fill("#pmText", "Half a thought"); await page.click("#main [data-fold] > b"); const folds = await page.locator("#main .fold.open").count();
  await rest(1300); await page.evaluate(() => { document.activeElement.blur(); const e = document.querySelector("#dP-l"); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 90); }); const y0 = await page.evaluate(() => scrollY); await page.evaluate(() => plDraw()); await rest(150);
  ok(y0 > 200 && Math.abs(await page.evaluate(() => scrollY) - y0) < 3, nm("a redraw keeps the place on the page"), y0 + " to " + await page.evaluate(() => scrollY));
  ok(await page.inputValue("#pmText") === "Half a thought" && folds === 1 && await page.locator("#main .fold.open").count() === 1, nm("and the words not yet sent, and the open part")); await page.fill("#pmText", "");
  await page.fill("#pmLkT", "Shared folder"); await page.fill("#pmLkU", "https://example.com/x"); await page.click("[data-pmlink]"); ok(await until(() => recs("data/files.jsonl").some(o => o.project === "pp3" && o.title === "Shared folder")), nm("a link is saved with the project"));
  await page.click('[data-doc="plan"] >> visible=true >> nth=0'); await page.waitForSelector("#sheet.on"); ok(/Outline/.test(await page.innerText("#sheet")), nm("the plan opens")); await page.click("#sheet [data-close]"); ok(/^#board\/p\/pp3$/.test(await page.evaluate(() => location.hash)), nm("and he is still on the project"));
  await page.click(".d-back"); await rest(200); ok(await page.evaluate(() => location.hash) === "#board/work", nm("back leads to the area of the project"));
  await go("#board/p/t-th1"); await fits("a path"); ok(/Museum visit plan/.test(await page.innerText("h1")) && await page.locator("#dP-k").count() === 1, nm("a project known only to the Planner opens too"));
  await page.fill("#tdText", "Ask about"); await page.evaluate(() => { const f = pmFilesTab; pmFilesTab = x => f(x) + "<ol><li><b>Books</b><details><summary>Show</summary>One book</details></li></ol>"; plDraw(); document.querySelector("#dP-f details").open = true; plDraw(); });
  ok(await page.inputValue("#tdText") === "Ask about" && await page.isVisible("#dP-f details[open]"), nm("a redraw keeps its other to-do box and an open step"));
  await page.click("[data-addtodo]"); ok(await until(() => recs("data/todos.jsonl").some(o => o.text === "Ask about")) && await page.inputValue("#tdText") === "", nm("sent, the box is empty"));
  await go("#board/p/%E0%A4%A"); ok(/not in the latest data/.test(await page.innerText("#main")), nm("a wrong address says so")); await go("#board/nowhere"); ok(await page.locator(".d-area").count() === 8, nm("an unknown area shows home"));
  await go("#more"); ok(await page.isVisible('#main a[href="#balance"]') && !(await page.evaluate(() => document.body.classList.contains("dash"))) && !(await page.isVisible("#dScene")), nm("Balance is still there under More, and the other pages keep their look"));
  ok(!page.errs.length, nm("no script error"), page.errs.join("; ")); await page.context().close();
}
async function empty(browser){
  reset(true); const page = await open(browser, { viewport: { width: 390, height: 844 } }); await page.goto("http://127.0.0.1:" + server.address().port + "/planner.html#board"); await page.waitForSelector("#dPage"); await page.waitForTimeout(500);
  ok(/Nothing here yet/.test(await page.innerText("h1")) && await page.locator(".d-area").count() === 8 && !(await page.$(".d-pray")) && !page.errs.length, "a new user sees eight empty areas, no invented numbers and no invented prayer times", page.errs[0]); await page.context().close();
}
/* old data from the PC puts a warning on top: the headline moves down and still stands clear of the sun and the dunes */
async function stale(browser){
  for (const [w, h] of [[390, 844], [1440, 900]]) { reset(); const was = new Date(Date.now() - 80 * 6e4).toISOString(); files["desktop/portfolio.json"] = JSON.stringify({ ...PORT, at: was }); files["desktop/brief.json"] = JSON.stringify({ ...BRIEF, at: was });
    const page = await open(browser, { viewport: { width: w, height: h } }); await page.goto("http://127.0.0.1:" + server.address().port + "/planner.html#board"); await page.waitForSelector(".alert.on"); await page.waitForSelector(".d-area"); await page.waitForTimeout(400);
    ok(await page.evaluate(() => { const t = document.querySelector(".d-hero h1").getBoundingClientRect(), hit = e => { const r = e.getBoundingClientRect(); return r.width && r.left < t.right && r.right > t.left && r.top < t.bottom; }; return !hit(document.querySelector("#dScene circle")) && !hit(document.querySelector("#dScene g")); }), w + ": with old data the headline stands clear of the scene");
    ok(/minutes old/.test(await page.innerText(".alert")) && await page.isVisible(".alert [data-pmfresh]"), w + ": the warning and its button are there"); if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, "dash-stale-" + w + ".png") }); await page.context().close(); }
}
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), want = process.argv[3];
  for (const vp of [{ name: "phone", w: 390, h: 844, look: "dark" }, { name: "small", w: 360, h: 640, look: "light", opt: { reducedMotion: "reduce" } }, { name: "pc", w: 1440, h: 900, look: "light" }, { name: "parchment", w: 1024, h: 768, look: "mid" }, { name: "pcdark", w: 1440, h: 900, look: "dark" }]) {
    if (want && want !== vp.name) continue; reset(); try { await run(browser, vp); } catch (e) { ok(false, vp.name + ": ran to the end", e.message.split("\n").slice(0, 4).join(" ") + (e.stack.match(/e2e.js:\d+:\d+/g) || []).slice(0, 2)); } }
  if (!want || want === "phone") try { await empty(browser); } catch (e) { ok(false, "the empty app ran to the end", e.message.split("\n")[0]); }
  if (!want || want === "pc") try { await stale(browser); } catch (e) { ok(false, "the old data ran to the end", e.message.split("\n")[0]); }
  await browser.close(); server.close(); console.log(fails ? fails + " FAILED" : "ALL PASS"); process.exit(fails ? 1 : 0);
})();
