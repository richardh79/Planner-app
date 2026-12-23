"use strict";
/* Life areas: the parts of a life beside the projects. Everything he records here is one append-only file in his
   private repository, data/life.jsonl, one JSON line per change; the last line about a thing wins. This file is
   public and holds no routine, place or goal of his.

     {op:"set",  id, area, group, n, kind:"routine"|"aim"|"measure"|"event", days:[0..6], hd:[1..30], hm:[1..12], fast, date,
                 start, end, remind, al, st, stage, target, unit, next, at}
         hd and hm are days of the Hijri month and whole Hijri months, added to the weekdays; fast skips the days on
         which fasting is not allowed; date is the one day of an event; al is when to remind, see alarmOf()
     {op:"done", id, day, undo?, at}      a routine ticked for one day
     {op:"log",  id, day, v, min?, at}    one reading of a measure; for a book, the page reached (the latest line wins) and
                                          the minutes spent reading, 1 to 600
         a book is kind "book": {of, pages 1 to 5000, url (https), by}; any item may also carry of (the id of the thing it
         belongs to: it is then shown inside that) and url (a link it opens), and a routine may carry rest (its rests, as [first day off, first day it counts again])
     {op:"drop", id, at}                  removed
     {op:"map",  id, area, at}            a project shown under another area; "hide" hides it, "" puts it back
     {op:"conf", v:{lat, lng, place, goal, began}, at}

   A time is "HH:MM" or a prayer, with an optional shift: "asr", "asr+20", "dhuhr-10". */

var LIFE_AREAS = [
  {k:"work",   n:"Work and career",       s:"Work",      c:"#7384ea"},
  {k:"know",   n:"Knowledge and growth",  s:"Knowledge", c:"#7fb347"},
  {k:"faith",  n:"Faith and meaning",     s:"Faith",     c:"#9b78e6"},
  {k:"health", n:"Health and well-being", s:"Health",    c:"#2fae96"},
  {k:"family", n:"Family",                s:"Family",    c:"#e0708a"},
  {k:"comm",   n:"Community",             s:"Community", c:"#4aa3df"},
  {k:"wealth", n:"Wealth and home",       s:"Wealth",    c:"#db7d4c"},
  {k:"own",    n:"Your own area",         s:"Your own",  c:"#97a3b3"}];
var PRAYERS = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
var lifeLog = getAs("planner.life", []);
var LS = lifeState(lifeLog);

