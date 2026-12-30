// The balance page in real Chromium with a fake GitHub and invented data: it stands beside the star, shows the star's own numbers,
// and a tick, its undo, a to-do and a decision go where they always went.
//   node tests/balance.e2e.js [app folder]        SHOTS=<folder> saves screenshots
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const APP = path.resolve(process.argv[2] || path.join(__dirname, "..")), MIME = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".webmanifest":"application/json" };
const server = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split("?")[0]); if (p === "/") p = "/planner.html"; const f = path.join(APP, p);
  if (!f.startsWith(APP) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "text/plain" }); s.end(fs.readFileSync(f)); });
const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"), day = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return iso(d); };
const all = [0,1,2,3,4,5,6], old = new Date(Date.now() - 20 * 864e5).toISOString();
const paper = (i, pct) => ({ id: "pp" + i, name: "Paper " + i, type: "paper", health: "green", why: [], phase: "1. Draft", progress: pct, next: "Write part " + i, window: { state: "working", name: "Paper " + i, last_seen: null }, rec: { status: "active", passed: pct / 10, total: 10, dates: {}, phases: [], tasks: [] } });
const PORT = { at: new Date().toISOString(), projects: [1,2,3,4,5,6].map(i => paper(i, i * 10)).concat([{ ...paper(7, 70), id: "tt1", name: "Course one", type: "teaching" }]), dormant: [], signoffs: [] };
const BRIEF = { at: new Date().toISOString(), needs: [{ q: "ask-9", kind: "ask", project: "Paper 2", pid: "pp2", text: "Which figure goes first?", options: ["The map", "The chart"], rec: "The map", detail: { why: "It is clearer" } }], tiles: [] };
const EVIL = 'Read <img src=x onerror="window.hacked=1">';
const LIFE = [
  { op: "set", id: "stretch", n: "Stretch", area: "health", kind: "routine", days: all, at: old }, { op: "done", id: "stretch", day: day(-1), at: old }, { op: "done", id: "stretch", day: day(-2), at: old },
  { op: "set", id: "pages", n: EVIL, area: "faith", kind: "routine", days: all, at: old },
  { op: "set", id: "weight", n: "Weight", area: "health", kind: "measure", target: 70, unit: "kg", at: old }, { op: "log", id: "weight", day: day(-9), v: 80, at: old }, { op: "log", id: "weight", day: day(-1), v: 75, at: old },
  { op: "set", id: "talk", n: "A far talk", area: "work", kind: "event", date: day(40), at: old },
  { op: "conf", v: { lat: 20, lng: 40, goal: "Write the big book" }, at: old }];
