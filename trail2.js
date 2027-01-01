"use strict";
/* What stands in the sky of the star page: every area as a lane, every project, aim and routine as a line in it, every step as
   a star with a time. Nothing here is stored. A real date (a due day, an event, a tick, a gate that was passed) is used as it is;
   a step of a plan has no date of its own, so it gets an estimated one between the start and the likely finish, marked est.
   A line: {id, n, k (area), g (group), c, href, pct, quiet, end, endEst, s:[step]}
   A step: {id, n, t, done (0 or its time), past (an event that is over, not ticked), est, press (waits for him today), late, sent, sub, act, label, ix (its place in flySteps)} */

/* ---------- pure logic (tests/trail.unit.js runs this part on its own) ---------- */
/* TRAIL-START */
var TR_DAY = 86400000;
function trMs(iso, h){ var x = new Date(String(iso || "").slice(0, 10) + "T00:00:00"); x.setMinutes(h == null ? 720 : h); return isNaN(x) ? null : +x; }
/* The steps already done, spread from the start to today. A gate with a known day pins the steps before it. */
function trPast(l, from, now, pins){
  var prev = Math.min(from, now - TR_DAY), run = [];
  function lay(end, real){
    var a = prev; run.forEach(function(s, i){ if(s.done) return; var last = i === run.length - 1; s.t = s.done = Math.round(a + (end - a) * (real ? (i + 1) / run.length : (i + .6) / (run.length + .2))); s.est = !(real && last); });
    run = []; prev = end;
  }
  l.forEach(function(s, i){
    if(!s.done) run.push(s);
    var pin = pins[s.gate], last = !l[i + 1] || l[i + 1].gate !== s.gate;
    if(last && run.length && pin && pin > prev && pin <= now) lay(pin, true);
  });
  if(run.length) lay(now, false);
}
/* The open steps, evenly from today to the likely finish; the last one stands on the finish itself. */
function trNext(l, now, end){
  l = l.filter(function(s){ return s.t == null; }); end = Math.max(end, now + TR_DAY);
  l.forEach(function(s, i){ s.t = Math.round(now + (end - now) * (i + 1) / l.length); s.est = true; });
}
/* A finish that has passed while steps are open says nothing any more: the rest at the pace so far, a week at least, a year at most. */
function trLate(now, start, done, open){ return now + Math.max(7, Math.min(365, (done ? (now - start) / TR_DAY / done : 21) * open)) * TR_DAY; }
/* How wide each lane is, of eight in all: an area with many lines gets more room, an empty one keeps its place. */
function trLanes(ns){
  var w = ns.map(function(n){ return .62 + .4 * Math.sqrt(n); }), sum = w.reduce(function(a, b){ return a + b; }, 0), at = 0;
  return w.map(function(x){ x = x * 8 / sum; at += x; return {c:at - x / 2, w:x}; });
}
/* How far back and ahead the sky has to reach, in days: never less than four months, never more than the drawing can hold. */
function trReach(times, now){
  var b = 120, a = 120; times.forEach(function(t){ var d = (t - now) / TR_DAY; if(d < 0) b = Math.max(b, -d); else a = Math.max(a, d); });
  return {back:Math.min(b * 1.25, 5000), ahead:Math.min(a * 1.3, 6000)};
}
/* What belongs to today: it waits now, it has a time today, or it was finished today. An estimated place is no appointment. */
function trTod(s, mid){ var t = s.done || s.t; return !!(s.press && !s.done || !s.est && !s.nodate && t >= mid && t < mid + TR_DAY); }
/* TRAIL-END */