/* A link is kept only when it is a plain https address: no other scheme, no spaces, no sign-in in front of the host, at most 500 characters. */
function linkClean(v){
  if(typeof v !== "string") return "";
  var s = v.trim();
  if(!s || s.length > 500 || /[\u0000-\u0020\u007f"'<>`\\]/.test(s) || !/^https:\/\//i.test(s)) return "";
  try{ var u = new URL(s); return u.protocol === "https:" && u.hostname && !u.username && !u.password && u.href.length <= 500 ? u.href : ""; }catch(e){ return ""; }
}
/* Only known fields of the right type get past here, whoever wrote the line: this file is also written by jobs. */
function lifeClean(o){
  var str = function(v, n){ return typeof v === "string" ? v.slice(0, n || 300) : ""; }, num = function(v){ return typeof v === "number" && isFinite(v) ? v : null; };
  var isDay = function(v){ return typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v); }, isArea = function(v){ return LIFE_AREAS.some(function(a){ return a.k === v; }); };
  if(!o || typeof o !== "object") return null;
  var r = {op:o.op, at:str(o.at, 40)}, has = function(k){ return Object.prototype.hasOwnProperty.call(o, k); };
  if(o.op === "conf"){
    var v = o.v && typeof o.v === "object" ? o.v : {}; r.v = {};
    ["lat", "lng"].forEach(function(k){ if(num(v[k]) != null) r.v[k] = v[k]; });
    ["place", "goal", "began"].forEach(function(k){ if(typeof v[k] === "string") r.v[k] = str(v[k]); });
    return r;
  }
  r.id = str(o.id, 120);
  if(!r.id || r.id === "__proto__" || r.id === "constructor" || r.id === "prototype") return null;
  if(o.op === "drop") return r;
  if(o.op === "map"){ r.area = o.area; return isArea(o.area) || o.area === "hide" || o.area === "" ? r : null; }
  if(o.op === "done"){ r.day = o.day; r.undo = !!o.undo; return isDay(o.day) ? r : null; }
  if(o.op === "log"){
    r.day = o.day; r.v = num(o.v);
    if(has("min")){ var mn = num(o.min); if(mn != null && mn === Math.floor(mn) && mn >= 1 && mn <= 600) r.min = mn; }
    return isDay(o.day) && r.v != null ? r : null;
  }
  if(o.op !== "set") return null;
  ["n", "group", "start", "end", "unit", "next", "al"].forEach(function(k){ if(has(k)) r[k] = str(o[k]); });
  if(has("by")) r.by = str(o.by, 120);
  if(has("of")){ r.of = str(o.of, 120); if(r.of === "__proto__" || r.of === "constructor" || r.of === "prototype") r.of = ""; }
  if(has("url")) r.url = linkClean(o.url);
  if(has("pages")) r.pages = typeof o.pages === "number" && o.pages === Math.floor(o.pages) && o.pages >= 1 && o.pages <= 5000 ? o.pages : 0;
  if(has("rest")) r.rest = Array.isArray(o.rest) ? o.rest.filter(function(p){ return Array.isArray(p) && p.length === 2 && isDay(p[0]) && isDay(p[1]) && p[0] < p[1]; }).slice(-40) : [];
  if(has("area")) r.area = isArea(o.area) ? o.area : "own";
  if(has("kind")) r.kind = o.kind === "aim" || o.kind === "measure" || o.kind === "event" || o.kind === "book" ? o.kind : "routine";
  var whole = function(l, a, b){ return Array.isArray(l) ? l.filter(function(d){ return d === Math.floor(d) && d >= a && d <= b; }) : []; };
  if(has("days")) r.days = whole(o.days, 0, 6);
  if(has("hd")) r.hd = whole(o.hd, 1, 30);
  if(has("hm")) r.hm = whole(o.hm, 1, 12);
  if(has("date")) r.date = isDay(o.date) ? o.date : "";
  if(has("fast")) r.fast = !!o.fast;
  if(has("remind")) r.remind = !!o.remind;
  if(has("st")) r.st = Array.isArray(o.st) ? o.st.slice(0, 20).map(function(s){ return str(s, 80); }) : [];
  if(has("stage")) r.stage = Math.min(19, Math.max(0, Math.floor(num(o.stage) || 0)));
  if(has("target")) r.target = num(o.target);
  return r;
}
function lifeState(log){
  var o0 = function(){ return Object.create(null); }, s = {items:o0(), done:o0(), logs:o0(), map:o0(), conf:{}};
  (log || []).forEach(function(o){
    try{ o = lifeClean(o); }catch(e){ o = null; }
    if(!o) return;
    if(o.op === "conf"){ Object.keys(o.v || {}).forEach(function(k){ s.conf[k] = o.v[k]; }); return; }
    if(o.op === "set"){
      if(!s.items[o.id] && !o.n) return;          // a stage tapped on a device that had not yet heard it was removed
      var it = s.items[o.id] || {id:o.id, made:o.at, area:"own", kind:"routine"};
      Object.keys(o).forEach(function(k){ if(k !== "op" && k !== "at") it[k] = o[k]; });
      s.items[o.id] = it;
    }
    else if(o.op === "drop") delete s.items[o.id];
    else if(o.op === "done"){ var d = s.done[o.id] = s.done[o.id] || {}; if(o.undo) delete d[o.day]; else d[o.day] = 1; }
    else if(o.op === "log") (s.logs[o.id] = s.logs[o.id] || []).push(o.min ? {day:o.day, v:o.v, min:o.min} : {day:o.day, v:o.v});
    else if(o.op === "map"){ if(o.area) s.map[o.id] = o.area; else delete s.map[o.id]; }
  });
  return s;
}

function pullLife(){
  return gh("/contents/data/life.jsonl", {soft404:true}).then(function(r){
    if(r && r.sha && !r.content && r.size > 0) return;       // over 1 MB: keep the copy on this device
    var list = readLines(r);
    /* Changes made here and not sent yet stay on top of what the repository holds. */
    queue.forEach(function(q){ if(q.kind === "life"){ try{ list.push(JSON.parse(q.line)); }catch(e){} } });
    /* A write that landed while this read was on its way is not in it yet: keep it until the next read. */
    var have = {}; list.forEach(function(o){ have[(o.id || "") + o.op + o.at] = 1; });
    lifeLog.forEach(function(o){ if(o.via === WHERE && Date.now() - new Date(o.at) < 180000 && !have[(o.id || "") + o.op + o.at]) list.push(o); });
    lifeLog = list; put("planner.life", lifeLog); LS = lifeState(lifeLog);
  });
}
function lifeWrite(o, msg){
  o.at = new Date().toISOString(); o.via = WHERE;
  lifeLog.push(o); put("planner.life", lifeLog); LS = lifeState(lifeLog);
  enqueue({kind:"life", line:JSON.stringify(o)});
  UI.afterWrite(msg || "Saved.");
}

/* ---------- prayer times ----------
   Worked out on the device from the sun's position, by the Umm al-Qura rule: Fajr at 18.5 degrees, Isha 90 minutes
   after Maghrib (120 in Ramadan). Minutes after local midnight. cloud/life.py holds the same sums. */
function prayerTimes(y, m, d, lat, lng, tz, ramadan){
  var R = Math.PI / 180, sin = function(a){ return Math.sin(a * R); }, cos = function(a){ return Math.cos(a * R); };
  var fix = function(a, n){ return a - n * Math.floor(a / n); };
  var jd = Date.UTC(y, m - 1, d) / 864e5 + 2440587.5 - lng / 360;
  function sun(t){
    var D = jd + t - 2451545, g = fix(357.529 + .98560028 * D, 360), q = fix(280.459 + .98564736 * D, 360);
    var L = fix(q + 1.915 * sin(g) + .02 * sin(2 * g), 360), e = 23.439 - .00000036 * D;
    var ra = Math.atan2(cos(e) * sin(L), cos(L)) / R / 15;
    var eq = q / 15 - fix(ra, 24); if(eq > 12) eq -= 24; if(eq < -12) eq += 24;
    return {dec:Math.asin(sin(e) * sin(L)) / R, eq:eq};
  }
  function noon(t){ return 12 - sun(t).eq; }
  function at(angle, t, before){
    var dec = sun(t).dec, x = (-sin(angle) - sin(dec) * sin(lat)) / (cos(dec) * cos(lat));
    if(x > 1 || x < -1) return NaN;
    return noon(t) + (before ? -1 : 1) * Math.acos(x) / R / 15;
  }
  var ad = tz - lng / 15, asrDec = sun(15 / 24).dec;
  var asrAngle = -Math.atan(1 / (1 + Math.tan(Math.abs(lat - asrDec) * R))) / R;
  var mm = function(h){ return Math.round((h + ad) * 60); };
  var o = {fajr:mm(at(18.5, 5 / 24, true)), sunrise:mm(at(.833, 6 / 24, true)), dhuhr:mm(noon(.5)), asr:mm(at(asrAngle, 15 / 24)), maghrib:mm(at(.833, 18 / 24))};
  o.isha = o.maghrib + (ramadan ? 120 : 90);
  return o;
}
/* The Umm al-Qura date from the device's own calendar: {y, m, d}, or null on a device without it. */
var HMONTHS = ["Muharram", "Safar", "Rabi I", "Rabi II", "Jumada I", "Jumada II", "Rajab", "Shaban", "Ramadan", "Shawwal", "Dhul Qadah", "Dhul Hijjah"];
var hijriFmt = null;
function hijri(dt){
  try{
    hijriFmt = hijriFmt || new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", {day:"numeric", month:"numeric", year:"numeric"});
    var o = {}; hijriFmt.formatToParts(dt).forEach(function(p){ o[p.type] = parseInt(p.value, 10); });
    return o.day && o.month && o.year ? {y:o.year, m:o.month, d:o.day} : null;
  }catch(e){ return null; }
}
function isRamadan(dt){ var h = hijri(dt); return !!h && h.m === 9; }
/* The two Eids and the three days after the second. */
function noFast(h){ return (h.m === 10 && h.d === 1) || (h.m === 12 && h.d >= 10 && h.d <= 13); }
function timesOn(dt){
  var c = LS.conf; if(typeof c.lat !== "number" || typeof c.lng !== "number") return null;
  return prayerTimes(dt.getFullYear(), dt.getMonth() + 1, dt.getDate(), c.lat, c.lng, -dt.getTimezoneOffset() / 60, isRamadan(dt));
}
/* A time the way people write it ("11 pm", "7:30 a.m.", "7.30", Arabic digits) becomes 23:00 or 07:30. Anything else,
   a prayer time included, comes back as it was. A bare "11" stays as it is: morning or night is not ours to guess. */
function timeIn(v){
  var s = String(v || "").trim().toLowerCase().replace(/[\u0660-\u0669]/g, function(c){ return c.charCodeAt(0) - 0x660; }), m, h;
  if(!(m = /^(\d{1,2})(?:\s*[:.]\s*(\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?|\u0635|\u0645)?$/.exec(s))) return s;
  h = +m[1];
  if(m[3]){ if(h < 1 || h > 12) return s; h = h % 12 + (m[3].charAt(0) === "p" || m[3] === "\u0645" ? 12 : 0); }
  else if(!m[2] && h < 13) return s;
  if(h > 23 || +(m[2] || 0) > 59) return s;
  return (h < 10 ? "0" : "") + h + ":" + (m[2] || "00");
}
function specMin(spec, pt){
  var s = String(spec || "").trim().toLowerCase(), m;
  if((m = /^(\d{1,2}):(\d{2})$/.exec(s))) return +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null;
  if((m = /^([a-z]+)\s*([+-]\s*\d+)?$/.exec(s)) && pt && typeof pt[m[1]] === "number" && !isNaN(pt[m[1]])) return pt[m[1]] + (m[2] ? +m[2].replace(/\s/g, "") : 0);
  return null;
}
function specWord(spec){
  var m = /^([a-z]+)\s*([+-]\s*\d+)?$/.exec(String(spec || "").toLowerCase());
  return m ? plCap(m[1]) + (m[2] ? " " + m[2].replace(/\s/g, "") + " min" : "") : String(spec || "");
}

/* ---------- a routine's days ---------- */
/* The rest a routine is in, or goes into tomorrow: [first day off, first day it counts again], or null. */
function restNow(it, today){ return (it.rest || []).filter(function(p){ return p[1] > today; }).pop() || null; }
/* Its rests with a new one until a day. A day already ticked stays as it is: the rest starts on the next one. */
function restAdd(it, today, until, ticked, next){ var from = ticked ? next : today; return from < until ? (it.rest || []).filter(function(p){ return p[1] <= today; }).concat([[from, until]]) : null; }
/* Its rests when it is back today: the days it did rest stay rested, so none of them becomes a missed day. */
function restEnd(it, today){ return (it.rest || []).map(function(p){ return p[1] > today ? [p[0], today] : p; }).filter(function(p){ return p[0] < p[1]; }); }
function dayBack(n){ var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; }
function dueOn(it, dt){
  if(it.kind === "event") return !!it.date && isoDay(dt) === it.date;
  if(it.kind !== "routine") return false;
  if((it.rest || []).length){ var rd = isoDay(dt); if(it.rest.some(function(p){ return p[0] <= rd && rd < p[1]; })) return false; }      // resting: not due, so not missed and not reminded; the days before and after count as ever
  var h = (it.hd || []).length || (it.hm || []).length || it.fast ? hijri(dt) : null;
  if(it.fast && h && noFast(h)) return false;
  return (it.days || []).indexOf(dt.getDay()) >= 0 || (!!h && ((it.hd || []).indexOf(h.d) >= 0 || (it.hm || []).indexOf(h.m) >= 0));
}
/* When to remind: a list such as "start-45, eve 22:00". Each part is a time as above, or "start" (its own start),
   with "eve" in front for the evening before. Empty means at its start. Returns null when a part is not understood. */
function alarmOf(al){
  var ref = {start:1, fajr:1, sunrise:1, dhuhr:1, asr:1, maghrib:1, isha:1};
  var l = String(al || "").toLowerCase().split(/[,\u060c]/).map(function(s){ return s.trim(); }).filter(Boolean);
  return l.every(function(s){ return specMin(s.replace(/^eve\s+/, ""), ref) != null; }) ? l : null;
}
/* Events from tomorrow to n days ahead, nearest first. */
function lifeAhead(n){
  var a = dayOffset(1), b = dayOffset(n);
  return Object.keys(LS.items).map(function(k){ return LS.items[k]; }).filter(function(it){ return it.kind === "event" && it.date >= a && it.date <= b; })
    .sort(function(x, y){ return x.date < y.date ? -1 : x.date > y.date ? 1 : 0; });
}
function lifeDone(it, iso){ return !!(LS.done[it.id] || {})[iso]; }
/* The last seven days, oldest first. A day before he added the routine is not held against him, and today counts
   only once it is ticked. */
function weekOf(it){
  var made = it.made ? isoDay(new Date(it.made)) : "", out = [], cur = lifeNow(it).iso;      // a routine still running from yesterday is open like today
  for(var n = 6; n >= 0; n--){
    var d = dayBack(n), iso = isoDay(d), ok = lifeDone(it, iso);
    out.push({iso:iso, day:d.getDay(), due:dueOn(it, d) && (iso >= made || ok), done:ok, today:n === 0 || iso === cur});
  }
  return out;
}
function lifePct(it){
  if(it.kind === "book"){ var np = it.pages || 0; return np ? Math.round(bookPage(it) / np * 100) : null; }
  if(it.kind === "event") return lifeDone(it, it.date) || (it.date && it.date < localDay()) ? 100 : null;
  if(it.kind === "aim"){ var n = (it.st || []).length - 1; return n > 0 ? Math.round(Math.min(n, it.stage || 0) / n * 100) : 0; }
  if(it.kind === "measure"){
    var L = LS.logs[it.id] || [], a = L.length ? L[0].v : null, b = L.length ? L[L.length - 1].v : null;
    if(a == null || typeof it.target !== "number") return null;
    if(a === it.target) return 100;
    return Math.max(0, Math.min(100, Math.round((a - b) / (a - it.target) * 100)));
  }
  var due = 0, done = 0;
  weekOf(it).forEach(function(d){ if(d.due && (!d.today || d.done)){ due++; if(d.done) done++; } });
  return due ? Math.round(done / due * 100) : null;
}
/* ---------- a learning path ----------
   A thing with items linked to it (of) has a road of stations: Books, Practice, Requirements, Exam, Passed. The pure
   functions below take plain values and return plain values; tests/learn.unit.js runs them alone. */
var PATH_STATIONS = ["books", "practice", "reqs", "exam", "passed"];
var PATH_W = {books:40, practice:25, reqs:15, exam:10, passed:10};
function pathDays(a, b){ var p = String(a).split("-"), q = String(b).split("-"); return Math.round((Date.UTC(+q[0], +q[1] - 1, +q[2]) - Date.UTC(+p[0], +p[1] - 1, +p[2])) / 864e5); }
/* p: {books:[0..1], practice:[0..1], reqs:[0|1], examBooked, passed}. Only the parts that are present count, each by its
   weight; the exam being booked and the pass are always present. A thing that has passed is whole, whatever the rest. */
function pathShare(p){
  p = p || {};
  if(p.passed) return 1;
  var c = function(v){ return typeof v === "number" && isFinite(v) ? Math.max(0, Math.min(1, v)) : 0; };
  var mean = function(l){ return l.reduce(function(a, v){ return a + c(v); }, 0) / l.length; };
  var parts = [];
  if((p.books || []).length) parts.push([PATH_W.books, mean(p.books)]);
  if((p.practice || []).length) parts.push([PATH_W.practice, mean(p.practice)]);
  if((p.reqs || []).length) parts.push([PATH_W.reqs, mean(p.reqs)]);
  parts.push([PATH_W.exam, p.examBooked ? 1 : 0]);
  parts.push([PATH_W.passed, 0]);
  var w = 0, sum = 0; parts.forEach(function(q){ w += q[0]; sum += q[0] * q[1]; });
  return sum / w;
}
/* P: {n linked items, passed, booksLeft, bookPct, practiceLeft, reqLeft, examDate, examBooked}. Before anything is linked
   it says nothing, and the stage's own word stays. A date that has come or gone decides first. */
function pathWord(P, today){
  if(!P || !P.n) return "";
  if(P.passed) return "Passed";
  var d = P.examDate ? pathDays(today, P.examDate) : null;
  if(d != null && d < 0) return "Did you pass?";
  if(d === 0) return "Exam today";
  if(P.booksLeft) return "Reading \u00b7 " + P.bookPct + "% of the books";
  if(P.practiceLeft) return "Practising";
  if(P.reqLeft) return P.reqLeft + " requirement" + (P.reqLeft === 1 ? "" : "s") + " left";
  if(!P.examBooked) return "Book the exam";
  return d != null ? "Exam in " + d + " day" + (d === 1 ? "" : "s") : "Exam booked";
}
/* Pages a day to finish the books a week before the exam; above 60 a day it is only called tight. null: nothing to say. */
function pathPace(left, exam, today){
  if(!(left > 0) || !exam) return null;
  var d = pathDays(today, exam); if(!(d >= 1)) return null;
  var pg = function(n){ return n + " page" + (n === 1 ? "" : "s") + " a day"; };
  var n = d > 7 ? Math.ceil(left / (d - 7)) : Math.ceil(left / d);
  if(n > 60) return {n:n, tight:true, text:"Tight: " + pg(n)};
  return {n:n, tight:false, text:pg(n) + (d > 7 ? " finishes them 7 days before the exam." : " finishes them by the exam.")};
}
/* Digits as people type them: Arabic-Indic and Persian digits become Latin, the Arabic decimal point a dot, spaces and thousand marks go. */
function numIn(v){
  return String(v == null ? "" : v).replace(/[\u0660-\u0669]/g, function(c){ return String(c.charCodeAt(0) - 0x660); }).replace(/[\u06F0-\u06F9]/g, function(c){ return String(c.charCodeAt(0) - 0x6F0); })
    .replace(/[\u066B\u060C,]/g, ".").replace(/[\u066C\s]/g, "");
}
/* The page a book is at: the latest line wins, so a slip can be put right; never past its last page. */
function bookPage(it){
  var L = LS.logs[it.id] || [], v = L.length ? L[L.length - 1].v : 0, n = it.pages || 0;
  return Math.max(0, Math.min(n || 0, Math.floor(v)));
}
function bookMin(it){ return (LS.logs[it.id] || []).reduce(function(a, l){ return a + (l.min || 0); }, 0); }
/* Everything about one path from the items linked to it. st: {passed, booked} from the thing's own stage. */
function pathBuild(kids, st, today){
  st = st || {}; today = today || localDay();
  var B = [], Pr = [], Rq = [], Ex = [], other = [];
  (kids || []).forEach(function(k){ (k.kind === "book" ? B : k.kind === "measure" ? Pr : k.kind === "aim" ? Rq : k.kind === "event" ? Ex : other).push(k); });
  var books = B.map(function(it){ var pg = bookPage(it), n = it.pages || 0; return {it:it, page:pg, pages:n, share:n ? pg / n : 0, pct:n ? Math.round(pg / n * 100) : 0, min:bookMin(it), done:n > 0 && pg >= n}; });
  /* A practice score is how near the latest reading is to the target (65 of 80 is 81%), not the way from the first reading. */
  var practice = Pr.map(function(it){
    var L = LS.logs[it.id] || [], last = L.length ? L[L.length - 1].v : null;
    if(typeof it.target === "number" && it.target > 0){ var f = last == null ? 0 : Math.max(0, Math.min(1, last / it.target)); return {it:it, pct:Math.round(f * 100), share:f, set:last != null, done:last != null && last >= it.target}; }
    var p = lifePct(it); return {it:it, pct:p == null ? 0 : p, share:(p == null ? 0 : p) / 100, set:p != null, done:p === 100};
  });
  var reqs = Rq.map(function(it){ var n = (it.st || []).length - 1; return {it:it, done:n > 0 && (it.stage || 0) >= n}; });
  var exams = Ex.slice().sort(function(a, b){ return (a.date || "9") < (b.date || "9") ? -1 : 1; });
  var up = exams.filter(function(e){ return e.date && e.date >= today; })[0], past = exams.filter(function(e){ return e.date && e.date < today; }).pop();
  var examDate = (up || past || {}).date || "";
  var examBooked = !!examDate || !!st.booked, passed = !!st.passed;
  var left = books.filter(function(b){ return !b.done; }), P = {n:(kids || []).length, passed:passed, booksLeft:left.length, practiceLeft:practice.filter(function(p){ return !p.done; }).length,
    reqLeft:reqs.filter(function(r){ return !r.done; }).length, examDate:examDate, examBooked:examBooked,
    bookPct:books.length ? Math.round(books.reduce(function(a, b){ return a + b.share; }, 0) / books.length * 100) : 0};
  var here = passed ? "passed" : P.booksLeft ? "books" : P.practiceLeft ? "practice" : P.reqLeft ? "reqs" : "exam";
  return {n:P.n, P:P, books:books, practice:practice, reqs:reqs, exams:exams, other:other, examDate:examDate, examBooked:examBooked, passed:passed, here:here,
    share:P.n ? pathShare({books:books.map(function(b){ return b.share; }), practice:practice.map(function(p){ return p.share; }), reqs:reqs.map(function(r){ return r.done ? 1 : 0; }), examBooked:examBooked, passed:passed}) : null,
    word:pathWord(P, today), pace:pathPace(left.reduce(function(a, b){ return a + Math.max(0, b.pages - b.page); }, 0), examDate, today)};
}
/* Prayer times are worked out once for a day and a place, not again for every routine on every draw. */
var LIFE_PT = {k:"", v:null};
function lifeTimes(dt){ var c = LS.conf, k = isoDay(dt) + "|" + c.lat + "|" + c.lng; if(LIFE_PT.k !== k) LIFE_PT = {k:k, v:timesOn(dt)}; return LIFE_PT.v; }
/* The night a routine that runs past midnight (23:00 to 07:30) means right now. Until 12:00 (or until its end, when that is later) it
   is still the night that began yesterday, if that night was due and the routine already existed: waking at 08:00 and ticking
   credits last night, never tonight. From then on it means tonight. One that ends at 00:00 exactly is an evening, not a night: it stays open for a late tick until 03:00. Today, the tick, the week and the game all use the one day
   this gives. Returns {iso, dt, tail, over}: tail is yesterday's night, over says it runs past midnight at all. */
function lifeNow(it, now){
  now = now || new Date();
  var plain = {iso:isoDay(now), dt:now, tail:false, over:false};
  if(!it || it.kind !== "routine" || !it.start || !it.end) return plain;      // no start or end: nothing to work out
  var pt = lifeTimes(now), from = specMin(it.start, pt), end = specMin(it.end, pt);
  if(from == null || end == null || end >= from) return plain;
  plain.over = true;
  if(now.getHours() * 60 + now.getMinutes() >= (end === 0 ? 180 : Math.max(720, end))) return plain;
  var y = new Date(now); y.setHours(12, 0, 0, 0); y.setDate(y.getDate() - 1);
  if(!dueOn(it, y) || (it.made && isoDay(y) < isoDay(new Date(it.made)))) return plain;
  return {iso:isoDay(y), dt:y, tail:true, over:true};
}
/* What today holds, in order of time. */
function lifeToday(){
  var now = new Date(), pt = lifeTimes(now);
  return Object.keys(LS.items).map(function(k){ return {it:LS.items[k], ln:lifeNow(LS.items[k], now)}; }).filter(function(o){ return dueOn(o.it, o.ln.dt); }).map(function(o){
    var it = o.it, from = specMin(it.start, pt), end = specMin(it.end, pt), over = from != null && end != null && end < from;
    var night = over ? (o.ln.tail ? "last night" : "tonight") : "";
    if(o.ln.tail) return {it:it, from:from - 1440, to:end, end:end, done:lifeDone(it, o.ln.iso), day:o.ln.iso, tail:true, night:night};      // yesterday's night, shown until noon
    return {it:it, from:from, to:over ? end + 1440 : end, end:end, done:lifeDone(it, o.ln.iso), day:o.ln.iso, night:night};      // one that runs past midnight ends tomorrow
  }).sort(function(a, b){ return (a.from == null ? 1e4 : a.from) - (b.from == null ? 1e4 : b.from); });
}
