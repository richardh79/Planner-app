// The star page in real Chromium with a fake GitHub and invented data: the river and the spiral show the same stars, a tap opens the
// glass panel with everything about a project, a job done from it goes where it always went, and its star is lit.
//   node tests/sky.e2e.js [app folder] [phone|small|pc|still]        SHOTS=<folder> saves screenshots
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const APP = path.resolve(process.argv[2] || path.join(__dirname, "..")), MIME = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".webmanifest":"application/json" };
const server = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split("?")[0]); if (p === "/") p = "/planner.html"; const f = path.join(APP, p);
  if (!f.startsWith(APP) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "text/plain" }); s.end(fs.readFileSync(f)); });
const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"), day = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return iso(d); };
const all = [0,1,2,3,4,5,6], old = new Date(Date.now() - 90 * 864e5).toISOString(), EVIL = 'Read <img src=x onerror="window.hacked=1">';
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const NAMES = ["Quiet rooms", "Night buses", "Paper maps", "Tea study", "Old bridges", "Bird count", "Light and sleep", "Rain gauge", "River names", "School walks", "Clay roofs", "Market sounds", "Lamp oil", "Salt roads", "Winter bees", "Long stairs", "Harbour logs", "Wind towers"];
const STEPS = ["Write the outline", "Read forty papers", "Ask for approval", "Measure twelve rooms", "Clean the numbers", "First figures", "Write the methods", "Write the results", "Final figures", "Friend reads it", "Correct the draft", "Send it", "Answer reviewers", "Publish"];
const plan = d => "## 0. Plan (passed)\n" + STEPS.map((t, i) => (i === 3 ? "## 1. Collect (active)\n" : i === 6 ? "## 2. Write (planned)\n" : i === 11 ? "## 3. Submit (planned)\n" : "") + "- [" + (i < d ? "x" : i === d ? "~" : " ") + "] " + t + " (" + (i % 3 ? "assistant" : "author") + ")").join("\n");
const proj = (i, done, more) => ({ id: "pp" + i, name: NAMES[i], type: i % 6 === 5 ? "teaching" : i % 6 === 4 ? "app" : "paper", health: "green", why: [], phase: "1. Collect", progress: Math.round(done / 14 * 100), next: STEPS[done] || "", window: { state: i % 3 ? "idle" : "working", name: "w", last_seen: null },
  rec: { status: "active", passed: done, total: 14, updated: day(-1), trend: [10, 12, 15, 20, 22, 28, 30, 40], dates: { started: day(-30 - i * 9), due: day(20 + i * 6), p50: day(18 + i * 7), p85: day(22 + i * 8) },
    phases: [{ title: "0. Plan", status: done > 2 ? "passed" : "active", gate: true, gate_passed: done > 2 ? day(-20 - i * 4) : null, done: Math.min(3, done), total: 3 }, { title: "1. Collect", status: done > 5 ? "passed" : "active", gate: true, done: Math.max(0, Math.min(3, done - 3)), total: 3 }, { title: "2. Write", status: "planned", gate: false, done: Math.max(0, done - 6), total: 5 }, { title: "3. Submit", status: "planned", gate: false, done: 0, total: 3 }],
    tasks: i === 0 ? [{ id: "ten", title: "First figures", phase: "p1", blocks: 2, critical: true, status: "planned" }] : [], top_risks: [], risk_count: 1, decisions: [], doc_plan: plan(done), doc_status: "# Status\nFine", ...(more || {}) } });
