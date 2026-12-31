/* Project management on every project page: Overview, Gantt, Tasks, Links (what waits on what) and Files.
   Also the portfolio Timeline in Projects, the red alert when the PC's data is old, and the delivery receipt on
   every answer (saved here, in GitHub, picked up by the PC, reached the project). Loaded before planner.js, which draws the first page; everything here runs on a call.

   Nothing here changes the PC's files. Its own writes are to-do lines (data/todos.jsonl, the same stream as
   before, with optional fields project, start, after and dropped) and his own links (data/files.jsonl). */

var PM_STALE_MIN = 33;           // the Brief's heartbeat moves at least every 30 minutes; 3 more for the push to land
var PMTAB = [["o", "Overview"], ["g", "Gantt"], ["k", "Tasks"], ["l", "Links"], ["f", "Files"]];
var pmTF = "open";               // Tasks tab filter: open | late | done | all
var pmGV = "";                   // Gantt range: "" picks itself, "near" is three weeks back to three months on, "all" the whole plan
var pmWide = 0;                  // the width for the Gantt when it stands in the panel of the star page
var RECEIPTS = getAs("pm.receipts", {});   // q -> {at, project}: the PC's own word that an answer reached the project
var UFILES = getAs("planner.files", {});   // id -> {id, project, title, url, at, drop}

/* ---------- pure logic (tests/pm.unit.js runs this part on its own) ---------- */
/* PM-LOGIC-START */
function pmD(s){ if(!s) return null; var x = new Date(String(s).slice(0, 10) + "T12:00:00"); return isNaN(x) ? null : x; }
function pmIso(x){ return x.getFullYear() + "-" + ("0" + (x.getMonth() + 1)).slice(-2) + "-" + ("0" + x.getDate()).slice(-2); }
function pmAdd(s, n){ var x = pmD(s); x.setDate(x.getDate() + n); return pmIso(x); }
function pmDiff(a, b){ return Math.round((pmD(a) - pmD(b)) / 86400000); }
function pmMin(l){ l = l.filter(Boolean).sort(); return l[0] || null; }
function pmMax(l){ l = l.filter(Boolean).sort(); return l.length ? l[l.length - 1] : null; }

/* Where the plan starts and ends. The PC's forecast first (85%, then 50%, then the due date); with none, the pace so
   far carries the steps that are left; with no pace either, a month. A guessed end is marked est. */
function pmSpan(rec, today, fc){
  rec = rec || {}; fc = fc || {};
  var d = rec.dates || {}, start = d.started || today, total = rec.total || 0, passed = rec.passed || 0;
  if(start > today) start = today;
  var plan = fc.p85 || fc.p50 || d.due || null, end = plan, est = false, left = Math.max(0, total - passed);
  function pace(){
    if(passed > 0 && left > 0) return pmAdd(today, Math.min(365, Math.max(1, Math.ceil(Math.max(1, pmDiff(today, start)) / passed * left))));
    return left > 0 || !total ? pmAdd(today, 30) : today;
  }
  if(!end){ end = pace(); est = true; }
  else if(end < today && left > 0){ end = pace(); est = true; }     // past the planned end with work left: draw what is left from today
  if(end <= start) end = pmAdd(start, 1);
  var late = plan && left > 0 && plan < today ? pmDiff(today, plan) : 0;
  return {start:start, end:end, est:est, late:late, plan:plan, due:d.due || null, p50:fc.p50 || null, p85:fc.p85 || null};
}

/* Phases on a step axis: each phase is as long as its steps. The phases passed and the done part of the current one
   sit before today; everything left sits between today and the end. So the bars line up with today honestly. */
function pmPhases(rec, sp, today){
  var ph = (rec && rec.phases) || [];
  if(!ph.length) return [];
  var cur = -1;
  ph.forEach(function(p, i){ if(cur < 0 && p.status !== "passed") cur = i; });
  var S = 0, P = 0, cum = [];
  ph.forEach(function(p, i){
    cum.push(S); var t = Math.max(1, p.total || 0); S += t;
    if(cur < 0 || i < cur) P += t; else if(i === cur) P += Math.min(t, p.done || 0);
  });
  var past = Math.max(0, pmDiff(today, sp.start)), fut = Math.max(1, pmDiff(sp.end, today));
  function at(s){
    if(P > 0 && s <= P) return pmAdd(sp.start, Math.round(past * s / P));
    return pmAdd(today, Math.round(fut * (s - P) / Math.max(1, S - P)));
  }
  return ph.map(function(p, i){
    var t = Math.max(1, p.total || 0), from = at(cum[i]), to = at(cum[i] + t);
    if(to <= from) to = pmAdd(from, 1);
    var state = p.status === "passed" ? "done" : (i === cur ? "active" : "planned");
    return {i:i, key:"p" + i, title:p.title, from:from, to:to, done:p.done || 0, total:p.total || 0, state:state, gate:!!p.gate, gate_passed:p.gate_passed || null};
  });
}

/* A to-do's bar: from its start (or the day it was made) to its due day. */
function pmBar(td){
  var made = td.at ? String(td.at).slice(0, 10) : null, from = td.start || made || td.due, to = td.due || from;
  if(from && to && to < from) from = to;
  return {from:from, to:to};
}

/* What waits on what. Levels are the longest chain of open predecessors; a loop (it should not happen, the edit
   sheet does not offer it) is broken where it is met. */