const BOARD = { updated: day(0), headline: "", apex: "", domains: [{ id: "research", n: "Research", c: "--research" }], goals: [], threads: [], events: [], open: [], week: all.map(() => []) };
let files, puts, fails = 0; const b64 = t => Buffer.from(t, "utf8").toString("base64"), ok = (c, m, d) => { console.log((c ? "PASS " : "FAIL ") + m + (c || d == null ? "" : "  " + d)); if (!c) fails++; };
function reset(){ puts = []; files = { "data/life.jsonl": LIFE.map(o => JSON.stringify(o)).join("\n") + "\n", "data/board.json": JSON.stringify(BOARD), "desktop/portfolio.json": JSON.stringify(PORT), "desktop/brief.json": JSON.stringify(BRIEF), "data/todos.jsonl": JSON.stringify({ id: "td-1", text: "Buy the notebook", at: old }) + "\n" }; }
async function open(browser, opt){
  const ctx = await browser.newContext({ locale: "en-GB", serviceWorkers: "block", ...opt }), page = await ctx.newPage(); page.errs = []; page.on("pageerror", e => page.errs.push(String(e))); page.setDefaultTimeout(8000);
  await page.addLocatorHandler(page.locator("#gov"), () => page.locator("#gov button").click());
  await ctx.route("https://api.github.com/**", r => { const q = r.request(), p = new URL(q.url()).pathname.replace(/^\/repos\/[^/]+\/[^/]+/, ""), json = (c, o) => r.fulfill({ status: c, contentType: "application/json", body: JSON.stringify(o) });
    if (!p.startsWith("/contents/")) return json(200, []); const f = decodeURIComponent(p.slice(10));
    if (q.method() === "GET") return files[f] != null ? json(200, { sha: "s", size: files[f].length, content: b64(files[f]), encoding: "base64" }) : json(404, {});
    const t = Buffer.from(JSON.parse(q.postData()).content, "base64").toString("utf8"); puts.push(f); files[f] = t; return json(200, { content: { sha: "s2" } }); });
  await ctx.route(/fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
  await page.addInitScript(() => { if (!localStorage.getItem("planner.token")) { localStorage.setItem("planner.token", '"t"'); localStorage.setItem("planner.repo", "me/p"); } });
  return page;
}
const look = (p, f, a) => p.evaluate(([f, a]) => { const L = BAL.look(); return new Function("L", "a", "return " + f)(L, a); }, [f, a]);
const hit = (p, f) => look(p, "(function(){ var h = L.hits.filter(function(q){ return " + f + "; })[0]; return h && {x:h.x, y:h.y, r:h.r}; })()");
const dones = () => files["data/life.jsonl"].trim().split("\n").map(l => JSON.parse(l)).filter(o => o.op === "done" && o.day === day(0));
async function until(f, n = 60){ for (let i = 0; i < n; i++) { if (await f()) return true; await new Promise(r => setTimeout(r, 100)); } return false; }

async function run(browser, vp){
  const page = await open(browser, { viewport: { width: vp.w, height: vp.h }, ...(vp.opt || {}) }), nm = m => vp.name + ": " + m, base = "http://127.0.0.1:" + server.address().port + "/planner.html";
  const shot = n => process.env.SHOTS ? page.screenshot({ path: path.join(process.env.SHOTS, "balance-" + vp.name + "-" + n + ".png") }) : null, rest = ms => page.waitForTimeout(ms);
  await page.goto(base); await page.waitForSelector("#sStage", { state: "attached", timeout: 8000 }); ok(true, nm("the app still opens on the star"));
  const tabs = await page.$$eval("#nav a", l => l.map(a => a.textContent.trim().replace(/\d+$/, "")));
  ok(tabs[0] === "Star" && !tabs.includes("Balance") && tabs.length === 7, nm("seven names in the bar, Balance is under More"), tabs.join());
  ok(await page.$$eval("#nav a", l => l.every((a, i) => a.scrollWidth <= a.clientWidth + 1 && a.getBoundingClientRect().right <= innerWidth + .5)), nm("every name in the bar fits its place"));
  const pct = await page.evaluate(() => { const A = starModel(plModel()); return Object.fromEntries(LIFE_AREAS.map(d => [d.k, A[d.k].pct])); });
  await page.click('#nav a[href="#more"]'); await page.click('#main a[href="#balance"]'); await page.waitForSelector("#bCv"); await rest(1500); await shot("home");
  ok(await page.evaluate(() => !document.querySelector("#sStage") && document.documentElement.scrollWidth <= innerWidth), nm("the page draws with no sideways scroll"));
  const got = await look(page, "L.val"); ok(Object.keys(pct).every(k => pct[k] == null ? got[k] == null : Math.abs(got[k] * 100 - pct[k]) < .6), nm("each shape holds the same percent as the star"), JSON.stringify([pct, got]));
  ok(got.comm == null && pct.work > 0, nm("an empty area has no share"));
  const place = await look(page, "{h:L.hits.filter(function(q){return q.k}).map(function(q){return [q.x, q.y, q.r, q.k]}), LY:L.LY}"), top = await page.$eval("#bLab", b => b.getBoundingClientRect().top);
  ok(place.h.length === 8 && place.h.every(q => q[0] - q[2] > -14 && q[0] + q[2] < vp.w + 14 && q[1] + q[2] * .8 < top && q[1] - q[2] > place.LY - 8), nm("all eight shapes stand between the top line and the words"), JSON.stringify([place, top]));
  if (vp.w > 900) ok(await page.$eval(".brand", b => getComputedStyle(b).color === getComputedStyle(document.querySelector("#bLab")).color), nm("the top bar takes the ink of the hour"));
  /* names, goal */
  await page.click("#bNames"); ok(/Fuller means more/.test(await page.innerText("#bLab")), nm("Names explains the picture")); await rest(150); await shot("names"); await page.click("#bNames");
  let h = await hit(page, "q.goal"); if (h) { await page.mouse.click(h.x, h.y + 8); ok(/Write the big book/.test(await page.innerText("#bLab")), nm("the weight in the middle is the goal")); await page.mouse.click(vp.w / 2 + 1, h.y + 8); }
  /* the next thing: a tick is written, shown and taken back */
  for (let i = 0; i < 9 && !/Stretch/.test(await page.innerText("#bLab")); i++) await page.click("#bNext");
  ok(/Stretch/.test(await page.innerText("#bLab")), nm("the arrow walks through what waits today"));
  const seen = []; for (let i = 0; i < 4; i++) { seen.push(await page.innerText("#bLab b")); await page.click("#bNext"); }
  ok(new Set(seen).size === 4 && seen.includes("Which figure goes first?") && seen.includes("Buy the notebook") && seen.includes(EVIL), nm("a routine, a card and a to-do all wait there"), seen.join("|"));
  ok(!(await page.evaluate(() => window.hacked)) && !(await page.$("#bLab img")), nm("a name is shown as text, never as page code"));
  await page.click(".b-do"); ok(await until(() => dones().length === 1), nm("a tick lands in life.jsonl for today")); ok(/Done/.test(await page.innerText("#bLab")) && await page.isVisible("[data-bundo]"), nm("it says Done and offers Undo"));
  await rest(900); ok((await look(page, "L.val.health")) * 100 > pct.health, nm("the shape fills a little more"));
  await page.click("[data-bundo]"); ok(await until(() => dones().length === 2 && dones()[1].undo === true), nm("Undo writes the tick back"));
  /* a card opens its own sheet; nothing is written by opening it */
  for (let i = 0; i < 9 && !/Which figure/.test(await page.innerText("#bLab")); i++) await page.click("#bNext");
  const before = puts.length; await page.click(".b-do"); await page.waitForSelector("#sheet.on"); ok(/The map/.test(await page.innerText("#sheet")) && puts.length === before, nm("a decision opens its card with the options")); await page.click("#sheet [data-close]");
  /* a to-do */
  for (let i = 0; i < 9 && !/notebook/.test(await page.innerText("#bLab")); i++) await page.click("#bNext");
  await rest(1900); await page.click(".b-do"); ok(await until(() => puts.includes("data/todos.jsonl")), nm("a to-do is ticked in todos.jsonl"));
  /* an area: the week and the things without a day */
  await rest(300); h = await hit(page, "q.k === 'health'"); await page.mouse.click(h.x, h.y - h.r * .3); await page.waitForFunction(() => location.hash === "#balance/health"); await rest(1400); await shot("health");
  const wk = await look(page, "L.S.wk.map(function(d){return d.map(function(j){return j.st}).join()})"), dw = new Date().getDay(); ok(wk[dw] === "today" && wk.slice(dw + 1).every(s => s === "ahead") && wk.every(Boolean), nm("the week shows each day"), wk.join("|"));
  ok(/Stretch/.test(await page.innerText("#bLab")), nm("the words speak of what is open today"));
  h = await hit(page, "q.pick && q.pick.group"); await page.mouse.click(h.x, h.y); ok(/Weight/.test(await page.innerText("#bLab")) && await page.isVisible('#bLab a[href^="#star/health/"]'), nm("a measure opens its page on the star"));
  await page.evaluate(() => plDraw()); ok(/Weight/.test(await page.innerText("#bLab")), nm("a redraw keeps what was chosen"));
  /* a swipe goes to the area beside, back goes up */
  await page.mouse.move(vp.w * .7, vp.h * .5); await page.mouse.down(); await page.mouse.move(vp.w * .35, vp.h * .5, { steps: 5 }); await page.mouse.up(); ok(await page.evaluate(() => location.hash) === "#balance/family", nm("a swipe goes to the next area"));
  await page.evaluate(() => { location.hash = "#balance/comm"; }); await page.waitForSelector("#bLab [data-lifeadd=comm]"); await page.click("#bLab [data-lifeadd]"); await page.waitForSelector("#sheet.on"); ok(true, nm("an empty area offers to add the first thing")); await page.click("#sheet [data-close]");
  await page.evaluate(() => { location.hash = "#balance/work"; }); await rest(1400); await shot("work"); ok(await look(page, "L.hits.filter(function(q){return q.pick}).every(function(q){return q.x - q.r > 0 && q.x + q.r < a})", vp.w), nm("the kinds of work stand inside the screen"));
  ok(await look(page, "L.S.wk === null && L.S.rest.some(function(q){return q.n === 'A far talk'})"), nm("an event of another week is shown without an empty calendar"));
  h = await hit(page, "q.pick && q.pick.group && q.pick.group.n === 'Papers'"); await page.mouse.click(h.x, h.y); await page.waitForFunction(() => location.hash === "#balance/work/Papers"); await rest(1400); await shot("papers");
  ok(await look(page, "L.hits.filter(function(q){return q.pick}).length") === 6, nm("a kind of work holds its projects")); ok(/Paper 2/.test(await page.innerText("#bLab")) && await page.isVisible('#bLab [data-d="ask-9"]'), nm("the project with a question comes first"));
  ok(await look(page, "L.hits.every(function(q){return q.y + q.r < a})", await page.$eval("#bLab", b => b.getBoundingClientRect().top + 14)), nm("its shapes stay above the words"));
  await page.click("#bBack"); ok(await page.evaluate(() => location.hash) === "#balance/work", nm("Back goes one level up")); await page.click("#bBack");
  /* the keyboard */
  await page.focus('#bKeys a[href="#balance/faith"]'); await page.keyboard.press("Enter"); ok(await page.evaluate(() => location.hash) === "#balance/faith", nm("an area opens from the keyboard"));
  await page.evaluate(() => { location.hash = "#balance/nowhere/%E0%A4%A"; }); await rest(200); ok(await page.isVisible("#bLab") && !/could not be drawn/.test(await page.innerText("body")), nm("a wrong address shows the whole mobile"));
  /* the sun can be moved to see another hour, and goes back */
  await page.evaluate(() => { location.hash = "#balance"; }); await rest(900); const s = await look(page, "[L.sun, L.LY, L.hour]"), far = s[2] > 12 ? vp.w * .2 : vp.w * .8;
  await page.mouse.move(s[0], s[1]); await page.mouse.down(); await page.mouse.move(far, s[1], { steps: 4 }); const moved = await look(page, "L.hour"); await shot("sun"); await page.mouse.up(); ok(Math.abs(moved - s[2]) > 3 && await until(async () => Math.abs(await look(page, "L.hour") - s[2]) < .2), nm("the sun can be moved and comes back to now"));
  if (vp.w < 700) { await page.mouse.move(60, vp.h - 175); await page.mouse.down(); await page.mouse.move(330, vp.h - 175, { steps: 6 }); await shot("spin"); await page.mouse.up(); }
  /* leaving */
  await page.click('#nav a[href="#star"]'); await page.waitForSelector("#sStage"); await rest(300); ok(!(await look(page, "L.running")) && !(await page.evaluate(() => document.body.classList.contains("hung"))), nm("leaving the page stops it and gives the look back"));
  ok(!page.errs.length, nm("no script error"), page.errs.join("; ")); await page.context().close();
}
/* the smaller faults a review found, each kept away by its own check */
async function odd(browser){
  const base = "http://127.0.0.1:" + server.address().port + "/planner.html", add = l => { files["data/life.jsonl"] += l.map(o => JSON.stringify({ at: old, ...o })).join("\n") + "\n"; }, set = (id, n, o) => ({ op: "set", id, n, ...o });
  reset(); add([set("doc", "Doctor visit", { area: "health", kind: "event", date: day(20) }), set("k0", "constructor", { area: "know", kind: "aim", st: ["a", "b"] }), ...[1,2,3,4,5,6,7,8,9,10].map(i => set("k" + i, "Aim " + i, { area: "know", kind: "aim", st: ["a", "b"] })), set("yday", "Yesterday's talk", { area: "comm", kind: "event", date: day(-1) })]);
  let page = await open(browser, { viewport: { width: 1024, height: 768 } }); await page.goto(base + "#balance"); await page.waitForSelector("#bCv"); await page.waitForFunction(() => BAL.look().moves.length > 3);
  for (const h of ["#star", "#balance"]) { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(300); ok(await page.$$eval("#nav a", l => l.every(a => a.getBoundingClientRect().right <= innerWidth)) && await page.$eval(".top", t => t.offsetHeight) < 70, "1024 wide: all seven names in one row on " + h); }
  await page.evaluate(() => { location.hash = "#balance/health"; }); ok(await look(page, "L.S.rest.some(function(q){return q.n === 'Doctor visit'})"), "an event of another week hangs below a busy week");
  await page.evaluate(() => { location.hash = "#balance/know"; }); await page.waitForTimeout(500); ok(await look(page, "L.S.rest.length") === 11 && await page.locator("#bKeys button").count() === 11 && !page.errs.length, "more kinds than fit are all in the list, and a kind called constructor draws", page.errs[0]);
  if (new Date().getDay() > 0) { await page.evaluate(() => { location.hash = "#balance/comm"; }); ok(await look(page, "L.S.wk.every(function(d){return d.every(function(j){return j.st !== 'missed'})}) && L.val.comm === 1"), "an event that has passed is not called missed"); }
  await page.evaluate(() => { location.hash = "#balance"; }); await page.waitForTimeout(200);
  for (let i = 0; i < 9 && !/Stretch/.test(await page.innerText("#bLab")); i++) await page.click("#bNext");
  await page.evaluate(() => new Promise(r => { document.querySelector(".b-do").click(); setTimeout(() => { document.querySelector("[data-bundo]").click(); setTimeout(r, 100); }, 350); }));
  ok(await page.evaluate(() => !lifeDone(LS.items.stretch, localDay())) && !(await page.$("[data-bundo]")), "a quick Undo is heard");
  ok(/Stretch/.test(await page.innerText("#bLab")), "after Undo the words go back to the same thing", await page.innerText("#bLab"));
  for (let i = 0; i < 9 && !/notebook/.test(await page.innerText("#bLab")); i++) await page.click("#bNext");
  await page.evaluate(() => { lifeWrite({ op: "set", id: "fresh", n: "Just now", area: "own", kind: "routine", days: [0,1,2,3,4,5,6], start: "00:00", end: "23:59" }); plDraw(); });
  ok(/notebook/.test(await page.innerText("#bLab")) && await look(page, "L.moves[0].id") === "fresh", "what he is looking at stays when something new comes in front");
  await page.waitForTimeout(1900); for (let i = 0; i < 9 && !/Just now/.test(await page.innerText("#bLab")); i++) await page.click("#bNext"); await page.click(".b-do"); await page.waitForTimeout(100); await page.evaluate(() => { location.hash = "#today"; }); await page.waitForTimeout(4900); ok(!page.errs.length, "leaving right after a tick raises no error", page.errs[0]); await page.context().close();
  /* a Sunday morning: last night's routine lies in the week before, and can still be ticked in its area */
  reset(); add([set("sleep", "Sleep early", { area: "own", kind: "routine", days: [0,1,2,3,4,5,6], start: "23:00", end: "07:30", at: "2026-01-01T00:00:00Z" })]);
  page = await open(browser, { viewport: { width: 844, height: 390 } }); await page.clock.setFixedTime(new Date(2027, 0, 3, 8, 0)); await page.goto(base + "#balance/own"); await page.waitForFunction(() => /Sleep early/.test((document.querySelector("#bLab") || {}).innerText)); await page.click(".b-do");
  ok(await until(() => /"id":"sleep","day":"2027-01-02"/.test(files["data/life.jsonl"])), "on Sunday morning last night's routine is ticked for Saturday"); await page.waitForTimeout(400); await page.clock.setFixedTime(new Date(2027, 0, 3, 8, 1)); await page.click("[data-bundo]"); await page.waitForTimeout(200); ok(/Sleep early/.test(await page.innerText("#bLab")) && await page.isVisible(".b-do"), "after its Undo it can be ticked again"); await page.context().close();
}
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  for (const vp of [{ name: "phone", w: 390, h: 844 }, { name: "small", w: 360, h: 640, opt: { reducedMotion: "reduce" } }, { name: "pc", w: 1440, h: 900, opt: { colorScheme: "light" } }]) { reset(); try { await run(browser, vp); } catch (e) { ok(false, vp.name + ": ran to the end", e.message.split("\n").slice(0,4).join(" ") + (e.stack.match(/e2e.js:\d+:\d+/g)||[]).slice(0,2)); } }
  try { await odd(browser); } catch (e) { ok(false, "the smaller checks ran to the end", e.message.split("\n").slice(0, 3).join(" ") + (e.stack.match(/e2e.js:\d+/g) || [])[0]); }
  await browser.close(); server.close(); console.log(fails ? fails + " FAILED" : "ALL PASS"); process.exit(fails ? 1 : 0);
})();
