// A routine that runs past midnight (invented: 23:00 to 07:30) belongs to the day it began: Today, the tick and the week agree.
//   node tests/overnight.unit.js
const fs = require("fs"), vm = require("vm"), path = require("path");
let fails = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const src = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
function world(nowStr) {
  const NOW = new Date(nowStr).getTime();
  class D extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const c = { Date: D, console, getAs: (k, d) => d, isoDay: iso, localDay: () => iso(new D()), plCap: s => s, getRaw: () => "", put: () => {}, JSON, Math, Object, String, Array, isNaN, parseInt, parseFloat };
  vm.createContext(c);
  vm.runInContext(src("life.js") + "\n" + src("game.js") + "\n" + src("core.js").match(/function hm\(t\)\{[^\n]*\n/)[0], c);
  return c;
}
const set = (o) => JSON.stringify(Object.assign({ op: "set", area: "health", kind: "routine", days: [0, 1, 2, 3, 4, 5, 6], at: "2026-12-01T08:00:00.000Z" }, o));
const lines = (extra) => [set({ id: "sl", n: "Sleep", start: "23:00", end: "07:30" }), set({ id: "rd", n: "Reading", start: "07:00", end: "08:00" })].map(l => JSON.parse(l)).concat(extra || []);
function at(nowStr, extra) { const c = world(nowStr); c.LS = c.lifeState(lines(extra)); return c; }

let c = at("2026-12-23T02:00:00");
const sl = c.LS.items.sl;
let n = c.lifeNow(sl);
ok(n.iso === "2026-12-22" && n.tail === true, "at 02:00 the overnight routine belongs to the day it began (" + n.iso + ")");
let t = c.lifeToday().filter(x => x.it.id === "sl");
ok(t.length === 1 && t[0].day === "2026-12-22" && t[0].from === -60 && t[0].to === 450 && !t[0].done, "Today lists it once, as yesterday's, running until 07:30");
ok(c.hm(t[0].from) === "23:00", "its start is still shown as 23:00");
ok(c.lifeNow(c.LS.items.rd).iso === "2026-12-23" && c.lifeNow(c.LS.items.rd).tail === false, "a routine that does not run past midnight is today's");
c = at("2026-12-23T02:00:00", [{ op: "done", id: "sl", day: "2026-12-22", at: "2026-12-23T02:00:00.000Z" }]);
t = c.lifeToday().filter(x => x.it.id === "sl");
ok(t[0].done === true && c.lifeDone(c.LS.items.sl, "2026-12-22") && !c.lifeDone(c.LS.items.sl, "2026-12-23"), "a tick written for the day it began shows as done in Today and not on the new day");
let w = c.weekOf(c.LS.items.sl);
ok(w[5].iso === "2026-12-22" && w[5].done && w[5].today, "the week counts that tick on the day it began");
c = at("2026-12-23T02:00:00");
w = c.weekOf(c.LS.items.sl);
ok(w[5].iso === "2026-12-22" && !w[5].done && w[5].today === true, "an overnight routine still running is not counted as missed");
// Until 12:00 the routine still means last night (if due); from 12:00 it means tonight.
const dayOf = (s, ex) => { const c = at(s, ex); const o = c.lifeNow(c.LS.items.sl); return {c, o, row: c.lifeToday().filter(x => x.it.id === "sl")[0]}; };
for (const h of ["07:00", "08:00", "11:59"]) { const r = dayOf("2026-12-23T" + h + ":00");
  ok(r.o.iso === "2026-12-22" && r.o.tail && r.row.night === "last night" && r.row.day === "2026-12-22", h + " still means last night (" + r.o.iso + ", " + r.row.night + ")"); }
for (const h of ["12:00", "23:30"]) { const r = dayOf("2026-12-23T" + h + ":00");
  ok(r.o.iso === "2026-12-23" && !r.o.tail && r.row.night === "tonight" && r.row.day === "2026-12-23", h + " means tonight (" + r.o.iso + ", " + r.row.night + ")"); }
ok(dayOf("2026-12-23T08:00:00").c.lifeNow(dayOf("2026-12-23T08:00:00").c.LS.items.rd).iso === "2026-12-23", "a routine that stays in one day has no night label and is today's");
ok(dayOf("2026-12-23T08:00:00").c.lifeToday().filter(x => x.it.id === "rd")[0].night === "", "and no night word");
// A routine whose end is after noon (invented: 22:00 to 13:00) means that night until its end.
c = at("2026-12-23T12:30:00"); c.LS.items.sl.start = "22:00"; c.LS.items.sl.end = "13:00";
ok(c.lifeNow(c.LS.items.sl).tail === true && c.lifeNow(c.LS.items.sl).iso === "2026-12-22", "end after 12:00: still last night at 12:30");
c = at("2026-12-23T13:00:00"); c.LS.items.sl.start = "22:00"; c.LS.items.sl.end = "13:00";
ok(c.lifeNow(c.LS.items.sl).tail === false, "and tonight from its end");
// Not due last night, or added today.
c = at("2026-12-23T08:00:00"); c.LS.items.sl.days = [3];
ok(c.lifeNow(c.LS.items.sl).tail === false && c.lifeToday().filter(x => x.it.id === "sl")[0].day === "2026-12-23", "a night that was not due is not offered");
c = at("2026-12-23T08:00:00"); c.LS.items.sl.made = "2026-12-23T01:00:00";
ok(c.lifeNow(c.LS.items.sl).tail === false, "a routine added today has no last night");
// A tick at 08:00 credits last night and nothing else; Today, the week, the streak and Undo agree.
c = at("2026-12-23T08:00:00"); let it = c.LS.items.sl;
let day = c.lifeNow(it).iso; c.LS.done.sl = { [day]: 1 };
ok(c.lifeDone(it, "2026-12-22") && !c.lifeDone(it, "2026-12-23"), "an 08:00 tick is last night's");
ok(c.lifeToday().filter(x => x.it.id === "sl")[0].done === true, "Today shows it done");
w = c.weekOf(it); ok(w[5].iso === "2026-12-22" && w[5].done && w[6].iso === "2026-12-23" && !w[6].done, "the week has last night done and tonight not yet");
const strk = c.lifeStreak ? c.lifeStreak(it) : null; if (strk !== null) ok(strk >= 1, "the streak counts it");
delete c.LS.done.sl[day];
ok(!c.lifeDone(it, "2026-12-22") && c.lifeToday().filter(x => x.it.id === "sl")[0].done === false && !c.weekOf(it)[5].done, "Undo at 08:00 takes the same day back");
// The same tick at 12:00 is tonight's: it does not touch last night.
c = at("2026-12-23T12:00:00"); c.LS.done.sl = { "2026-12-22": 1 };
ok(c.lifeToday().filter(x => x.it.id === "sl")[0].done === false && c.weekOf(c.LS.items.sl)[5].done && !c.weekOf(c.LS.items.sl)[6].done, "at 12:00 last night stays done and tonight is open");
// Week and month edges: Monday 08:00 means Sunday night; the first of a month means the last of the one before.
c = at("2026-12-21T08:00:00"); ok(c.lifeNow(c.LS.items.sl).iso === "2026-12-20" && c.weekOf(c.LS.items.sl)[5].iso === "2026-12-20", "Monday morning: Sunday night, still in the week");
c = at("2027-01-01T08:00:00"); ok(c.lifeNow(c.LS.items.sl).iso === "2026-12-31", "the first of the month: the last of the month before");
// The game counts the same day: the first and last days of the ring.
const nd = (c, last) => ({ ref: "sl", made: "2026-12-01", sched: "x", dueFn: iso => c.dueOn(c.LS.items.sl, new c.Date(iso + "T12:00:00")), done: c.LS.done.sl });
c = at("2026-12-23T08:00:00"); c.LS.done.sl = { "2026-12-22": 1 };
let Dd = c.gDueDays(nd(c), { start: "2025-12-23", end: "2026-12-23" });
ok(Dd.set["2026-12-22"] === 1 && Dd.list[Dd.list.length - 1] === "2026-12-22" && nd(c).done["2026-12-22"], "last day of the ring: the 08:00 tick counts for last night, which is in the ring");
Dd = c.gDueDays(nd(c), { start: "2026-12-23", end: "2027-12-23" });
ok(Dd.set["2026-12-22"] === undefined && Dd.list[0] === "2026-12-23", "first day of the ring: last night is before it and counts for nothing, without an error");
c = at("2026-12-23T23:30:00");
t = c.lifeToday().filter(x => x.it.id === "sl");
ok(t[0].day === "2026-12-23" && t[0].from === 1380 && t[0].to === 1890, "at 23:30 the new night's routine is today's, ending tomorrow");
c = at("2026-12-23T02:00:00");
const only = c.LS.items.sl; only.days = [3]; // Wednesday only: yesterday (Tuesday) was not a day of it
ok(c.lifeNow(only).tail === false, "when yesterday was not one of its days there is no tail");
// One that ends at 00:00 exactly (invented: 22:00 to 00:00) is an evening: open for a late tick until 03:00, not until noon.
const eve = s => { const c = at(s); const i = c.LS.items.sl; i.start = "22:00"; i.end = "00:00"; return { n: c.lifeNow(i), row: c.lifeToday().filter(x => x.it.id === "sl")[0] }; };
for (const [h, tail, d] of [["00:10", true, "2026-12-22"], ["02:59", true, "2026-12-22"], ["03:00", false, "2026-12-23"], ["08:00", false, "2026-12-23"], ["22:30", false, "2026-12-23"]]) { const r = eve("2026-12-23T" + h + ":00");
  ok(r.n.tail === tail && r.n.iso === d && r.row.day === d, "ends at 00:00: at " + h + " it is " + d); }
ok(eve("2026-12-23T22:30:00").row.to === 1440, "and at 22:30 it runs until midnight");
// The game's advice names the day a tick would be written to.
const tip = (s, done) => { const c = at(s), i = c.LS.items.sl, l = c.lifeNow(i); return c.gNodeShare({ ref: "sl", name: "Sleep", kind: "routine", made: "2026-12-10", done: done || {}, sched: "y", dueFn: iso => c.dueOn(i, new c.Date(iso + "T12:00:00")), now: l.iso, when: l.tail ? "for last night" : "tonight" }, { start: "2026-12-10", end: "2027-12-10" }, s.slice(0, 10), true, null).acts.map(a => a.t).join(); };
ok(tip("2026-12-23T08:00:00") === "Tick Sleep for last night", "at 08:00 the advice is about last night");
ok(tip("2026-12-23T08:00:00", { "2026-12-22": 1 }) === "", "and is gone once last night is ticked");
ok(tip("2026-12-23T22:00:00", { "2026-12-22": 1 }) === "Tick Sleep tonight", "at 22:00 it is about tonight");
console.log(fails ? fails + " FAILED" : "all passed"); process.exit(fails ? 1 : 0);