const PORT = { at: new Date().toISOString(), projects: seq(18, i => proj(i, 1 + i * 5 % 12)).map((p, i) => i ? p : proj(0, 5)).concat([{ ...proj(3, 14, { status: "done", closed: { date: day(-12), left: 0 } }), id: "old1", name: "Finished letter" }]), dormant: [], signoffs: [] };
const BRIEF = { at: new Date().toISOString(), needs: [{ q: "ask-9", kind: "ask", project: "Quiet rooms", pid: "pp0", text: "Which figure goes first?", options: ["The map", "The chart"], rec: "The map", detail: { why: "It is clearer" } }], tiles: [] };
const rt = (id, n, area, o, done) => [{ op: "set", id, n, area, kind: "routine", days: all, at: old, ...o }].concat((done || []).map(d => ({ op: "done", id, day: day(-d), at: old })));
const LIFE = [...rt("stretch", "Stretch", "health", {}, [1, 2, 3, 5, 8, 9, 13, 20]), ...rt("walk", "Walk 30 minutes", "health", { start: "23:58" }, [2, 4, 7]), ...rt("evil", EVIL, "faith", { start: "00:00" }, [1,2,3,4,5,6,9,11,15,22,30]), ...rt("noon", "Midday prayer", "faith", { start: "12:00" }, [1,2,3]), ...rt("dinner", "Dinner together", "family", { start: "19:15" }, [0,1,2,4,5]),
  ...rt("spend", "Write down spending", "wealth", { start: "21:00" }, [1,2,3,5]), ...rt("draw", "Draw for an hour", "own", { start: "22:00" }, [3]), ...rt("pages", "Read 20 pages", "know", { start: "21:30" }, [1,2,3,5,6]),
  { op: "set", id: "lang", n: "A language course", area: "know", kind: "aim", st: ["Not started", "First book", "Second book", "Speak it"], stage: 1, at: old },
  { op: "set", id: "weight", n: "Weight", area: "health", kind: "measure", target: 70, unit: "kg", at: old }, { op: "log", id: "weight", day: day(-29), v: 80, at: old }, { op: "log", id: "weight", day: day(-1), v: 75, at: old },
  { op: "set", id: "talk", n: "A talk", area: "comm", kind: "event", date: day(3), start: "18:00", at: old }, { op: "set", id: "far", n: "A far trip", area: "family", kind: "event", date: day(80), at: old }, { op: "map", id: "pp6", area: "hide", at: old }, { op: "conf", v: { lat: 20, lng: 40 }, at: old }];
const TH = { id: "th1", n: "Museum visit plan", dom: "teaching", st: ["Idea", "Draft", "Done"], at: 1, tag: "", why: "", goal: "", files: [], next: "Ask for a day", c: "--teaching" };
const BOARD = { updated: day(0), headline: "", apex: "Leave good work behind", domains: [{ id: "research", n: "Research", c: "--research" }, { id: "teaching", n: "Teaching", c: "--teaching" }], goals: [], threads: [TH], events: [], open: [], week: all.map(() => []) };
const TODOS = [{ id: "td-1", text: "Buy the notebook", due: day(0), at: old }, { id: "td-2", text: "Late letter", project: "pp3", due: day(-2), at: old }, { id: "td-3", text: "Pay the bill", due: day(4), at: old }, { id: "td-5", text: "Of a hidden one", project: "pp6", due: day(0), at: old }];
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

