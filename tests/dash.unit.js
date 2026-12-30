// The rules of the board, alone: the seven days of an area, when it needs care, and where a to-do belongs.
//   node tests/dash.unit.js
const fs = require("fs"), path = require("path"), vm = require("vm");
let fail = 0; const ok = (c, n, d) => { if (!c) fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  " + (d || ""))); };
const box = vm.createContext({ Math, Object, Date, String, document: { addEventListener(){} }, window: { addEventListener(){} } });
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "dash.js"), "utf8"), box);
const w = s => [...s].map((c, i) => ({ due: c !== ".", done: c === "1", today: i === 6 })), j = v => JSON.stringify(v);
ok(j(box.dashWeek([w("10.1..0")])) === j([{d:1,n:1},{d:0,n:1},{d:0,n:0},{d:1,n:1},{d:0,n:0},{d:0,n:0},{d:0,n:0}]), "a day is done, not done or empty, and today does not count before its tick", j(box.dashWeek([w("10.1..0")])));
ok(j(box.dashWeek([w("1.....1"), w("0.....0")])[0]) === j({d:1,n:2}) && box.dashWeek([w("......1")])[6].d === 1, "two habits share a day, and a tick today counts at once");
ok(box.dashWeek([]).length === 7, "an area without habits has seven empty days");
ok(box.dashLow(box.dashWeek([w("100000.")])) && !box.dashLow(box.dashWeek([w("111000.")]).map((d, i) => i === 3 ? {d:1,n:1} : d)), "under six in ten needs care");
ok(!box.dashLow(box.dashWeek([w("00.....")])) && !box.dashLow(box.dashWeek([])), "two things in a week are too few to judge an area");
const at = d => box.dashWhen(d, "2026-12-30", "2027-01-13");
ok(at("2026-12-29") === "late" && at("2026-12-30") === "today" && at("2027-01-13") === "ahead" && at("2027-01-14") === "far" && at(null) === "none", "a to-do is late, today, ahead, far or without a day");
ok(box.dashHead(1, []) === "1 thing left today" && box.dashHead(3, ["Health"]) === "3 things left today, Health needs care" && box.dashHead(0, ["a", "b"]) === "Nothing left today, 2 areas need care" && box.dashHead(0, []) === "Nothing left today", "the headline says what is true");
// Words on the glass: every ink over the panel and over a row on it, with any colour of the scene behind. The big words stand on the sky alone.
const css = fs.readFileSync(path.join(__dirname, "..", "dash.css"), "utf8"), vars = b => Object.fromEntries([...b.matchAll(/--([a-z0-9-]+):(#[0-9a-f]+)/g)].map(m => [m[1], m[2]]));
const base = vars(css.match(/:root\{([^}]*)\}/)[1]), looks = { dark: base };
for (const m of css.matchAll(/:root\[data-theme=([a-z]+)\]\{([^}]*)\}/g)) looks[m[1]] = { ...base, ...vars(m[2]) };
const rgb = h => [1, 3, 5, 7].map(i => h.length > i ? parseInt(h.slice(i, i + 2), 16) : 255), over = (f, b) => [0, 1, 2].map(i => f[i] * f[3] / 255 + b[i] * (1 - f[3] / 255));
const lum = c => { const s = c.map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * s[0] + .7152 * s[1] + .0722 * s[2]; }, ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
for (const [n, T] of Object.entries(looks)) {
  let low = [99], sky = [99];
  for (const s of ["s1", "s2", "s3", "sun", "a", "as", "b", "bs", "c", "cs"]) { const p = over(rgb(T["g-panel"]), rgb(T["d-" + s])), r = over(rgb(T["g-row"]), p);
    for (const k of ["ink", "dim", "good", "warn", "bad", "care"]) for (const g of [p, r]) { const c = ratio(rgb(T["g-" + k]).slice(0, 3), g); if (c < low[0]) low = [c, k + " over " + s]; } }
  for (const k of ["ink", "dim"]) for (const s of ["s1", "s2"]) { const c = ratio(rgb(T["g-" + k]).slice(0, 3), rgb(T["d-" + s]).slice(0, 3)); if (c < sky[0]) sky = [c, k + " on " + s]; }
  ok(low[0] >= 4.5, n + ": words on the glass can be read over the whole scene", low.join(" ")); ok(sky[0] >= 4.5, n + ": words on the sky can be read", sky.join(" "));
}
process.exit(fail ? 1 : 0);