function trailOf(M, A, day){
  var mid = trMs(localDay(), 0), noon = mid + TR_DAY / 2, td = localDay(), dust = [], lines = [];
  function line(d, n, s){
    var o = {id:n.id, n:String(n.n == null ? "" : n.n), k:d.k, g:n.g, c:d.c, href:sHash(d.k, n.g, n.id), pct:n.pct, quiet:d.k === "faith", s:s, end:null, endEst:true, x:!!n.x, it:n.it, path:n.path};
    lines.push(o); return o;
  }
  LIFE_AREAS.forEach(function(d){
    A[d.k].items.forEach(function(n){
      if(n.rest && !n.it) return;
      var o, l; try{ o = n.x ? trProject(n, noon) : trItem(n, noon, mid, td); }catch(e){ o = {s:[]}; }      // one record that cannot be read costs its own line, never the page
      l = line(d, n, o.s);
      l.end = o.end || null; l.endEst = o.est !== false;
    });
  });
  /* his own to-dos that belong to nothing else */
  var loose = Object.keys(todos).map(function(k){ return todos[k]; }).filter(function(t){ return t.text && !t.dropped && !t.project && !t.thread && !(t.done && noon - new Date(t.at) > 120 * TR_DAY); });
  if(loose.length) line(LIFE_AREAS[0], {id:"todos", n:"To-dos", g:"", pct:null}, loose.map(function(t){ var s = flyTodo(t); trTodo(s, t, noon, td); return trStep(s, -1); })).href = "#star/next";
  lines.forEach(function(l){ l.s = l.s.filter(function(s){ return s.t && !isNaN(s.t); }); l.s.forEach(function(s){ s.tod = trTod(s, mid); });
    var y = l.id !== "todos" && l.s.length && trSystem({id:l.id, c:l.c, pct:l.pct, it:l.it, path:l.path}, l, mid); delete l.it; delete l.path; l.orb = y && y.planets.map(function(p){ return {c:p.c, f:p.v != null ? Math.round(p.v * 100) / 100 : p.n ? p.done / p.n : 0}; }); });
  Object.keys(LS.done).forEach(function(id){
    var it = LS.items[id]; if(!it || it.kind === "event") return;
    Object.keys(LS.done[id]).forEach(function(iso){ if(LS.done[id][iso] && iso < td) dust.push({k:it.area, t:trMs(iso), id:id + iso}); });
  });
  var st = flyStat(day || []);
  return {areas:LIFE_AREAS.map(function(d){ return {k:d.k, n:d.s, c:d.c, pct:A[d.k].pct}; }), lines:lines, dust:dust, left:st.left, share:mean(LIFE_AREAS.map(function(d){ return {pct:A[d.k].pct}; })) || 0};
}
/* One project as a star with planets: one for each phase, one for what waits for him, one for his to-dos. A list without phases gives
   every step its own planet. The steps of a planet are its moons. Null when there is too little to go round. */
function trDim(c){ return "#" + [1, 3, 5].map(function(i){ return ("0" + Math.round(parseInt(c.slice(i, i + 2), 16) * .5).toString(16)).slice(-2); }).join(""); }
var TR_PLANET = {wait:"#f0708a", todo:"#f2c14e", phase:["#4cc3b0", "#6f97e8", "#58b4ea", "#8e86ee", "#7cc06a", "#b58af0"]};
function trSystem(n, l, mid){
  var I = trInside(n, l, mid), ps = [], k = 0; function w(s){ var m = /^(\d+) steps? waits? on it/.exec(s.sub || ""); return Object.assign({}, s, {blocks:m ? +m[1] : 0}); }
  I.lines.forEach(function(q){
    var type = q.n === "Waits for you" ? "wait" : q.n === "Your to-dos" ? "todo" : "phase", s = q.s.slice().sort(function(a, b){ return !a.done - !b.done || (a.done || a.t) - (b.done || b.t); }).map(w);
    if(q.n === "Steps" && s.length <= 7) s.forEach(function(z, j){ ps.push({k:"s" + z.id, t:z.n, type:"phase", c:TR_PLANET.phase[k++ % 6], n:1, done:z.done ? 1 : 0, press:z.press && !z.done, sent:z.sent, moons:[], one:z.id}); });
    else ps.push({k:type === "phase" ? "g" + k : type, t:type === "wait" && s.length === 1 ? s[0].n : q.n, type:type, c:type === "phase" ? TR_PLANET.phase[k++ % 6] : TR_PLANET[type], n:s.length, done:s.filter(function(z){ return z.done; }).length, press:type === "wait" || s.some(function(z){ return z.press && !z.done; }), moons:s.length > 1 || type !== "wait" ? s.slice(0, 24) : [], one:s.length === 1 ? s[0].id : null});
  });
  var one = ps.length < 2 && !(ps[0] && ps[0].moons.length > 1); if(one || n.it && n.it.kind !== "aim" && !(n.path && n.path.n)) return trSingle(n, l, mid);
  var o = {wait:0, phase:1, todo:2}; ps = ps.map(function(p, i){ return [o[p.type], i, p]; }).sort(function(a, b){ return a[0] - b[0] || a[1] - b[1]; }).map(function(z){ return z[2]; }).slice(0, 9);
  ps.forEach(function(p){
    var s = p.moons.filter(function(z){ return !z.done; })[0], q = p.one && l.s.filter(function(z){ return z.id === p.one; })[0];
    p.say = p.type === "wait" ? [p.n > 1 ? p.n + " wait for your answer" : "Waits for your answer"] : q ? [q.done ? "Done" : q.sent ? "Done by you, not yet recorded" : q.press ? "Waits for you today" : SKY.when(q)] : [p.done + " of " + p.n + " done"].concat(s ? "Next: " + s.n : []);
  });
  return trStar(n, l, ps);
}
function trStar(n, l, ps){
  return {system:{id:n.id, k:l.k, n:l.n, c:l.c, pct:n.pct, quiet:l.quiet}, planets:ps, lines:[], dust:[], left:0, share:n.pct || 0, areas:LIFE_AREAS.map(function(d, i){ return {k:"no" + i, n:"", c:i % 2 ? "#171430" : trDim(n.c)}; }), reach:{back:120, ahead:120}};
}
/* A star with one thing in it has one planet, on the same clock: how much of a routine was kept, how near a number is to its target, how
   much of the wait for a day is over. The last seven days of a routine and the readings of a number are its moons. */