const VP = { phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }, small: { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true }, pc: { viewport: { width: 1440, height: 900 } }, still: { viewport: { width: 390, height: 844 }, reducedMotion: "reduce" } };
(async () => {
  await new Promise(r => server.listen(0, r)); const base = "http://localhost:" + server.address().port + "/", browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  for (const name of process.argv[3] ? [process.argv[3]] : Object.keys(VP)) {
    reset(); const V = name + ": ", page = await open(browser, { ...VP[name], colorScheme: "light" }), narrow = VP[name].viewport.width < 900;
    const hash = () => page.evaluate(() => location.hash), txt = async s => (await page.textContent(s)) || "", wait = ms => page.waitForTimeout(ms), shot = n => process.env.SHOTS ? page.screenshot({ path: path.join(process.env.SHOTS, name + "-" + n + ".png") }) : null;
    const rest = async () => { await page.waitForFunction(() => { const p = SKY.peek(); return !p.flying && !p.morphing; }, null, { timeout: 12000 }).catch(() => {}); await wait(450); };
    const go = async h => { await page.evaluate(x => { location.hash = x; }, h); await wait(500); await rest(); };
    const tap = async (x, y) => { await page.mouse.click(x, y); await wait(500); };
    const at = (l, s) => page.evaluate(([a, b]) => SKY.peek().at(a, b), [l, s]);
    const nameOf = k => page.evaluate(q => { const b = SKY.peek().boxes.find(z => z.key === q); return b ? [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2] : null; }, k);
    const inView = s => page.locator(s).evaluate(e => { const b = e.getBoundingClientRect(), n = document.getElementById("nav").getBoundingClientRect(); return b.top >= 0 && b.left >= 0 && b.right <= innerWidth && b.bottom <= (n.top > innerHeight / 2 ? n.top : innerHeight) + 1; });
    await page.goto(base + "#star"); await page.waitForSelector("#sSky"); await page.waitForFunction(() => SKY.peek().lines.length > 5); await wait(2600);
    await page.evaluate(() => { const b = document.querySelector("#gov button"); if (b) b.click(); }); await wait(400);

    /* what is in the sky */
    const m = await page.evaluate(() => { const p = SKY.peek(), n = Date.now(), all = [].concat(...p.lines.map(l => l.s)); return { shape: p.shape, view: p.view, lines: p.lines.length, bad: all.filter(s => s.done && s.u > 0 || !s.done && s.u < 0).length, nan: all.filter(s => !isFinite(s.x) || !isFinite(s.y)).length, hidden: p.lines.some(l => l.id === "pp6") || all.some(s => /hidden/.test(s.n)), done: p.lines.find(l => l.id === "pp0").s.filter(s => s.done).length, old: p.lines.find(l => l.id === "old1").s.every(s => s.done) }; });
    ok(m.shape === "river" && m.view === "all" && m.lines > 25, V + "the page opens on the river, all of time in view", JSON.stringify(m));
    ok(!m.bad && !m.nan, V + "every finished step is before today and every open one after it", JSON.stringify(m)); ok(m.done === 5 && m.old, V + "a project has as many lit stars as finished steps, and a closed one is all lit");
    ok(!m.hidden, V + "a hidden project and its to-dos are not in the sky"); ok(!(await page.evaluate(() => window.hacked)) && await page.locator("#sPage img").count() === 0, V + "a hostile name stays text");
    const side = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(await side() <= 0, V + "no sideways scroll");
    ok(await page.evaluate(() => document.documentElement.dataset.theme) === "dark" && await page.evaluate(() => getRaw("pl.theme")) !== "dark", V + "it is night on this page, and the look he chose is not changed");
    await shot("home");

    /* the switch */
    await page.click('[data-sshape="spiral"]'); await wait(1600); await rest(); const sp = await page.evaluate(() => { const p = SKY.peek(), g = p.region, x = (g.l + g.r) / 2, y = (g.t + g.b) / 2, d = s => Math.hypot(s.x - x, s.y - y), l = p.lines.find(z => z.id === "pp0").s; return { shape: p.shape, saved: localStorage.getItem("pl.sky"), past: Math.min(...l.filter(s => s.done).map(d)), next: Math.min(...l.filter(s => !s.done && !s.press).map(d)) }; });
    ok(sp.shape === "spiral" && /spiral/.test(sp.saved) && sp.next < sp.past, V + "the spiral puts the same stars round the goal: the past outside, the future inside", JSON.stringify(sp));
    ok(await page.getAttribute('[data-sshape="spiral"]', "aria-pressed") === "true" && await page.getAttribute('[data-sshape="river"]', "aria-pressed") === "false", V + "the switch says which one is on"); await shot("spiral");
    await go("#star/work/Papers/pp0"); await page.click('[data-sshape="river"]'); await wait(1600); ok(await hash() === "#star/work/Papers/pp0" && /Quiet rooms/.test(await txt("#sPanel h1")), V + "switching keeps the project he is in");
    await page.click('[data-sshape="spiral"]'); await wait(300); await page.reload(); await page.waitForFunction(() => window.SKY && SKY.peek().lines.length > 5); await wait(2000); ok(await page.evaluate(() => SKY.shape()) === "spiral", V + "the choice is still there on the next opening");
    await page.evaluate(() => { const b = document.querySelector("#gov button"); if (b) b.click(); });

    for (const shape of ["spiral", "river"]) {
      const S = V + shape + ": "; await page.click('[data-sshape="' + shape + '"]'); await go("#star"); await wait(1200);
      for (const v of ["past", "today", "future", "all"]) { await page.click('[data-sview="' + v + '"]'); await wait(300); await rest(); const r = await page.evaluate(() => { const p = SKY.peek(), g = p.region, c = p.at("pp0", "ten") || [0, 0]; return { view: p.view, names: p.boxes.filter(b => /^a\d$/.test(b.key)).length, over: p.boxes.some((a, i) => p.boxes.some((b, j) => j > i && a.key && b.key && a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1])), out: p.boxes.filter(b => b.key && (b[0] < g.l - 1 || b[2] > g.r + 1 || b[1] < g.t - 1 || b[3] > g.b + 1)).length }; });
        ok(r.view === v && r.names >= 6 && !r.over && !r.out, S + v + " shows its part of time, with names that do not cover each other or leave the sky", JSON.stringify(r)); }
      /* a finger on a name, a star, the goal, nothing */
      let p = await nameOf("a0"); await tap(...p); await rest(); ok(await hash() === "#star/work", S + "a tap on the name of an area opens it (" + await hash() + ")");
      ok(/in all/.test(await txt("#sPanel .s-nums")) && /Waits for you today · 3/.test(await txt("#sPanel")), S + "the glass shows the numbers of the area and what waits in it"); await shot(shape + "-area");
      await go("#star/work/Papers/pp0"); ok(await inView("#sPanel h1") && await inView("#sPanel .s-nums"), S + "a project opens in the glass with its numbers in sight");
      const nums = (await txt("#sPanel .s-nums")).replace(/\s+/g, " "); ok(/36%so far5\/14steps30days in/.test(nums), S + "how far, how many steps, how many days (" + nums + ")");
      ok(/Where it stands1\. Collect, 2 of 3 steps/.test(await txt(".s-where")) && await page.locator(".s-ph i").count() === 4, S + "and where it stands, phase by phase");
      p = await page.evaluate(() => { const q = SKY.peek(), g = q.region, l = q.lines.find(z => z.id === "pp0"), s = l.s.filter(z => !z.press && z.x > g.l + 10 && z.x < g.r - 10 && z.y > g.t + 24 && z.y < g.b - 6 && SKY.hit(z.x, z.y) === z)[0]; return s ? [s.x, s.y, s.n] : null; });
      if (p) await tap(p[0], p[1]); ok(p && await page.locator(".s-step").count() === 1 && (await txt(".s-step b")) === p[2], S + "a tap on a star opens that step (" + (p && p[2]) + ")");
      ok(await inView(".s-step"), S + "its card is in sight"); await shot(shape + "-step");
      const o = await page.evaluate(() => { const g = SKY.peek().region; for (let y = g.t + 40; y < g.b - 10; y += 9) for (let x = g.l + 12; x < g.r - 12; x += 13) if (!SKY.hit(x, y)) return [x, y]; return null; });
      if (o) { await tap(...o); ok(await page.locator(".s-step").count() === 0 && await hash() === "#star/work/Papers/pp0", S + "a tap on empty sky puts the star away"); await rest(); const o2 = await page.evaluate(() => { const g = SKY.peek().region; for (let y = g.t + 40; y < g.b - 10; y += 9) for (let x = g.l + 12; x < g.r - 12; x += 13) if (!SKY.hit(x, y)) return [x, y]; return null; }); if (o2) await tap(...o2); ok(o2 && await hash() === "#star/work/Papers", S + "and the next one goes up (" + await hash() + ")"); } else ok(false, S + "there is empty sky to tap");
      await go("#star"); p = await nameOf("goal"); if (p) await tap(...p); ok(p && await page.locator("#lgT").count() === 1 && await page.inputValue("#lgT") === "Leave good work behind", S + "a tap on the goal opens its words"); await page.evaluate(() => closeSheet()); await wait(300);
    }

    /* everything about a project, on this page */
    await go("#star/work/Papers/pp0"); if (narrow) { await page.click(".s-grip"); await wait(500); }
    for (const [k, w, re] of [["g", "Timeline", /1\. Collect/], ["k", "Tasks", /New to-do/], ["l", "Links", /Plan phases/i], ["f", "Files", /Project plan/]]) { await page.click('[data-spart="' + k + '"]'); await wait(350); ok(re.test(await txt("#sPanel .s-fold.on:has([data-spart='" + k + "']) .s-part")), V + w + " opens inside the glass"); }
    ok(await page.locator(".s-scroll").evaluate(e => e.scrollWidth - e.clientWidth) <= 0 && await side() <= 0, V + "and nothing in it runs off the side");
    ok(await page.evaluate(() => { const ids = [...document.querySelectorAll("#sPanel [id]")].map(e => e.id); return new Set(ids).size === ids.length; }), V + "no field stands twice"); await shot("parts");
    await page.fill("#pmText, #sPanel .pmadd input[type=text], #sPanel .pmadd input:not([type])", "Sharpen the pencils").catch(() => {}); await page.evaluate(() => { document.activeElement.blur(); sSig = ""; plDraw(); }); await wait(300);
    ok(await page.evaluate(() => [...document.querySelectorAll("#sPanel input")].some(i => i.value === "Sharpen the pencils")), V + "words not yet sent stay when the page draws itself again");
    await page.click("#sPanel [data-pmadd]"); ok(await until(() => recs("data/todos.jsonl").some(l => l.text === "Sharpen the pencils" && l.project === "pp0")), V + "a to-do written here is saved under this project");
    ok(await until(() => page.evaluate(() => SKY.peek().lines.find(l => l.id === "pp0").s.some(s => s.n === "Sharpen the pencils"))), V + "and becomes a star of its line");
    await page.evaluate(() => { sParts = Object.create(null); sSheet.open = false; plDraw(); });

    /* a job done from the sky lights its star, and lands where it always did */
    await go("#star/next"); await page.evaluate(() => sSee(FLY.steps.find(s => s.t === "Late letter"))); await wait(700); await rest();
    ok(await hash() === "#star/work/Papers/pp3" && /Late since/.test(await txt(".s-step small")) && await inView(".s-step .s-go"), V + "a move in the list leads to its star, with its button in sight (" + await hash() + ")");
    const b = await page.locator(".s-step .s-go").boundingBox(); await page.mouse.click(b.x + 20, b.y + 15); await wait(200); await page.mouse.click(b.x + 20, b.y + 15);
    ok(await until(() => recs("data/todos.jsonl").some(l => l.id === "td-2" && l.done)), V + "Done writes the to-do as done"); await wait(150); const fx = await page.evaluate(() => [SKY.peek().fx, document.getElementById("sSay").textContent]);
    ok(/Late letter/.test(fx[1]), V + "the sky says which star was lit (" + fx + ")"); await wait(900);
    ok(recs("data/todos.jsonl").filter(l => l.id === "td-2" && l.done != null).length === 1 && await page.evaluate(() => !!SKY.peek().lines.find(l => l.id === "pp3").s.find(s => s.id === "td-2").done), V + "a double tap counts once, and the star stays lit");
    await go("#star/health"); const n0 = recs("data/life.jsonl").length; if (narrow) await page.evaluate(() => { sToggle(true); }); await wait(400);
    await page.locator('#sPanel .btn[data-lifetick="stretch"]').first().click(); ok(await until(() => recs("data/life.jsonl").slice(n0).some(l => l.op === "done" && l.id === "stretch" && l.day === day(0))), V + "a routine ticked in the glass is saved for today");
    await page.evaluate(() => { sSheet.open = false; plDraw(); }); await go("#star/work/Papers/pp0"); await page.evaluate(() => { const l = SKY.peek().lines.find(z => z.id === "pp0"); sStep(l.s.find(s => s.id === "ask-9").id); }); await wait(500);
    await page.click(".s-step .s-go"); await wait(400); ok(await page.locator("#sheet.on").count() === 1 && /The chart/.test(await txt("#sheet")), V + "a question that waits is answered from its star"); await page.click('#sheet button:has-text("The chart")'); ok(await until(() => recs("data/answers.jsonl").some(l => l.q === "ask-9" && l.a === "The chart")), V + "and the answer is saved"); await page.evaluate(() => closeSheet());
    ok(await page.evaluate(() => { const s = SKY.peek().lines.find(z => z.id === "pp0").s.find(z => z.n === "Write the methods"); return s.est && !!s.t; }), V + "a step without a day is marked as an estimate"); await page.evaluate(() => sStep(SKY.peek().lines.find(z => z.id === "pp0").s.find(z => z.n === "Write the methods").id)); await wait(400); ok(/estimate/.test(await txt(".s-step")), V + "and its card says so");

    /* sound, sleep, another page */
    await page.click("[data-ssound]"); ok(await page.getAttribute("[data-ssound]", "aria-pressed") === "false" && await page.evaluate(() => getRaw("pl.skysound")) === "0", V + "the sound can be turned off, and that is remembered");
    if (name === "phone") { await go("#star"); await wait(21500); ok(await page.evaluate(() => SKY.peek().resting), V + "the sky rests after twenty seconds without a hand on it"); await page.mouse.click(8, 400); await wait(300); ok(!(await page.evaluate(() => SKY.peek().resting)), V + "and wakes with a touch"); }
    if (name === "still") { await go("#star"); await page.evaluate(() => { location.hash = "#star/work"; }); await wait(150); ok(!(await page.evaluate(() => SKY.peek().flying)), V + "with less motion it goes there at once"); }
    await go("#star"); if (name === "pc") { const z = await page.evaluate(() => SKY.peek().cam.zx); await page.mouse.move(600, 400); await page.mouse.wheel(0, -500); await wait(300); ok(await page.evaluate(() => SKY.peek().cam.zx) > z * 1.3, V + "the wheel comes nearer"); await page.focus("#sSky"); await page.keyboard.press("-"); await page.keyboard.press("-"); await page.keyboard.press("-"); await page.keyboard.press("-"); await wait(300); ok(await page.evaluate(() => SKY.peek().cam.zx) < z * 1.3, V + "and the minus key goes back"); }
    await page.evaluate(() => { location.hash = "#today"; }); await wait(700); ok(await page.evaluate(() => document.documentElement.dataset.theme) !== "dark" && await page.locator("#sSky").count() === 0, V + "the other pages keep their bright look");
    ok(!page.errs.length, V + "no script error", page.errs.slice(0, 2).join(" ")); await page.context().close();
  }
  { reset(true); const page = await open(browser, VP.phone); await page.goto(base + "#star"); await page.waitForSelector("#sSky"); await page.waitForTimeout(2500); await page.evaluate(() => { const b = document.querySelector("#gov button"); if (b) b.click(); }); await page.waitForTimeout(500);
    ok(!page.errs.length && await page.evaluate(() => SKY.peek().boxes.filter(b => /^a\d$/.test(b.key)).length) === 8, "an empty planner still shows eight areas and the goal, with no error", page.errs.join(" ")); await page.click('[data-sshape="spiral"]'); await page.waitForTimeout(1500); await page.evaluate(() => { location.hash = "#star/own"; }); await page.waitForTimeout(1500); ok(!page.errs.length && /Add to/.test(await page.textContent("#sPanel")), "and an empty area offers something to add"); }
  await browser.close(); server.close(); console.log(fails ? fails + " FAILED" : "all passed"); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
