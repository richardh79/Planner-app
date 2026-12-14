// Project management logic: plan span, phases on the time axis, dependency levels, critical path, loops, receipts.
//   node tests/pm.unit.js
const fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "pm.js"), "utf8");
const code = src.slice(src.indexOf("/* PM-LOGIC-START */"), src.indexOf("/* PM-LOGIC-END */"));
const L = new Function("var PM_STALE_MIN = 33;\n" + code +
  "\nreturn {pmSpan, pmPhases, pmBar, pmLevels, pmCritical, pmAllowed, pmBlocked, pmReceipt, pmStale, pmDiff, pmAdd};")();
let fail = 0; const check = (n, ok, d) => { if(!ok) fail++; console.log((ok ? "PASS " : "FAIL ") + n + (ok ? "" : "  " + JSON.stringify(d))); };
const today = "2026-12-14";

console.log("== span");
{
  const r = {dates:{started:"2026-11-01", due:"2026-12-01"}, total:24, passed:16};
  const s = L.pmSpan(r, today, {p85:"2026-12-23"});
  check("the 85% forecast is the end", s.end === "2026-12-23" && !s.est, s);
  const s2 = L.pmSpan({dates:{started:"2026-11-14"}, total:20, passed:10}, today, {});
  check("no forecast: the pace so far carries the rest (30 days for 10 more steps)", s2.end === "2027-01-13" && s2.est, s2);
  const s3 = L.pmSpan({dates:{started:"2026-11-01", due:"2026-11-30"}, total:10, passed:5}, today, {});
  check("past its due day with work left: drawn from today, and counted late", s3.end > today && s3.late === 14, s3);
  const s4 = L.pmSpan({dates:{}, total:0, passed:0}, today, {});
  check("nothing known: a month from today", s4.start === today && s4.end === "2027-01-13", s4);
}

console.log("== phases");
{
  const r = {dates:{started:"2026-11-14"}, total:36, passed:14, phases:[
    {title:"0. Scope", status:"passed", gate:true, gate_passed:"2026-11-20", done:2, total:2},
    {title:"1. Build", status:"active", gate:true, done:6, total:17},
    {title:"Security", status:"planned", gate:true, done:3, total:4},
    {title:"3. Release", status:"planned", gate:true, done:3, total:13}]};
  const sp = L.pmSpan(r, today, {p85:"2027-01-14"});
  const ph = L.pmPhases(r, sp, today);
  check("four bars", ph.length === 4);
  check("they follow one another", ph.every((p, i) => i === 0 || p.from >= ph[i - 1].to || L.pmDiff(ph[i - 1].to, p.from) <= 0), ph);
  check("the passed phase ends before today", ph[0].to <= today, ph[0]);
  check("the current phase straddles today", ph[1].from < today && ph[1].to > today, ph[1]);
  check("the planned phases are after today", ph[2].from >= today && ph[3].from >= today, ph.slice(2));
  check("the last ends on the plan's end", ph[3].to === "2027-01-14", ph[3]);
  check("states", ph.map(p => p.state).join() === "done,active,planned,planned");
}

console.log("== dependencies");
{
  const t = (id, after, start, due, done) => ({id, text:id, after, start, due, done});
  const items = [t("a", [], "2026-12-14", "2026-12-16"), t("b", ["a"], "2026-12-17", "2026-12-25"), t("c", ["a"], "2026-12-17", "2026-12-18"),
                 t("d", ["b", "c"], "2026-12-26", "2026-12-27"), t("e", [], "2026-12-14", "2026-12-14")];
  const lev = L.pmLevels(items);
  check("levels follow the longest chain", lev.a === 0 && lev.b === 1 && lev.c === 1 && lev.d === 2 && lev.e === 0, lev);
  check("the critical path takes the longer branch", L.pmCritical(items).join(">") === "a>b>d", L.pmCritical(items));
  check("a single to-do is no path", L.pmCritical([t("x", [])]).length === 0);
  check("a long to-do outside any chain does not take the path", L.pmCritical(items.concat([t("z", [], "2026-11-01", "2027-02-01")])).join(">") === "a>b>d");
  const ok = L.pmAllowed(items, "a");
  check("a may not wait on what waits on it", ok.join() === "e", ok);
  check("d may wait on anything else", L.pmAllowed(items, "d").sort().join() === "a,b,c,e");
  const loop = [t("p", ["q"]), t("q", ["p"])];
  check("a loop does not hang the levels", typeof L.pmLevels(loop).p === "number");
  check("blocked only by open ones", L.pmBlocked(items[1], items).join() === "a" && L.pmBlocked(items[1], [Object.assign({}, items[0], {done:true}), items[1]]).length === 0);
  check("a to-do with only a due day is a point on that day", JSON.stringify(L.pmBar({due:"2026-12-20"})) === '{"from":"2026-12-20","to":"2026-12-20"}');
  check("made today, due Friday: a bar from today", L.pmBar({at:"2026-12-14T10:00:00Z", due:"2026-12-18"}).from === "2026-12-14");
}

console.log("== receipts and the alert");
{
  const a = "2026-12-14T10:00:00Z";
  check("only on the phone", L.pmReceipt({inGit:false}).n === 1);
  check("in GitHub", L.pmReceipt({inGit:true, answerAt:a, pcAt:"2026-12-14T09:00:00Z", stillAsked:true}).n === 2);
  check("the PC read GitHub after it", L.pmReceipt({inGit:true, answerAt:a, pcAt:"2026-12-14T10:05:00Z", stillAsked:true}).n === 3);
  check("left the PC's lists: reached", L.pmReceipt({inGit:true, answerAt:a, pcAt:"2026-12-14T10:05:00Z", stillAsked:false}).how === "gone");
  check("the PC's own receipt wins", L.pmReceipt({inGit:true, receipt:{at:a}}).how === "pc");
  const now = new Date("2026-12-14T12:00:00Z").getTime();
  check("30 minutes is fresh", L.pmStale("2026-12-14T11:30:00Z", now) === null);
  check("34 minutes is old", L.pmStale("2026-12-14T11:26:00Z", now) === 34);
}
if(fail){ console.log(fail + " failed"); process.exit(1); }
console.log("all passed");