function pmLevels(items){
  var by = {}, lev = {}, busy = {};
  items.forEach(function(t){ by[t.id] = t; });
  function L(id){
    if(lev[id] != null) return lev[id];
    if(busy[id]) return 0;
    busy[id] = 1;
    var m = 0;
    ((by[id] && by[id].after) || []).forEach(function(a){ if(by[a]) m = Math.max(m, L(a) + 1); });
    busy[id] = 0; lev[id] = m; return m;
  }
  items.forEach(function(t){ L(t.id); });
  return lev;
}
/* The critical path: the chain of to-dos with the most days in it, end to end. Ties go to the longer chain. */
function pmCritical(items){
  var by = {}, best = {}, from = {}, busy = {}, used = {};
  items.forEach(function(t){ by[t.id] = t; });
  items.forEach(function(t){ (t.after || []).forEach(function(a){ if(by[a]){ used[a] = 1; used[t.id] = 1; } }); });
  items = items.filter(function(t){ return used[t.id]; });     // only to-dos that are in a chain
  function len(t){ var b = pmBar(t); return b.from && b.to ? Math.max(1, pmDiff(b.to, b.from) + 1) : 1; }
  function B(id){
    if(best[id] != null) return best[id];
    if(busy[id]) return 0;
    busy[id] = 1;
    var m = 0, f = null;
    ((by[id] && by[id].after) || []).forEach(function(a){ if(by[a]){ var v = B(a); if(v > m){ m = v; f = a; } } });
    busy[id] = 0; best[id] = m + len(by[id]); from[id] = f; return best[id];
  }
  var top = null;
  items.forEach(function(t){ if(top === null || B(t.id) > best[top]) top = t.id; });
  var path = [];
  while(top){ path.unshift(top); top = from[top]; }
  return path.length > 1 ? path : [];
}
/* Ids a to-do may wait on without making a loop: not itself, and nothing that already waits on it. */
function pmAllowed(items, id){
  var by = {}, bad = {};
  items.forEach(function(t){ by[t.id] = t; });
  function waitsOn(x, y, seen){ seen = seen || {}; if(seen[x]) return false; seen[x] = 1;
    return ((by[x] && by[x].after) || []).some(function(a){ return a === y || waitsOn(a, y, seen); }); }
  items.forEach(function(t){ if(t.id === id || waitsOn(t.id, id)) bad[t.id] = 1; });
  return items.filter(function(t){ return !bad[t.id]; }).map(function(t){ return t.id; });
}
function pmBlocked(td, items){
  var by = {}; items.forEach(function(t){ by[t.id] = t; });
  return (td.after || []).filter(function(a){ return by[a] && !by[a].done; });
}

/* An answer's way to the project, in four steps. 1 saved on this phone; 2 in GitHub; 3 the PC has read GitHub since;
   4 the project has it: the PC says so (desktop/receipts.jsonl), or the request has left the PC's own lists. */
function pmReceipt(o){
  var n = 1, how = "";
  if(o.inGit) n = 2;
  if(n === 2 && o.pcAt && o.answerAt && new Date(o.pcAt) > new Date(o.answerAt)) n = 3;
  if(o.receipt){ n = 4; how = "pc"; }
  else if(n === 3 && !o.stillAsked) { n = 4; how = "gone"; }
  return {n:n, how:how};
}
function pmStale(at, now){
  if(!at) return null;
  var m = Math.round((now - new Date(at).getTime()) / 60000);
  return m > PM_STALE_MIN ? m : null;
}
/* PM-LOGIC-END */