function trSingle(n, l, mid){
  var it = n.it, v = n.pct == null ? null : n.pct / 100, ms = [], sub = "", s0 = l.s.filter(function(s){ return !s.done; })[0] || l.s[0], now = Date.now();
  if(it && it.kind === "event"){ var e = l.s[0], a = Math.min(+new Date(it.made || it.at) || now, now); v = !e || e.done || e.t <= now ? 1 : Math.max(0, (now - a) / (e.t - a)); sub = e ? SKY.when(e) : ""; }
  else if(it && it.kind === "measure") ms = l.s.filter(function(s){ return s.id !== "target"; }).map(function(s){ return Object.assign({}, s, {blocks:0, idle:true}); });
  else if(it && it.kind !== "book") ms = weekOf(it).filter(function(d){ return d.due || d.done; }).map(function(d, i){ return {id:"wd" + i, n:d.today ? "Today" : DAYS[d.day], t:mid, done:d.done ? 1 : 0, press:d.today && !d.done, blocks:0, idle:true}; });
  if(v == null) v = s0 && s0.done ? 1 : 0; if(!sub) sub = Math.round(v * 100) + "%";
  return trStar(n, l, [{k:"one", t:l.n, type:"phase", c:l.c, n:1, v:v, done:v >= 1 ? 1 : 0, press:!!(s0 && s0.press && !s0.done), moons:ms, one:null, single:true, say:[it && it.kind && !/event|measure|book|aim/.test(it.kind) ? sub + " kept" : sub].concat(s0 && !s0.done && s0.press ? "Waits for you today" : s0 && !s0.done && !(it && it.kind === "event") ? "Next: " + SKY.when(s0) : [])}]);
}
/* One project as a sky of its own: its phases are the lanes, its steps the stars, its finish the goal. */
function trInside(n, l, mid){
  var by = Object.create(null), ks = [], now = Date.now(), times = [];
  l.s.forEach(function(s){ var g = s.gate || (s.act.indexOf("data-pmtick") === 0 ? "Your to-dos" : s.press && s.act.indexOf("data-d=") === 0 ? "Waits for you" : "Steps"); if(!by[g]){ by[g] = []; ks.push(g); } by[g].push(Object.assign({}, s)); times.push(s.done || s.t); });
  if(ks.length > 8) ks.slice(7).forEach(function(g, i){ if(i) by[ks[7]] = by[ks[7]].concat(by[g]); }); ks = ks.slice(0, 8); if(l.end) times.push(l.end);
  var areas = ks.map(function(g, i){ var d = by[g].filter(function(s){ return s.done; }).length; return {k:"ph" + i, n:g.replace(/^\d+\.\s*/, ""), c:HUES[i % HUES.length], pct:null, sub:d + " of " + by[g].length}; });
  while(areas.length < 8) areas.push({k:"no" + areas.length, n:"", c:"#000000"});
  var b = 7, a = 7; times.forEach(function(t){ var d = (t - now) / TR_DAY; if(d < 0) b = Math.max(b, -d); else a = Math.max(a, d); });
  return {inside:n.id, goal:n.pct === 100 ? "Finished" : "Finish" + (l.end ? (l.endEst ? ", about " : ", ") + fmtS(isoDay(new Date(l.end))) : ""), areas:areas, dust:[], left:0, share:n.pct || 0, reach:{back:b * 1.15, ahead:a * 1.05},
    lines:ks.map(function(g, i){ return {id:"ph" + i, n:areas[i].n, k:"ph" + i, g:"", c:areas[i].c, href:l.href, pct:null, quiet:l.quiet, s:by[g], end:null, endEst:true}; })};
}
function trStep(s, ix){ return {id:s.id, n:String(s.t == null ? "" : s.t), t:s.at, done:s.done ? s.at : 0, est:!!s.est, press:!!s.press, late:!!s.late, nodate:!!s.nodate, sent:!!s.sent, sub:s.sub || "", gate:s.gate || "", act:s.act || "", label:s.label || "", ix:ix}; }
function trTodo(s, t, noon, td){
  if(t.done) s.at = Math.min(+new Date(t.at) || noon, noon + TR_DAY / 2);
  else if(t.due){ s.at = trMs(t.due); s.press = t.due <= td; s.late = t.due < td; }
  else { s.at = noon + 5 * TR_DAY; s.est = s.nodate = true; }
}
/* One project: the steps of its plan, his to-dos in it, and the cards that wait for him. */
function trProject(n, noon){
  var x = n.x, r = recOf(x), td = localDay(), fl = flySteps(n) || [], pins = Object.create(null), dates = r.dates || {}, closed = isClosed(x) && r.closed && r.closed.date, recent = Object.create(null);
  (Array.isArray(r.phases) ? r.phases : []).forEach(function(p){ if(p && p.gate_passed) pins[flyGate(p.title)] = trMs(p.gate_passed); });
  (Array.isArray(r.done_recent) ? r.done_recent : []).forEach(function(d){ if(d && d.date) recent[d.title] = trMs(d.date); });
  var plan = fl.map(function(s, i){ return {s:s, ix:i, gate:s.gate || "", done:0, t:null, est:false}; }).filter(function(o){ return !o.s.todo; });
  var was = plan.filter(function(o){ return o.s.done; }), open = plan.filter(function(o){ return !o.s.done; });
  was.forEach(function(o){ if(recent[o.s.t] && recent[o.s.t] <= noon) o.t = o.done = recent[o.s.t]; });
  var sp = pmSpan(r, td, {p85:fcDate(x, "p85"), p50:fcDate(x, "p50")}), start = dates.started ? trMs(dates.started) : noon - 21 * TR_DAY * (was.length + 1), last = closed && trMs(closed) < noon ? trMs(closed) : noon, end = trMs(sp.end), est = sp.est || !dates.started;
  if(!r.total && open.length && !sp.plan){ end = noon + 21 * TR_DAY * open.length; est = true; }
  if(open.length && end < noon + TR_DAY){ end = trLate(noon, start, was.length, open.length); est = true; }
  if(n.path && n.path.examDate && trMs(n.path.examDate) > noon){ end = trMs(n.path.examDate); est = false; }
  trPast(was, start, last, pins); trNext(open, noon, end);
  var due = Object.create(null); (x.dec || []).forEach(function(d){ if(!d.later && !d.stale) due[d.q] = d; });
  var out = plan.filter(function(o){ return o.s.done || !closed; }).map(function(o){
    var s = trStep({id:o.s.id, t:o.s.t, at:o.t, done:o.s.done, est:o.est, sent:o.s.sent, sub:o.s.sub, gate:o.s.gate, act:o.s.act, label:o.s.label}, o.ix), q = "task-" + x.id + "-" + o.s.id;
    if(!s.done && (due[q] || due[o.s.id])){ s.press = !s.sent; delete due[q]; delete due[o.s.id]; }
    return s; });
  fl.forEach(function(s, i){ var t = s.todo && todos[s.id]; if(!t) return; delete due[s.id]; var o = {id:s.id, t:s.t, sub:s.sub, done:s.done, act:s.act, label:s.label}; trTodo(o, t, noon, td); out.push(trStep(o, i)); });
  Object.keys(due).forEach(function(q){
    var d = due[q]; if(d.kind !== "go" && d.kind !== "question" && d.kind !== "task") return;
    out.push(trStep({id:q, t:d.kind === "task" ? plCap(String(d.text || "")) : dQuestion(d), at:noon, press:true, act:'data-d="' + esc(q) + '"', label:d.kind === "task" ? "Open" : "Answer", sub:"Waits for your answer"}, -1)); });
  return {s:out, end:!closed && open.length ? end : null, est:est};
}
/* One thing of his own: a routine, an event, a number to move, an aim or a book. */
function trItem(n, noon, mid, td){
  var it = n.it, made = Math.min(noon - TR_DAY, +new Date(it.made || it.at) || noon), out = [], end = null, est = true, i, d;
  if(n.path && n.path.n || it.kind === "aim"){
    var l = (flySteps(n) || []).map(function(s, k){ return {s:s, ix:k, gate:"", done:0, t:null}; }), was = l.filter(function(o){ return o.s.done; }), open = l.filter(function(o){ return !o.s.done; });
    end = noon + 30 * TR_DAY * open.length; if(n.path && n.path.examDate && trMs(n.path.examDate) > noon){ end = trMs(n.path.examDate); est = false; }
    trPast(was, made, noon, Object.create(null)); trNext(open, noon, end);
    out = l.map(function(o){ return trStep({id:o.s.id, t:o.s.t, at:o.t, done:o.s.done, est:true, sub:o.s.sub, act:o.s.act, label:o.s.label}, o.ix); });
    if(!open.length) end = null;
  } else if(it.kind === "measure"){
    var logs = (LS.logs[it.id] || []).slice(-12), u = it.unit ? " " + it.unit : "", hit = n.pct === 100;
    logs.forEach(function(g, k){ out.push(trStep({id:"log" + k, t:g.v + u, at:Math.min(trMs(g.day), noon), done:true}, -1)); });
    if(it.target != null) out.push(trStep({id:"target", t:"Target " + it.target + u, at:hit ? noon : noon + 90 * TR_DAY, done:hit, est:true, nodate:!hit}, -1));
  } else if(it.kind === "book"){
    var fin = n.pct === 100, by = it.by && trMs(it.by); end = fin ? null : by > noon ? by : noon + 30 * TR_DAY; est = !(by > noon);
    out.push(trStep({id:"book", t:fin ? "Read" : "Finish it", at:fin ? noon : end, done:fin, est:est, nodate:!fin && est, sub:n.word}, -1));
  } else if(it.kind === "event"){
    d = it.date && trMs(it.date, specMin(it.start, timesOn(new Date(it.date + "T12:00:00"))));
    if(d) out.push(trStep({id:"event", t:it.n, at:d, done:it.date < td || lifeDone(it, it.date), press:it.date === td && !lifeDone(it, td), act:it.date === td ? trTick(it, td) : "", label:"Done"}, -1));
    if(d && it.date < td && !lifeDone(it, it.date)) out[0].past = true;      // its day is over; nobody said it was done
  } else {
    var t = lifeToday().filter(function(z){ return z.it.id === it.id; })[0];
    if(t) out.push(trStep({id:"today", t:it.n, at:mid + (t.from == null ? 720 : t.from) * 60000, done:t.done, press:!t.done && n.g != null && it.area !== "faith", act:trTick(it, t.day), label:"Done"}, -1));
    for(i = 1; i <= 14; i++){ d = dayOffset(i); if(dueOn(it, new Date(d + "T12:00:00"))){ out.push(trStep({id:"next", t:it.n, at:trMs(d, specMin(it.start, timesOn(new Date(d + "T12:00:00")))) }, -1)); break; } }
  }
  return {s:out, end:end, est:est};
}
function trTick(it, day){ return 'data-lifetick="' + esc(it.id) + '" data-lifeday="' + esc(day) + '"'; }
