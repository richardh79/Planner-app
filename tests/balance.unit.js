// The rules of the balance page, alone: the lean of an arm, the week of an area, and words that can be read at every hour.
//   node tests/balance.unit.js
const fs = require("fs"), path = require("path"), vm = require("vm");
let fail = 0; const ok = (c, n, d) => { if (!c) fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  " + (d || ""))); };
const box = vm.createContext({ getRaw: () => "", Math, Object, Date, parseInt });
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "balance.js"), "utf8"), box);
const L = k => ({ k }), arm = { l: { l: L("a"), r: L("b") }, r: L("c") };
ok(box.balMean(arm, { a: .2, b: .6, c: 1 }) === .6, "the mean of a branch counts each area once");
ok(box.balMean(arm.l, { a: .2, b: null }) === .2 && box.balMean(arm.l, { a: null }) === null, "an empty area has no weight, and a branch of empty areas has none");
ok(box.balMean(arm.l, { a: 0, b: 1 }) === .5, "a share of 0 is a weight, not an empty area");
ok(box.balLean(arm, { a: 0, b: 0, c: .4 }) > 0 && box.balLean(arm, { a: .4, b: .4, c: 0 }) < 0, "the side that is further along goes down");
ok(box.balLean(arm, { a: .5, b: .5, c: .5 }) === 0 && box.balLean(arm, { a: .9, c: null }) === 0, "equal sides are level, and so is a side against nothing");
ok(box.balLean(arm, { a: 0, b: 0, c: 1 }) === .38, "the lean has a limit");
const days = ["2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"], ticks = { x: { "2026-12-27": 1 }, y: { "2026-12-28": 1 } };
const wk = box.balWeek([{ id: "x", madeDay: "2026-12-01" }, { id: "y", madeDay: "2026-12-29" }], days, (it, d) => it.id === "x" || d !== "2026-12-30", (it, d) => !!ticks[it.id][d], () => "2026-12-29");
const st = (d, id) => (wk[d].find(j => j.it.id === id) || {}).st;
ok(st(0, "x") === "done" && st(1, "x") === "missed" && st(2, "x") === "today" && st(3, "x") === "ahead", "a day is done, missed, today or ahead", JSON.stringify(wk));
ok(st(0, "y") === undefined && st(1, "y") === "done", "a day before it was added is not held against him, unless he ticked it");
ok(st(3, "y") === undefined && wk.length === 7, "a day on which it is not due holds nothing");
const night = box.balWeek([{ id: "x" }], days, () => true, () => false, () => "2026-12-28");
ok(night[1][0].st === "today" && night[2][0].st === "ahead", "a night that began yesterday is still the open one");
let low = 99, when = 0; const B = vm.runInContext("BAL", box);
for (let h = 0; h < 24; h += .05) { const w = B.wallAt(h), i = B.inkOn(w); for (const lift of [0, i[0] > 200 ? .1 : 0]) { const g = w.map((v, j) => v + ([255, 250, 235][j] - v) * lift), r = B.ratio(i, g); if (r < low) { low = r; when = h; } } }
ok(low >= 4.5, "the words can be read on the wall at every hour (4.5 to 1)", low.toFixed(2) + " at " + when.toFixed(1));
process.exit(fail ? 1 : 0);