/* ---------- data ---------- */
function pmPullReceipts(){
  return gh("/contents/desktop/receipts.jsonl", {soft404:true}).then(function(r){
    if(!r) return;
    var m = {}; readLines(r).forEach(function(o){ if(o.q) m[o.q] = o; });
    RECEIPTS = m; put("pm.receipts", RECEIPTS);
  }).catch(function(){});
}
function pmPullFiles(){
  return gh("/contents/data/files.jsonl", {soft404:true}).then(function(r){
    var m = {};
    readLines(r).forEach(function(o){ if(o.id) m[o.id] = Object.assign(m[o.id] || {}, o); });
    queue.forEach(function(q){ if(q.kind !== "file") return; try{ var o = JSON.parse(q.line); m[o.id] = Object.assign(m[o.id] || {}, o); }catch(e){} });
    UFILES = m; put("planner.files", UFILES);
  }).catch(function(){});
}
/* Every to-do of a project, open and done: the ones made for it here and the ones on its Planner thread. */
function pmTodos(x){
  var tid = x.th ? x.th.id : null;
  return Object.keys(todos).map(function(k){ return todos[k]; }).filter(function(t){
    return t.text && !t.dropped && ((t.project && t.project === x.id) || (tid && t.thread === tid));
  }).sort(function(a, b){ return (a.due || "9999") < (b.due || "9999") ? -1 : (a.due || "9999") > (b.due || "9999") ? 1 : ((a.at || "") < (b.at || "") ? -1 : 1); });
}
function pmNewId(){ return "td-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
function pmAddTodo(x, o){
  var line = {id:pmNewId(), thread:x.th ? x.th.id : null, text:String(o.text || "").trim().slice(0, 160), due:o.due || null, from:"app", at:new Date().toISOString()};
  if(!line.text) return null;
  if(x.p) line.project = x.id;
  if(o.start) line.start = o.start;
  if(o.after && o.after.length) line.after = o.after;
  todos[line.id] = line; put("planner.todos", todos);
  enqueue({kind:"todo", line:JSON.stringify(line)});
  afterWrite("Added to the project.");
  return line;
}
/* An edit is a line without text, so the checker and the Brief read it as a change to the to-do, not a new one. */
function pmEditTodo(id, ch, msg){
  var line = {id:id}; Object.keys(ch).forEach(function(k){ line[k] = ch[k]; });
  line.edited = new Date().toISOString(); line.via = WHERE;
  todos[id] = Object.assign(todos[id] || {}, line); put("planner.todos", todos);
  enqueue({kind:"todo", line:JSON.stringify(line)});
  afterWrite(msg || "Saved.");
}
function pmLinks(x){ return Object.keys(UFILES).map(function(k){ return UFILES[k]; }).filter(function(f){ return f.project === x.id && f.title && !f.drop; }); }
function pmAddLink(x, title, url){
  url = String(url || "").trim(); title = String(title || "").trim().slice(0, 120);
  if(!/^https:\/\/[^\s]+$/i.test(url) || !title) return false;
  var o = {id:"lk-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), project:x.id, title:title, url:url, at:new Date().toISOString(), via:WHERE};
  UFILES[o.id] = o; put("planner.files", UFILES);
  enqueue({kind:"file", line:JSON.stringify(o)});
  afterWrite("Link saved.");
  return true;
}
function pmDropLink(id){
  var o = {id:id, drop:true, at:new Date().toISOString(), via:WHERE};
  UFILES[id] = Object.assign(UFILES[id] || {}, o); put("planner.files", UFILES);
  enqueue({kind:"file", line:JSON.stringify(o)});
  afterWrite("Link removed.");
}

/* ---------- the page frame: tabs under the project's header ---------- */
function pmFind(M, kind, id){
  if(kind === "p") return M.projects.filter(function(z){ return z.id === id; })[0] || null;
  var t = T(id); if(!t) return null;
  var y = M.byThread(id);
  return y || {id:"t-" + id, name:t.n, p:null, t:null, th:t, path:true, dec:[]};
}
function pmPage(M, kind, id, tab){
  var x = pmFind(M, kind, id);
  if(kind === "t" && x && !x.path){ location.replace("#p/" + x.id + (tab && tab !== "o" ? "/" + tab : "")); return; }
  if(kind === "p") vProject(M, id); else vPath(M, id);
  if(!x) return;
  var main = $("main"), grid = main.querySelector(":scope > .pgrid");
  if(!grid) return;
  var base = "#" + kind + "/" + id;
  main.dataset.pk = kind + "/" + id; main.dataset.pid = x.id;
  var counts = {k:pmTodos(x).filter(function(t){ return !t.done; }).length + (((recOf(x).tasks) || []).length)};
  var bar = document.createElement("div");
  bar.className = "ptabs"; bar.setAttribute("role", "tablist");
  bar.innerHTML = PMTAB.map(function(t){
    return '<a role="tab" href="' + base + (t[0] === "o" ? "" : "/" + t[0]) + '" class="' + (tab === t[0] ? "on" : "") + '" aria-selected="' + (tab === t[0]) + '">' + t[1] +
      (t[0] === "k" && counts.k ? '<span class="n">' + counts.k + '</span>' : "") + '</a>';
  }).join("");
  grid.parentNode.insertBefore(bar, grid);
  if(tab === "o" || !tab) return;
  var html = tab === "g" ? pmGanttTab(x) : tab === "k" ? pmTasksTab(M, x) : tab === "l" ? pmLinksTab(x) : tab === "f" ? pmFilesTab(x) : "";
  var box = document.createElement("div");
  box.className = "pgrid pm"; box.innerHTML = html;
  grid.parentNode.replaceChild(box, grid);
}

/* The project the page shows, for the buttons on it. */
function pmHere(){ var pk = ($("main").dataset.pk || "").split("/"); return pk[0] ? pmFind(plModel(), pk[0], pk.slice(1).join("/")) : null; }

/* ---------- Gantt ---------- */
function pmModelOf(x){
  var r = recOf(x), today = localDay();
  var fc = {p50:fcDate(x, "p50"), p85:fcDate(x, "p85")};
  var sp = (r.phases && r.phases.length) || (r.dates && r.dates.started) ? pmSpan(r, today, fc) : null;
  var ph = sp ? pmPhases(r, sp, today) : [];
  var phById = {}; ph.forEach(function(p){ phById[p.key] = p; });
  var tasks = sp ? (r.tasks || []).map(function(k){ var p = phById[k.phase] || ph.filter(function(q){ return q.state === "active"; })[0] || ph[0];
    return p ? {id:k.id, title:k.title, from:p.from < today && p.to > today ? today : p.from, to:p.to, phase:p, critical:!!k.critical, blocks:k.blocks || 0, status:k.status || "planned"} : null; }).filter(Boolean) : [];
  var tds = pmTodos(x);
  return {x:x, r:r, today:today, sp:sp, ph:ph, tasks:tasks, tds:tds};
}
function pmGanttSvg(m, W){
  var today = m.today, rows = [], lo, hi;
  var dates = [today];
  if(m.sp) dates.push(m.sp.start, m.sp.end, m.sp.due, m.sp.p85, m.sp.p50);
  m.tds.forEach(function(t){ var b = pmBar(t); dates.push(b.from, b.to); });
  lo = pmAdd(pmMin(dates), -2); hi = pmAdd(pmMax(dates), 3);
  if(m.near){ lo = pmMax([lo, pmAdd(today, -21)]); hi = pmMax([pmAdd(today, 42), pmMin([hi, pmAdd(today, 90)])]); }
  var span = Math.max(7, pmDiff(hi, lo)), L = 8, R = W - 8;
  function X(s){ return Math.max(L, Math.min(R, L + (R - L) * pmDiff(s, lo) / span)); }
  var RH = 36, y = 40, s = "", over = "";
  /* the scale: weeks under two months, months after */
  var axis = "", lastX = -99, ticks = [];
  if(span <= 100){
    var d0 = pmD(lo); while(d0.getDay() !== 0) d0.setDate(d0.getDate() + 1);
    for(var d = pmIso(d0); d <= hi; d = pmAdd(d, 7)) ticks.push([d, fmtS(d)]);
  } else {
    var m0 = pmD(lo); m0.setDate(1); m0.setMonth(m0.getMonth() + 1);
    for(var mm = pmIso(m0); mm <= hi; ){
      var mo = pmD(mm); ticks.push([mm, MONTHS[mo.getMonth()].slice(0, 3) + (mo.getMonth() === 0 ? " " + mo.getFullYear() : "")]);
      mo.setMonth(mo.getMonth() + 1); mm = pmIso(mo);
    }
  }
  ticks.forEach(function(k){
    var tx = X(k[0]);
    axis += '<line x1="' + tx + '" y1="22" x2="' + tx + '" y2="%H%" class="gx"/>';
    if(tx - lastX >= k[1].length * 6.5 + 10 && tx + k[1].length * 6 < R){ axis += '<text x="' + (tx + 3) + '" y="16" class="gl">' + esc(k[1]) + '</text>'; lastX = tx; }
  });
  function head(t){ s += '<text x="' + L + '" y="' + (y + 12) + '" class="gh">' + esc(t) + '</text>'; y += 20; }
  function bar(o){
    var x1 = Math.min(R - 6, X(o.from)), x2 = Math.min(R, Math.max(x1 + 6, X(pmAdd(o.to, 1))));
    var cls = "gb " + o.cls;
    var lab = plCut(o.label, Math.max(18, Math.floor(W / 7.2)));
    var tx = Math.min(x1, R - Math.min(R - L, lab.length * 7));
    s += '<g data-gt="' + esc(o.key) + '" class="gr"><rect x="' + L + '" y="' + y + '" width="' + (R - L) + '" height="' + (RH - 4) + '" class="ghit"/>' +
      '<text x="' + Math.max(L, tx) + '" y="' + (y + 11) + '" class="gt' + (o.crit ? " crit" : "") + '">' + esc(lab) + '</text>';
    if(o.point) s += '<rect x="' + (x1 - 5) + '" y="' + (y + 17) + '" width="10" height="10" transform="rotate(45 ' + x1 + ' ' + (y + 22) + ')" class="' + cls + '"/>';
    else {
      s += '<rect x="' + x1 + '" y="' + (y + 16) + '" width="' + (x2 - x1) + '" height="12" rx="4" class="' + cls + '"/>';
      if(o.fill != null && o.fill > 0) s += '<rect x="' + x1 + '" y="' + (y + 16) + '" width="' + Math.max(2, (x2 - x1) * Math.min(1, o.fill)) + '" height="12" rx="4" class="gfill"/>';
    }
    if(o.gate) s += '<rect x="' + (x2 - 4) + '" y="' + (y + 18) + '" width="8" height="8" transform="rotate(45 ' + x2 + ' ' + (y + 22) + ')" class="gate' + (o.gatePassed ? " ok" : "") + '"/>';
    rows.push({key:o.key, x1:x1, x2:x2, y:y + 22});
    y += RH;
  }
  if(m.ph.length){
    head("Plan phases" + (m.sp.est ? " · end estimated" : ""));
    m.ph.forEach(function(p){
      bar({key:"ph:" + p.i, label:p.title.replace(/\s*\(current phase\)/i, "") + " · " + p.done + "/" + p.total, from:p.from, to:p.to,
           cls:p.state + (m.sp.est && p.state !== "done" ? " est" : ""), fill:p.total ? p.done / p.total : 0, gate:p.gate, gatePassed:!!p.gate_passed});
    });
  }
  if(m.tasks.length){
    head("Plan steps");
    m.tasks.slice().sort(function(a, b){ return (b.critical - a.critical) || (b.blocks - a.blocks); }).slice(0, 12).forEach(function(k){
      bar({key:"tk:" + k.id, label:k.title, from:k.from, to:k.to, cls:"task" + (/waiting/.test(k.status) ? " you" : "") + (k.critical ? " crit" : ""), crit:k.critical});
    });
  }
  var openIds = {};
  if(m.tds.length){
    head("Your to-dos");
    m.tds.forEach(function(t){
      var b = pmBar(t), late = !t.done && t.due && t.due < today, blk = !t.done && pmBlocked(t, m.tds).length;
      if(!b.from) b = {from:today, to:today};
      bar({key:"td:" + t.id, label:t.text, from:b.from, to:b.to, point:!t.start && !!t.due || b.from === b.to,
           cls:t.done ? "done" : late ? "late" : blk ? "blk" : "todo"});
      openIds[t.id] = 1;
    });
  }
  /* finish-to-start arrows: phase to next phase, and each to-do to what waits on it */
  var pos = {}; rows.forEach(function(r){ pos[r.key] = r; });
  function arrow(a, b, cls){
    if(!a || !b) return;
    /* from the end of the first bar, across to where the second starts, then down onto it */
    var xs = a.x2, ys = a.y, tx = Math.max(xs, Math.min(b.x1 + 4, b.x2 - 2)), ye = b.y - 7;
    over += '<path d="M' + xs + ' ' + ys + (tx !== xs ? ' H' + tx : "") + ' V' + ye + '" class="ga ' + cls + '" marker-end="url(#gm)"/>';
  }
  for(var i = 1; i < m.ph.length; i++) arrow(pos["ph:" + (i - 1)], pos["ph:" + i], "");
  var crit = pmCritical(m.tds.filter(function(t){ return !t.done; })), ck = {};
  for(var c = 1; c < crit.length; c++) ck[crit[c - 1] + ">" + crit[c]] = 1;
  m.tds.forEach(function(t){ (t.after || []).forEach(function(a){ if(openIds[a]) arrow(pos["td:" + a], pos["td:" + t.id], ck[a + ">" + t.id] ? "crit" : ""); }); });
  var H = y + 8;
  var marks = '<line x1="' + X(today) + '" y1="20" x2="' + X(today) + '" y2="' + H + '" class="gtoday"/><text x="' + X(today) + '" y="30" class="gtl" text-anchor="middle">today</text>';
  if(m.sp && m.sp.p50 && m.sp.p85) marks += '<rect x="' + X(m.sp.p50) + '" y="20" width="' + Math.max(3, X(m.sp.p85) - X(m.sp.p50)) + '" height="' + (H - 20) + '" class="glikely"/>';
  if(m.sp && m.sp.due) marks += '<line x1="' + X(m.sp.due) + '" y1="20" x2="' + X(m.sp.due) + '" y2="' + H + '" class="gdue"/><text x="' + (X(m.sp.due) - 3) + '" y="30" class="gdl" text-anchor="end">due</text>';
  return '<svg class="gantt" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="Gantt chart">' +
    '<defs><marker id="gm" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0 0 L8 4 L0 8 z" class="gmk"/></marker></defs>' +
    axis.replace(/%H%/g, H) + marks + over + s + '</svg>';
}
function pmGanttTab(x){
  var m = pmModelOf(x), W = Math.max(300, Math.min(1240, pmWide || ($("main").clientWidth || 360) - 30));
  var all = [m.today].concat(m.sp ? [m.sp.start, m.sp.end] : []);
  m.tds.forEach(function(t){ var b = pmBar(t); all.push(b.from, b.to); });
  var long = pmDiff(pmMax(all), pmMin(all)) > 100;
  m.near = long && pmGV !== "all";
  if(!m.ph.length && !m.tds.length)
    return '<div class="box wide"><h3>Gantt</h3><p class="dsub">No plan dates and no to-dos with days yet.</p>' + pmAddForm(x, true) + '</div>';
  var leg = [];
  if(m.sp){
    leg.push(esc(fmtS(m.sp.start)) + " → " + esc(fmtS(m.sp.end)) + (m.sp.est ? ' <span class="chip warn">end estimated from the pace</span>' : ""));
    if(m.sp.late) leg.push('<span class="chip bad">' + m.sp.late + ' d past the planned end</span>');
  }
  return '<div class="box wide gbox"><h3>Gantt<a href="#' + esc($("main").dataset.pk || "") + '/k">Tasks ›</a></h3>' +
    (long ? '<div class="chips">' + [["near", "Now: 3 weeks back, 3 months on"], ["all", "Whole plan"]].map(function(c){ return '<button class="fchip' + ((m.near ? "near" : "all") === c[0] ? " on" : "") + '" data-pmgv="' + c[0] + '">' + c[1] + '</button>'; }).join("") + '</div>' : "") +
    pmGanttSvg(m, W) +
    '<div class="legend">' + leg.join("<span>·</span>") + '</div>' +
    '<div class="legend"><span class="lg done">■ done</span><span class="lg active">■ now</span><span class="lg planned">■ planned</span><span class="lg late">■ late</span><span class="lg blk">■ waits on another</span><span>◆ gate</span><span class="lg crit">→ critical path</span></div>' +
    '<p class="note">Tap a bar for its detail. Phase lengths follow their step counts: the PC keeps no day for each step.</p></div>';
}
function pmBarSheet(key){
  var M = plModel(), x = pmHere();
  if(!x) return;
  var m = pmModelOf(x), k = key.split(":"), kind = k[0], id = k.slice(1).join(":");
  if(kind === "td"){ pmTodoSheet(x, id); return; }
  var kv = [];
  function add(a, b){ if(b) kv.push("<dt>" + a + "</dt><dd>" + b + "</dd>"); }
  if(kind === "ph"){
    var p = m.ph[+id]; if(!p) return;
    add("Steps", esc(p.done) + " of " + esc(p.total) + " done");
    add("State", {done:"Passed", active:"Now", planned:"Planned"}[p.state]);
    add("Drawn", esc(fmtS(p.from)) + " → " + esc(fmtS(p.to)) + (m.sp.est && p.state !== "done" ? " (estimated)" : ""));
    if(p.gate) add("Gate", p.gate_passed ? "Passed " + esc(fmtS(p.gate_passed)) : "Not passed yet");
    openSheet('<div class="sh-k">Phase</div><div class="sh-t any">' + esc(p.title) + '</div><dl class="kv">' + kv.join("") + '</dl>');
  } else {
    var t = m.tasks.filter(function(z){ return z.id === id; })[0]; if(!t) return;
    add("Phase", esc(t.phase.title));
    add("Status", esc(pmStatusWord(t.status)));
    if(t.blocks) add("Unblocks", t.blocks + " later step" + (t.blocks > 1 ? "s" : ""));
    if(t.critical) add("Critical", "Yes: the finish date moves if this one does");
    var d = M.D.filter(function(z){ return z.q === "task-" + x.id + "-" + t.id; })[0];
    openSheet('<div class="sh-k">Plan step</div><div class="sh-t any">' + esc(t.title) + '</div><dl class="kv">' + kv.join("") + '</dl>' +
      (d ? '<div class="btns"><button class="btn pri" data-d="' + esc(d.q) + '">Open the decision</button></div>' : ""));
  }
}
function pmStatusWord(s){ return {planned:"Planned", "waiting-author":"Waits on you", active:"In work", done:"Done", blocked:"Blocked"}[s] || plCap(String(s || "").replace(/-/g, " ")); }

/* ---------- Tasks ---------- */
function pmAddForm(x, small){
  var open = pmTodos(x).filter(function(t){ return !t.done; });
  return '<div class="pmadd' + (small ? " small" : "") + '"><div class="f"><label>New to-do</label><input id="pmText" dir="auto" placeholder="What has to happen"></div>' +
    '<div class="row2"><div class="f"><label>Start</label><input id="pmStart" type="date"></div><div class="f"><label>Due</label><input id="pmDue" type="date"></div></div>' +
    (open.length ? '<div class="f"><label>Waits on (optional)</label><select id="pmAfter"><option value="">Nothing</option>' +
      open.map(function(t){ return '<option value="' + esc(t.id) + '">' + esc(plCut(t.text, 60)) + '</option>'; }).join("") + '</select></div>' : "") +
    '<button class="btn pri" data-pmadd="1">Add</button></div>';
}
function pmTasksTab(M, x){
  var tds = pmTodos(x), today = localDay(), wk = pmAdd(today, 7), r = recOf(x), plan = r.tasks || [];
  var open = tds.filter(function(t){ return !t.done; });
  var late = open.filter(function(t){ return t.due && t.due < today; });
  var week = open.filter(function(t){ return t.due && t.due >= today && t.due <= wk; });
  var blk = open.filter(function(t){ return pmBlocked(t, tds).length; });
  var pdone = (r.passed || 0), ptot = (r.total || 0);
  var out = [];
  out.push('<div class="wide"><div class="counts four">' +
    '<div class="count"><b>' + open.length + '</b><span>open to-dos</span></div>' +
    '<div class="count dec"><b>' + week.length + '</b><span>due this week</span></div>' +
    '<div class="count late"><b>' + late.length + '</b><span>late</span></div>' +
    '<div class="count"><b>' + blk.length + '</b><span>waiting on another</span></div></div>' +
    (ptot ? '<div class="pbar"><i style="width:' + Math.round(100 * pdone / ptot) + '%"></i></div><div class="dsub">Plan: ' + esc(pdone) + ' of ' + esc(ptot) + ' steps done</div>' : "") + '</div>');
  var by = {}; tds.forEach(function(t){ by[t.id] = t; });
  var shown = tds.filter(function(t){ return pmTF === "all" ? true : pmTF === "done" ? t.done : pmTF === "late" ? (!t.done && t.due && t.due < today) : !t.done; });
  out.push('<div class="box wide"><h3>Your to-dos · ' + open.length + '</h3><div class="chips">' +
    [["open", "Open"], ["late", "Late " + late.length], ["done", "Done"], ["all", "All"]].map(function(c){ return '<button class="fchip' + (pmTF === c[0] ? " on" : "") + '" data-pmtf="' + c[0] + '">' + c[1] + '</button>'; }).join("") + '</div>' +
    (shown.length ? shown.map(function(t){
      var b = pmBar(t), wait = pmBlocked(t, tds), isLate = !t.done && t.due && t.due < today;
      return '<div class="tdrow' + (t.done ? " done" : "") + '"><button class="tick' + (t.done ? " on" : "") + '" data-pmtick="' + esc(t.id) + '" aria-label="' + (t.done ? "Reopen" : "Done") + '">' + (t.done ? "✓" : "") + '</button>' +
        '<button class="tdmain" data-pmtd="' + esc(t.id) + '"><span class="any">' + esc(t.text) + '</span><span class="dsub">' +
        (t.start ? esc(fmtS(t.start)) + " → " : "") + (t.due ? esc(fmtS(t.due)) : "no due day") +
        (isLate ? ' <span class="chip bad">' + pmDiff(today, t.due) + ' d late</span>' : "") +
        (wait.length ? ' <span class="chip warn">waits on ' + esc(plCut(by[wait[0]].text, 28)) + (wait.length > 1 ? " +" + (wait.length - 1) : "") + '</span>' : "") +
        '</span></button></div>'; }).join("") : '<p class="empty">Nothing here.</p>') + pmAddForm(x) + '</div>');
  if(plan.length){
    var ph = r.phases || [];
    out.push('<div class="box wide"><h3>Plan steps from the PC · ' + plan.length + '</h3>' + plan.slice().sort(function(a, b){ return (!!b.critical - !!a.critical) || ((b.blocks || 0) - (a.blocks || 0)); }).map(function(k){
      var d = M.D.filter(function(z){ return z.q === "task-" + x.id + "-" + k.id; })[0], pi = parseInt(String(k.phase || "").replace(/\D/g, ""), 10);
      return '<div class="li"><span class="any" style="min-width:0">' + esc(k.title) + '<br><span class="dsub">' + esc(ph[pi] ? ph[pi].title.replace(/\s*\(current phase\)/i, "") : "") +
        (k.blocks ? " · unblocks " + esc(k.blocks) : "") + '</span></span><span style="margin-left:auto;display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end">' +
        (k.critical ? '<span class="chip bad">critical</span>' : "") + '<span class="chip' + (/waiting/.test(k.status) ? " warn" : "") + '">' + esc(pmStatusWord(k.status)) + '</span>' +
        (d ? '<button class="btn" data-d="' + esc(d.q) + '">Open</button>' : "") + '</span></div>'; }).join("") +
      '<p class="note">These come from the project\'s plan on the PC. Done on a step tells the project\'s window, which records it.</p></div>');
  }
  return out.join("");
}
function pmTodoSheet(x, id){
  var tds = pmTodos(x), t = todos[id]; if(!t) return;
  var cur = t.after || [], by = {};
  tds.forEach(function(z){ by[z.id] = z; });
  var ok = pmAllowed(tds, id).filter(function(k){ return !by[k].done || cur.indexOf(k) >= 0; });
  var waitsMe = tds.filter(function(z){ return (z.after || []).indexOf(id) >= 0; });
  openSheet('<div class="sh-k">To-do · ' + esc(x.name) + '</div><div class="sh-t any">' + esc(t.text) + '</div>' +
    '<div class="row2"><div class="f"><label>Start</label><input id="peStart" type="date" value="' + esc(t.start || "") + '"></div>' +
    '<div class="f"><label>Due</label><input id="peDue" type="date" value="' + esc(t.due || "") + '"></div></div>' +
    (ok.length ? '<div class="f"><label>Waits on</label><div class="checks">' + ok.map(function(k){
      return '<label class="fx"><input type="checkbox" value="' + esc(k) + '"' + (cur.indexOf(k) >= 0 ? " checked" : "") + '> <span class="any">' + esc(plCut(by[k].text, 70)) + '</span></label>'; }).join("") + '</div></div>' : "") +
    (waitsMe.length ? '<p class="dsub">Waiting on this: ' + waitsMe.map(function(z){ return esc(plCut(z.text, 40)); }).join(", ") + '</p>' : "") +
    '<div class="btns" style="margin-top:12px"><button class="btn pri" data-pmsave="' + esc(id) + '">Save</button>' +
    '<button class="btn" data-pmtick="' + esc(id) + '">' + (t.done ? "Reopen" : "Done") + '</button>' +
    '<button class="btn warnb" data-pmdrop="' + esc(id) + '">Remove</button></div>');
}

/* ---------- Links: what waits on what ---------- */
function pmMapSvg(items, W, crit){
  var lev = pmLevels(items), rows = {}, maxL = 0;
  items.forEach(function(t){ var l = lev[t.id]; (rows[l] = rows[l] || []).push(t); maxL = Math.max(maxL, l); });
  var per = W < 520 ? 2 : 3, NW = Math.floor((W - 16 - (per - 1) * 10) / per), NH = 46, GAP = 30, pos = {}, y = 8, s = "", e = "";
  var ck = {}; crit.forEach(function(id){ ck[id] = 1; });
  for(var l = 0; l <= maxL; l++){
    var r = rows[l] || [];
    for(var i = 0; i < r.length; i += per){
      var chunk = r.slice(i, i + per), x0 = 8 + (W - 16 - (chunk.length * NW + (chunk.length - 1) * 10)) / 2;
      chunk.forEach(function(t, j){
        var x = x0 + j * (NW + 10);
        pos[t.id] = {x:x + NW / 2, top:y, bot:y + NH};
        var today = localDay(), late = !t.done && t.due && t.due < today, blk = !t.done && pmBlocked(t, items).length;
        s += '<g data-gt="td:' + esc(t.id) + '" class="node ' + (t.done ? "done" : late ? "late" : blk ? "blk" : "todo") + (ck[t.id] ? " crit" : "") + '">' +
          '<rect x="' + x + '" y="' + y + '" width="' + NW + '" height="' + NH + '" rx="10"/>' +
          '<text x="' + (x + 10) + '" y="' + (y + 19) + '" class="nt">' + esc(plCut(t.text, Math.floor(NW / 8.2))) + '</text>' +
          '<text x="' + (x + 10) + '" y="' + (y + 36) + '" class="ns">' + esc(t.done ? "done" : t.due ? fmtS(t.due) : "no due day") + '</text></g>';
      });
      y += NH + 12;
    }
    y += GAP - 12;
  }
  items.forEach(function(t){
    (t.after || []).forEach(function(a){
      var A = pos[a], B = pos[t.id]; if(!A || !B) return;
      var on = ck[a] && ck[t.id] && crit.indexOf(t.id) === crit.indexOf(a) + 1;
      e += '<path d="M' + A.x + ' ' + A.bot + ' C' + A.x + ' ' + (A.bot + 18) + ' ' + B.x + ' ' + (B.top - 18) + ' ' + B.x + ' ' + (B.top - 3) + '" class="ma' + (on ? " crit" : "") + '" marker-end="url(#mm)"/>';
    });
  });
  var H = y - GAP + 16;
  return '<svg class="dmap" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="What waits on what">' +
    '<defs><marker id="mm" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0 0 L8 4 L0 8 z" class="gmk"/></marker></defs>' + e + s + '</svg>';
}
function pmLinksTab(x){
  var tds = pmTodos(x), r = recOf(x), ph = r.phases || [], W = Math.max(300, Math.min(900, ($("main").clientWidth || 360) - 30)), out = [];
  var linked = tds.filter(function(t){ return (t.after && t.after.length) || tds.some(function(z){ return (z.after || []).indexOf(t.id) >= 0; }); });
  var crit = pmCritical(tds.filter(function(t){ return !t.done; }));
  if(linked.length){
    out.push('<div class="box wide"><h3>Your to-dos: what waits on what</h3>' + pmMapSvg(linked, W, crit) +
      (crit.length ? '<p class="note"><b class="critk">Critical path</b>: ' + crit.map(function(id){ return esc(plCut(todos[id].text, 30)); }).join(" → ") + '. A day lost on any of these moves the end.</p>' : "") +
      '<div class="legend"><span class="lg todo">■ open</span><span class="lg late">■ late</span><span class="lg blk">■ waits on another</span><span class="lg done">■ done</span></div></div>');
  } else {
    out.push('<div class="box wide"><h3>Your to-dos: what waits on what</h3><p class="dsub">No links yet. In Tasks, tap a to-do and tick what it waits on: the map and the critical path draw themselves.</p>' +
      (tds.length ? "" : pmAddForm(x, true)) + '</div>');
  }
  var blockers = tds.filter(function(t){ return !t.done && pmBlocked(t, tds).length; });
  if(blockers.length) out.push('<div class="box"><h3>Held up · ' + blockers.length + '</h3>' + blockers.map(function(t){
    return '<div class="li"><span class="any">' + esc(t.text) + '<br><span class="dsub">waits on ' + pmBlocked(t, tds).map(function(a){ return esc(plCut(todos[a].text, 40)); }).join(", ") + '</span></span></div>'; }).join("") + '</div>');
  if(ph.length){
    out.push('<div class="box"><h3>Plan phases, in order</h3><div class="chain">' + ph.map(function(p, i){
      var st = p.status === "passed" ? "done" : p.status === "active" ? "active" : "planned";
      return (i ? '<div class="arr">↓' + (ph[i - 1].gate ? ' <span class="dsub">gate ' + (ph[i - 1].gate_passed ? "passed" : "to pass") + '</span>' : "") + '</div>' : "") +
        '<div class="ph ' + st + '"><b class="any">' + esc(p.title.replace(/\s*\(current phase\)/i, "")) + '</b><span class="dsub">' + esc(p.done || 0) + '/' + esc(p.total || 0) + '</span></div>'; }).join("") +
      '</div><p class="note">Each phase starts when the one before passes its gate.</p></div>');
  }
  var keys = (r.tasks || []).filter(function(k){ return k.blocks || k.critical; }).sort(function(a, b){ return (!!b.critical - !!a.critical) || ((b.blocks || 0) - (a.blocks || 0)); });
  if(keys.length) out.push('<div class="box"><h3>Plan steps that hold others</h3>' + keys.map(function(k){
    return '<div class="li"><span class="any">' + esc(k.title) + '</span><span style="margin-left:auto;display:flex;gap:6px">' + (k.critical ? '<span class="chip bad">critical</span>' : "") +
      (k.blocks ? '<span class="chip warn">holds ' + esc(k.blocks) + '</span>' : "") + '</span></div>'; }).join("") + '</div>');
  return out.join("");
}

/* ---------- Files ---------- */
function pmFilesTab(x){
  var r = recOf(x), out = [], priv = x.p && x.p.type === "patent";
  var docs = [];
  if(r.doc_status) docs.push('<button class="file" data-doc="status"><i>📄</i><span><b>Status report</b><span class="dsub">written by the PC</span></span></button>');
  if(r.doc_plan) docs.push('<button class="file" data-doc="plan"><i>🗺️</i><span><b>Project plan</b><span class="dsub">phases, steps and gates</span></span></button>');
  if(x.p && x.p.claude) docs.push('<a class="file" href="' + esc(x.p.claude) + '" target="_blank" rel="noopener"><i>💬</i><span><b>The project\'s Claude session</b><span class="dsub">opens in Claude</span></span></a>');
  out.push('<div class="box"><h3>Plan and session</h3>' + (docs.length ? '<div class="files">' + docs.join("") + '</div>' : '<p class="dsub">No plan documents on the PC for this one.</p>') + '</div>');
  var tf = (x.th && x.th.files) || [];
  out.push('<div class="box"><h3>Project files · ' + tf.length + '</h3>' + (tf.length ? '<div class="files">' + tf.map(function(p){
    var nm = String(p).split("/").pop(), ext = (nm.split(".").pop() || "").toLowerCase();
    return '<button class="file" data-pmview="' + esc(p) + '"><i>' + ({md:"📝", json:"🧾", pdf:"📕", docx:"📘", xlsx:"📊", csv:"📊"}[ext] || "📄") + '</i><span><b class="any">' + esc(nm) + '</b><span class="dsub any">' + esc(String(p).split("/").slice(0, -1).join(" / ")) + '</span></span></button>';
  }).join("") + '</div>' : '<p class="dsub">No files filed for this project in the Planner.</p>') + '</div>');
  var lk = pmLinks(x);
  out.push('<div class="box wide"><h3>Your links · ' + lk.length + '</h3>' + (lk.length ? '<div class="files">' + lk.map(function(f){
    var host = ""; try{ host = new URL(f.url).hostname.replace(/^www\./, ""); }catch(e){}
    return '<div class="file"><i>🔗</i><a href="' + esc(f.url) + '" target="_blank" rel="noopener noreferrer"><b class="any">' + esc(f.title) + '</b><span class="dsub">' + esc(host) + '</span></a>' +
      '<button class="x" data-pmunlink="' + esc(f.id) + '" aria-label="Remove">×</button></div>'; }).join("") + '</div>' : '<p class="dsub">Drive folders, Overleaf, the journal\'s page: anything you open for this project.</p>') +
    (priv ? '<p class="note">Links are off for patent projects: their files stay on the PC.</p>' :
      '<div class="row2" style="margin-top:10px"><div class="f"><label>Name</label><input id="pmLkT" dir="auto" placeholder="e.g. Shared drive"></div><div class="f"><label>Link (https)</label><input id="pmLkU" type="url" inputmode="url" placeholder="https://"></div></div>' +
      '<button class="btn pri" data-pmlink="1">Save link</button>') + '</div>');
  return out.join("");
}
function pmViewFile(path){
  openSheet('<div class="sh-k">File</div><div class="sh-t any">' + esc(String(path).split("/").pop()) + '</div><pre class="doc" id="pmDoc">Loading…</pre>');
  getFile(path).then(function(f){ var d = $("pmDoc"); if(d) d.textContent = f ? f.text : "Not in the repository any more."; })
    .catch(function(){ var d = $("pmDoc"); if(d) d.textContent = "Could not read it now."; });
}

/* ---------- Projects: Timeline ---------- */
function pmTimeline(list){
  var today = localDay(), rows = [], none = [];
  list.forEach(function(x){
    var r = recOf(x);
    if(!(r.dates && r.dates.started) && !(r.phases && r.phases.length)){ none.push(x); return; }
    var sp = pmSpan(r, today, {p50:fcDate(x, "p50"), p85:fcDate(x, "p85")});
    rows.push({x:x, sp:sp, pct:r.total ? Math.round(100 * (r.passed || 0) / r.total) : (pctOf(x) || 0)});
  });
  if(!rows.length) return '<p class="empty">No project here has plan dates yet.</p>';
  var lo = pmAdd(pmMin(rows.map(function(o){ return o.sp.start; }).concat([today])), -3);
  var hi = pmAdd(pmMax(rows.map(function(o){ return o.sp.end; }).concat(rows.map(function(o){ return o.sp.due; })).concat([today])), 5);
  var span = Math.max(14, pmDiff(hi, lo));
  function P(s){ return (100 * pmDiff(s, lo) / span).toFixed(2) + "%"; }
  rows.sort(function(a, b){ return a.sp.end < b.sp.end ? -1 : 1; });
  var ticks = "", m0 = pmD(lo); m0.setDate(1); m0.setMonth(m0.getMonth() + 1);
  for(var d = pmIso(m0), n = 0; d <= hi && n < 30; n++){ ticks += '<span style="left:' + P(d) + '">' + esc(MONTHS[pmD(d).getMonth()].slice(0, 3)) + '</span>'; var nx = pmD(d); nx.setMonth(nx.getMonth() + 1); d = pmIso(nx); }
  return '<div class="tl box"><div class="tlax">' + ticks + '<em style="left:' + P(today) + '">today</em></div>' + rows.map(function(o){
    var sp = o.sp, w = Math.max(1.5, 100 * Math.max(1, pmDiff(sp.end, sp.start)) / span);
    return '<a class="tlr" href="#p/' + esc(o.x.id) + '/g"><span class="tln any">' + esc(o.x.name) + (sp.late ? ' <span class="chip bad">' + sp.late + ' d late</span>' : "") + '</span>' +
      '<span class="tlt"><i class="tlnow" style="left:' + P(today) + '"></i><span class="tlb' + (sp.late ? " late" : "") + (sp.est ? " est" : "") + '" style="left:' + P(sp.start) + ';width:' + w.toFixed(2) + '%"><i style="width:' + o.pct + '%"></i></span>' +
      (sp.due ? '<b class="tldue" style="left:' + P(sp.due) + '" title="due"></b>' : "") + '</span><span class="tlp">' + o.pct + '%</span></a>';
  }).join("") + '<div class="legend"><span class="lg done">■ done so far</span><span>▮ due day</span><span>dashed: end estimated</span></div></div>' +
    (none.length ? '<p class="dsub" style="margin-top:8px">No plan dates: ' + none.map(function(x){ return esc(x.name); }).join(", ") + '</p>' : "");
}

/* ---------- the stale-data alert ---------- */
function pmAlert(){
  var a = $("alert"); if(!a) return;
  var at = pcAt(), mins = token ? pmStale(at, Date.now()) : null;
  if(!mins){ a.className = "alert"; a.innerHTML = ""; return; }
  var t = mins < 120 ? mins + " minutes" : mins < 2880 ? Math.round(mins / 60) + " hours" : Math.round(mins / 1440) + " days";
  a.className = "alert on";
  a.innerHTML = '<b>The PC\'s data is ' + t + ' old</b><span>Last from the PC ' + esc(stamp(at)) + '. It may be off, asleep or signed out. ' +
    'What you send now waits safely in GitHub and reaches the projects when it is back.</span>' +
    '<button class="btn" data-pmfresh="1"' + (FRESH ? " disabled" : "") + '>' + (FRESH ? "Asking…" : "Ask the PC now") + '</button>';
}

/* ---------- delivery receipts ---------- */
function pmStillAsked(q){
  if(((BRIEF && BRIEF.needs) || []).some(function(n){ return n.q === q; })) return true;
  if((board.open || []).some(function(o){ return o.id === q || o.q === q; })) return true;
  return ((PORT && PORT.signoffs) || []).some(function(s){ return s && (s.q === q || s.id === q || "so-" + s.id === q); });
}
function pmRcpt(q){
  var s = SENT[q], a = answers[q];
  var queued = queue.some(function(o){ if(o.kind !== "answer") return false; try{ return JSON.parse(o.line).q === q; }catch(e){ return false; } });
  return pmReceipt({inGit:!queued || !!a, pcAt:pcAt(), answerAt:(a && a.at) || (s && s.at), receipt:RECEIPTS[q], stillAsked:pmStillAsked(q)});
}
var PMRC = ["Saved on this phone", "In GitHub", "The PC picked it up", "Reached the project"];
function pmRcptHtml(q, small){
  var r = pmRcpt(q);
  if(small) return '<span class="rc n' + r.n + '">' + "●●●●".slice(0, r.n) + '<s>' + "●●●●".slice(r.n) + '</s> ' + PMRC[r.n - 1] + '</span>';
  return '<ol class="rcpt">' + PMRC.map(function(l, i){
    return '<li class="' + (i < r.n ? "ok" : "") + '"><i>' + (i < r.n ? "✓" : "") + '</i>' + l +
      (i === 3 && r.n === 4 ? (r.how === "pc" ? ' <span class="dsub">the PC confirmed</span>' : ' <span class="dsub">it left the PC\'s list</span>') : "") + '</li>';
  }).join("") + '</ol>';
}
