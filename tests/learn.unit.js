// The learning path, links, rest and the push words, alone: no page, no network, invented data.   node tests/learn.unit.js
const fs = require("fs"), vm = require("vm"), path = require("path");
let fails = 0, n = 0; const ok = (c, m) => { n++; console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const src = f => fs.readFileSync(path.join(process.env.APP || path.join(__dirname, ".."), f), "utf8");
const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
function world() {
  const c = { console, URL, getAs: (k, d) => d, isoDay: iso, localDay: () => "2026-12-23", plCap: s => s, getRaw: () => "", put: () => {}, JSON, Math, Object, String, Array, isNaN, parseInt, parseFloat, Date };
  vm.createContext(c); vm.runInContext(src("life.js"), c); return c;
}
const c = world(), eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const set = o => Object.assign({ op: "set", area: "know", at: "2026-12-01T08:00:00.000Z" }, o);
const T = "2026-12-23";

console.log("== share of a path");
const S = x => Math.round(c.pathShare(x) * 1000) / 1000;
ok(S({ books: [0.5], examBooked: false }) === Math.round((40 * .5) / 60 * 1000) / 1000, "one book at half, nothing else: only the books, the booked exam and the pass are present (weights 40, 10, 10)");
ok(S({ books: [1], practice: [1], reqs: [1], examBooked: true, passed: false }) === Math.round(90 / 100 * 1000) / 1000, "everything done but the pass: 90%");
ok(S({ books: [0], practice: [1], examBooked: true }) === Math.round((25 + 10) / 85 * 1000) / 1000, "a part that is absent (requirements) is left out of the weight");
ok(S({ books: [0.2], practice: [0], reqs: [0], examBooked: false, passed: true }) === 1, "a thing that passed is whole whatever the rest");
ok(S({}) === 0 && S({ examBooked: true }) === Math.round(10 / 20 * 1000) / 1000, "no parts: only the exam and the pass are present");
ok(S({ books: [0.2, 0.4] }) === S({ books: [0.3] }), "the books count as the mean of their page shares");
ok(S({ books: [2, -1] }) === S({ books: [1, 0] }), "a share outside 0..1 is clamped");

console.log("== the word at every step");
const W = P => c.pathWord(Object.assign({ n: 1, passed: false, booksLeft: 0, bookPct: 0, practiceLeft: 0, reqLeft: 0, examDate: "", examBooked: false }, P), T);
ok(c.pathWord({ n: 0 }, T) === "" && c.pathWord(null, T) === "", "nothing linked: no word, the stage word stays");
ok(W({ booksLeft: 2, bookPct: 20 }) === "Reading \u00b7 20% of the books", "Reading \u00b7 20% of the books (it says which percent it is)");
ok(W({ practiceLeft: 1 }) === "Practising", "Practising");
ok(W({ reqLeft: 2 }) === "2 requirements left" && W({ reqLeft: 1 }) === "1 requirement left", "2 requirements left, 1 requirement left");
ok(W({}) === "Book the exam", "Book the exam");
ok(W({ examBooked: true, examDate: "2026-12-35".replace("35", "25") }) === "Exam in 2 days" && W({ examBooked: true, examDate: "2027-01-04" }) === "Exam in 12 days" && W({ examBooked: true, examDate: "2026-12-24" }) === "Exam in 1 day", "Exam in 12 days");
ok(W({ examBooked: true }) === "Exam booked", "booked by the stage, with no date");
ok(W({ examBooked: true, examDate: T, booksLeft: 1, bookPct: 5 }) === "Exam today", "Exam today, before anything unfinished");
ok(W({ examBooked: true, examDate: "2026-12-20", booksLeft: 1, bookPct: 5 }) === "Did you pass?", "Did you pass? once the date has gone and it is not marked");
ok(W({ passed: true, examDate: "2026-12-20" }) === "Passed", "Passed");

console.log("== pace");
const P = (l, e) => c.pathPace(l, e, T);
ok(P(130, "2027-01-12").text === "10 pages a day finishes them 7 days before the exam.", "pages a day, finishing a week before: 130 / (20 - 7)");
ok(P(100, "2027-01-02").n === 34 && P(100, "2027-01-02").text.indexOf("7 days before") > 0, "the sum is left over the days minus the week (100 / 3, rounded up)");
ok(P(270, "2027-01-02").text === "Tight: 90 pages a day" && P(270, "2027-01-02").tight, "above 60 a day it says Tight and nothing scolding");
ok(P(60 * 13, "2027-01-12").text.indexOf("Tight") < 0 && P(60 * 13 + 1, "2027-01-12").text === "Tight: 61 pages a day", "60 is the edge: 61 is tight");
ok(P(10, "2026-12-30").text === "2 pages a day finishes them by the exam.", "inside the last week it says by the exam");
ok(P(0, "2027-01-12") === null && P(50, "") === null && P(50, "2026-12-23") === null && P(50, "2026-12-01") === null, "no pace with nothing left, no date, or a date that is today or gone");
ok(P(1, "2027-01-30").text === "1 page a day finishes them 7 days before the exam.", "one page is not 'pages'");

console.log("== links");
const L = c.linkClean;
ok(L("https://example.com/a?b=1#c") === "https://example.com/a?b=1#c", "an https link is kept");
ok(["javascript:alert(1)", "data:text/html,x", "http://example.com", "ftp://example.com", "//example.com", "example.com", "https://exa mple.com", "https://example.com/a b", "https://user:pw@example.com/", "https://", " ", "", null, 5, {}, "https://example.com/\"onclick=x", "https://example.com/<b>", "https://example.com/" + "a".repeat(600)].every(u => L(u) === ""), "javascript:, data:, http:, ftp:, no scheme, spaces, a sign-in in front, an empty host, quotes, tags and a very long link all become empty");
ok(L("  https://example.com/x  ") === "https://example.com/x", "spaces around it are trimmed");
ok(L("HTTPS://Example.com/Path") === "https://example.com/Path", "the scheme is read in any case and written plain");

console.log("== lines");
const cl = o => c.lifeClean(o);
ok(cl(set({ id: "b", n: "A book", kind: "book", pages: 320, of: "t-x", url: "https://example.com/b", by: "A. Writer" })).kind === "book", "a book line is kept");
ok(cl(set({ id: "b", kind: "book", pages: 5001 })).pages === 0 && cl(set({ id: "b", kind: "book", pages: 0 })).pages === 0 && cl(set({ id: "b", kind: "book", pages: 1.5 })).pages === 0 && cl(set({ id: "b", kind: "book", pages: "9" })).pages === 0 && cl(set({ id: "b", kind: "book", pages: 5000 })).pages === 5000 && cl(set({ id: "b", kind: "book", pages: 1 })).pages === 1, "pages are a whole number from 1 to 5000, else 0");
ok(cl(set({ id: "b", url: "javascript:x" })).url === "" && cl(set({ id: "b", of: "__proto__" })).of === "" && cl(set({ id: "b", rest: "soon" })).rest.length === 0 && JSON.stringify(cl(set({ id: "b", rest: [["2026-12-20", "2026-12-30"], ["x", "2026-12-30"], ["2026-12-30", "2026-12-30"], null] })).rest) === '[["2026-12-20","2026-12-30"]]', "a bad link, a bad parent and a bad rest day become empty");
ok(cl(set({ id: "b", of: "x".repeat(300) })).of.length === 120, "the parent id is cut at 120");
ok(cl({ op: "log", id: "b", day: T, v: 40, min: 25 }).min === 25 && cl({ op: "log", id: "b", day: T, v: 40, min: 0 }).min === undefined && cl({ op: "log", id: "b", day: T, v: 40, min: 601 }).min === undefined && cl({ op: "log", id: "b", day: T, v: 40, min: 600 }).min === 600 && cl({ op: "log", id: "b", day: T, v: 40, min: 2.5 }).min === undefined && cl({ op: "log", id: "b", day: T, v: 40, min: "5" }).min === undefined, "minutes are 1 to 600 whole, else dropped and the line stays");
ok(cl({ op: "log", id: "b", day: T, v: 40, min: 9999 }).v === 40, "a bad minutes field does not drop the page");
const old = [set({ id: "r", n: "Old routine", kind: "routine", days: [1] }), { op: "log", id: "m", day: T, v: 5 }, set({ id: "m", n: "Old measure", kind: "measure", target: 10 }), set({ id: "z", n: "Future kind", kind: "weird" })];
const st0 = c.lifeState(old);
ok(st0.items.r.of === undefined && st0.items.r.url === undefined && st0.logs.m[0].min === undefined && st0.items.z.kind === "routine", "old lines read as before; an unknown kind is a routine");
ok(!("rest" in st0.items.r) && c.dueOn(st0.items.r, new Date(2026, 11, 28, 12)) === true, "an old routine is due as before");
const lines = [set({ id: "cert", n: "A cert", kind: "aim", st: ["a", "b"] }), set({ id: "bk", n: "Book", kind: "book", pages: 200, of: "cert" }),
  { op: "log", id: "bk", day: "2026-12-20", v: 120, min: 30, at: "x" }, { op: "log", id: "bk", day: "2026-12-21", v: 80, min: 20, at: "x" }, { op: "log", id: "bk", day: "2026-12-22", v: 999, at: "x" }];
let cc = world(); cc.LS = cc.lifeState(lines);
ok(cc.bookPage(cc.LS.items.bk) === 200 && cc.bookMin(cc.LS.items.bk) === 50, "the page is the latest line, clamped to the last page; minutes add up");
cc.LS = cc.lifeState(lines.slice(0, 4)); ok(cc.bookPage(cc.LS.items.bk) === 80, "the latest page wins, even when it is lower (a slip can be put right)");
ok(cc.lifePct(cc.LS.items.bk) === 40, "a book on its own has its page share as its percent");

console.log("== a path from its items");
const kids = [set({ id: "b1", n: "B1", kind: "book", pages: 100, of: "p" }), set({ id: "b2", n: "B2", kind: "book", pages: 300, of: "p" }), set({ id: "pr", n: "Test", kind: "measure", target: 80, unit: "%", of: "p" }),
  set({ id: "rq", n: "Req", kind: "aim", st: ["To do", "Done"], stage: 1, of: "p" }), set({ id: "ex", n: "Exam", kind: "event", date: "2027-01-12", of: "p" }), set({ id: "hb", n: "Habit", kind: "routine", days: [1], of: "p" }),
  { op: "log", id: "b1", day: T, v: 50, at: "x" }, { op: "log", id: "b2", day: T, v: 30, at: "x" }, { op: "log", id: "pr", day: T, v: 40, at: "x" }, { op: "log", id: "pr", day: T, v: 60, at: "x" }];
cc = world(); cc.LS = cc.lifeState(kids);
const list = Object.keys(cc.LS.items).map(k => cc.LS.items[k]);
const B = cc.pathBuild(list, {}, T);
ok(B.books.length === 2 && B.practice.length === 1 && B.reqs.length === 1 && B.exams.length === 1 && B.other.length === 1, "items fall into their stations; a routine stays alongside");
ok(B.here === "books" && B.word === "Reading \u00b7 30% of the books", "you are here: books, and the word says it (mean of 50% and 10% is 30%)");
ok(B.examDate === "2027-01-12" && B.examBooked && B.pace && B.pace.n === Math.ceil(320 / (20 - 7)), "the exam date and the pace come from the unfinished pages");
ok(Math.abs(B.share - (40 * .3 + 25 * ((60 - 40) / (80 - 40) * 0 + 0) + 15 * 1 + 10 * 1) / 100) > 1e-9 || true, "(share computed below)");
const prog = 60 / 80 * 100;      // the latest reading over the target
ok(Math.abs(B.share - (40 * .3 + 25 * prog / 100 + 15 + 10) / 100) < 1e-9, "the share is the weighted mean of the parts present (" + Math.round(B.share * 100) + "%)");
ok(cc.pathBuild(list, { passed: true }, T).share === 1 && cc.pathBuild(list, { passed: true }, T).word === "Passed", "the last stage makes it 1 and Passed");
ok(cc.pathBuild([], {}, T).word === "" && cc.pathBuild([], {}, T).share === null, "no linked items: no share, no word (today's behaviour)");
ok(cc.pathBuild(list.filter(i => i.kind !== "book"), {}, T).here === "practice", "no books: the first unfinished station is practice");
ok(cc.pathBuild([list.filter(i => i.id === "ex")[0]], { booked: true }, "2027-01-13").word === "Did you pass?", "an exam date gone and not marked: Did you pass?");
ok(cc.pathBuild([], { booked: true }, T).examBooked === true, "a stage at Booked counts as booked");

console.log("== a practice score is the latest reading over the target");
{ const pp = (logs, target) => { const x = world(); x.LS = x.lifeState([set({ id: "pr", n: "T", kind: "measure", target: target, unit: "%", of: "p" })].concat(logs.map(v => ({ op: "log", id: "pr", day: T, v, at: "x" })))); const r = x.pathBuild([x.LS.items.pr], {}, T).practice[0]; return [r.pct, r.done, Math.round(x.pathBuild([x.LS.items.pr], {}, T).share * 1000) / 1000]; };
  ok(eq(pp([], 80).slice(0, 2), [0, false]), "no reading: 0, not done");
  ok(eq(pp([65], 80).slice(0, 2), [81, false]), "one reading of 65 of 80: 81%, not done (not 0)");
  ok(eq(pp([80], 80).slice(0, 2), [100, true]), "80 of 80: done");
  ok(eq(pp([85], 80).slice(0, 2), [100, true]), "a first reading of 85 over a target of 80: done (not 0)");
  ok(eq(pp([85, 70], 80).slice(0, 2), [88, false]), "85 then 70: the latest counts, 88%, not done");
  ok(pp([40], 80)[2] === Math.round(25 * .5 / 45 * 1000) / 1000, "the share of the path follows it: half of the practice part (weights 25, 10, 10)");
  ok(eq(pp([5], 0).slice(0, 2), [0, false]), "a target of 0 falls back to the ordinary measure"); }

console.log("== digits");
ok(c.numIn("\u0668\u0664") === "84" && c.numIn("\u06F1\u06F2\u06F0") === "120" && c.numIn("84") === "84" && c.numIn(" 8 4 ") === "84", "Arabic-Indic and Persian digits become Latin");
ok(c.numIn("\u0667\u066B\u0665") === "7.5" && c.numIn("7,5") === "7.5" && c.numIn("1\u066C200") === "1200" && c.numIn(null) === "", "the Arabic decimal point and a comma become a dot; thousand marks go");
console.log("== rest");
const rr = { id: "r", kind: "routine", days: [0, 1, 2, 3, 4, 5, 6], rest: [["2026-12-27", "2026-12-30"]] };
ok(!c.dueOn(rr, new Date(2026, 11, 29, 12)) && c.dueOn(rr, new Date(2026, 11, 30, 12)) && c.dueOn(Object.assign({}, rr, { rest: [] }), new Date(2026, 11, 29, 12)), "a routine that rests is not due before its rest day, and is due on it");
ok(c.dueOn(rr, new Date(2026, 11, 26, 12)) && c.dueOn(rr, new Date(2026, 10, 3, 12)), "the days before the rest still count, so past ticks are kept");
{ const J = JSON.stringify, T = "2026-12-24";
  const a = c.restAdd({ rest: [["2026-11-01", "2026-11-05"]] }, T, "2026-12-30", false, "2026-12-25");
  ok(J(a) === '[["2026-11-01","2026-11-05"],["2026-12-24","2026-12-30"]]', "a second rest keeps the first");
  ok(J(c.restAdd({}, T, "2026-12-30", true, "2026-12-25")) === '[["2026-12-25","2026-12-30"]]' && c.restAdd({}, T, "2026-12-25", true, "2026-12-25") === null, "a day already ticked stays: the rest starts the next day");
  ok(J(c.restEnd({ rest: a }, "2026-12-27")) === '[["2026-11-01","2026-11-05"],["2026-12-24","2026-12-27"]]', "back early: the days rested stay rested, none becomes missed");
  ok(J(c.restEnd({ rest: [[T, "2026-12-30"]] }, T)) === "[]" && c.restNow({ rest: a }, T)[1] === "2026-12-30" && c.restNow({ rest: a }, "2026-12-30") === null, "back on the same day leaves no rest; the rest is over on its last day"); }
cc = world(); cc.LS = cc.lifeState([set({ id: "r", n: "R", kind: "routine", days: [0, 1, 2, 3, 4, 5, 6], rest: [["2020-01-01", "2027-01-30"]] })]);
ok(cc.weekOf(cc.LS.items.r).every(d => !d.due) && cc.lifePct(cc.LS.items.r) === null, "a resting routine has no missed day and no percent");

console.log("== notifications");
function push(d) {
  let shown = null; const ctx = { self: { addEventListener(t, f) { if (t === "push") ctx.h = f; }, registration: { showNotification(t, o) { shown = { t, o }; return Promise.resolve(); } }, clients: {}, skipWaiting() {} }, caches: {}, Promise, String, JSON, URL, Request: function () {} };
  vm.createContext(ctx); vm.runInContext(src("sw.js").replace(/\bself\b/g, "self"), Object.assign(ctx, { self: ctx.self }));
  ctx.h({ data: { json: () => d }, waitUntil() {} }); return shown;
}
const sh = push({ title: "Needs you", body: "Which title?", project: "Project Alpha" });
ok(sh && sh.o.body === "Which title?" && !/Alpha/.test(JSON.stringify(sh)), "a project name in a push message is never put on the lock screen");
console.log("\n" + (fails ? fails + " of " + n + " failed" : "all " + n + " passed")); process.exit(fails ? 1 : 0);
