// The times of the stars, alone: real days stay, estimated days are spread between them, and the lanes always fill the sky.
//   node tests/trail.unit.js [trail2.js]        the rules of the new sky are in trail2.js; without a name both are run
const fs = require("fs"), path = require("path"), vm = require("vm");
let fail = 0; const ok = (c, n, d) => { if (!c) fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  " + (d || ""))); };
const src = fs.readFileSync(path.join(__dirname, "..", process.argv[2] || "trail.js"), "utf8"), box = vm.createContext({ Math, Object, Date, String, isNaN });
vm.runInContext(src.slice(src.indexOf("/* TRAIL-START */"), src.indexOf("/* TRAIL-END */")), box);
const D = 86400000, now = +new Date(2031, 4, 20, 12), st = (g, done, t) => ({ gate: g, done: done || 0, t: t == null ? null : t, est: false }), up = l => l.every((s, i) => !i || s.t > l[i - 1].t);
ok(box.trMs("2031-05-20") === now && box.trMs("2031-05-20", 0) === now - D / 2 && box.trMs("") === null && box.trMs("next week") === null, "a day stands at noon, and what is not a day is nothing");
{ const l = [st("A"), st("A"), st("B"), st("B")]; box.trPast(l, now - 40 * D, now, { A: now - 20 * D });
  ok(up(l) && l[1].t === now - 20 * D && !l[1].est && l[0].est && l[2].est && l[3].t < now && l.every(s => s.done === s.t), "a gate with a known day pins its last step, the others are spread before and after it and marked as estimates", JSON.stringify(l.map(s => [(s.t - now) / D, s.est]))); }
{ const l = [st("A"), st("A", now - 5 * D, now - 5 * D), st("A")]; box.trPast(l, now - 40 * D, now, {}); ok(l[1].t === now - 5 * D && l[1].est === false && l[0].t < now && l[2].t < now, "a step with its own day keeps it"); }
{ const l = [st("A"), st("A")]; box.trPast(l, now + 9 * D, now, { A: now + 3 * D }); ok(up(l) && l.every(s => s.t < now), "a start or a gate in the future never puts a finished step after today"); }
{ const l = [st("B"), st("B"), st("C", 0, now + 2 * D), st("C")]; box.trNext(l, now, now + 30 * D); ok(Math.abs(l[3].t - (now + 30 * D)) < 2 && l[0].t === now + 10 * D && l[2].t === now + 2 * D && !l[2].est && l[0].est, "open steps run evenly to the likely finish, and one with a day keeps it"); }
{ const l = [st("B"), st("B")]; box.trNext(l, now, now - 90 * D); ok(up(l) && l[0].t > now, "a finish that has passed still leaves the open steps ahead"); }
box.trNext([], now, now); box.trPast([], now, now, {}); ok(true, "nothing at all is no error");
ok(box.trLate(now, now - 60 * D, 30, 10) === now + 20 * D && box.trLate(now, now - 5 * D, 5, 1) === now + 7 * D && box.trLate(now, now - 900 * D, 1, 9) === now + 365 * D && box.trLate(now, now, 0, 1) === now + 21 * D, "a finish that has passed gives way to the pace so far, between a week and a year");
for (const ns of [[0,0,0,0,0,0,0,0], [40,2,5,3,2,1,1,0]]) { const L = box.trLanes(ns), sum = L.reduce((a, b) => a + b.w, 0), edge = L.every((l, i) => Math.abs(l.c - l.w / 2 - (i ? L[i - 1].c + L[i - 1].w / 2 : 0)) < 1e-9);
  ok(Math.abs(sum - 8) < 1e-9 && edge && Math.min(...L.map(l => l.w)) > .3, "eight lanes side by side fill the sky, and an empty area keeps its place (" + ns + ")"); }
ok(box.trLanes([40,2,5,3,2,1,1,0])[0].w > 2 * box.trLanes([40,2,5,3,2,1,1,0])[1].w, "an area with many lines gets more room");
{ const a = box.trReach([], now), b = box.trReach([now - 400 * D, now + 90000 * D], now); ok(a.back === 150 && a.ahead === 156 && b.back === 500 && b.ahead === 6000, "the sky reaches at least four months each way, as far as the data, and no further than it can be drawn", JSON.stringify([a, b])); }
if (box.trTod) { const m = now - D / 2, x = o => box.trTod({ t: now, done: 0, ...o }, m); ok(x({}) && x({ t: now - 9 * D, press: true }) && x({ done: now }) && !x({ est: true }) && !x({ t: now + D }) && !x({ done: now - D }), "what waits, has a time or was finished today belongs to today, an estimate does not"); }
if (!process.argv[2]) fail += require("child_process").spawnSync(process.execPath, [__filename, "trail2.js"], { stdio: "inherit" }).status;
console.log(fail ? fail + " FAILED" : "all passed"); process.exit(fail ? 1 : 0);
