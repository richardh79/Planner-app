// Decision cards, the learning path, the reading timer, links, starters and rest, in real Chromium with a fake GitHub API and invented data.
//   node tests/learn.e2e.js [app folder]        SHOTS=<folder> saves screenshots
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const APP = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/json", ".png": "image/png" };
const server = http.createServer((q, s) => {
  let p = decodeURIComponent(q.url.split("?")[0]); if (p === "/") p = "/planner.html";
  const f = path.join(APP, p);
  if (!f.startsWith(APP) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "text/plain" }); s.end(fs.readFileSync(f));
});
const day = n => { const d = new Date(Date.now() + n * 86400000); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const lastSeen = ms => { const d = new Date(Date.now() - ms), p = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes()); };
const wk = []; for (let d = 0; d < 7; d++) wk.push([["09:00–11:00", "Deep work", "", "--c1", 540, 660, 1]]);
const BOARD = {
  updated: day(0), headline: "x", apex: "", domains: [{ id: "research", n: "Research", c: "--research" }, { id: "certs", n: "Certifications", c: "--certs" }],
  goals: [],
  threads: [{ id: "p1", n: "Project Alpha paper", dom: "research", st: ["Drafting", "Submitted", "Accepted"], at: 0, c: "--research", next: "Write results" },
    { id: "cert1", n: "Invented Cloud Certificate", dom: "certs", st: ["Not started", "Studying", "Exam booked", "Passed"], at: 1, c: "--certs", next: "Read chapter one" }],
  events: [], week: wk,
  open: [
    { id: "so-merge", q: "Which title do we use for the paper?", why: "B names the outcome.", opts: [{ a: "A: First title" }, { a: "B: Second title, longer and clearer" }, { a: "C: Third title" }, { a: "Reject" }] },
    { id: "so-merge2", q: "Which journal first?", why: "Fastest review.", rec: "B", opts: [{ a: "A: Journal One" }, { a: "B: Journal Two" }, { a: "Reject" }] },
    { id: "so-pgap", q: "Which method?", opts: [{ a: "A: One" }, { a: "C: Three" }, { a: "Reject" }] },
    { id: "so-pgood", q: "Which colour scheme?", opts: [{ a: "A: Blue" }, { a: "B: Green" }, { a: "Reject" }] }]
};
const PORT = { at: new Date().toISOString(), projects: [
  { id: "aaaa1111", name: "Project Alpha", thread: "p1", type: "paper", health: "red", why: ["a risk"], phase: "1. Analysis", progress: 58, next: "Draft", p85: day(8), due: day(20), window: { state: "working" },
    stage: { key: "in_work", label: "In work", date: day(-3), journal: null, ms: null, due: null, confirmed: true, pending: false },
    rec: { status: "active", passed: 7, total: 12, dates: { started: day(-9), due: day(20), p50: day(3), p85: day(8) }, phases: [], tasks: [], top_risks: [{ score: 12, title: "a risk" }], next3: [], trend: [], risk_count: 1 } },
  { id: "pppp9999", name: "Project Hidden", type: "patent", health: "red", why: ["SECRET RISK TEXT"], phase: "2. Drafting", progress: 41, window: { state: "idle", last_seen: lastSeen(7 * 60000) },
    rec: { status: "active", passed: 3, total: 9, dates: {}, phases: [], tasks: [{ id: "t", title: "SECRET TASK TEXT", blocks: 1 }], top_risks: [{ score: 9, title: "SECRET RISK TEXT" }], risk_count: 1 } }], dormant: [], signoffs: [] };
const A1 = "aaaa1111", PA = "Project Alpha";
const needs = [
  { q: "so-merge", kind: "signoff", project: PA, pid: A1, text: "Sign-off: critical decision", options: ["Approve", "Reject"], rec: null, detail: { why: "", raised: new Date().toISOString() } },
  { q: "so-merge2", kind: "signoff", project: PA, pid: A1, text: "critical decision", options: ["Approve", "Reject"], detail: {} },
  { q: "so-full", kind: "signoff", project: PA, pid: A1, text: "Sign-off: Which figure goes first?", options: ["A: The flow chart", "B: The results table", "C: The map", "Reject"], rec: "B", detail: { why: "The table answers the editors' question.", what: ["Evidence line"], since: [] } },
  { q: "so-norec", kind: "signoff", project: PA, pid: A1, text: "Which cover letter?", options: ["A: Short", "B: Long", "Reject"], rec: null, detail: { why: "Both are fine." } },
  { q: "so-noq", kind: "signoff", project: PA, pid: A1, text: "critical decision", options: ["Approve", "Reject"], rec: null, detail: {} },
  { q: "so-gap", kind: "signoff", project: PA, pid: A1, text: "Which method do we use?", options: ["A: Method one", "C: Method three", "Reject"], rec: "A", detail: {} },
  { q: "so-gate", kind: "signoff", project: PA, pid: A1, text: "Approve the plan for the analysis stage?", options: ["Approve", "Reject"], rec: "Approve", detail: { why: "All steps before it are done." } },
  { q: "so-partial", kind: "signoff", project: PA, pid: A1, text: "critical decision", options: ["Ask for the question", "Reject"], rec: null, partial: true, detail: {} },
  { q: "so-pgap", kind: "signoff", project: PA, pid: A1, text: "critical decision", options: ["Ask for the question", "Reject"], rec: null, partial: true, detail: {} },
  { q: "so-pgood", kind: "signoff", project: PA, pid: A1, text: "critical decision", options: ["Ask for the question", "Reject"], rec: null, partial: true, detail: {} },
  { q: "so-priv", kind: "signoff", project: "Project Hidden", pid: "pppp9999", text: "Which of the two routes do we take?", options: ["A: Route one", "B: Route two", "Reject"], rec: "A", detail: { why: "Shorter.", what: ["SECRET EVIDENCE TEXT"], since: [{ at: new Date().toISOString(), text: "SECRET SINCE TEXT" }] } },
  { q: "ask-1", kind: "ask", project: PA, pid: A1, text: "Reply to the editors in one file?", options: ["Yes", "No"], rec: "Yes", detail: {} }];
