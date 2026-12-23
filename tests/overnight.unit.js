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
  vm.runInContext(src("life.js") + "\n" + src("core.js").match(/function hm\(t\)\{[^\n]*\n/)[0], c);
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
c = at("2026-12-23T08:00:00");
n = c.lifeNow(c.LS.items.sl);
ok(n.iso === "2026-12-23" && !n.tail, "after it ends the day is today's again");
c = at("2026-12-23T23:30:00");
t = c.lifeToday().filter(x => x.it.id === "sl");
ok(t[0].day === "2026-12-23" && t[0].from === 1380 && t[0].to === 1890, "at 23:30 the new night's routine is today's, ending tomorrow");
c = at("2026-12-23T02:00:00");
const only = c.LS.items.sl; only.days = [3]; // Wednesday only: yesterday (Tuesday) was not a day of it
ok(c.lifeNow(only).tail === false, "when yesterday was not one of its days there is no tail");
console.log(fails ? fails + " FAILED" : "all passed"); process.exit(fails ? 1 : 0);