const BRIEF = { at: new Date().toISOString(), needs, tiles: [{ id: A1, name: PA, pct: 60, flag: "red", state: "working", next: "Running", you: [] }] };
const b64 = t => Buffer.from(t, "utf8").toString("base64");
const L0 = new Date().toISOString();
let files, puts, posts;
function reset() {
  files = { "data/life.jsonl": [
      { op: "set", id: "walk", n: "Morning walk", area: "health", kind: "routine", days: [0, 1, 2, 3, 4, 5, 6], start: "07:00", end: "07:30", at: L0 },
      { op: "set", id: "ped", n: "Call the invented relative", area: "family", kind: "routine", days: [0, 1, 2, 3, 4, 5, 6], url: "https://example.com/call", at: L0 },
      { op: "set", id: "lang", n: "Invented language course", area: "know", kind: "aim", st: ["Not started", "Under way", "Done"], at: L0 }].map(o => JSON.stringify(o)).join("\n") + "\n",
    "data/game.jsonl": JSON.stringify({ op: "rank", year: 1, area: "health", r: 0, at: L0, via: "phone" }) + "\n",
    "data/board.json": JSON.stringify(BOARD), "desktop/portfolio.json": JSON.stringify(PORT), "desktop/brief.json": JSON.stringify(BRIEF) };
  puts = []; posts = [];
}
let fails = 0, total = 0;
const ok = (c, m) => { total++; console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
async function openWith(ctx) {
  const page = await ctx.newPage();
  await page.addLocatorHandler(page.locator("#gov"), async () => { await page.locator("#gov").click(); });
  await page.route("https://api.github.com/**", route => {
    const req = route.request(), p = new URL(req.url()).pathname.replace(/^\/repos\/[^/]+\/[^/]+/, "");
    const json = (code, o) => route.fulfill({ status: code, contentType: "application/json", body: JSON.stringify(o) });
    if (p === "/issues" && req.method() === "POST") { posts.push(JSON.parse(req.postData())); return json(201, { number: 1 }); }
    if (!p.startsWith("/contents/")) return json(200, []);
    const fp = decodeURIComponent(p.slice(10));
    if (req.method() === "GET") return files[fp] != null ? json(200, { sha: "s1", size: files[fp].length, content: b64(files[fp]), encoding: "base64" }) : json(404, { message: "Not Found" });
    const body = JSON.parse(req.postData()), text = Buffer.from(body.content, "base64").toString("utf8");
    puts.push({ path: fp, text }); files[fp] = text; return json(200, { content: { sha: "s2" } });
  });
  await ctx.route(/fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
  await ctx.route("https://example.com/**", r => r.fulfill({ status: 200, contentType: "text/html", body: "<title>x</title>" }));
  await page.addInitScript(() => { if (!sessionStorage.getItem("set")) { localStorage.clear(); localStorage.setItem("planner.token", JSON.stringify("t")); localStorage.setItem("planner.repo", "me/p"); sessionStorage.setItem("set", "1"); } });
  return page;
}
const lines = f => (files[f] || "").split("\n").filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
const lastOf = (f, pred) => lines(f).filter(pred).pop();
function eq(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const base = "http://127.0.0.1:" + server.address().port + "/planner.html";
  const browser = await chromium.launch(Object.assign(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}, { args: ["--disable-dev-shm-usage", "--disable-gpu"] }));
  /* Chromium's renderer sometimes dies in the middle of a long run on this machine (heap stays flat, and it does not repeat in isolation):
     a viewport that loses its renderer is run again from the start, at most twice, and the retry is printed. */
  for (const vp of [{ name: "phone", width: 390, height: 844 }, { name: "pc", width: 1440, height: 900 }].filter(v => !process.env.VP || v.name === process.env.VP)) {
   for (let attempt = 0; attempt < 3; attempt++) {
    const snap = { f: fails, t: total }; let ctx = null;
    try {
    reset();
    ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, locale: "en-GB", colorScheme: "dark" });
    let page = await openWith(ctx); const errors = [];
    const watch = () => { page.on("crash", () => console.log("RENDERER CRASH")); page.on("console", m => { if (m.type() === "error") console.log("CONSOLE " + m.text().slice(0, 160)); }); page.on("pageerror", e => { errors.push(String(e)); console.log("PAGEERROR " + String(e).slice(0, 200)); }); };
    watch();
    /* a page that has drawn many 3D scenes is replaced by a fresh one: what the app keeps is in the repository and on the device */
    const fresh = async () => { const keep = await page.evaluate(() => ({ t: localStorage.getItem("pl.timer"), a: localStorage.getItem("pl.away") })); await page.close(); page = await openWith(ctx); watch(); await page.goto(base + "#you"); await settle(700); };
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const settle = ms => page.waitForTimeout(ms || 500);
    const answers = () => lines("data/answers.jsonl");
    const sheetTxt = () => page.textContent(".sheet.on");
    const card = async id => { await page.evaluate(() => closeSheet()); await page.goto(base + "#you"); await settle(); await page.click('.drow[data-d="' + id + '"]'); await settle(300); };
    const V = vp.name + ": ";
    await page.goto(base + "#you"); await settle(900);

    // ---------- A: decision cards ----------
    await card("so-merge");
    ok(/Which title do we use for the paper\?/.test(await page.textContent(".sheet.on .sh-t")), V + "two copies merged: the question comes from the board copy");
    let o = await page.$$eval(".sheet.on .opts button[data-a]", bs => bs.map(b => ({ a: b.dataset.a, t: b.textContent.trim(), rec: b.classList.contains("rec") })));
    ok(o.length === 4 && o[0].a === "A: First title" && o[1].a === "B: Second title, longer and clearer" && o[3].a === "Reject" && /None of these/.test(o[3].t) && !o.some(x => x.rec), V + "its options come from the board; Reject last as None of these; nothing is lit without a recommendation");
    ok(/No recommendation was sent\./.test(await sheetTxt()) && !/Approve/.test(await sheetTxt()), V + "'No recommendation was sent.' and no Approve");
    const cx = await page.textContent(".sheet.on .dctx");
    ok(/Project Alpha/.test(cx) && /1\. Analysis/.test(cx) && /60%/.test(cx) && /7 of 12/.test(cx) && /Problem/.test(cx) && /working/.test(cx) && /Decisions waiting/.test(cx), V + "the context line holds name, phase, progress, steps, health, window and waiting count");
    ok(await page.evaluate(() => { const s = document.querySelector(".sheet.on"); return s.scrollWidth <= s.clientWidth + 1 && [...s.querySelectorAll(".opts button")].every(b => b.getBoundingClientRect().height >= 43); }) && (await wide()) <= 0, V + "the card fits and every button is 44 px tall");
    await page.click('.sheet.on .opts button[data-a="Reject"]'); await settle(800);
    ok(answers().some(a => a.q === "so-merge" && a.a === "Reject"), V + "None of these sends exactly 'Reject'");

    await card("so-merge2");
    o = await page.$$eval(".sheet.on .opts button[data-a]", bs => bs.map(b => ({ a: b.dataset.a, rec: b.classList.contains("rec"), t: b.textContent })));
    ok(o[0].a === "B: Journal Two" && o[0].rec && /Recommended/.test(o[0].t) && o.filter(x => x.rec).length === 1, V + "an explicit rec on the board copy lights its option and puts it first");
    ok(/Fastest review/.test(await page.textContent(".sheet.on .recblk .why")), V + "the why line sits beside the lit option");
    const lit = await page.$eval(".sheet.on .opts button.rec", b => { const s = getComputedStyle(b); return { bw: s.borderTopWidth, sh: s.boxShadow }; });
    ok(lit.bw === "2px" && lit.sh !== "none", V + "the lit option has an edge and a glow");
    ok(!answers().some(a => a.q === "so-merge2"), V + "nothing is sent before the tap");
    await page.click(".sheet.on .opts button.rec"); await settle(800);
    ok(answers().some(a => a.q === "so-merge2" && a.a === "B: Journal Two"), V + "tapping the lit option sends the exact option string");

    await card("so-full");
    o = await page.$$eval(".sheet.on .opts button[data-a]", bs => bs.map(b => ({ a: b.dataset.a, rec: b.classList.contains("rec") })));
    ok(o[0].a === "B: The results table" && o[0].rec && o[1].a === "A: The flow chart" && o[2].a === "C: The map" && o[3].a === "Reject", V + "a recommended option from the brief: first, then the rest in order, Reject last");
    ok(/Evidence line/.test(await page.evaluate(() => document.querySelector(".sheet.on").innerHTML)), V + "a public project's evidence is in the card");
    await card("so-norec");
    ok(await page.locator(".sheet.on .opts button.rec").count() === 0 && /No recommendation was sent\./.test(await sheetTxt()), V + "no recommendation: nothing lit and the plain line");

    await card("so-gate");
    o = await page.$$eval(".sheet.on .opts button[data-a]", bs => bs.map(b => ({ a: b.dataset.a, t: b.textContent.trim(), rec: b.classList.contains("rec") })));
    ok(o.length === 2 && o[0].a === "Approve" && o[0].rec && o[1].a === "Reject" && o[1].t === "Reject" && !(await page.locator(".sheet.on .miss").count()), V + "a plain gate with a clear question is complete: Approve (lit) and Reject, no missing warning");
    await page.click('.sheet.on .opts button[data-a="Approve"]'); await settle(800);
    ok(answers().some(a => a.q === "so-gate" && a.a === "Approve"), V + "Approve is sent byte for byte");

    await card("so-noq");
    ok(await page.locator(".sheet.on .miss").count() === 1 && /question/.test(await page.textContent(".sheet.on .miss")) && await page.locator('.sheet.on [data-a="Approve"]').count() === 0 && await page.locator(".sheet.on .opts button.rec").count() === 0 && await page.locator("[data-ask]").count() === 1, V + "no question: says what is missing, no Approve, nothing lit, one ask button");
    ok(/Decision needed/.test(await page.textContent(".sheet.on .sh-t")), V + "the title says a decision is needed");
    await page.click("[data-ask]"); await settle(800);
    ok(answers().some(a => a.q === "so-noq" && a.a === "Ask for the question") && !answers().some(a => a.q === "so-noq" && a.a !== "Ask for the question"), V + "the ask button sends exactly 'Ask for the question'");
    ok(/Asked for the question .+, waiting for the project/.test(await sheetTxt()) && !/Sent: /.test(await sheetTxt()) && await page.locator("[data-ask]").count() === 0, V + "it does not look decided: 'Asked for the question, waiting for the project'");
    const again = await page.evaluate(() => { const q = Object.keys(QASKED)[0], was = QASKED[q], now = qAsked(q); QASKED[q] = new Date(Date.now() - 25 * 3600000).toISOString(); const later = qAsked(q); QASKED[q] = was; return [now, later]; });
    ok(eq(again, [true, false]), V + "after a day he may ask again");
    await page.evaluate(() => closeSheet()); await page.goto(base + "#you"); await settle();
    ok(await page.locator('.drow[data-d="so-noq"]').count() === 1, V + "the card stays in the list after asking");
    await page.evaluate(() => { const n = BRIEF.needs.find(z => z.q === "so-noq"); n.text = "Which dataset do we freeze?"; n.options = ["A: Dataset one", "B: Dataset two", "Reject"]; n.rec = "B"; n.detail = { why: "Fewer gaps." }; plDraw(); });
    await page.click('.drow[data-d="so-noq"]'); await settle(300);
    ok(/Which dataset do we freeze\?/.test(await page.textContent(".sheet.on .sh-t")) && await page.locator(".sheet.on .opts button.rec").count() === 1 && await page.locator(".sheet.on .asked").count() === 0 && await page.locator(".sheet.on .miss").count() === 0, V + "the fuller card replaces it under the same id and is not hidden");
    ok(await page.evaluate(() => !ANS["so-noq"] && !answers["so-noq"] && !SENT["so-noq"]), V + "asking stored no answer for that id");

    // the ask line comes back from answers.jsonl on the next read: it must not hide the card, with or without its own "ask" field
    await page.evaluate(() => closeSheet());
    ok(lines("data/answers.jsonl").some(a => a.q === "so-noq" && a.a === "Ask for the question" && a.ask === true), V + "the ask line is in the repository");
    files["data/answers.jsonl"] = lines("data/answers.jsonl").map(a => { if (a.a === "Ask for the question") delete a.ask; return JSON.stringify(a); }).join("\n") + "\n";
    await page.evaluate(() => localStorage.setItem("planner.qasked", JSON.stringify({ "so-noq": new Date().toISOString() })));
    await page.goto(base + "#you"); await page.reload(); await settle(1200);
    ok(await page.locator('.drow[data-d="so-noq"]').count() === 1 && await page.locator('.drow[data-d="so-partial"]').count() === 1, V + "after a reload with the ask line (and no ask field) in the repository, the card is still listed");
    await page.click('.drow[data-d="so-noq"]'); await settle(300);
    ok(await page.locator(".sheet.on .miss").count() === 1 && /waiting for the project/.test(await sheetTxt()), V + "and still says it is waiting for the project");
    await page.evaluate(() => closeSheet());
    { const b = JSON.parse(files["desktop/brief.json"]), n = b.needs.find(z => z.q === "so-noq"); n.text = "Which dataset do we freeze?"; n.options = ["A: Dataset one", "B: Dataset two", "Reject"]; n.rec = "B"; n.detail = { why: "Fewer gaps." }; b.at = new Date().toISOString(); files["desktop/brief.json"] = JSON.stringify(b); }
    await page.reload(); await settle(1200); await page.click('.drow[data-d="so-noq"]'); await settle(300);
    ok(/Which dataset do we freeze\?/.test(await page.textContent(".sheet.on .sh-t")) && await page.locator(".sheet.on .opts button.rec").count() === 1 && await page.locator(".sheet.on .asked").count() === 0, V + "a whole card under the same id then replaces it after the reload");
    await page.evaluate(() => closeSheet());

    await card("so-gap");
    ok(await page.locator(".sheet.on .miss").count() === 1 && /skips B/.test(await page.textContent(".sheet.on .miss")) && await page.locator(".sheet.on .opts button.rec").count() === 0 && await page.locator("[data-ask]").count() === 1, V + "a gap in the letters is named, nothing is lit, the ask button is there");
    ok(await page.locator('.sheet.on .opts button[data-a^="A:"]').count() === 1 && await page.locator('.sheet.on .opts button[data-a^="C:"]').count() === 1, V + "the options that did arrive are shown");

    await card("so-partial");
    ok(await page.locator("[data-ask]").count() === 0 && await page.locator('.sheet.on .opts button[data-a="Ask for the question"]').count() === 1 && /None of these/.test(await page.textContent('.sheet.on .opts button[data-a="Reject"]')) && await page.locator(".sheet.on .opts button.rec").count() === 0, V + "a partial card: the missing line, one main button, None of these (Reject), no second ask button");
    await page.click('.sheet.on .opts button[data-a="Ask for the question"]'); await settle(800);
    ok(answers().some(a => a.q === "so-partial" && a.a === "Ask for the question") && /waiting for the project/.test(await sheetTxt()) && await page.evaluate(() => !ANS["so-partial"] && !SENT["so-partial"]), V + "its ask sends the same text and decides nothing");

    await card("so-pgap");
    ok(!/Which method\?/.test(await page.textContent(".sheet.on .sh-t")) && await page.locator('.sheet.on .opts button[data-a="Ask for the question"]').count() === 1, V + "a partial card is not filled from a board copy with a gap");
    await card("so-pgood");
    ok(/Which colour scheme\?/.test(await page.textContent(".sheet.on .sh-t")) && await page.locator('.sheet.on .opts button[data-a="B: Green"]').count() === 1, V + "a partial card is filled from a whole board copy");

    await card("so-priv");
    const ctxTxt = await page.textContent(".sheet.on .dctx");
    ok(/Project Hidden/.test(ctxTxt) && /2\. Drafting/.test(ctxTxt) && /41%/.test(ctxTxt) && /idle/.test(ctxTxt) && !/Health|Steps|Stage|Decisions/.test(ctxTxt), V + "a private row shows name, phase, progress and window only");
    ok(!/SECRET/.test(await page.evaluate(() => document.querySelector(".sheet.on").innerHTML)), V + "a private project draws no evidence and no 'since' text, and no risk or task text");

    await page.goto(base + "#today"); await settle();
    ok(/Project Alpha/.test(await page.textContent("main")), V + "the Today list names the project");
    await page.goto(base + "#star/next"); await settle(700);
    ok(/Project Alpha/.test(await page.textContent("#sPanel")), V + "the star's flying cards name the project");
    ok(errors.length === 0, V + "no script error in the decision cards (" + errors.join("; ").slice(0, 200) + ")");

    // ---------- B: the path ----------
    await fresh();
    await page.goto(base + "#t/cert1"); await settle(700);
    const lp = () => page.textContent(".lp");
    ok(await page.locator(".lp-st").count() === 5 && /Books/.test(await lp()) && /Passed/.test(await lp()), V + "a certification shows its five stations from the start");
    await page.goto(base + "#star/know/Certifications/t-cert1"); await settle(900);
    ok(await page.locator(".s-card .s-track").count() === 1 && await page.locator(".s-card .lp-st").count() === 5 && await page.locator(".f-card").count() >= 3, V + "nothing linked yet: the present stage road and stage track stay, and the path shows its empty stations");
    await page.goto(base + "#t/cert1"); await settle(700);
    ok(/You are here/.test(await page.textContent(".lp-st.here")) && /Exam/.test(await page.textContent(".lp-st.here")), V + "empty: you are here at the exam");
    ok(await page.locator('.lp-st [data-lpnew$=":book"]').count() === 1 && /Add a book/.test(await lp()) && /Add a practice score/.test(await lp()) && /Add a requirement/.test(await lp()) && /Set the exam date/.test(await lp()), V + "one button for each empty station");
    ok((await wide()) <= 0, V + "no sideways scroll on the path page");
    await page.click('[data-lpnew$=":book"]'); await settle(300);
    ok(await page.locator("#lfP").isVisible() && !(await page.locator("#lfSt").isVisible()) && await page.locator("#lfK option[value=book]").count() === 1, V + "the sheet for a book shows the book fields only");
    await page.fill("#lfN", "A long invented study guide for the certificate, volume one");
    await page.fill("#lfP", "420"); await page.fill("#lfL", "javascript:alert(1)"); await page.click("[data-lifesave]"); await settle(300);
    ok(await page.locator(".f-bad").count() === 1 && lines("data/life.jsonl").filter(l => l.kind === "book").length === 0, V + "a link that is not https is refused beside the field and nothing is saved");
    await page.fill("#lfL", "https://example.com/guide"); await page.click("[data-lifesave]"); await settle(900);
    const bk = lastOf("data/life.jsonl", l => l.kind === "book");
    ok(bk && bk.of === "t-cert1" && bk.pages === 420 && bk.url === "https://example.com/guide" && /study guide/.test(bk.n), V + "the book is saved with its parent, pages and link");
    ok(/Reading · 0% of the books/.test(await lp()) && /page 0 of 420 · 0%/.test(await lp()) && /Reading · 0% of the books/.test(await page.textContent(".phead .pill")), V + "the word is the same on the page header and in the path");
    const open = await page.$eval("a[data-open]", a => ({ h: a.href, t: a.target, r: a.rel, tx: a.textContent }));
    ok(open.h === "https://example.com/guide" && open.t === "_blank" && /noopener/.test(open.r) && /noreferrer/.test(open.r) && /Open the book/.test(open.tx), V + "Open the book is a real link: _blank, noopener noreferrer");
    await page.click("[data-lpstart]"); await settle(300);
    ok(await page.locator("#lpPill").count() === 1 && await page.locator(".lp-run").count() === 1, V + "Start reading shows the running time on the card and as a pill");
    await page.reload(); await settle(900);
    ok(await page.locator("#lpPill").count() === 1 && await page.evaluate(() => !!JSON.parse(localStorage.getItem("pl.timer")).id), V + "the timer survives a reload");
    // the pill covers nothing: not Back, Add, the bottom bar, a toast, the grip or the add button, on any screen
    for (const r of ["#star", "#star/know/Certifications/t-cert1", "#today", "#you", "#projects"]) {
      await page.goto(base + r); await settle(900); await page.evaluate(() => plToast("A toast for the test")); await settle(200);
      const bad = await page.evaluate(() => {
        const p = document.getElementById("lpPill"); if (!p) return "nopill"; const a = p.getBoundingClientRect(), hit = [];
        [".s-top button", ".s-top a", ".s-add", ".s-crumb a", "#nav", ".fab", "#toast", ".s-grip", ".top button", ".top select", ".brand", "#fresh", "#theme", ".back"].forEach(sel => document.querySelectorAll(sel).forEach(e => {
          const q = e.getBoundingClientRect(), cs = getComputedStyle(e); if (!q.width || !q.height || cs.visibility === "hidden" || cs.display === "none") return;
          if (q.left < a.right - 1 && q.right > a.left + 1 && q.top < a.bottom - 1 && q.bottom > a.top + 1) hit.push(sel); }));
        return hit.join(",");
      });
      ok(bad === "", V + "the timer pill covers nothing on " + r + (bad ? " (covers " + bad + ")" : ""));
    }
    await page.goto(base + "#t/cert1"); await settle(700);
    await page.evaluate(() => { const t = JSON.parse(localStorage.getItem("pl.timer")); t.at = Date.now() - 25 * 60000; localStorage.setItem("pl.timer", JSON.stringify(t)); });
    await page.click("#lpPill"); await settle(300);
    ok(/25m/.test(await sheetTxt()) && Number(await page.inputValue("#lpPg")) === 0, V + "Stop asks for the page, prefilled with the last page, and shows the time");
    for (const q of ["20", "20", "20", "20", "5"]) await page.click('[data-lpq="' + q + '"]');
    ok(await page.inputValue("#lpPg") === "85", V + "+5 and +20 add to the page");
    await page.fill("#lpPg", ""); await page.type("#lpPg", "\u0668\u0664");
    ok(await page.inputValue("#lpPg") === "84" && await page.getAttribute("#lpPg", "type") === "text" && await page.getAttribute("#lpPg", "inputmode") === "numeric", V + "a page typed in Arabic-Indic digits shows Latin digits, in a text field with a numeric keypad");
    await page.click("[data-lpsave]"); await settle(900);
    const lg = lastOf("data/life.jsonl", l => l.op === "log" && l.id === bk.id);
    ok(lg && lg.v === 84 && lg.min >= 24 && lg.min <= 26, V + "Stop saves the page and the minutes in one line");
    ok(await page.locator("#lpPill").count() === 0 && /page 84 of 420 · 20%/.test(await lp()) && /Reading · 20% of the books/.test(await lp()), V + "the pill is gone and the card says page 84 of 420 · 20%");
    await page.click("[data-lpstart]"); await page.evaluate(() => { const t = JSON.parse(localStorage.getItem("pl.timer")); t.at = Date.now() - 5 * 3600000; localStorage.setItem("pl.timer", JSON.stringify(t)); });
    await page.click("#lpPill"); await settle(300);
    ok(/more than 4 hours/.test(await sheetTxt()) && await page.locator("#lpMin").count() === 1, V + "a timer left over 4 hours is not counted: it asks for the minutes");
    await page.fill("#lpPg", "90"); await page.click("[data-lpsave]"); await settle(900);
    const l90 = lastOf("data/life.jsonl", l => l.op === "log" && l.v === 90);
    ok(l90 && l90.min === undefined, V + "and with no minutes given none are saved");
    await page.click("[data-lpupd]"); await settle(300); await page.fill("#lpPg", "70"); await page.click("[data-lpsave]"); await settle(900);
    ok(/page 70 of 420/.test(await lp()), V + "the latest page wins, so a slip can be put right");
    await page.click('[data-lpnew$=":book"]'); await settle(300); await page.fill("#lfN", "Second book"); await page.fill("#lfP", "300"); await page.click("[data-lifesave]"); await settle(900);
    await page.click('[data-lpnew$=":practice"]'); await settle(300); await page.fill("#lfN", "Practice test one"); await page.click("[data-lifesave]"); await settle(900);
    const pr = lastOf("data/life.jsonl", l => l.kind === "measure");
    ok(pr && pr.of === "t-cert1" && pr.target === 80, V + "a practice score is linked and has a target of 80");
    await page.click("[data-lpscore]"); await settle(300); await page.fill("#lpSc", ""); await page.type("#lpSc", "\u0666\u0665\u066B\u0665"); 
    ok(await page.inputValue("#lpSc") === "65.5" && await page.getAttribute("#lpSc", "inputmode") === "decimal", V + "a score keeps its decimal and shows Latin digits");
    await page.click("[data-lpscoresave]"); await settle(900);
    ok(!!lastOf("data/life.jsonl", l => l.op === "log" && l.v === 65.5), V + "a score is saved");
    await page.click('[data-lpnew$=":req"]'); await settle(300); await page.fill("#lfN", "Submit the identity form"); await page.click("[data-lifesave]"); await settle(900);
    const rq = lastOf("data/life.jsonl", l => l.kind === "aim" && l.of);
    ok(rq && eq(rq.st, ["To do", "Done"]), V + "a requirement is a one-off aim with To do and Done");
    await page.click('[data-lpnew$=":exam"]'); await settle(300); await page.fill("#lfD", day(12)); await page.click("[data-lifesave]"); await settle(900);
    ok(/pages a day finishes them 7 days before the exam\./.test(await lp()) || /Tight: \d+ pages a day/.test(await lp()), V + "with a date and unfinished books, the pace line shows: " + ((/(\d+ pages a day[^.]*\.|Tight: \d+ pages a day)/.exec(await lp()) || [])[1] || ""));
    ok(/Reading · \d+% of the books/.test(await page.textContent(".phead .pill")), V + "the page header word follows the first unfinished station");
    await page.goto(base + "#star/know"); await settle(900);
    const ids = await page.evaluate(() => starModel(plModel()).know.items.map(n => n.id));
    ok(ids.includes("t-cert1") && ids.includes("lang") && !ids.some(i => /study-guide|second-book|practice-test|submit-the|exam/.test(i)), V + "linked items are inside their parent, not crystals of their own (" + ids.join(",") + ")");
    const sh = await page.evaluate(() => { const A = starModel(plModel()), n = A.know.items.find(z => z.id === "t-cert1"); return { pct: n.pct, word: n.word, g: gameNodes(A).filter(x => x.area === "know").map(x => x.name) }; });
    ok(/Reading · \d+% of the books/.test(sh.word) && sh.pct > 0 && sh.pct < 100, V + "the crystal carries the path's word and share (" + sh.word + ", " + sh.pct + "%)");
    ok(!sh.g.some(n => /study guide|Second book|Practice|identity|Exam$/.test(n)) && sh.g.includes("Invented Cloud Certificate"), V + "the game counts the path once, and no book title reaches it");
    await page.goto(base + "#star/know/Certifications/t-cert1"); await settle(900);
    ok(await page.locator(".s-card .lp").count() === 1 && /Reading/.test(await page.textContent(".s-card .lp h4")), V + "the path is drawn on the star card too");
    ok(await page.evaluate(() => { const c = document.querySelector(".s-card"); return c.scrollWidth <= c.clientWidth + 1; }) && (await wide()) <= 0, V + "the star card fits with no sideways scroll");
    // one percent, said the same everywhere
    const pc = await page.evaluate(() => { const A = starModel(plModel()), n = A.know.items.find(z => z.id === "t-cert1"), x = plModel().projects.find(z => z.id === "t-cert1");
      const m = /width:(\d+)%/.exec(pathCard(x)); return { n: n.pct, x: pctOf(x), card: m ? +m[1] : null, g: Math.round(gameNodes(A).find(z => z.ref === "thread:cert1").frac * 100), goal: document.getElementById("sGoal").textContent, hub: document.getElementById("sKite").classList.contains("on") ? document.querySelector(".s-hubt").textContent : null }; });
    const tot = +(/(\d+)%/.exec(await page.textContent(".s-card .lp-total b")) || [])[1], fact = await page.textContent(".s-card .s-facts");
    ok(pc.n > 0 && pc.n === pc.x && pc.n === pc.card && pc.n === pc.g && pc.n === tot && pc.goal === pc.n + "%" && (pc.hub === null || pc.hub === pc.n + "%") && new RegExp("Progress" + pc.n + "%").test(fact.replace(/\s/g, "")), V + "one percent everywhere: crystal " + pc.n + ", pctOf " + pc.x + ", Projects card " + pc.card + ", game " + pc.g + ", card total " + tot + ", star centre " + pc.goal);
    const two = await page.evaluate(() => { const g = s => (/(\d+)%/.exec(s) || [])[1], c = document.querySelector(".s-card"), n = starModel(plModel()).know.items.find(z => z.id === "t-cert1"); return [g(n.path.word), g(lpSteps(n)[0].sub), g(c.querySelector(".lp").textContent.split("Practice")[0].split("You are here")[0].replace(/^.*of the books/, ""))]; });
    ok(two[0] && two[0] === two[1] && two[0] === two[2], V + "the books have one percent in the word, on the road and at the station (" + two + ")");
    ok(/of the books/.test(await page.textContent(".s-card .lp-total")), V + "the word beside the total says which percent it is");
    // one road: the path's own stations, the current one in front with its action; the old lines are gone
    const road = await page.$$eval(".f-card", cs => cs.map(c => ({ t: c.querySelector("b").textContent, on: c.classList.contains("on"), go: !!c.querySelector(".f-go"), gt: (c.querySelector(".f-go") || {}).textContent })));
    ok(eq(road.map(r => r.t), ["Books", "Practice", "Requirements", "Exam", "Passed"]) && road.filter(r => r.on).length === 1 && /Books/.test(road.filter(r => r.on)[0].t) && /Open the book/.test(road[0].gt), V + "the scene road shows Books, Practice, Requirements, Exam, Passed, with the current one in front and 'Open the book' on it");
    // every station of a short road can be read: no card covers another, none is faint, and the far diamond stands above them
    await settle(1500);
    const seen = await page.evaluate(() => { const r = [...document.querySelectorAll(".f-card")].filter(c => c.style.display !== "none").map(c => { const b = c.getBoundingClientRect(); return { t: c.querySelector("b").textContent, l: b.left, r: b.right, a: b.top, z: b.bottom, o: +getComputedStyle(c).opacity }; });
      const hit = []; r.forEach((p, i) => r.slice(i + 1).forEach(q => { if (p.l < q.r - 1 && q.l < p.r - 1 && p.a < q.z - 1 && q.a < p.z - 1) hit.push(p.t + "/" + q.t); }));
      const s = SKY.now, star = document.getElementById("sFly").getBoundingClientRect().top + s.cy + s.s * sRadii()[1]; return { n: r.length, hit, faint: r.filter(c => c.o < .9).map(c => c.t), over: Math.min(...r.map(c => c.a)) - star }; });
    ok(seen.n === 4 && !seen.hit.length && !seen.faint.length && seen.over > 0, V + "the four nearest stations are whole and apart, under the star (" + JSON.stringify(seen) + ")");
    ok(await page.locator(".s-card .f-bar").count() === 0 && await page.locator(".s-card .s-track").count() === 0 && !/Your moves|steps,/.test(await page.textContent(".s-card")), V + "the panel hides the old lines: no step count, no 'Your moves', no stage track");
    ok(await page.evaluate(() => { const c = document.querySelector(".s-card"), l = c.querySelector(".lp"), h = c.querySelector("h1"); return !!l && c.querySelector(".lp-total") && l.getBoundingClientRect().top - h.getBoundingClientRect().bottom < 120; }), V + "the path comes first, right under the title and the total");
    await page.goto(base + "#t/cert1"); await settle(700);
    ok(await page.locator(".pgrid h3", { hasText: /^Stage$/ }).count() === 0 && await page.locator(".lp-total").count() === 1, V + "on the project page the separate Stage box is gone and the total is there");
    await page.goto(base + "#star/know/Certifications/t-cert1"); await settle(900);
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, "path-" + vp.name + ".png") });
    await page.click('.lp [data-stage$=":3"]'); await settle(900);
    ok(/Passed/.test(await page.textContent(".lp h4")) && await page.evaluate(() => starModel(plModel()).know.items.find(z => z.id === "t-cert1").pct) === 100, V + "Mark as passed: last stage, share 100%, word Passed");
    await page.evaluate(() => { lifeWrite({ op: "set", id: "par", n: "Invented parent aim", area: "know", kind: "aim", st: ["One", "Two", "Three"] }); lifeWrite({ op: "set", id: "kid", n: "Kid book", area: "know", kind: "book", pages: 50, of: "par" }); });
    await settle(500);
    let ids2 = await page.evaluate(() => starModel(plModel()).know.items.map(n => n.id));
    ok(ids2.includes("par") && !ids2.includes("kid"), V + "a book of a plain item is inside it");
    const prv = await page.evaluate(() => { const g = o => gamePrivateIt(Object.assign({ id: "zz" }, o)); LS.items.deep = { id: "deep", of: "p-hidden" }; const r = [g({}), g({ of: "par" }), g({ of: "p-hidden" }), g({ of: "deep" }), g({ of: "t-cert1" })]; delete LS.items.deep; return r; });
    ok(eq(prv, [false, false, true, true, true]), V + "an item that belongs to a project, near or far, is private for proof; one of his own is not (" + prv + ")");
    await page.evaluate(() => lifeWrite({ op: "drop", id: "par" })); await settle(500);
    ids2 = await page.evaluate(() => starModel(plModel()).know.items.map(n => n.id));
    ok(!ids2.includes("par") && ids2.includes("kid"), V + "when the parent is gone, the book shows on its own again");
    ok(errors.length === 0, V + "no script error in the path (" + errors.join("; ").slice(0, 200) + ")");

    // ---------- C: links ----------
    await fresh();
    await page.goto(base + "#today"); await settle(700);
    ok(await page.locator('.dl a[data-open="ped"]').count() === 1, V + "a routine with a link shows Open in its Today row");
    const [pop] = await Promise.all([ctx.waitForEvent("page"), page.click('.dl a[data-open="ped"]')]);
    await pop.close(); await page.bringToFront();
    ok(await page.evaluate(() => JSON.parse(localStorage.getItem("pl.away")).id) === "ped" && await page.locator(".lp-back").count() === 0, V + "leaving notes where he went and shows nothing yet");
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await settle(400);
    ok(/Back from example\.com\. Mark it done\?/.test(await page.textContent(".lp-back")) && !lastOf("data/life.jsonl", l => l.op === "done" && l.id === "ped"), V + "coming back shows a quiet line and ticks nothing by itself");
    await page.click("[data-awaydone]"); await settle(900);
    ok(!!lastOf("data/life.jsonl", l => l.op === "done" && l.id === "ped") && await page.locator(".lp-back").count() === 0, V + "one button marks it done");
    await page.evaluate(() => localStorage.setItem("pl.away", JSON.stringify({ id: "ped", at: Date.now() - 4 * 3600000, back: true }))); await page.reload(); await settle(800);
    ok(await page.locator(".lp-back").count() === 0, V + "after 3 hours the line is gone");
    await page.goto(base + "#star/family/Call%20the%20invented%20relative/ped"); await settle(800);
    ok(await page.locator('.s-card a[data-open="ped"]').count() === 1, V + "the item's card has Open");

    // ---------- D: starters, add sheet, rest ----------
    await fresh();
    await page.goto(base + "#star/comm"); await settle(800);
    const st = await page.textContent(".lp-starters");
    ok(await page.locator("[data-lpstarter]").count() === 3 && /Visit a relative/.test(st) && /Volunteer/.test(st) && /Call a friend/.test(st), V + "an empty area shows three starters");
    const n0 = puts.length;
    await page.click('[data-lpstarter="comm:0"]'); await settle(300);
    ok(await page.inputValue("#lfN") === "Visit a relative" && puts.length === n0, V + "a starter opens the add sheet filled in and saves nothing");
    await page.click("[data-lifesave]"); await settle(900);
    ok(!!lastOf("data/life.jsonl", l => l.n === "Visit a relative" && l.area === "comm"), V + "it is saved only on Save");
    await page.goto(base + "#star/comm"); await settle(600);
    ok(await page.locator("[data-lpstarter]").count() === 0, V + "an area with something in it shows no starters");
    await page.goto(base + "#star/wealth"); await settle(800);
    await page.getByText("Add the first", { exact: true }).first().click(); await settle(300);
    ok(await page.locator(".sheet.on .lp-starters [data-lpstarter]").count() === 3 && /Save a set amount/.test(await sheetTxt()), V + "'Add the first' in an empty area opens the add sheet with the same starters");
    await page.click(".sheet.on [data-lpstarter]"); await settle(300);
    ok(await page.inputValue("#lfN") === "Save a set amount" && await page.inputValue("#lfK") === "measure", V + "a starter chosen there fills the sheet");
    await page.evaluate(() => closeSheet());
    await page.goto(base + "#star/health/Morning%20walk/walk"); await settle(800);
    await page.evaluate(() => { for (let i = 1; i <= 6; i++) lifeWrite({ op: "done", id: "walk", day: dayOffset(-i) }); }); await settle(900);
    const count = () => page.evaluate(() => { const d = []; for (let i = 6; i >= 1; i--) d.push(dueOn(LS.items.walk, new Date(dayOffset(-i) + "T12:00:00"))); const n = gameNodes(starModel(plModel())).find(x => x.ref === "walk"); return { d, ticks: Object.keys(n.done).filter(k => n.dueFn(k)).length, pct: starModel(plModel()).health.items.find(x => x.id === "walk").pct }; });
    const before = await count();
    await page.click('[data-lprest="walk"]'); await settle(300);
    await page.click('[data-lprestq="14"]'); await page.click("[data-lprestgo]"); await settle(900);
    const rs = lastOf("data/life.jsonl", l => l.id === "walk" && l.rest);
    ok(rs && eq(rs.rest, [[day(0), day(14)]]), V + "Rest until writes the rest day");
    ok(/Resting until/.test(await page.textContent(".s-card")) && await page.locator('.s-card [data-lifetick="walk"]').count() === 0, V + "the card says Resting until and offers no tick");
    const during = await count();
    ok(before.ticks === 6 && during.ticks === 6 && during.d.every(Boolean) && during.pct >= before.pct, V + "a rest keeps every earlier tick and never lowers the share (" + JSON.stringify([before, during]) + ")");
    await page.goto(base + "#today"); await settle(700);
    ok(await page.locator('[data-lifetick="walk"]').count() === 0, V + "a resting routine is not in Today");
    const gdue = await page.evaluate(() => gameNodes(starModel(plModel())).find(n => n.ref === "walk").dueFn(localDay()));
    ok(gdue === false, V + "the game does not count resting days as due");
    await page.goto(base + "#star/health/Morning%20walk/walk"); await settle(600);
    await page.click('[data-lpresume="walk"]'); await settle(900);
    const rv = lastOf("data/life.jsonl", l => l.id === "walk" && "rest" in l);
    ok(rv && eq(rv.rest, []) && !/Resting until/.test(await page.textContent(".s-card")), V + "one tap resumes");
    // ticked today, then rested: the rest starts tomorrow and today's tick can still be undone on the card
    await page.click('.s-card [data-lifetick="walk"]'); await settle(700);
    await page.click('[data-lprest="walk"]'); await settle(300); await page.click('[data-lprestq="14"]'); await page.click("[data-lprestgo]"); await settle(900);
    const ub = page.locator('.s-card [data-lifetick="walk"]'), rt = lastOf("data/life.jsonl", l => l.id === "walk" && "rest" in l);
    ok(eq(rt.rest, [[day(1), day(14)]]) && await ub.count() === 1 && /tap to undo/.test(await ub.textContent()), V + "a day ticked before the rest keeps its Undo, and the rest starts tomorrow");
    if(await ub.count()){ await ub.click(); await settle(900); }
    ok(await page.evaluate(() => !lifeDone(LS.items.walk, localDay())) && await page.locator('.s-card [data-lifetick="walk"]').count() === 0, V + "Undo takes the tick back while it rests");
    await page.click('[data-lpresume="walk"]'); await settle(900);
    await page.click("[data-lifeedit]"); await settle(300);
    ok(await page.locator("#lfP").isHidden() && await page.locator("#lfD").isHidden(), V + "the sheet for a routine hides the book and event fields");
    await page.selectOption("#lfK", "book");
    ok(await page.locator("#lfP").isVisible() && await page.locator("#lfSt").isHidden() && await page.locator("#lfS").isHidden(), V + "choosing 'A book to read' shows only the book fields");
    ok(errors.length === 0, V + "no script error (" + errors.join("; ").slice(0, 200) + ")");
    await ctx.close(); break;
    } catch (e) {
      if (!/crash/i.test(String(e.message)) || attempt === 2) throw e;
      console.log("RETRY " + vp.name + ": the renderer crashed (" + String(e.message).split("\n")[0].slice(0, 80) + ")"); fails = snap.f; total = snap.t;
      try { await ctx.close(); } catch (x) {}
    }
   }
  }
  await browser.close(); server.close();
  console.log("\n" + (fails ? fails + " of " + total + " failed" : "all " + total + " passed")); process.exit(fails ? 1 : 0);
})().catch(e => { console.log("CRASH " + e.stack); try { if (process.env.DUMP) fs.writeFileSync(process.env.DUMP, JSON.stringify(files)); } catch (x) {} process.exit(1); });
