"use strict";
/* Planner: Today, Projects, Week, For you, More. One page for the phone and the PC.
   Built on core.js: the board, the timetable and its edits, to-dos, dates, answers and the write queue are the
   the same everywhere, so every write lands in the same file in the same shape.
   PC data: desktop/portfolio.json (project packs, filtered on the PC) and desktop/brief.json (windows, waiting items). */

/* The project records as the pages expect them: lists are lists without holes, and counts are numbers. */
function plTidy(P){
  var num = function(o, ks){ ks.forEach(function(k){ if(o[k] != null && typeof o[k] !== "number") o[k] = isFinite(Number(o[k])) ? Number(o[k]) : 0; }); };
  var obj = function(z){ return z && typeof z === "object"; };
  if(P && Array.isArray(P.projects)) (P.projects = P.projects.filter(obj)).forEach(function(p){
    var r = p.rec; if(!r || typeof r !== "object") return;
    ["phases", "tasks", "done_recent", "trend"].forEach(function(k){ if(r[k] != null) r[k] = Array.isArray(r[k]) ? r[k].filter(k === "trend" ? function(z){ return z != null; } : obj) : []; });
    num(r, ["passed", "total", "risk_count"]); (r.phases || []).forEach(function(h){ h.title = String(h.title == null ? "" : h.title); num(h, ["done", "total"]); }); (r.tasks || []).forEach(function(t){ num(t, ["blocks"]); });
  });
  return P;
}
var PORT = plTidy(get("pj.port", null)), BRIEF = get("pj.brief", null);
var ANS = getAs("brief.answered", {});          // answered here; hidden until the PC drops them
/* What he typed or tapped on a decision card, with a copy of the card, so the card can still say "Sent: ..." and be
   answered again. Kept for a week on this device only. */
var SENT = getAs("planner.sent", {});
Object.keys(SENT).forEach(function(k){ if(!SENT[k] || !SENT[k].d || Date.now() - new Date(SENT[k].at).getTime() > 7 * 864e5) delete SENT[k]; });
var cFilter = null;                            // counts row: null | dec | late | work
var pFilter = getRaw("pl.pfilter") || "active";
var pView = getRaw("pl.pview") === "tl" ? "tl" : "cards";   // Projects as cards or as one timeline
var weekDay = new Date().getDay();
var H = {red:"--bad", amber:"--warn", green:"--good"};
var HW = {red:"Problem", amber:"Needs attention", green:"On track"};
var LIGHT = {working:"Working", waiting:"Waiting for you", idle:"Idle", silent:"Idle", blocked:"Stopped", off:"Shut", closed:"Closed", path:"Planner path"};
var KIND = {go:"Go decisions", question:"Questions", task:"Your tasks", todo:"Your to-dos", date:"Past dates to clean up", reminder:"Reminders"};
var STOP = {the:1,a:1,an:1,to:1,for:1,of:1,and:1,with:1,on:1,in:1,at:1,by:1,from:1,as:1,via:1,into:1,your:1,his:1,both:1,all:1,is:1,be:1,author:1};

/* A colour in the data is the name of a style variable and nothing else. */
function cssVar(v, d){ return typeof v === "string" && /^--[a-z0-9-]+$/i.test(v) ? v : d; }
function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
function plDay(d){ if(!d) return null; var x = new Date(String(d).slice(0,10) + "T12:00:00"); return isNaN(x) ? null : x; }
function fmtS(d){ var x = plDay(d); return x ? x.toLocaleDateString("en-GB", {day:"numeric", month:"short"}) : ""; }
function dd(a, b){ return Math.round((plDay(a) - plDay(b)) / 86400000); }
/* k: a quiet link after the words, {ref, label}: it opens the proof sheet and never asks anything. */
function plToast(m, k){
  var t = $("toast"); t.textContent = m;
  if(k){ var b = document.createElement("button"); b.className = "t-link"; b.setAttribute("data-gproof", k.ref); b.textContent = k.label; t.appendChild(b); }
  t.style.display = "block"; clearTimeout(plToast.t); plToast.t = setTimeout(function(){ t.style.display = "none"; }, k ? 6500 : 2800);
}
function words(t){ return (String(t).toLowerCase().match(/[a-z0-9]{4,}/g) || []); }
function overlap(a, b){ var A = words(a), B = words(b), n = 0; A.forEach(function(w){ if(B.indexOf(w) >= 0) n++; }); return n / Math.max(1, Math.min(A.length, B.length)); }
function plCap(t){ return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }
/* The card's short label. A short question shows whole; a long one uses the session's own label when it gave one,
   else it is cut on a word boundary with an ellipsis. Never in the middle of a word. */
function plCut(t, n){
  if(t.length <= n) return t;
  var cut = t.slice(0, n - 1);
  if(t.charAt(n - 1) !== " " && cut.indexOf(" ") >= 0) cut = cut.slice(0, cut.lastIndexOf(" "));   /* always on a word boundary; only one over-long word is cut inside */
  return cut.replace(/[\s,:;-]+$/, "") + "\u2026";
}
function dLabel(text, given){
  var t = String(text || "").replace(/\s+/g, " ").trim().replace(/[?.!]+$/, "");
  if(t && t.length <= 60) return plCap(t);
  if(given){ var g = String(given).replace(/\s+/g, " ").trim(); if(g) return plCap(plCut(g, 40)); }
  if(!t) return "Decision";
  t = t.replace(/\s*\(.*?\)\s*/g, " ").replace(/\s+/g, " ").trim();
  if(t.length <= 60) return plCap(t);
  return plCap(plCut(t, 48));
}
function domOf(id){ return (board.domains || []).filter(function(x){ return x.id === id; })[0]; }
function domName(id){ var d = domOf(id); return d ? d.n : ""; }

/* ---------- data ---------- */
UI.afterWrite = function(msg){
  var link = UI.link; UI.link = null;
  plDraw();
  flushQueue().then(function(){ plToast(deadNote || (queue.length ? "Saved on this device; it sends when the connection is back." : msg), link); deadNote = ""; plDraw(); });
};
UI.setStage = setStageP;

function deskFile(name){
  return gh("/contents/desktop/" + name, {soft404:true}).then(function(r){ return r && r.content ? JSON.parse(b64d(r.content)) : null; }).catch(function(){ return null; });
}
function plLoad(){
  if(!token || !REPO()){ GAME.portTried = true; plDraw(); return; }
  var jobs = [pullBoard(), pullStatus(), pullPlan(), pullDates(), pullTodos(), pullAnswers(), pullWeekEdits(), pullAdded(), pullTicks(),
              deskFile("portfolio.json"), deskFile("brief.json"), pmPullReceipts(), pmPullFiles(), pullLife(), pullGame(), pullEvidence()].map(function(p){ return Promise.resolve(p).catch(function(){ return null; }); });
  Promise.all(jobs).then(function(r){
    if(r[9]){ PORT = plTidy(r[9]); put("pj.port", PORT); }
    GAME.portTried = true; if(r[9]) GAME.portFresh = true;      // asked and answered, or failed: the game tells the two apart; "fresh" is read in this session
    if(r[10]){ BRIEF = r[10]; put("pj.brief", BRIEF); }
    if(FRESH && BRIEF && BRIEF.asked === FRESH.asked){ FRESH = null; plToast("Fresh from the PC"); }
    plDraw(); flushQueue().then(plDraw); gameCheck();
    if(document.getElementById("gpWait") && GP && GP.wait) gameProofSheet(GP.ref);      // a sheet that was waiting for the projects
  });
}

/* Refresh: read the repository again now, and ask the PC for a new look at every project. The request is one line
   in data/refresh.jsonl; the PC answers by stamping it into the Brief ("asked"), usually within a minute. */
var FRESH = null;
function plRefresh(){
  if(!token || !REPO()){ location.hash = "#more"; return; }
  if(FRESH) return;
  var asked = new Date().toISOString();
  FRESH = {asked:asked, t:Date.now()};
  enqueue({kind:"refresh", line:JSON.stringify({at:asked, via:WHERE})});
  plDraw();
  flushQueue().then(plLoad);
  (function wait(){
    setTimeout(function(){
      if(!FRESH || FRESH.asked !== asked) return;
      if(Date.now() - FRESH.t > 180000){ FRESH = null; plToast("No answer from the PC: it may be off or asleep"); plDraw(); return; }
      plLoad(); wait();
    }, 10000);
  })();
}
/* The PC's newest sign of life: the project summary, the Brief, or the Brief's heartbeat. */
function pcAt(){
  var c = [PORT && PORT.at, BRIEF && BRIEF.at, BRIEF && BRIEF.beat].filter(Boolean).sort();
  return c.length ? c[c.length - 1] : null;
}

/* Everything as one list of projects and one list of things that wait on him. */
function plModel(){
  var P = ((PORT && PORT.projects) || []).filter(function(p){ return p.health || p.rec; });
  var tiles = (BRIEF && BRIEF.tiles) || [], tmap = {};
  tiles.forEach(function(t){ tmap[t.id] = t; });
  var projects = P.map(function(p){ return {id:p.id, name:p.name, p:p, t:tmap[p.id] || null, th:p.thread ? T(p.thread) : null}; });
  var have = {};
  projects.forEach(function(x){ have[x.id] = 1; });
  tiles.forEach(function(t){ if(!have[t.id]){ have[t.id] = 1; projects.push({id:t.id, name:t.name, p:null, t:t, th:null}); } });
  var used = {};
  projects.forEach(function(x){ if(x.th) used[x.th.id] = 1; });
  board.threads.forEach(function(t){
    if(used[t.id] || dropped[t.id]) return;
    projects.push({id:"t-" + t.id, name:t.n, p:null, t:null, th:t, path:true});
  });
  function byName(n){
    n = String(n || "").toLowerCase();
    var hit = projects.filter(function(x){ var a = x.name.toLowerCase(); return !x.path && (a.indexOf(n) === 0 || n.indexOf(a) === 0 || (x.t && x.t.name.toLowerCase() === n)); });
    return hit.length ? hit[0].id : null;
  }
  function byThread(tid){ var h = projects.filter(function(x){ return x.th && x.th.id === tid; }); return h.length ? h[0] : null; }
  var D = [], seen = {}, pname = {};
  projects.forEach(function(x){ if(!pname[x.id]) pname[x.id] = x.name; });
  ((BRIEF && BRIEF.needs) || []).forEach(function(n){
    if(ANS[n.q] || answers[n.q] || n.kind === "info") return;
    seen[n.q] = 1;
    var go = n.kind === "signoff", text = n.text, no = Array.isArray(n.options) ? n.options : [], opts = no, det = n.detail || {}, rec = n.rec, pid = n.pid || byName(n.project);
    /* The same card can arrive twice, in the brief and on the board. The brief's copy wins unless it holds only Approve and Reject
       and the board's copy has real options: then the question, options and why come from the board, the rest from the brief.
       A recommendation is known only from the brief's rec or an explicit rec on the board's copy, never from the order of the options. */
    var bq = qLeft().filter(function(q){ return q.id === n.q; })[0];
    if(bq && !realOpts(opts).length){
      var bo = (bq.opts || []).filter(function(o){ return !o.say; }).map(function(o){ return o.a; });
      /* a partial card is filled from the board only when the board's copy is whole: a question, and letters with no gap */
      var whole = n.partial !== true || (!qMissing(bq.q) && !optGap(bo));
      if(realOpts(bo).length && whole){
        text = bq.q || text; opts = bo;
        if(bq.why){ var d2 = {}; Object.keys(det).forEach(function(k){ d2[k] = det[k]; }); d2.why = bq.why; det = d2; }
        if(rec == null || rec === "") rec = bq.rec;
      }
    }
    D.push({q:n.q, via:"brief", kind:go ? "go" : "question", pid:pid, project:(pid && pname[pid]) || n.project || "",
            text:go ? stripSign(text) : text, options:opts, rec:n.partial === true && opts === no ? null : rec, detail:det, partial:n.partial === true});
  });
  qLeft().forEach(function(q){
    if(seen[q.id] || ANS[q.id]) return;
    var x = q.thread ? byThread(q.thread) : null;
    D.push({q:q.id, via:"q", ref:q, kind:String(q.id).indexOf("so-") === 0 ? "go" : "question", pid:x ? x.id : null, project:x ? x.name : "Planner",
            text:q.q, options:(q.opts || []).filter(function(o){ return !o.say; }).map(function(o){ return o.a; }), detail:{why:q.why}});
  });
  tiles.forEach(function(t){
    (t.you || []).forEach(function(y){
      if(ANS[y.q] || answers[y.q]) return;
      D.push({q:y.q, via:"brief", kind:"task", pid:t.id, project:t.name, text:y.text, options:["Done"], detail:{}});
    });
  });
  projects.forEach(function(x){
    var r = x.p && x.p.rec; if(!r || !r.tasks || r.status !== "active") return;
    r.tasks.forEach(function(k){
      var q = "task-" + x.id + "-" + k.id;
      if(ANS[q] || answers[q]) return;
      if(D.some(function(d){ return d.pid === x.id && overlap(d.text, k.title) >= 0.5; })) return;
      var why = k.critical ? "On the critical path: the finish date moves with it." :
                k.blocks ? k.blocks + " step" + (k.blocks > 1 ? "s wait" : " waits") + " on it." : "Nothing waits on it yet.";
      D.push({q:q, via:"brief", kind:(k.critical || k.blocks) ? "task" : "reminder", pid:x.id, project:x.name, text:k.title,
              options:["Done"], detail:{why:why, by:r.dates && r.dates.due}, plan:true});
    });
  });
  openTodos().forEach(function(td){
    var x = td.thread ? byThread(td.thread) : null;
    D.push({q:td.id, via:"todo", ref:td, kind:"todo", pid:x ? x.id : null, project:x ? x.name : "Your list", text:td.text,
            options:["Done"], detail:{by:td.due}});
  });
  board.threads.forEach(function(t){
    if(dropped[t.id] || bucketOf(t) !== "overdue") return;
    var x = byThread(t.id);
    D.push({q:"date-" + t.id, via:"date", ref:t, kind:"date", pid:x ? x.id : null, project:domName(t.dom) || "Planner", text:t.n,
            options:["Next week", "In 4 weeks", "No date", "Drop"],
            detail:{why:"Its day (" + fmtS(doDate(t)) + ") has passed. No date stands unless you set it.", undo:"Yes: set another date any time."}});
  });
  var order = {go:0, question:1, task:2, todo:3, date:4, reminder:5};
  D.sort(function(a, b){ return order[a.kind] - order[b.kind]; });
  /* "For you" and Today show only what belongs to a project in work on the PC. Past dates, reminders and
     anything from a Planner path or a closed project are kept, folded, under "Not for today". */
  var byId = {};
  projects.forEach(function(x){ if(!byId[x.id]) byId[x.id] = x; });
  D.forEach(function(d){
    var x = d.pid ? byId[d.pid] : null;
    var ongoing = d.kind === "go" || d.kind === "todo" || (x && !x.path && !isClosed(x));
    /* A task belongs to today only while a window works in its project; a resting or submitted project keeps
       its tasks folded. Questions and Go calls always show. */
    var resting = d.kind === "task" && x && (!x.t || x.t.state === "off" || x.t.submitted);
    /* Steps copied from a project's written plan are shown on the project's own page only: a plan is often
       behind the session, and "For you" must hold only what a session or he himself has asked for. */
    /* A to-do more than 14 days past its date is an old date to clean up, not something for today. */
    d.stale = d.kind === "todo" && !!(d.detail && d.detail.by) && dd(localDay(), d.detail.by) > 14;
    d.later = d.kind === "date" || d.kind === "reminder" || !ongoing || resting || !!d.plan || d.stale;
  });
  var decOfP = {};
  D.forEach(function(d){ if(d.pid && d.kind !== "date") (decOfP[d.pid] = decOfP[d.pid] || []).push(d); });
  projects.forEach(function(x){ x.dec = decOfP[x.id] || []; x.light = lightOf(x); x.late = lateOf(x); });
  /* Hidden projects leave every list; a Go call or a question of theirs still reaches him. */
  var hid = projects.filter(function(x){ return LS.map[x.id] === "hide"; }), isHid = {};
  hid.forEach(function(x){ isHid[x.id] = 1; });
  return {projects:projects.filter(function(x){ return !isHid[x.id]; }), hidden:hid, byThread:byThread,
          D:D.filter(function(d){ return !d.pid || !isHid[d.pid] || d.kind === "go" || d.kind === "question"; })};
}
function decOf(q){ return plModel().D.filter(function(z){ return z.q === q; })[0] || (SENT[q] && SENT[q].d); }
function countFor(D){ return D.filter(function(d){ return !d.later; }).length; }
function recOf(x){ return (x.p && x.p.rec) || {}; }
function isClosed(x){ var s = recOf(x).status; return s === "done" || s === "parked" || s === "dropped" || s === "closed"; }
function lightOf(x){
  if(x.path) return "path";
  if(isClosed(x)) return "closed";
  if(x.dec && x.dec.some(function(d){ return d.kind === "question" || d.kind === "go"; })) return "waiting";
  var w = x.p && x.p.window ? x.p.window.state : null;
  var s = w === "working" ? "working" : x.t ? x.t.state : (w || "off");
  return s === "silent" ? "idle" : (LIGHT[s] ? s : "off");
}
function lateOf(x){
  if(x.t && x.t.submitted) return 0;            /* handed over: its date no longer runs */
  if(!x.t || x.t.state === "off") return 0;     /* resting: no window is working towards the date */
  var d = recOf(x).dates || {}, due = d.due || (x.p && x.p.due), p85 = fcDate(x, "p85");
  return due && p85 && dd(p85, due) > 0 ? dd(p85, due) : 0;
}
/* Where a project stands, in one word. The plan's health is only the last word while the project is in work:
   a submitted project is "Submitted" whatever its plan still says, and a project with no open window and nothing
   waiting on him is "Resting", not a problem. */
/* The session is the voice of a project; its written plan is only the fallback when no session ever reported.
   So an open project's word follows its window (in work, needs you, stopped), never a stale plan's health. */
var STAGE_COL = {in_work:"--good", ready:"--warn", submitted:"--good", under_review:"--good", revision:"--warn", accepted:"--good", resting:"--off", stopped:"--bad", done:"--off"};
function standOf(x){
  if(x.path) return {word:"", col:x.th.c || "--neutral"};
  /* When the PC gives a stage, the word on the card is that stage; only a waiting decision outranks it. */
  var sg = stageOf(x);
  if(sg){
    if((x.dec || []).some(function(d){ return !d.later && (d.kind === "question" || d.kind === "go"); })) return {word:"Needs you", col:"--warn"};
    return {word:sg.label, col:STAGE_COL[sg.key] || "--off", rest:sg.key === "resting", sub:WAITING[sg.key] === 1};
  }
  if(x.t && x.t.submitted) return {word:"Submitted", col:"--good", sub:true};
  var asks = (x.dec || []).some(function(d){ return !d.later && (d.kind === "question" || d.kind === "go"); });
  var w = x.p && x.p.window ? x.p.window.state : null, s = x.t ? x.t.state : null;
  var open = (s && s !== "off") || w === "working" || w === "idle";
  if(!open && !asks && !isClosed(x)) return {word:"Resting", col:"--off", rest:true};
  if(s === "blocked") return {word:"Stopped", col:"--bad"};
  if(asks || s === "waiting") return {word:"Needs you", col:"--warn"};
  if(open) return {word:"In work", col:"--good"};
  return {word:x.p && x.p.health ? HW[x.p.health] : "No plan", col:x.p && x.p.health ? H[x.p.health] : "--off"};
}
function hcol(x){ return standOf(x).col; }
/* Automatic stages and forecasts, read from the PC's rows. Every field is optional: older data draws as before. */
var WAITING = {submitted:1, under_review:1, revision:1};
var OWNER = {author:"You", assistant:"The assistant", journal:"The journal", "co-author":"A co-author", other:"Someone else"};
var WKIND = {author:"You", journal:"A journal", "co-author":"A co-author", budget:"Budget", project:"Another project", other:"Something else"};
function stageOf(x){ return x.p && x.p.stage && x.p.stage.label ? x.p.stage : null; }
function isPrivate(x){ return !!x.p && (!x.p.rec || x.p.private === true || x.p.type === "patent"); }
/* A forecast date is shown only when it is today or later and at most 183 days out. The PC says so itself in
   rec.dates.forecast_hidden; when that field is absent (older data) the app applies the same rule. */
function fcDate(x, key){
  var d = recOf(x).dates || {}, v = d[key] || (key === "p85" && x.p ? x.p.p85 : null);
  if(!v || d.forecast_hidden === true) return null;
  if(d.forecast_hidden === false) return v;
  var n = dd(v, localDay());
  return n < 0 || n > 183 ? null : v;
}
function agoLocal(s){ return s ? ago(String(s).length === 16 ? s + ":00" : s) : ""; }
function stageLine(x){
  var s = stageOf(x); if(!s) return "";
  var showLabel = standOf(x).word !== s.label, date = s.date && !isPrivate(x) ? fmtS(s.date) : "";
  var txt = [showLabel ? s.label : "", date].filter(Boolean).join(" · ");
  if(!txt && !s.pending) return "";
  return '<div class="stg any"><b>' + esc(txt) + '</b>' + (s.pending ? ' <span class="chip warn" title="A card in For you asks you to confirm this stage">to confirm</span>' : "") + '</div>';
}
/* The session's own report wins over the plan when it is the newer of the two. */
function fromSession(x){ return !!(x.t && x.t.pct != null); }
function pctOf(x){
  /* With items linked to it, the percent of a thing is the share of its path, in every place that says it */
  if(x.th){ var ln = learnNodeX(x); if(ln && ln.path && ln.path.n) return Math.round(ln.path.share * 100); }
  if(x.path) return isUnset(x.th) ? null : walked(x.th);
  if(x.th && targetMet(x.th)) return 100;
  if(x.t && x.t.submitted) return 100;
  var v = fromSession(x) ? x.t.pct : (x.p && x.p.progress != null ? x.p.progress : null); return v == null ? null : Math.round(v);
}
function phaseOf(x){
  if(x.t && x.t.submitted) return "Waiting for an answer";
  return fromSession(x) ? "" : ((x.p && x.p.phase) || "");
}
function activePath(t){
  var b = bucketOf(t);                     // a passed date is for the clean-up list, not a sign of activity
  return isPinned(t) || needsChase(t) || b === "today" || b === "week" || runningIds().indexOf(t.id) >= 0;
}

/* ---------- frame ---------- */
function route(){ var h = location.hash.replace(/^#/, ""); return h || "star"; }
function plNav(M){
  var r = route().split("/")[0], n = countFor(M.D);
  var tab = {star:"star", board:"board", balance:"more", today:"today", projects:"projects", p:"projects", t:"projects", week:"week", you:"you", decisions:"you", more:"more"}[r] || "today";
  var ic = {board:"M4 4h7v9H4ZM13 4h7v5h-7ZM13 11h7v9h-7ZM4 15h7v5H4Z", star:"M12 2.5 14.2 6.7 18.7 5.3 17.3 9.8 21.5 12 17.3 14.2 18.7 18.7 14.2 17.3 12 21.5 9.8 17.3 5.3 18.7 6.7 14.2 2.5 12 6.7 9.8 5.3 5.3 9.8 6.7Z", today:"M12 7.5V12l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z",
    projects:"M12 3 20 10 12 21 4 10ZM4 10H20M12 3 9 10 12 21 15 10Z", week:"M4 6H20V20H4ZM4 10.5H20M8 3.5V7M16 3.5V7", you:"M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15ZM10 21h4", more:"M4 7H20M4 12H20M4 17H20"};
  document.querySelector(".brand").innerHTML = '<span class="app">Planner</span><span class="pg">' + {star:"Star", board:"Board", today:"Today", projects:"Projects", week:"Week", you:"For you", more:"More"}[tab] + '</span>';
  $("nav").innerHTML = [["star","Star"],["board","Board"],["today","Today"],["projects","Projects"],["week","Week"],["you","For you"],["more","More"]].map(function(x){
    return '<a href="#' + x[0] + '" class="' + (tab === x[0] ? "on" : "") + '"' + (tab === x[0] ? ' aria-current="page"' : "") + '><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ic[x[0]] + '"/></svg>' + x[1] + (x[0] === "you" && n ? '<span class="n">' + n + '</span>' : "") + '</a>';
  }).join("");
  /* The Brief carries a heartbeat ("beat") that moves at least every 30 minutes while the PC is on,
     so only a gap longer than that means the PC is not feeding the app. */
  var at = pcAt(), stale = !!pmStale(at, Date.now());
  pmAlert();
  $("asof").className = "asof" + (stale ? " stale" : "");
  $("fresh").disabled = !!FRESH; $("fresh").textContent = FRESH ? "Asking the PC…" : "Refresh";
  $("asof").textContent = (at ? "From the PC, " + ago(at) + (stale ? ": the PC may be off or asleep" : "") : (token ? "Waiting for the PC" : "Not connected: open More")) +
    (queue.length ? " · " + queue.length + " change" + (queue.length > 1 ? "s" : "") + " waiting to send" : "") +
    " · version " + BUILD.slice(5) + (UPDATE_NOTE ? " · " + UPDATE_NOTE : "");
}
/* The sky of the star page is night in every look; the look he chose comes back on the other pages. */
function plNight(on){
  var was = document.body.classList.contains("starry"), d = document.documentElement; document.body.classList.toggle("starry", on);
  if(on && d.dataset.theme !== "dark"){ d.dataset.theme = "dark"; document.querySelector("meta[name=theme-color]").setAttribute("content", "#08070d"); } else if(!on && was) window.plTheme.apply();
}
function plDraw(){
  var M = plModel(), r = route(), main = $("main");
  plNav(M);
  plNight(/^star(\/|$)/.test(r));
  document.body.classList.toggle("hung", r.split("/")[0] === "balance");
  document.body.classList.toggle("dash", r.split("/")[0] === "board");
  if(window.SKY_NEW && window.sBehind) window.sBehind(M);      // the new sky lies behind every page (star2.js)
  try{
    if(r === "star" || r.indexOf("star/") === 0) vStar(M);
    else if(r.split("/")[0] === "balance") BAL.draw(M);
    else if(r.split("/")[0] === "board") DASH.draw(M);
    else if(r.indexOf("p/") === 0 || r.indexOf("t/") === 0){ var rp = r.slice(2).split("/"); pmPage(M, r.charAt(0), rp[0], rp[1] || "o"); }
    else if(r === "projects") vProjects(M);
    else if(r === "week") vWeek(M);
    else if(r === "you" || r === "decisions") vYou(M);
    else if(r === "more") vMore();
    else vToday(M);
  }catch(e){ main.innerHTML = '<p class="empty">This view could not be drawn (' + esc(e.message) + ').</p>'; }
  $("fab").style.display = (r === "more" || /^(star|balance)/.test(r)) ? "none" : "grid";
}

/* ---------- shared pieces ---------- */
function drow(d, withProject){
  var mk = {go:"!", question:"?", task:"•", todo:"✓", date:"", reminder:""}[d.kind];
  var by = d.detail && d.detail.by ? (d.detail.by < localDay() ? "was " : "by ") + fmtS(d.detail.by) :
           d.detail && d.detail.raised ? "asked " + ago(d.detail.raised) : "";
  return '<button class="drow" data-d="' + esc(d.q) + '"><span class="mark k-' + d.kind + '">' + mk + '</span>' +
    '<span style="min-width:0"><span class="dlab any">' + esc(d.kind === "date" ? d.text : bareList(d.text) ? dQuestion(d) : d.text && String(d.text).length <= 220 ? plCap(String(d.text).replace(/\s+/g, " ").trim()) : dLabel(d.text, d.detail && d.detail.label)) + '</span>' +
    (withProject ? '<br><span class="dsub any">' + esc(d.project) + '</span>' : "") + '</span>' +
    '<span class="dright">' + esc(by) + ' ›</span></button>';
}
function plCard(x){
  if(x.path) return pathCard(x);
  var r = recOf(x), d = r.dates || {}, v = pctOf(x), due = d.due || (x.p && x.p.due), p85 = fcDate(x, "p85");
  var dates = [];
  if(isClosed(x)) dates.push('<span class="chip">' + (r.status === "parked" ? "Parked" : "Closed") + (r.closed && r.closed.date ? " " + esc(fmtS(r.closed.date)) : "") + '</span>');
  else {
    if(due) dates.push("Due " + fmtS(due));
    if(p85) dates.push("likely " + fmtS(p85));
    if(x.t && x.t.submitted) dates.push('<span class="chip good">submitted</span>');
    else if(x.late) dates.push('<span class="chip bad">' + x.late + ' d late</span>');
    else if(due && p85) dates.push('<span class="chip good">on time</span>');
    if(x.th && needsChase(x.th)) dates.push('<span class="chip warn">waiting on ' + esc(cleanWho(x.th)) + ' · ' + clockDays(x.th) + ' d</span>');
  }
  var nd = x.dec.filter(function(z){ return !z.later && z.kind !== "reminder"; }).length;
  var next = isClosed(x) ? (r.closed && r.closed.left ? r.closed.left + " step" + (r.closed.left > 1 ? "s" : "") + " left" : "") :
             (x.t && x.t.next) || (x.p && x.p.next) || "";
  return '<a class="card" href="#p/' + esc(x.id) + '" style="--h:var(' + hcol(x) + ')">' +
    '<div class="row"><span class="name any">' + esc(x.name) + '</span><span class="hw">' + esc(standOf(x).word) + '</span></div>' +
    '<div class="row" style="margin-top:4px"><span class="light ' + x.light + '"><i></i>' + LIGHT[x.light] + '</span>' + (nd ? '<span class="flag">⚑ ' + nd + '</span>' : "") + '</div>' +
    stageLine(x) +
    '<div class="stage any">' + [esc(phaseOf(x)), v != null ? v + "%" : ""].filter(Boolean).join(" · ") + '</div>' +
    (v != null ? '<div class="bar"><i style="width:' + Math.min(100, v) + '%"></i></div>' : "") +
    (dates.length ? '<div class="dates">' + dates.join(" ") + '</div>' : "") +
    (next ? '<div class="next any">' + (isClosed(x) ? "" : "Next: ") + esc(next) + '</div>' : "") + '</a>';
}
function pathCard(x){
  var t = x.th, v = pctOf(x), chips = [];
  if(needsChase(t)) chips.push('<span class="chip warn">waiting on ' + esc(cleanWho(t)) + ' · ' + clockDays(t) + ' d</span>');
  else if(t.who && t.since) chips.push('<span class="chip">with ' + esc(cleanWho(t)) + '</span>');
  var b = bucketOf(t);
  if(b === "overdue") chips.push('<span class="chip">date passed</span>');
  else if(b === "today") chips.push('<span class="chip good">today</span>');
  else if(b === "week") chips.push('<span class="chip">' + esc(fmtS(doDate(t))) + '</span>');
  if(isPinned(t)) chips.push('<span class="chip">pinned</span>');
  return '<a class="card path" href="#t/' + esc(t.id) + '" style="--h:var(' + cssVar(t.c, "--neutral") + ')">' +
    '<div class="row"><span class="name any">' + esc(t.n) + '</span><span class="hw">' + esc(domName(t.dom)) + '</span></div>' +
    '<div class="stage any">' + esc(learnWordX(x) || (isUnset(t) ? "Stage not set" : stageName(t))) + ' → ' + esc(finalOf(t)) + '</div>' +
    (v != null ? '<div class="bar"><i style="width:' + v + '%"></i></div>' : "") +
    (chips.length ? '<div class="dates">' + chips.join(" ") + '</div>' : "") +
    (t.next ? '<div class="next any">Next: ' + esc(t.next) + '</div>' : "") + '</a>';
}

/* Rows shared by Today and Projects: windows open and at work, and the papers waiting on journals. */
/* "Running now" is a window that is busy right now. An idle window (it can sit for hours) keeps its last-heard time
   on its own tile and under Working today; it is never called working. */
function runningNow(live){
  var run = live.filter(function(x){ var w = x.p && x.p.window ? x.p.window.state : null; return w === "working"; });
  return run.sort(function(a, b){ return String(b.p.window.last_seen || "").localeCompare(String(a.p.window.last_seen || "")); });
}
/* Working today: windows busy now, then idle ones last heard on today's date (shown as Idle with the time). */
function workedToday(live){
  var td = localDay();
  var run = live.filter(function(x){
    var w = x.p && x.p.window ? x.p.window : null; if(!w) return false;
    return w.state === "working" || (w.state === "idle" && w.last_seen && String(w.last_seen).slice(0, 10) === td);
  });
  return run.sort(function(a, b){
    var wa = a.p.window.state === "working" ? 0 : 1, wb = b.p.window.state === "working" ? 0 : 1;
    return wa - wb || String(b.p.window.last_seen || "").localeCompare(String(a.p.window.last_seen || ""));
  });
}
function journalWaits(live){ return live.filter(function(x){ var s = stageOf(x); return s && WAITING[s.key] && (x.p.type === "paper" || !!s.journal); }); }
function wjRow(x){
  var s = stageOf(x), priv = isPrivate(x);
  var bits = [s.label, !priv && s.journal, !priv && s.ms, s.date && !priv ? fmtS(s.date) : "", !priv && s.due ? "due " + fmtS(s.due) : ""].filter(Boolean);
  return '<a class="li wjrow" href="#p/' + esc(x.id) + '"><b class="any">' + esc(x.name) + '</b><span class="dsub any">' + bits.map(esc).join(" · ") + '</span>' + (standOf(x).word === "Needs you" ? '<span class="chip warn">Needs you</span>' : "") + '</a>';
}
/* A registry-only project's stage line, "Submitted · 19 Dec", and its row in the journals box. */
function dormStage(d){ var s = d.stage; return s && s.label ? [s.label, s.date ? fmtS(s.date) : ""].filter(Boolean).join(" \u00b7 ") : ""; }
function dormWaitRow(d){
  var s = d.stage, bits = [dormStage(d), s.journal].filter(Boolean);
  return '<div class="li wjrow"><b class="any">' + esc(d.name) + '</b><span class="dsub any">' + bits.map(esc).join(" \u00b7 ") + '</span></div>';
}
/* What a project is on: its stage when the PC gives one, else the session's next step. */
function shortStatus(x){ var s = stageOf(x); return s ? s.label : (x.t && x.t.next) || (x.p && x.p.next) || ""; }
var WK2 = {journal:"Journal", "co-author":"Co-author", budget:"Budget", project:"Another project", other:"Other"};
/* Everything waiting on someone else: journals first, then other waits from each plan, then board threads. */
function waitingOthers(M){
  var live = M.projects.filter(function(x){ return !isClosed(x); }), td = localDay();
  var jw = journalWaits(live).sort(function(a, b){ return String(stageOf(a).date || "~").localeCompare(String(stageOf(b).date || "~")); });
  var others = [];
  live.forEach(function(x){
    /* Only a paper waits on a journal (his rule, 2 Dec): a journal wait elsewhere is a misread of the pack. */
    var w = x.path ? null : recOf(x).waits_on, inJ = jw.indexOf(x) >= 0;
    if(!Array.isArray(w)) return;
    w.forEach(function(k){ if(k.kind !== "author" && !(k.kind === "journal" && (inJ || !x.p || x.p.type !== "paper"))) others.push({x:x, k:k, d:k.since ? dd(td, k.since) : -1}); });
  });
  others.sort(function(a, b){ return b.d - a.d; });
  var th = board.threads.filter(function(t){ return needsChase(t) && LS.map["t-" + t.id] !== "hide"; }).sort(function(a, b){ return clockDays(b) - clockDays(a); });
  return {jw:jw, others:others, th:th, n:jw.length + others.length + th.length};
}

/* ---------- Today ---------- */
function areaC(k){ var a = LIFE_AREAS.filter(function(z){ return z.k === k; })[0]; return a ? a.c : "var(--neutral)"; }
/* One line of time for the day: prayers, routines, events and work blocks. What is behind him folds away. */
function dayLine(cur, t){
  var now = new Date(), rows = (board.week[now.getDay()] || []).map(function(b, i){
    var who = planned(localDay(), i), th = who ? T(who) : null, on = cur && cur.i === i, past = b[5] <= t && b[5] > b[4];
    return {at:b[4], past:past, h:'<div class="dl' + (past ? " past" : "") + (on ? " live" : "") + '" style="--a:var(' + cssVar(b[3], "--neutral") + ')"><span class="tm">' + (/\d/.test(b[0]) ? hm(b[4]) : "") + '</span><span class="rail"></span><button class="bd" data-blk="' + now.getDay() + ":" + i + '"><b class="any">' + esc(b[1]) + '</b>' +
      '<small class="any' + (b[6] && !th ? " empty" : "") + '">' + (b[5] > b[4] ? "until " + hm(b[5]) + " · " : "") + esc(th ? th.n : b[6] ? "tap to put a project on it" : b[2] || "") + '</small></button></div>'};
  }).concat(lifeToday().map(function(x){
    var live = !x.done && x.from != null && x.from <= t && t < (x.to != null ? x.to : x.from + 20), past = x.from != null && !live && (x.to != null ? x.to : x.from + 20) <= t;
    return {at:x.from == null ? 1441 : x.from, past:(past || (x.done && !vToday.keep[x.it.id])) && !(x.to > t && x.to - x.from <= 300), h:'<div class="dl' + (lpBackHtml(x.it) ? " has-back" : "") + (x.done ? " done" : past ? " past" : "") + (live ? " live" : "") + '" style="--a:' + areaC(x.it.area) + '"><span class="tm">' + (x.from == null ? "" : hm(x.from)) + '</span><span class="rail"></span><a class="bd any" dir="auto" href="' + sHash(x.it.area, x.it.group || x.it.n, x.it.id) + '"><b>' + esc(x.it.n) + '</b>' + (x.to != null ? '<small>' + (x.night ? esc(x.night) + ' · ' : '') + 'until ' + hm(x.end) + '</small>' : x.from == null ? '<small>any time today</small>' : "") + '</a>' + lpOpenHtml(x.it, "lp-sm") +
      '<button class="dtick" data-lifetick="' + esc(x.it.id) + '" data-lifeday="' + esc(x.day) + '" aria-pressed="' + x.done + '" aria-label="' + esc(x.it.n) + ' done">' + (x.done ? "✓" : "") + '</button>' + lpBackHtml(x.it) + '</div>'};
  })).sort(function(p, q){ return p.at - q.at; });
  var old = rows.filter(function(r){ return r.past; }), ahead = rows.filter(function(r){ return !r.past; }), join = function(l){ return '<div class="day">' + l.map(function(r){ return r.h; }).join("") + '</div>'; };
  if(!rows.length) return '<p class="empty">Nothing on today.</p>';
  return (ahead.length ? join(ahead) : '<p class="empty">Everything for today is behind you.</p>') + (old.length ? '<details class="early"' + (vToday.early ? " open" : "") + '><summary>Earlier today · ' + old.length + '</summary>' + join(old) + '</details>' : "");
}
vToday.keep = {};                              // ticked on this visit: they stay in their place until he comes back
document.addEventListener("toggle", function(e){ if(e.target.classList && e.target.classList.contains("early")) vToday.early = e.target.open; }, true);
function vToday(M){
  var now = new Date(), cur = curBlock(), nx = nextBlock(), t = nowMin(), html = "";
  var dayName = now.toLocaleDateString("en-GB", {weekday:"long", day:"numeric", month:"long"});
  if(cur){
    var on = planned(localDay(), cur.i), th = on ? T(on) : null;
    html += '<div class="now" style="--a:var(' + cssVar(cur.b[3], "--accent") + ')"><div class="k">' + esc(dayName) + ' · now</div><div class="t any">' + esc(cur.b[1]) + '</div>' +
      '<div class="s">' + dur(cur.b[5] - t) + ' left' + (th ? ' · on it: ' + esc(th.n) : cur.b[6] ? ' · no project on this block' : (cur.b[2] ? " · " + esc(cur.b[2]) : "")) +
      (nx ? ' · then ' + hm(nx[4]) + ' ' + esc(nx[1]) : "") + '</div></div>';
  } else {
    var L = lifeToday(), lv = L.filter(function(x){ return !x.done && x.from != null && x.to != null && x.from <= t && t < x.to && x.to - x.from <= 300; })[0];
    var ln = L.filter(function(x){ return !x.done && x.from != null && x.from > t; })[0], nl = ln && (!nx || ln.from <= nx[4]) ? hm(ln.from) + " " + ln.it.n : nx ? hm(nx[4]) + " " + nx[1] : "";
    html += '<div class="now"' + (lv ? ' style="--a:' + areaC(lv.it.area) + '"' : "") + '><div class="k">' + esc(dayName) + (lv ? " · now" : "") + '</div><div class="t any">' + (lv ? esc(lv.it.n) : "Free time") + '</div><div class="s">' +
      (lv ? dur(lv.to - t) + " left" + (nl ? " · then " + esc(nl) : "") : nl ? "Next: " + esc(nl) : "Nothing else today") + '</div></div>';
  }
  var rb = PORT && PORT.richard;
  if(rb && rb.lines && rb.lines.length && Date.now() - new Date(rb.at).getTime() < 5 * 3600000){   /* an old brief is noise */
    html += '<div class="rich"><div class="k">Richard · ' + esc(rb.kind === "morning" ? "morning brief" : "evening wrap") + ', ' + esc(ago(rb.at)) + '</div>' +
      rb.lines.slice(0, 3).map(function(l){ return '<p class="any">' + esc(l) + '</p>'; }).join("") + '</div>';
  }
  var top = M.D.filter(function(d){ return !d.later; }), n = top.length;
  var left = '<div class="box needs"><h3>For you · ' + n + (n > 3 ? '<a href="#you">all ›</a>' : "") + '</h3>' +
    (n ? top.slice(0, 3).map(function(d){ return drow(d, true); }).join("") : '<p class="empty">Nothing waits on you.</p>') + '</div>';
  left += '<div class="box" style="margin-top:10px"><h3>Your day<a href="#week">week ›</a></h3>' + dayLine(cur, t) + '</div>';
  var run = workedToday(M.projects.filter(function(x){ return !isClosed(x); }));
  left += '<div class="box" style="margin-top:10px"><h3>Working today · ' + run.length + '</h3>' + (run.length ? run.map(function(x){
    var w = x.p.window, st = shortStatus(x);
    return '<a class="li" href="#p/' + esc(x.id) + '" style="text-decoration:none;color:inherit;align-items:flex-start">' +
      '<span class="light ' + (w.state === "working" ? "working" : "idle") + '" style="margin-top:3px"><i></i></span><span class="any" style="flex:1;min-width:0"><b>' + esc(x.name) + '</b><br>' +
      '<span class="dsub">' + (w.state === "working" ? "Working" : "Idle") + (w.last_seen ? ' · ' + esc(agoLocal(w.last_seen)) : "") + (st ? ' · ' + esc(st) : "") + '</span></span></a>'; }).join("") :
    '<p class="empty">No session has worked today.</p>') + '</div>';
  /* Every project with an open window, whatever it is doing: what it is on and when it last spoke. */
  var open = M.projects.filter(function(x){ return !x.path && x.t && x.t.state && x.t.state !== "off"; });
  left += '<div class="box" style="margin-top:10px"><h3>Open now · ' + open.length + '<a href="#projects">all projects ›</a></h3>' +
    (open.length ? open.map(function(x){
      var v = pctOf(x);
      return '<a class="li" href="#p/' + esc(x.id) + '" style="text-decoration:none;color:inherit;align-items:flex-start">' +
        '<span class="light ' + x.light + '" style="margin-top:3px"><i></i></span><span class="any" style="flex:1;min-width:0"><b>' + esc(x.name) + '</b>' +
        (v != null ? ' <span class="dsub">' + v + '%</span>' : "") + '<br><span class="dsub">' + esc(LIGHT[x.light] || "") +
        (x.t.next ? ' · ' + esc(x.t.next) : "") + (x.t.heard ? ' · ' + esc(ago(x.t.heard)) : "") + '</span></span></a>'; }).join("") :
      '<p class="empty">No project window is open on the PC.</p>') + '</div>';
  var right = "";
  var late = M.projects.filter(function(x){ return x.late && !isClosed(x) && !standOf(x).rest; });
  var soon = M.projects.filter(function(x){ var d = recOf(x).dates || {}; return d.due && dd(d.due, localDay()) >= 0 && dd(d.due, localDay()) <= 7 && !isClosed(x); });
  if(late.length || soon.length){
    right += '<div class="box"><h3>Dates to watch</h3>' + late.map(function(x){
      return '<a class="li" href="#p/' + esc(x.id) + '" style="text-decoration:none;color:inherit"><span class="chip bad">' + x.late + ' d late</span><span class="any">' + esc(x.name) + '</span></a>'; }).join("") +
      soon.filter(function(x){ return late.indexOf(x) < 0; }).map(function(x){
      return '<a class="li" href="#p/' + esc(x.id) + '" style="text-decoration:none;color:inherit"><span class="chip">due ' + esc(fmtS(recOf(x).dates.due)) + '</span><span class="any">' + esc(x.name) + '</span></a>'; }).join("") + '</div>';
  }
  var W = waitingOthers(M), more = W.th.length - 4;
  right += '<div class="box" style="margin-top:10px"><h3>Waiting · ' + W.n + '</h3>' + (W.n ? W.jw.map(wjRow).join("") + W.others.map(function(o){
    var priv = isPrivate(o.x), since = o.k.since && !priv ? "since " + fmtS(o.k.since) : "";
    return '<a class="li wjrow" href="#p/' + esc(o.x.id) + '"><b class="any">' + esc(o.x.name) + '</b><span class="dsub any">' + esc([WK2[o.k.kind] || "Other", since].filter(Boolean).join(" · ")) + '</span></a>'; }).join("") +
    W.th.slice(0, 4).map(function(th3){
    return '<a class="li" href="#t/' + esc(th3.id) + '" style="text-decoration:none;color:inherit"><span class="chip warn">' + clockDays(th3) + ' d</span><span class="any">' + esc(cleanWho(th3)) + ': ' + esc(th3.short || th3.n) + '</span></a>'; }).join("") +
    (more > 0 ? '<p class="note">and ' + more + ' more</p>' : "") : '<p class="empty">Nothing waits on others.</p>') + '</div>';
  html += '<div class="tgrid"><div>' + left + '</div><div>' + right + '</div></div>';
  $("main").innerHTML = html;
}

/* ---------- Projects ---------- */
function vProjects(M){
  var live = M.projects.filter(function(x){ return !isClosed(x); }), done = M.projects.filter(isClosed);
  var n = countFor(M.D), late = live.filter(function(x){ return x.late; }).length, work = live.filter(function(x){ return x.light === "working"; }).length;
  function rank(x){
    return x.dec.some(function(d){ return d.kind !== "reminder"; }) ? 0 : standOf(x).word === "Stopped" ? 1 : x.light === "working" ? 2 :
           x.p && x.p.health === "amber" ? 3 : x.p && x.p.health === "green" ? 4 : !x.path ? 5 : needsChase(x.th) ? 6 : 7;
  }
  live.sort(function(a, b){ return rank(a) - rank(b) || a.name.localeCompare(b.name); });
  var doms = (board.domains || []).map(function(d){ return [d.id, d.n, live.filter(function(x){ return (x.th && x.th.dom === d.id); }).length]; }).filter(function(d){ return d[2]; });
  var waitN = live.filter(function(x){ return x.th && needsChase(x.th); }).length;
  var chips = [["active", "Active"], ["waiting", "Waiting on others " + waitN]].concat(doms.map(function(d){ return [d[0], d[1] + " " + d[2]]; })).concat([["all", "All " + live.length]]);
  if(!chips.some(function(c){ return c[0] === pFilter; })) pFilter = "active";
  var shown = live.filter(function(x){
    if(cFilter === "dec") return x.dec.some(function(d){ return d.kind !== "reminder"; });
    if(cFilter === "late") return x.late;
    if(cFilter === "work") return x.light === "working";
    if(pFilter === "all") return true;
    if(pFilter === "active") return !x.path || activePath(x.th);
    if(pFilter === "waiting") return x.th && needsChase(x.th);
    return x.th && x.th.dom === pFilter;
  });
  var goals = (board.goals || []).map(function(g){
    var s = goalSlots(g);
    return '<div class="goal" style="border-left:3px solid var(' + cssVar(g.c, "--accent") + ')"><b class="any">' + esc(g.n) + '</b><span class="gn">' + esc(s.filled) + ' <small>of ' + esc(s.target) + '</small></span>' +
      (s.pace ? '<div class="dsub any">' + esc(s.pace) + '</div>' : "") + '</div>';
  }).join("");
  var dormAll = (PORT && PORT.dormant) || [];
  var dormWait = dormAll.filter(function(d){ return d.stage && WAITING[d.stage.key]; });   // registry-only papers out with a journal
  var dorm = cFilter ? dormAll : dormAll.filter(function(d){ return dormWait.indexOf(d) < 0; });   // the journals box is hidden under a filter, so keep them in the fold
  var running = runningNow(live), wj = journalWaits(live);
  var runStrip = running.length ? '<div class="strip"><h3>Running now</h3><div class="srow">' + running.map(function(x){
    var w = x.p.window, ls = w.last_seen;
    return '<a class="srun" href="#p/' + esc(x.id) + '"><span class="light ' + (w.state === "working" ? "working" : "idle") + '" title="' + (w.state === "working" ? "Working" : "Idle") + '"><i></i></span>' +
      '<b class="any">' + esc(x.name) + '</b>' + (ls ? '<span class="dsub">' + esc(agoLocal(ls)) + '</span>' : "") + '</a>'; }).join("") + '</div></div>' : "";
  var waitBox = (wj.length || dormWait.length) && !cFilter ? '<div class="box wj"><h3>Waiting on journals · ' + (wj.length + dormWait.length) + '</h3>' + wj.map(wjRow).join("") + dormWait.map(dormWaitRow).join("") + '</div>' : "";
  /* a row that also needs him stays in the grid, so a decision is never hidden behind the journals list */
  if(!cFilter) shown = shown.filter(function(x){ var s = stageOf(x); return !(s && WAITING[s.key]) || standOf(x).word === "Needs you"; });
  $("main").innerHTML = runStrip + waitBox + (goals ? '<div class="goals">' + goals + '</div>' : "") +
    '<div class="counts">' +
      '<button class="count dec' + (cFilter === "dec" ? " on" : "") + '" data-f="dec"><b>' + n + '</b><span>for you</span></button>' +
      '<button class="count late' + (cFilter === "late" ? " on" : "") + '" data-f="late"><b>' + late + '</b><span>late</span></button>' +
      '<button class="count work' + (cFilter === "work" ? " on" : "") + '" data-f="work"><b>' + work + '</b><span>working now</span></button></div>' +
    '<div class="seg pv" role="group" aria-label="View">' + [["cards", "Cards"], ["tl", "Timeline"]].map(function(o){ return '<button class="btn" data-pv="' + o[0] + '" aria-pressed="' + (pView === o[0]) + '">' + o[1] + '</button>'; }).join("") + '</div>' +
    (cFilter ? "" : '<div class="chips">' + chips.map(function(c){ return '<button class="fchip' + (pFilter === c[0] ? " on" : "") + '" data-pf="' + esc(c[0]) + '">' + esc(c[1]) + '</button>'; }).join("") + '</div>') +
    (!shown.length ? '<p class="empty">Nothing in this view.</p>' : pView === "tl" ? pmTimeline(shown) : '<div class="grid">' + shown.map(plCard).join("") + '</div>') +
    (done.length ? '<div class="fold" data-fold role="button" tabindex="0"><b>Closed (' + done.length + ')</b><div class="fold-body"><div class="grid">' + done.map(plCard).join("") + '</div></div></div>' : "") +
    (dorm.length ? '<div class="fold" data-fold role="button" tabindex="0"><b>Dormant (' + dorm.length + ')</b> · no project plan yet<div class="fold-body">' +
      dorm.map(function(d){ return '<div class="mini any"><span>' + esc(d.name) + '</span><em>' + esc(dormStage(d) || d.status) + '</em></div>'; }).join("") + '</div></div>' : "") +
    (M.hidden.length ? '<div class="fold" data-fold role="button" tabindex="0"><b>Hidden (' + M.hidden.length + ')</b><div class="fold-body">' + M.hidden.map(function(x){
      return '<div class="mini any"><span>' + esc(x.name) + '</span><button class="btn" data-lifeshow="' + esc(x.id) + '">Show again</button></div>'; }).join("") + '</div></div>' : "");
}

function schedule(x){
  var r = recOf(x), d = r.dates || {}, ph = r.phases || [];
  var start = d.started || localDay(), due = d.due, p50 = fcDate(x, "p50"), p85 = fcDate(x, "p85"), td = localDay();
  var pts = [start, td, due, p50, p85].filter(Boolean).sort(), lo = pts[0], hi = pts[pts.length - 1];
  var span = Math.max(1, dd(hi, lo) + 2), W = Math.max(280, Math.min(1240, ($("main").clientWidth || 360) - 30));
  function X(s){ return 10 + (W - 20) * (dd(s, lo) + 1) / span; }
  var s = '<svg viewBox="0 0 ' + W + ' 96" width="' + W + '" height="96" role="img" aria-label="Schedule">';
  s += '<line x1="10" y1="30" x2="' + (W - 10) + '" y2="30" stroke="var(--line)" stroke-width="2"/>';
  if(p50 && p85) s += '<rect x="' + X(p50) + '" y="22" width="' + Math.max(3, X(p85) - X(p50)) + '" height="16" rx="4" fill="' + (x.late ? "color-mix(in srgb,var(--bad) 25%,transparent)" : "color-mix(in srgb,var(--good) 25%,transparent)") + '"/>';
  s += '<line x1="' + X(td) + '" y1="12" x2="' + X(td) + '" y2="46" stroke="var(--accent)" stroke-width="2"/><text x="' + X(td) + '" y="9" fill="var(--accent)" font-size="11" text-anchor="middle">today</text>';
  if(due) s += '<path d="M' + X(due) + ' 18 l0 24 M' + X(due) + ' 18 l9 4 l-9 4" stroke="var(--ink)" stroke-width="2" fill="var(--ink)"/>';
  s += '<text x="10" y="58" fill="var(--dim)" font-size="11">' + esc(fmtS(lo)) + '</text>';
  if(due) s += '<text x="' + X(due) + '" y="58" fill="var(--ink)" font-size="11" text-anchor="middle">due ' + esc(fmtS(due)) + '</text>';
  if(p85) s += '<text x="' + Math.min(W - 10, X(p85)) + '" y="' + (due ? 16 : 58) + '" fill="var(--dim)" font-size="11" text-anchor="end">likely</text>';
  var tot = ph.reduce(function(a, p){ return a + Math.max(1, p.total); }, 0) || 1, x0 = 10;
  ph.forEach(function(p){
    var w = (W - 20) * Math.max(1, p.total) / tot;
    var col = p.status === "passed" ? "var(--good)" : p.status === "active" ? "var(--accent)" : "var(--line)";
    s += '<rect x="' + (x0 + 1) + '" y="70" width="' + Math.max(2, w - 2) + '" height="10" rx="3" fill="' + col + '"/>';
    if(p.gate) s += '<rect x="' + (x0 + w - 6) + '" y="69" width="9" height="9" transform="rotate(45 ' + (x0 + w - 1.5) + ' 73.5)" fill="' + (p.gate_passed ? "var(--good)" : "var(--bg)") + '" stroke="var(--ink)" stroke-width="1.2"/>';
    x0 += w;
  });
  s += '</svg>';
  var act = ph.filter(function(p){ return p.status === "active"; })[0], leg = [];
  if(act) leg.push("Now: " + esc(act.title) + " (" + esc(act.done) + " of " + esc(act.total) + ")");
  if(p50) leg.push("Likely " + esc(fmtS(p50)) + (p85 && p85 !== p50 ? " to " + esc(fmtS(p85)) : ""));
  if(x.late) leg.push('<span class="chip bad">' + x.late + ' d past due at 85%</span>');
  else if(due && p85) leg.push('<span class="chip good">meets the due date</span>');
  if(due && !d.due_confirmed) leg.push('<span class="chip warn">due date not confirmed by you</span>');
  return '<div class="box sched wide"><h3>Schedule</h3>' + s + '<div class="legend">' + leg.join("<span>·</span>") + '</div>' +
    '<div class="legend"><span>◆ gate (filled = passed)</span><span style="color:var(--good)">■ done</span><span style="color:var(--accent)">■ current</span><span>■ planned</span></div></div>';
}
function spark(tr){
  if(!tr || tr.length < 2) return "";
  var W = 300, Hh = 46, mx = Math.max(100, Math.max.apply(null, tr));
  var pts = tr.map(function(v, i){ return (i * W / (tr.length - 1)).toFixed(1) + "," + (Hh - 4 - (Hh - 8) * v / mx).toFixed(1); }).join(" ");
  return '<svg class="spark" viewBox="0 0 ' + W + ' ' + Hh + '" preserveAspectRatio="none"><polyline points="' + pts + '" fill="none" stroke="var(--accent)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>' +
    '<div class="dsub">Last 14 days' + (tr[tr.length - 1] === tr[tr.length - 4] ? ' · flat for 3 days' : "") + '</div>';
}

/* the Planner side of a project: its stage path, who it waits on, its day and its to-dos */
function pathBoxes(t, noStage){
  var out = [], ix = stageIx(t), unset = isUnset(t);
  if(!noStage) out.push('<div class="box"><h3>Stage</h3><div class="steps">' + (t.st || []).map(function(s, i){
    return '<button data-stage="' + esc(t.id) + ':' + i + '" class="' + (!unset && i === ix ? "cur" : !unset && i < ix ? "done" : "") + '">' + esc(s) + '</button>'; }).join("") + '</div>' +
    '<p class="note">' + (unset ? "Stage not set: tap the one it is at." : "Tap a stage when it moves.") + '</p></div>');
  if(t.who && t.since){
    out.push('<div class="box"><h3>Waiting on ' + esc(cleanWho(t)) + '</h3><p>' + clockDays(t) + ' days since ' + esc(fmtS(lastChase(t) || t.since)) +
      (needsChase(t) ? ' <span class="chip warn">time to chase</span>' : "") + '</p><div class="btns" style="margin-top:8px">' +
      '<button class="btn" data-copy="' + esc(t.id) + '">Copy a chase note</button><button class="btn" data-chased="' + esc(t.id) + '">Chased today</button></div></div>');
  }
  var dt = doDate(t);
  out.push('<div class="box"><h3>Its day</h3><p>' + (dt ? esc(fmtS(dt)) + (bucketOf(t) === "overdue" ? ' <span class="chip">passed</span>' : "") : "No day set") + '</p><div class="btns" style="margin-top:8px">' +
    [["0","Today"],["1","Tomorrow"],["7","Next week"],["x","No day"]].map(function(o){ return '<button class="btn" data-date="' + esc(t.id) + ':' + o[0] + '">' + o[1] + '</button>'; }).join("") + '</div></div>');
  var tds = openTodos(t.id);
  out.push('<div class="box"><h3>To-dos · ' + tds.length + '</h3>' + tds.map(function(td){
    return '<div class="li"><span class="any">' + esc(td.text) + (td.due ? ' <span class="dsub">' + esc(fmtS(td.due)) + '</span>' : "") + '</span><button class="btn" style="margin-left:auto" data-todo="' + esc(td.id) + '">Done</button></div>'; }).join("") +
    '<div class="row" style="margin-top:8px"><input id="tdText" placeholder="Add a to-do for this" dir="auto"><button class="btn pri" data-addtodo="' + esc(t.id) + '">Add</button></div></div>');
  if(t.why || t.next){
    out.push('<div class="box"><h3>Notes</h3>' + (t.next ? '<p class="any"><b>Next:</b> ' + esc(t.next) + '</p>' : "") + (t.why ? '<p class="any dsub" style="margin-top:4px">' + esc(t.why) + '</p>' : "") + '</div>');
  }
  return out;
}

function stageBlocks(x, r){
  var w = x.p && x.p.window, s = stageOf(x), b = [];
  if(w && (w.last_seen !== undefined || s)){
    b.push('<div class="box"><h3>' + (w.state === "working" ? "Running now" : "Window") + '</h3>' + (w.state === "working" || w.state === "idle" ?
      '<p><span class="light ' + w.state + '"><i></i>' + (w.state === "working" ? "Working" : "Idle") + '</span>' + (w.last_seen ? ' <span class="dsub">last seen ' + esc(agoLocal(w.last_seen)) + '</span>' : "") + '</p>' :
      '<p class="dsub">No window open</p>') + '</div>');
  }
  if(Array.isArray(r.done_recent)) b.push('<div class="box"><h3>Done recently</h3>' + (r.done_recent.length ? r.done_recent.map(function(d){
    return '<div class="li"><span class="dsub" style="white-space:nowrap">' + esc(fmtS(d.date)) + '</span><span class="any">' + esc(d.title) + '</span></div>'; }).join("") : '<p class="dsub">Nothing passed in the last 7 days</p>') + '</div>');
  if(r.next_step && r.next_step.title){
    var n = r.next_step;
    b.push('<div class="box"><h3>Next</h3><div class="li"><span class="any">' + esc(n.title) + '</span><span class="who' + (n.owner === "author" ? " you" : "") + '" style="margin-left:auto">' + esc(OWNER[n.owner] || "") + '</span></div>' +
      (n.date ? '<div class="dsub">' + esc(fmtS(n.date)) + '</div>' : "") + '</div>');
  }
  if(Array.isArray(r.waits_on)) b.push('<div class="box"><h3>Waits on</h3>' + (r.waits_on.length ? r.waits_on.map(function(k){
    var dts = [k.since ? "since " + fmtS(k.since) : "", k.until ? "until " + fmtS(k.until) : ""].filter(Boolean).join(" · ");
    return '<div class="li"><span class="any">' + esc(WKIND[k.kind] || "Someone") + '</span><span class="dsub" style="margin-left:auto">' + esc(dts) + '</span></div>'; }).join("") : '<p class="dsub">Nothing</p>') + '</div>');
  return b.join("");
}
function vProject(M, id){
  var x = M.projects.filter(function(z){ return z.id === id; })[0];
  if(!x){ $("main").innerHTML = '<a class="back" href="#projects">‹ Projects</a><p class="empty">This project is not in the latest data.</p>'; return; }
  var r = recOf(x), v = pctOf(x), out = [], now = x.dec.filter(function(z){ return !z.later || z.stale; });
  var win = '<span class="light ' + x.light + '"><i></i>' + LIGHT[x.light] + (x.t && x.t.heard ? " · heard " + ago(x.t.heard) : "") + '</span>';
  if(x.p && x.p.claude) win += '<a class="go" href="' + esc(x.p.claude) + '" target="_blank" rel="noopener">Open in Claude</a>';
  if(x.light === "off") win += '<span>Ask Richard when you want work done here.</span>';
  if(isClosed(x)){
    var c = r.closed || {};
    out.push('<div class="box wide"><h3>' + (r.status === "parked" ? "Parked" : "Closed") + (c.date ? " " + esc(fmtS(c.date)) : "") + '</h3>' +
      (c.outcome ? '<p class="any">' + esc(c.outcome) + '</p>' : "") + '<p class="dsub" style="margin-top:6px">' + (c.left ? c.left + " step" + (c.left > 1 ? "s" : "") + " left" : "Nothing left") + '</p>' +
      (c.left_titles || []).map(function(t){ return '<div class="li any">' + esc(t) + '</div>'; }).join("") +
      (c.restart ? '<p class="note any">Restart when: ' + esc(c.restart) + '</p>' : "") + '</div>');
  } else if(now.length){
    out.push('<div class="box needs wide"><h3>Needs you · ' + now.length + '</h3>' + now.map(function(d){ return drow(d, false); }).join("") + '</div>');
  }
  /* One picture of the project on every page: the same word, percentage and next step as its card and as Today.
     What the written plan says (schedule, steps, risks, past decisions) is kept below, folded, because a plan is
     often behind the session. */
  var blocks = stageBlocks(x, r);
  var plan = [], fromPlan = x.dec.filter(function(z){ return z.later && !z.stale; });
  if(!isClosed(x)) out.push('<div class="box wide"><h3>Now</h3><div class="prog"><span class="big">' + (v != null ? v + "%" : "–") + '</span><span class="sub">' +
      esc(standOf(x).word) + (phaseOf(x) ? " · " + esc(phaseOf(x)) : "") + '<br>' + esc(LIGHT[x.light] || "") + (x.t && x.t.heard ? " · last report " + esc(ago(x.t.heard)) : "") + '</span></div>' +
      (!(blocks && r.next_step && r.next_step.title) && ((x.t && x.t.next) || (x.p && x.p.next)) ? '<p class="any" style="margin-top:8px"><b>Next:</b> ' + esc((x.t && x.t.next) || x.p.next) + '</p>' : "") + '</div>');
  if(blocks) out.push(blocks);
  if(r.phases && r.phases.length) plan.push(schedule(x));
  if(v != null) plan.push('<div class="box"><h3>Progress in the plan</h3><div class="prog"><span class="big">' + (x.p && x.p.progress != null ? Math.round(x.p.progress) : v) + '%</span><span class="sub">' +
      (r.total ? esc(r.passed) + " of " + esc(r.total) + " steps done<br>" : "") + esc((x.p && x.p.phase) || "") + '</span></div>' + spark(r.trend) + '</div>');
  var nx = r.next3 || (x.t && x.t.next ? [{title:x.t.next, owner:"assistant"}] : []);
  if(nx.length && !isClosed(x)) plan.push('<div class="box"><h3>Next</h3>' + nx.map(function(n, i){
      return '<div class="li"><b>' + (i + 1) + '</b><span class="any">' + esc(n.title) + '</span><span class="who' + (n.owner === "author" ? " you" : "") + '" style="margin-left:auto">' +
        (n.owner === "author" ? "you" : "team") + '</span></div>'; }).join("") + '</div>');
  if(r.top_risks && r.top_risks.length){
    plan.push('<div class="box"><h3>Risks · ' + esc(r.risk_count || r.top_risks.length) + ' open</h3>' + r.top_risks.map(function(k){
      var c2 = k.score >= 15 ? "hi" : k.score >= 9 ? "md" : "lo";
      return '<div class="li"><span class="score ' + c2 + '">' + esc(k.score) + '</span><span class="any">' + esc(k.title) + '</span></div>'; }).join("") +
      (r.risk_count > r.top_risks.length ? '<div class="dsub">+' + (r.risk_count - r.top_risks.length) + ' more in the plan</div>' : "") + '</div>');
  } else if(r.risk_count) plan.push('<div class="box"><h3>Risks</h3><p>' + esc(r.risk_count) + ' open (detail kept on the PC)</p></div>');
  if(r.decisions && r.decisions.length) plan.push('<div class="box"><h3>Recent decisions</h3>' + r.decisions.map(function(k){
      return '<div class="li"><span class="dsub" style="white-space:nowrap">' + esc(fmtS(k.date)) + '</span><span class="any">' + esc(k.call) + (k.answer ? ' <b>' + esc(k.answer) + '</b>' : "") + '</span></div>'; }).join("") + '</div>');
  if(x.p && x.p.why && x.p.why.length && !isClosed(x)) plan.push('<div class="box"><h3>Why this health</h3>' + x.p.why.map(function(w){ return '<div class="li any">' + esc(w.replace(/^EXCEPTION:\s*/, "")) + '</div>'; }).join("") + '</div>');
  if(r.doc_status || r.doc_plan) plan.push('<div class="box"><h3>Documents</h3><div class="btns">' + (r.doc_status ? '<button class="btn" data-doc="status">Status report</button>' : "") +
      (r.doc_plan ? '<button class="btn" data-doc="plan">Plan</button>' : "") + '</div></div>');
  if(fromPlan.length) plan.unshift('<div class="box wide"><h3>Steps the plan gives you · ' + fromPlan.length + '</h3>' + fromPlan.map(function(d){ return drow(d, false); }).join("") + '</div>');
  if(plan.length) out.push('<div class="fold wide" data-fold role="button" tabindex="0" style="grid-column:1/-1"><b>Project plan</b>' +
      (r.updated ? ' · written ' + esc(fmtS(String(r.updated).slice(0, 10))) : "") + (fromSession(x) && x.p && x.p.progress != null && Math.abs(x.p.progress - x.t.pct) > 10 ? ' · behind the session' : "") +
      '<div class="fold-body"><div class="pgrid">' + plan.join("") + '</div></div></div>');
  var pnx = x.th ? learnNodeX(x) : null;
  if(pnx) out.push('<div class="box wide s-card lp-page">' + lpTotal(pnx) + learnHtml(pnx) + '</div>');
  if(x.th){ out.push('<div class="box wide" style="background:transparent;border:0;padding:6px 0 0"><h3>In the Planner: ' + esc(x.th.n) + '</h3></div>'); out = out.concat(pathBoxes(x.th, !!(pnx && pnx.path && pnx.path.n))); }
  if(!x.p && !x.th) out.push('<div class="box wide"><p class="dsub">No project plan on the PC for this one yet: only what its window reports. Ask Richard to set one up if it should be managed.</p></div>');
  $("main").innerHTML = '<a class="back" href="#projects">‹ Projects</a>' +
    '<div class="phead" style="--h:var(' + hcol(x) + ')"><h1 class="any">' + esc(x.name) + '</h1><span class="pill">' + esc(learnWordX(x) || standOf(x).word) + '</span></div>' +
    '<div class="pwin">' + win + '</div><div class="pgrid">' + out.join("") + '</div>';
  $("main").dataset.pid = id;
}

function vPath(M, tid){
  var t = T(tid);
  if(!t){ $("main").innerHTML = '<a class="back" href="#projects">‹ Projects</a><p class="empty">Not on the board any more.</p>'; return; }
  var x = M.byThread(tid);
  if(x && !x.path){ location.replace("#p/" + x.id); return; }
  var dec = M.D.filter(function(d){ return d.ref === t || (d.via === "todo" && d.ref.thread === t.id) || (d.via === "q" && d.ref.thread === t.id); });
  var out = [];
  if(dec.length) out.push('<div class="box needs wide"><h3>Needs you · ' + dec.length + '</h3>' + dec.map(function(d){ return drow(d, false); }).join("") + '</div>');
  var pn = learnNodeX(x || {id:"t-" + t.id, name:t.n, th:t});
  if(pn) out.push('<div class="box wide s-card lp-page">' + lpTotal(pn) + learnHtml(pn) + '</div>');
  out = out.concat(pathBoxes(t, !!(pn && pn.path && pn.path.n)));
  $("main").innerHTML = '<a class="back" href="#projects">‹ Projects</a>' +
    '<div class="phead" style="--h:var(' + cssVar(t.c, "--neutral") + ')"><h1 class="any">' + esc(t.n) + '</h1><span class="pill">' + esc(learnWordX(x || {id:"t-" + t.id, name:t.n, th:t}) || domName(t.dom)) + '</span>' +
    '<button class="btn" data-pin="' + esc(t.id) + '">' + (isPinned(t) ? "Unpin" : "Pin") + '</button></div>' +
    '<div class="pwin"><span class="light path"><i></i>Planner path, no project plan on the PC</span></div><div class="pgrid">' + out.join("") + '</div>';
}

/* ---------- Week ---------- */
function weekLife(ds){
  var day = new Date(ds + "T12:00:00"), pt = timesOn(day);
  return Object.keys(LS.items).map(function(k){ return LS.items[k]; }).filter(function(it){ var f = specMin(it.start, pt), e = specMin(it.end, pt); return dueOn(it, day) && (it.kind === "event" || (f != null && e != null && (e < f ? e + 1440 : e) - f <= 300)); })
    .map(function(it){
      var f = specMin(it.start, pt), e = specMin(it.end, pt);
      return {at:f || 0, h:'<a class="wb life' + (it.kind === "event" ? " event" : "") + '" style="--a:' + areaC(it.area) + '" href="' + sHash(it.area, it.group || it.n, it.id) + '"><div class="tm">' + (f != null ? hm(f) + (e != null ? "–" + hm(e) : "") : "All day") + '</div><div class="bn any" dir="auto">' + esc(it.n) + '</div></a>'}; });
}
function vWeek(){
  var tdy = new Date().getDay(), html = '<div class="days">';
  FULL.forEach(function(n, d){ html += '<button data-wday="' + d + '" class="' + (d === weekDay ? "on " : "") + (d === tdy ? "today" : "") + '">' + n.slice(0, 3) + '<b>' + esc(fmtS(thisWeekDate(d)).split(" ")[0]) + '</b></button>'; });
  html += '</div><div class="week">';
  for(var d = 0; d < 7; d++){
    var ds = thisWeekDate(d), blocks = board.week[d] || [];
    html += '<div class="wd' + (d === weekDay ? " show" : "") + (d === tdy ? " today" : "") + '"><h4>' + esc(FULL[d]) + ' ' + esc(fmtS(ds)) + '</h4>' + blocks.map(function(b, i){
      var who = planned(ds, i), th = who ? T(who) : null;
      return {at:b[4], h:'<button class="wb' + (b[8] && b[8].once ? " once" : "") + '" style="--a:var(' + cssVar(b[3], "--neutral") + ')" data-blk="' + d + ':' + i + '"><div class="tm">' + esc(b[0]) + '</div>' +
        '<div class="bn any">' + esc(b[1]) + '</div><div class="bp any' + (b[6] && !th ? " empty" : "") + '">' + esc(th ? th.n : b[6] ? "Empty" : (b[2] || "")) + '</div></button>'};
    }).concat(weekLife(ds)).sort(function(p, q){ return p.at - q.at; }).map(function(r){ return r.h; }).join("") + '<button class="wadd" data-addblk="' + d + '">+ Add</button></div>';
  }
  html += '</div>';
  var dr = drifting();
  html += '<div class="box" style="margin-top:12px"><h3>Weekly review</h3><p>' + (dr.length ? dr.length + ' path' + (dr.length > 1 ? "s have" : " has") + ' no day, no one holding them and no movement.' : "Nothing is drifting.") + '</p>' +
    (dr.length ? '<div class="btns" style="margin-top:8px"><button class="btn pri" data-review="1">Decide them now</button></div>' : "") + '</div>';
  $("main").innerHTML = html;
}

/* ---------- For you ---------- */
function vYou(M){
  var html = "";
  function group(k, list){
    return list.length ? '<h2>' + KIND[k] + ' · ' + list.length + '</h2><div class="box' + (k === "go" ? " needs" : "") + '">' + list.map(function(d){ return drow(d, true); }).join("") + '</div>' : "";
  }
  ["go", "question", "task", "todo"].forEach(function(k){
    html += group(k, M.D.filter(function(d){ return d.kind === k && !d.later; }));
  });
  if(!html) html = '<p class="empty">Nothing waits on you. The projects are moving on their own.</p>';
  var sentList = Object.keys(SENT).map(function(k){ return SENT[k]; }).sort(function(a, b){ return a.at < b.at ? 1 : -1; });
  if(sentList.length) html += '<h2>Sent · ' + sentList.length + '</h2><div class="box">' + sentList.map(function(s){
    return '<button class="drow" data-s="' + esc(s.d.q) + '"><span class="mark k-' + s.d.kind + '">✓</span><span style="min-width:0"><span class="dlab any">' +
      esc(bareList(s.d.text) ? dQuestion(s.d) : dLabel(s.d.text, s.d.detail && s.d.detail.label)) + '</span><br><span class="dsub any">' + esc(s.d.project) + ' · Sent: ' + esc(s.a) + ' · ' + esc(stamp(s.at)) + '</span><br>' + pmRcptHtml(s.d.q, true) + '</span><span class="dright">›</span></button>'; }).join("") + '</div>';
  var later = M.D.filter(function(d){ return d.later; });
  if(later.length){
    html += '<div class="fold" data-fold role="button" tabindex="0"><b>Not for today (' + later.length + ')</b><div class="fold-body">' +
      ["question", "task", "reminder", "date"].map(function(k){ return group(k, later.filter(function(d){ return k === "date" ? (d.kind === "date" || d.stale) : (d.kind === k && !d.stale); })); }).join("") + '</div></div>';
  }
  $("main").innerHTML = html;
}

/* ---------- More ---------- */
function vMore(){
  $("main").innerHTML = '<div class="pgrid">' +
    '<div class="box"><h3>Connection</h3><div class="f"><label>Private repository (owner/name)</label><input id="mRepo" value="' + esc(REPO()) + '" autocomplete="off"></div>' +
    '<div class="f"><label>Access token' + (token ? " (one is saved on this device)" : "") + '</label><input id="mTok" type="password" placeholder="' + (token ? "Leave empty to keep it" : "Paste the token") + '" autocomplete="off"></div>' +
    '<button class="btn pri" data-save="1">Save</button><p class="note">The token stays on this device only.</p></div>' +
    '<div class="box"><h3>Look</h3><div class="seg" role="group" aria-label="Look">' + [["auto","Follow device"],["light","Bright"],["mid","Parchment"],["dark","Dark"]].map(function(o){ return '<button class="btn" data-look="' + o[0] + '" aria-pressed="' + (window.plTheme.get() === o[0]) + '">' + o[1] + '</button>'; }).join("") + '</div></div>' +
    '<div class="box"><h3>The sky</h3><div class="seg" role="group" aria-label="The sky">' + [["", "Today\'s"], ["1", "New, on trial"]].map(function(o){ return '<button class="btn" data-newsky="' + o[0] + '" aria-pressed="' + (window.SKY_NEW === (o[0] === "1")) + '">' + o[1] + '</button>'; }).join("") + '</div><p class="note">The new sky has planets and lies behind every page. This device only; you can go back at any time.</p></div>' +
    '<div class="box"><h3>Other views</h3><a class="btn" style="display:inline-block;text-decoration:none" href="#balance">Balance, the hanging mobile</a></div>' +
    '<div class="box"><h3>Notifications</h3><div id="pushWrap"></div></div>' +
    '<div class="box"><h3>Sending</h3><p>' + (queue.length ? queue.length + " change" + (queue.length > 1 ? "s" : "") + " waiting to send." : "Everything is sent.") + '</p>' +
    '<div class="btns" style="margin-top:8px"><button class="btn" data-flush="1">Send now</button><button class="btn" data-repair="1">Repair this app</button></div></div></div>';
  try{ pushPanel($("pushWrap"), "btn", "note"); }catch(e){ $("pushWrap").textContent = "Not available in this browser."; }
}

/* ---------- writes ---------- */
function answerLine(q, a, extra){
  var o = {q:q, a:a, at:new Date().toISOString(), via:"app"};
  if(extra) Object.keys(extra).forEach(function(k){ o[k] = extra[k]; });
  enqueue({kind:"answer", line:JSON.stringify(o)});
  ANS[q] = Date.now(); put("brief.answered", ANS);
}
function setDateP(t, iso, why){
  if(iso) dates[t.id] = iso; else delete dates[t.id];
  var o = {thread:t.id, "do":iso || null, at:new Date().toISOString()}; if(why) o.why = why;
  enqueue({kind:"date", line:JSON.stringify(o)});
}
function dropP(t){
  dropped[t.id] = true; delete dates[t.id];
  enqueue({kind:"date", line:JSON.stringify({thread:t.id, "do":null, drop:true, at:new Date().toISOString()})});
}
function setStageP(t, ix){
  if(statuses[t.id] && statuses[t.id].stage === ix) return;
  var lab = (t.st || [])[ix] || "";
  statuses[t.id] = {thread:t.id, stage:ix, label:lab, at:new Date().toISOString()};
  enqueue({kind:"status", line:JSON.stringify(statuses[t.id])},
    {kind:"issue", title:"Update: " + t.n, body:"Stage set to **" + lab + "**.\n\n---\nThread: `" + t.id + "` — " + t.n + "\nSent from the Planner app, " + new Date().toISOString() + "."});
  UI.afterWrite("Stage saved.");
}
function assignP(ds, ix, tid){
  plan[ds + "#" + blockId(ds, ix)] = tid;
  enqueue({kind:"plan", line:JSON.stringify({date:ds, block:ix, key:blockId(ds, ix), thread:tid, at:new Date().toISOString()})}); UI.afterWrite(tid ? "Put on the block." : "Block cleared.");
}
function addThreadP(o){
  var dm = domOf(o.dom);
  var t = {id:slug(o.n) + "-" + Date.now().toString(36).slice(-4), n:o.n.trim(), dom:o.dom || "", c:(dm && dm.c) || "--neutral", st:stagesFor(o.dom), at:0,
           tag:"New", next:(o.next || "").trim(), goal:"", added:new Date().toISOString(), via:"app"};
  if(o.who){ t.who = o.who.trim(); t.since = localDay(); }
  added.push(t); put("planner.added", added); board.threads.push(t);
  enqueue({kind:"added", line:JSON.stringify(t)},
    {kind:"issue", title:"New thread: " + t.n, body:"Added from the app" + (dm ? " under " + dm.n : "") + "." + (t.next ? "\n\nNext: " + t.next : "") +
    (t.who ? "\n\nWith " + t.who + " from today." : "") + "\n\nFile it: project file, goal, and board.json.\n\n---\nThread: `" + t.id + "` — " + t.n + "\nSent from the Planner app, " + t.added + "."});
  UI.afterWrite("Added.");
  return t;
}
function noteRichard(text){
  text = String(text || "").trim(); if(!text) return false;
  enqueue({kind:"issue", title:"Richard: " + text.split("\n")[0].slice(0, 70), body:text + "\n\n---\nSent from the Planner app, " + new Date().toISOString() + "."});
  UI.afterWrite("Sent to Richard. He reads it at his next round.");
  return true;
}
/* His own words on a decision card go into the same stream as a button: one line in answers.jsonl with the card's id, the
   project and the text, so the round that reads answers.jsonl picks it up and passes it to the project. */
function snapOf(d){
  var s = {q:d.q, via:d.via, kind:d.kind, pid:d.pid, project:d.project, text:d.text, options:d.options, rec:d.rec, detail:d.detail};
  if(d.via === "q") s.ref = d.ref;
  return s;
}
function sendOwn(d, text, more){
  text = String(text || "").trim(); if(!text) return false;
  var extra = {project:d.project || "", pid:d.pid || null, custom:true};
  if(more) Object.keys(more).forEach(function(k){ extra[k] = more[k]; });
  SENT[d.q] = {a:text, at:new Date().toISOString(), d:snapOf(d)}; put("planner.sent", SENT);
  if(d.via === "q") answerQ(d.ref, text, extra);          // files the answer and opens the Answer issue, as a button does
  else { answerLine(d.q, text, extra); UI.afterWrite("Sent."); }
  return true;
}
function doAct(d, a){
  if((d.kind === "question" || d.kind === "go") && isAskOpt(a)){ askForQuestion(d); decisionSheet(d); return; }
  if(d.kind === "question" || d.kind === "go"){ SENT[d.q] = {a:a, at:new Date().toISOString(), d:snapOf(d)}; put("planner.sent", SENT); }
  if(d.via === "brief") answerLine(d.q, a);
  else if(d.via === "q") answerQ(d.ref, a);
  else if(d.via === "todo"){ doneTodo(d.ref.id); closeSheet(); return; }
  else if(d.via === "date"){
    if(a === "Drop") dropP(d.ref);
    else setDateP(d.ref, a === "Next week" ? dayOffset(7) : a === "In 4 weeks" ? dayOffset(28) : null, "clean-up");
  }
  closeSheet();
  UI.afterWrite(a === "Done" ? "Marked done. The PC records it within a minute." : "Sent: " + a + ".");
}

/* ---------- sheets ---------- */
function openSheet(html){ $("sheet").innerHTML = '<button class="sh-x" data-close aria-label="Close">×</button>' + html; $("sheet").classList.add("on"); $("veil").classList.add("on"); $("sheet").scrollTop = 0; }
function closeSheet(){
  $("sheet").classList.remove("on"); $("veil").classList.remove("on");
  if(reviewLog.length){ reviewFinish(); }
}
function stamp(s){ var x = new Date(s); return isNaN(x) ? String(s) : x.toLocaleDateString("en-GB", {weekday:"short", day:"numeric", month:"short"}) + " " + x.toLocaleTimeString("en-GB", {hour:"2-digit", minute:"2-digit"}); }
/* A bare option list ("A | B | C") is no question: the row says what kind of decision it is instead. */
function bareList(t){
  var s = String(t || "").trim();
  if(!s) return true;
  var parts = s.split(/\s*[|\/]\s*/);
  return parts.length > 1 && parts.every(function(x){ return x.length <= 3; });
}
function dQuestion(d){ return bareList(d.text) ? "Decision needed" + (d.project ? " · " + d.project : "") : String(d.text).replace(/\s+/g, " ").trim(); }
/* d.rec may be the whole option or its bare label ("A", "1"); a label matches an option that starts with it and then : . or ) */
function isRec(o, rec){
  if(rec == null || rec === "") return false;
  o = String(o); rec = String(rec).trim();
  if(o === rec) return true;
  return o.indexOf(rec) === 0 && /^[:.)]/.test(o.slice(rec.length)) && rec.length <= 3;
}
/* ---------- what a decision card says and offers ---------- */
function isYN(o){ var v = String(o).trim().toLowerCase(); return v === "approve" || v === "reject"; }
var ASK_Q = "Ask for the question";      // what is sent to ask the project for the whole card; it is not an answer
function isAskOpt(o){ return String(o).trim().toLowerCase() === ASK_Q.toLowerCase(); }
function realOpts(l){ return (l || []).filter(function(o){ return !isYN(o) && !isAskOpt(o); }); }
function stripSign(t){ return String(t == null ? "" : t).replace(/^\s*sign-?off\s*:\s*/i, ""); }
/* "B: text", "2) text" and "C. text": the label of an option, and the text after it. */
function optLabel(o){ var m = /^\s*([A-Za-z]|\d{1,2})\s*[:.)]\s*/.exec(String(o)); return m ? {l:m[1].toUpperCase(), rest:String(o).slice(m[0].length)} : null; }
var PLACEHOLDER_Q = /^(critical decision|sign-?off( needed| required| request)?|decision( needed| required)?|go decision|approval( needed| required)?)\W*$/i;
function qMissing(t){ var s = stripSign(t).replace(/\s+/g, " ").trim(); return !s || bareList(s) || PLACEHOLDER_Q.test(s); }
/* A question that stands on its own, so that Approve and Reject answer it: a stage gate, a plan approval. */
function qClear(t){ var s = stripSign(t).replace(/\s+/g, " ").trim(); return !qMissing(t) && (/\?/.test(s) || s.split(" ").length >= 2) && s.length >= 8; }
/* Letters that do not start at A (or 1) or skip one: an option fell out on the way. Returns "" or the words for it. */
function optGap(opts){
  var ls = realOpts(opts).map(optLabel).filter(Boolean).map(function(o){ return o.l; });
  if(!ls.length) return "";
  var num = /^\d/.test(ls[0]), at = function(i){ return num ? String(i + 1) : String.fromCharCode(65 + i); };
  for(var i = 0; i < ls.length; i++) if(ls[i] !== at(i)) return i === 0 ? "the list starts at " + ls[0] : "the list skips " + at(i);
  return "";
}
function decState(d){
  var go = d.kind === "go", opts = (Array.isArray(d.options) ? d.options : []).map(String), real = realOpts(opts), why = [], partialOnly = false;
  if(go){
    var gap = optGap(opts);
    if(qMissing(d.text)) why.push("the question");
    if(!real.length && !qClear(d.text)) why.push("the options");
    if(gap) why.push("an option (" + gap + ")");
    if(d.partial === true && !why.length){ why.push("part of the card"); partialOnly = true; }
  }
  var ri = -1;
  if(!why.length && d.rec != null && d.rec !== "") for(var i = 0; i < opts.length; i++) if(isRec(opts[i], d.rec)){ ri = i; break; }
  return {go:go, complete:!why.length, missing:why, opts:opts, real:real, ri:ri, partialOnly:partialOnly};
}
/* The one line under the question that says where the project stands, from the portfolio row only. A private row gives its
   name, phase, progress and window, and nothing else. */
function ctxPrivate(d){
  var x = plModel().projects.filter(function(z){ return z.id === d.pid; })[0];
  if(!x || !x.p) return true;      // a card whose project is not known shows no evidence
  return isPrivate(x) || gamePrivateX(x);
}
function decCtx(d){
  if(!d.pid) return "";
  var x = plModel().projects.filter(function(z){ return z.id === d.pid; })[0]; if(!x) return "";
  var p = x.p, priv = !!p && (isPrivate(x) || gamePrivateX(x)), r = recOf(x), bits = [], v = pctOf(x);
  var add = function(k, t){ if(t) bits.push('<span><small>' + k + '</small> ' + esc(t) + '</span>'); };
  bits.push('<span class="dpn any">' + esc(x.name) + '</span>');
  if(p && p.stage && p.stage.label && !priv) add("Stage", p.stage.label);
  if(p && p.phase) add("Phase", p.phase);
  if(v != null) add("Progress", v + "%");
  if(!priv && r.total > 0) add("Steps", (r.passed || 0) + " of " + r.total);
  if(!priv && p && p.health) add("Health", HW[p.health] || "");
  var w = p && p.window ? p.window : x.t ? {state:x.t.state, last_seen:x.t.heard} : null;
  if(w && w.state){ var ws = {working:"working", waiting:"waiting", idle:"idle", silent:"idle", off:"off"}[w.state] || String(w.state); add("Window", ws + (w.last_seen && w.state !== "working" ? " · last seen " + agoLocal(w.last_seen) : "")); }
  if(!priv && x.dec && x.dec.length) add("Decisions waiting", String(x.dec.length));
  return bits.length > 1 ? '<div class="dctx any" aria-label="Where the project stands">' + bits.join("") + '</div>' : "";
}
function decOptsHtml(d, st){
  var out = [], rid = null, lit = st.ri >= 0 && st.complete;
  if(!st.complete){
    out = st.real.map(function(o, i){ return optBtn(o, i, false, null); });
    var ao = st.opts.filter(isAskOpt)[0];
    if(ao && !qAsked(d.q)) out.push('<button class="btn pri askagain" data-a="' + esc(ao) + '">' + esc(ASK_Q) + '</button>');
    if(st.opts.some(function(o){ return o.trim() === "Reject"; })) out.push(optBtn("Reject", -1, false, "None of these"));
  } else {
    var items = st.opts.map(function(o, i){ return {o:o, i:i}; }), rest = [], rj = [];
    var realIx = 0;
    items.forEach(function(it){ it.k = isYN(it.o) ? -1 : realIx++; });
    var hasReal = st.real.length > 0;
    items.forEach(function(it){ if(it.o.trim() === "Reject" && hasReal) rj.push(it); else if(!(lit && it.i === st.ri)) rest.push(it); });
    if(lit){ var h = items[st.ri]; out.push('<div class="recblk">' + optBtn(h.o, h.k, true, null) + (d.detail && d.detail.why ? '<p class="why rwhy any" dir="auto">' + esc(d.detail.why) + '</p>' : "") + '</div>'); }
    rest.forEach(function(it){ out.push(optBtn(it.o, it.k, false, null)); });
    rj.forEach(function(it){ out.push(optBtn(it.o, -1, false, "None of these")); });
  }
  return out.join("");
}
function optBtn(o, k, lit, shown){
  var lb = optLabel(o), badge = lb ? lb.l : k >= 0 ? (k < 26 ? String.fromCharCode(65 + k) : String(k + 1)) : "";
  var txt = shown || (lb && !isYN(o) ? lb.rest : o);
  return '<button data-a="' + esc(o) + '" class="' + (lit ? "rec" : "") + '">' + (badge && !shown ? '<i class="bdg" aria-hidden="true">' + esc(badge) + '</i>' : "") +
    '<span class="otx any" dir="auto">' + esc(txt) + '</span>' + (lit ? '<em class="rtag">Recommended</em>' : "") + '</button>';
}
/* Asking for the question is not an answer: it writes its line and leaves the card undecided, so that the whole card, when it
   arrives under the same id, is not hidden by anything stored here. */
var QASKED = getAs("planner.qasked", {});
/* Asked within the last day. After that he may ask again. */
function qAsked(q){ return !!QASKED[q] && Date.now() - Date.parse(QASKED[q]) < 86400000; }
function askForQuestion(d){
  var at = new Date().toISOString();
  QASKED[d.q] = at; put("planner.qasked", QASKED);
  enqueue({kind:"answer", line:JSON.stringify({q:d.q, a:ASK_Q, at:at, via:"app", project:d.project || "", pid:d.pid || null, ask:true})});
  UI.afterWrite("Asked the project for the question.");
}
function decisionSheet(d){
  var t = d.detail || {}, kv = [];
  function add(k, v){ if(v) kv.push('<dt>' + k + '</dt><dd>' + v + '</dd>'); }
  if(Array.isArray(t.what) && t.what.length) add("Evidence", t.what.map(esc).join("<br>"));
  add("Project", esc(d.project));
  if(t.raised) add("Asked", esc(stamp(t.raised)) + " \u00b7 " + esc(ago(t.raised)));
  if(Array.isArray(t.since) && t.since.length) add("Since then", t.since.filter(function(s){ return s && typeof s === "object"; }).map(function(s){ return '<span class="dsub">' + esc(stamp(s.at)) + '</span> ' + esc(s.text); }).join("<br>") +
      '<br><span class="dsub">The project moved after this was asked. If you already settled it in the session, this card is still the official answer.</span>');
  if(d.kind === "question" || d.kind === "go"){ add("If yes", esc(t.yes)); add("If no", esc(t.no)); }
  add("Undo?", esc(t.undo));
  add("By", t.by ? esc(fmtS(t.by)) + (dd(t.by, localDay()) >= 0 ? " (" + dd(t.by, localDay()) + " d left)" : ' <span class="chip bad">passed</span>') : "");
  var asks = d.kind === "question" || d.kind === "go", st = asks ? decState(d) : null, btn, lead = "", own = "";
  if(st && st.complete && QASKED[d.q]){ delete QASKED[d.q]; put("planner.qasked", QASKED); }
  if(asks && ctxPrivate(d)){ kv = kv.filter(function(r){ return !/^<dt>(Evidence|Since then)</.test(r); }); }
  if(asks){
    btn = decOptsHtml(d, st) + '<button data-close class="later">Later</button>';
    if(!st.complete) lead = '<p class="miss" role="status" data-miss="1">' + (st.partialOnly ? "The project sent only part of this card." : "Not all of this card arrived: " + esc(st.missing.join(", ")) + " missing.") + '</p>' +
      (qAsked(d.q) ? '<p class="asked" role="status" data-asked="1">Asked for the question ' + esc(ago(QASKED[d.q])) + ', waiting for the project.</p>' : st.opts.some(isAskOpt) ? "" : '<button class="btn pri askagain" data-ask="' + esc(d.q) + '">Ask for the question</button>');
    else if(st.opts.length && st.ri < 0) lead = '<p class="norec" data-norec="1">' + (d.rec != null && d.rec !== "" ? "The recommendation could not be matched to an option." : "No recommendation was sent.") + '</p>';
  } else btn = d.options.map(function(o){ return '<button data-a="' + esc(o) + '">' + esc(o) + '</button>'; }).join("") + '<button data-close class="later">Later</button>';
  var sent = SENT[d.q] ? '<div class="sentline" data-sent="' + esc(d.q) + '"><p>Sent: ' + esc(SENT[d.q].a) + ' <span class="dsub">\u00b7 ' + esc(stamp(SENT[d.q].at)) + '</span></p>' + pmRcptHtml(d.q) + '</div>' : "";
  if(asks) own = '<div class="own"><label for="ownText">Other / my own answer</label><textarea id="ownText" rows="3" dir="auto" placeholder="Type your own answer"></textarea>' +
    '<button class="btn pri" data-own="' + esc(d.q) + '">Send</button></div>';
  var note = d.plan ? "Done tells the project's window; it checks the evidence and records the step." :
             d.kind === "go" ? "A critical step: nothing happens until you answer." :
             d.kind === "question" && !t.why ? "The session gave only the question; ask Richard for more if it is not clear." : "";
  var more = kv.join("") || note ? '<details class="more"><summary>Details</summary>' + (kv.length ? '<dl class="kv">' + kv.join("") + '</dl>' : "") + (note ? '<p class="note">' + note + '</p>' : "") + '</details>' : "";
  var litWhy = asks && st.complete && st.ri >= 0 && t.why;      // the why line sits beside the lit option
  openSheet('<div class="sh-k">' + esc(KIND[d.kind].replace(/s$/, "")) + '</div><div class="sh-t any">' + esc(d.kind === "date" ? d.text : asks && qMissing(d.text) && d.kind === "go" ? "Decision needed" + (d.project ? " \u00b7 " + d.project : "") : dQuestion(d)) + '</div>' +
    (asks ? decCtx(d) : "") + (t.why && !litWhy ? '<p class="why dsub any">' + esc(t.why) + '</p>' : "") + lead +
    sent + '<div class="opts" data-q="' + esc(d.q) + '">' + btn + '</div>' + own + more);
}
function pickList(sel){
  var M = plModel(), list = M.projects.filter(function(x){ return x.th && !isClosed(x) && (!x.path || activePath(x.th) || x.th.critical); });
  var rest = board.threads.filter(function(t){ return !dropped[t.id] && !list.some(function(x){ return x.th.id === t.id; }); });
  return list.map(function(x){ return x.th; }).concat(rest).map(function(t){
    return '<button data-pick="' + esc(t.id) + '" class="' + (t.id === sel ? "on" : "") + '" style="--a:var(' + cssVar(t.c, "--neutral") + ')"><i></i><span class="any">' + esc(t.n) + '</span></button>'; }).join("");
}
function blockSheet(d, i){
  var b = (board.week[d] || [])[i]; if(!b) return;
  var ds = thisWeekDate(d), who = planned(ds, i), th = who ? T(who) : null;
  openSheet('<div class="sh-k">' + esc(FULL[d]) + ' ' + esc(fmtS(ds)) + ' · ' + esc(b[0]) + '</div><div class="sh-t any">' + esc(b[1]) + '</div>' +
    (b[2] ? '<p class="dsub any" style="margin:-8px 0 10px">' + esc(b[2]) + '</p>' : "") +
    '<p style="margin-bottom:8px">' + (th ? 'On it: <b>' + esc(th.n) + '</b>' : 'Nothing on this block.') + '</p>' +
    '<div class="btns" style="margin-bottom:12px"><button class="btn" data-edit="' + d + ':' + i + '">Change the time, move or cancel</button>' + (th ? '<button class="btn" data-clear="' + d + ':' + i + '">Clear</button>' : "") + '</div>' +
    '<h3 class="dsub" style="margin-bottom:6px">Put a project on it (one block, one project)</h3><div class="pick" data-assign="' + d + ':' + i + '">' + pickList(who) + '</div>');
}
function editSheet(d, i){
  var blk = i == null ? null : (board.week[d] || [])[i];
  openSheet('<div class="sh-k">Timetable</div><div class="sh-t">' + (blk ? esc(blk[1]) : "Add a block") + '</div><div id="edWrap"></div>');
  blockEditor($("edWrap"), d, blk, {fld:"f", label:"", check:"fx", row:"btns", btn:"btn", on:"on", pri:"pri", warn:"warnb", note:"note"}, function(){ closeSheet(); plDraw(); });
}
function reviewSheet(){
  var dr = drifting();
  openSheet('<div class="sh-k">Weekly review</div><div class="sh-t">' + dr.length + ' drifting</div>' + dr.map(function(t){
    return '<div class="li" style="flex-wrap:wrap"><span class="any" style="flex:1 1 200px">' + esc(t.n) + '<br><span class="dsub">' + esc(isUnset(t) ? "stage not set" : stageName(t)) + '</span></span>' +
      '<span class="btns">' + [["start","Today"],["day","Give it a day"],["delay","In 4 weeks"],["drop","Drop"]].map(function(o){
        return '<button class="btn" data-rv="' + esc(t.id) + ':' + o[0] + '">' + o[1] + '</button>'; }).join("") + '</span></div>'; }).join("") +
    '<p class="note">Each answer is saved at once; the summary goes to the Planner when you close this.</p>');
}
function reviewP(t, what){
  var iso = what === "start" ? dayOffset(0) : what === "day" ? nextWorkDay() : what === "delay" ? dayOffset(28) : null;
  if(what === "drop") dropP(t); else setDateP(t, iso, what);
  reviewLog.push({t:t, what:what, iso:iso}); flushQueue();
}
function addSheet(tab){
  tab = tab || "todo";
  if(tab === "win" && GAME.ok){ gameProofSheet("win"); return; }
  if(tab === "life"){ var la = route().split("/"); lifeSheet((la[0] === "star" || la[0] === "board") && la[1] !== "work" && LIFE_AREAS.some(function(d){ return d.k === la[1]; }) ? la[1] : "own"); return; }
  var doms = (board.domains || []).map(function(d){ return '<option value="' + esc(d.id) + '">' + esc(d.n) + '</option>'; }).join("");
  var ths = board.threads.filter(function(t){ return !dropped[t.id]; }).map(function(t){ return '<option value="' + esc(t.id) + '">' + esc(t.n) + '</option>'; }).join("");
  var body = tab === "todo" ?
      '<div class="f"><label>To-do</label><input id="aText" dir="auto" placeholder="What to do"></div><div class="f"><label>For (optional)</label><select id="aThr"><option value="">Nothing in particular</option>' + ths + '</select></div>' +
      '<div class="f"><label>By (optional)</label><input id="aDue" type="date"></div><button class="btn pri" data-addgo="todo">Add to-do</button>' :
    tab === "project" ?
      '<div class="f"><label>Project name</label><input id="aName" dir="auto"></div><div class="f"><label>Area</label><select id="aDom">' + doms + '</select></div>' +
      '<div class="f"><label>Next step (optional)</label><input id="aNext" dir="auto"></div><div class="f"><label>Waiting on someone? (optional)</label><input id="aWho" dir="auto" placeholder="Name"></div>' +
      '<button class="btn pri" data-addgo="project">Add project</button><p class="note">It goes on the Planner now; Richard sets up a full plan when you ask him.</p>' :
      '<div class="f"><label>Note to Richard</label><textarea id="aNote" rows="4" dir="auto" placeholder="Anything: a task, a question, a change"></textarea></div><button class="btn pri" data-addgo="note">Send</button>' +
      '<p class="note">For anything urgent, talk to him in the Claude app.</p>';
  openSheet('<div class="sh-k">Add</div><div class="tabs">' + [["todo","To-do"],["project","Project"],["life","Life"]].concat(GAME.ok ? [["win","Extra win"]] : [], [["note","Note to Richard"]]).map(function(x){
    return '<button class="btn' + (tab === x[0] ? " on" : "") + '" data-addtab="' + x[0] + '">' + x[1] + '</button>'; }).join("") + '</div>' + body);
}

/* ---------- one click handler ---------- */
document.addEventListener("click", function(ev){
  var t = ev.target, x;
  if(t.closest("[data-close]") || t === $("veil")){ closeSheet(); return; }
  if((x = t.closest("[data-f]"))){ cFilter = cFilter === x.dataset.f ? null : x.dataset.f; plDraw(); return; }
  if((x = t.closest("[data-pf]"))){ pFilter = x.dataset.pf; putRaw("pl.pfilter", pFilter); plDraw(); return; }
  if((x = t.closest("[data-fold]")) && !t.closest(".card") && !t.closest(".fold-body")){ x.classList.toggle("open"); return; }
  if((x = t.closest("[data-gt]"))){ pmBarSheet(x.getAttribute("data-gt")); return; }
  if((x = t.closest("[data-pv]"))){ pView = x.dataset.pv; putRaw("pl.pview", pView); plDraw(); return; }
  if((x = t.closest("[data-pmtf]"))){ pmTF = x.dataset.pmtf; plDraw(); return; }
  if((x = t.closest("[data-pmgv]"))){ pmGV = x.dataset.pmgv; plDraw(); return; }
  if((x = t.closest("[data-pmtd]"))){ var tdx = pmHere(); if(tdx) pmTodoSheet(tdx, x.dataset.pmtd); return; }
  if((x = t.closest("[data-pmtick]"))){ var tk = todos[x.dataset.pmtick]; if(tk){ closeSheet(); if(tk.done) pmEditTodo(tk.id, {done:false}, "Open again."); else doneTodo(tk.id); } return; }
  if((x = t.closest("[data-pmadd]"))){
    var ax = pmHere(), at2 = $("pmText"); if(!ax || !at2 || !at2.value.trim()){ if(at2) at2.focus(); return; }
    var aft = $("pmAfter") && $("pmAfter").value;
    pmAddTodo(ax, {text:at2.value, start:$("pmStart").value || null, due:$("pmDue").value || null, after:aft ? [aft] : []}); return;
  }
  if((x = t.closest("[data-pmsave]"))){
    var sid = x.dataset.pmsave, chk = [].map.call(document.querySelectorAll("#sheet .checks input:checked"), function(c){ return c.value; });
    var st0 = $("peStart").value || null, du0 = $("peDue").value || null;
    if(st0 && du0 && du0 < st0){ plToast("The due day is before the start."); return; }
    closeSheet(); pmEditTodo(sid, {start:st0, due:du0, after:chk}); return;
  }
  if((x = t.closest("[data-pmdrop]"))){ closeSheet(); pmEditTodo(x.dataset.pmdrop, {done:true, dropped:true}, "Removed."); return; }
  if((x = t.closest("[data-pmview]"))){ pmViewFile(x.dataset.pmview); return; }
  if((x = t.closest("[data-pmlink]"))){ var lx = pmHere(); if(lx && !pmAddLink(lx, $("pmLkT").value, $("pmLkU").value)){ sSent.at = 0; plToast("A name and an https link, please."); } return; }
  if((x = t.closest("[data-pmunlink]"))){ pmDropLink(x.dataset.pmunlink); return; }
  if((x = t.closest("[data-pmfresh]"))){ plRefresh(); return; }
  if((x = t.closest("[data-d]"))){ var d = plModel().D.filter(function(z){ return z.q === x.dataset.d; })[0]; if(d) decisionSheet(d); return; }
  if((x = t.closest("[data-s]"))){ var sn = SENT[x.dataset.s]; if(sn) decisionSheet(sn.d); return; }
  if((x = t.closest("[data-own]"))){
    var od = decOf(x.dataset.own), ta = $("ownText");
    if(!od || !ta) return;
    if(!ta.value.trim()){ ta.focus(); return; }
    x.disabled = true; sendOwn(od, ta.value); decisionSheet(od); return;
  }
  if((x = t.closest("[data-ask]"))){ var ad = decOf(x.dataset.ask); if(ad){ x.disabled = true; askForQuestion(ad); decisionSheet(ad); } return; }
  if((x = t.closest(".opts [data-a]"))){ var dd2 = decOf(x.closest(".opts").dataset.q); if(dd2){ x.disabled = true; doAct(dd2, x.dataset.a); } return; }
  if((x = t.closest("[data-doc]"))){
    var px = plModel().projects.filter(function(z){ return z.id === $("main").dataset.pid; })[0], r = px ? recOf(px) : {};
    openSheet('<div class="sh-k">' + esc(px ? px.name : "") + '</div><div class="sh-t">' + (x.dataset.doc === "plan" ? "Plan" : "Status report") + '</div><pre class="doc">' + esc(x.dataset.doc === "plan" ? r.doc_plan : r.doc_status) + '</pre>');
    return;
  }
  if((x = t.closest("[data-blk]"))){ var bi = x.dataset.blk.split(":"); blockSheet(+bi[0], +bi[1]); return; }
  if((x = t.closest("[data-edit]"))){ var ei = x.dataset.edit.split(":"); editSheet(+ei[0], +ei[1]); return; }
  if((x = t.closest("[data-addblk]"))){ editSheet(+x.dataset.addblk, null); return; }
  if((x = t.closest("[data-clear]"))){ var ci = x.dataset.clear.split(":"); assignP(thisWeekDate(+ci[0]), +ci[1], ""); closeSheet(); return; }
  if((x = t.closest("[data-pick]"))){
    var host = x.closest("[data-assign]");
    if(host){ var ai = host.dataset.assign.split(":"); assignP(thisWeekDate(+ai[0]), +ai[1], x.dataset.pick); closeSheet(); }
    return;
  }
  if((x = t.closest("[data-wday]"))){ weekDay = +x.dataset.wday; plDraw(); return; }
  if((x = t.closest("[data-review]"))){ reviewSheet(); return; }
  if((x = t.closest("[data-rv]"))){ var rv = x.dataset.rv.split(":"), th = T(rv[0]); if(th){ reviewP(th, rv[1]); x.closest(".li").remove(); } return; }
  if((x = t.closest("[data-stage]"))){ var si = x.dataset.stage.split(":"), st = T(si[0]); if(st) setStageP(st, +si[1]); return; }
  if((x = t.closest("[data-date]"))){
    var di = x.dataset.date.split(":"), dt = T(di[0]);
    if(dt){ setDateP(dt, di[1] === "x" ? null : dayOffset(+di[1])); UI.afterWrite(di[1] === "x" ? "Day cleared." : "Day set."); }
    return;
  }
  if((x = t.closest("[data-todo]"))){ doneTodo(x.dataset.todo); return; }
  if((x = t.closest("[data-addtodo]"))){ var tdIn = $("tdText"), v = tdIn ? tdIn.value : ""; if(v.trim()) addTodo(x.dataset.addtodo, v, null, "app"); return; }
  if((x = t.closest("[data-pin]"))){ var pt = T(x.dataset.pin); if(pt) togglePin(pt); return; }
  if((x = t.closest("[data-copy]"))){ var ct = T(x.dataset.copy); if(ct) copyText(chaseDraft(ct), function(ok){ plToast(ok ? "Chase note copied." : "Could not copy here."); }); return; }
  if((x = t.closest("[data-chased]"))){ var mt = T(x.dataset.chased); if(mt) markChased(mt); return; }
  if((x = t.closest("[data-addtab]"))){ addSheet(x.dataset.addtab); return; }
  if((x = t.closest("[data-addgo]"))){
    var k = x.dataset.addgo;
    if(k === "todo"){ if(!$("aText").value.trim()) return; addTodo($("aThr").value || null, $("aText").value, $("aDue").value || null, "app"); }
    else if(k === "project"){ if(!$("aName").value.trim()) return; addThreadP({n:$("aName").value, dom:$("aDom").value, next:$("aNext").value, who:$("aWho").value}); }
    else if(!noteRichard($("aNote").value)) return;
    closeSheet(); return;
  }
  if(t.closest("#fab")){ addSheet("todo"); return; }
  if((x = t.closest("[data-save]"))){
    var rp = $("mRepo").value.trim(), tk = $("mTok").value.trim();
    if(rp) putRaw(K.repo, rp);
    if(tk){ token = tk; put(K.tok, tk); }
    plToast("Saved."); plLoad(); return;
  }
  if((x = t.closest("[data-look]"))){ setLook(x.getAttribute("data-look")); return; }
  if((x = t.closest("[data-newsky]"))){ setSky(x.getAttribute("data-newsky")); return; }
  if(t.closest("[data-flush]")){ flushQueue().then(function(){ plToast(queue.length ? "Still waiting: no connection." : "Everything is sent."); plDraw(); }); return; }
  if(t.closest("[data-repair]")){ repairInstall(); return; }
});
document.addEventListener("keydown", function(e){ if(e.key === "Escape") closeSheet(); });
var rsz; window.addEventListener("resize", function(){ clearTimeout(rsz); rsz = setTimeout(function(){ if(/^([pt]\/|star|balance|board\/p\/)/.test(route()) && !busyHands()) plDraw(); }, 200); });
window.addEventListener("hashchange", function(){ vToday.keep = {}; vToday.early = false; $("sheet").classList.remove("on"); $("veil").classList.remove("on"); plDraw(); window.scrollTo(0, 0); });
document.addEventListener("visibilitychange", function(){ if(!document.hidden){ plLoad(); plUpdate(); pushRepair(); } });
$("fresh").onclick = plRefresh;
/* One choice, two places: the control in the top bar and the Look box in More stay in step. */
/* The sky is chosen before the page is built (skypick.js), so a change opens the app again, on the star. */
function setSky(v){ if((v === "1") === window.SKY_NEW) return; putRaw("pl.newsky", v === "1" ? "1" : "0"); putRaw("pl.newsky.try", "0"); putRaw("pl.skylean", "0"); if(getRaw("pl.newsky") !== (v === "1" ? "1" : "0")){ plToast("This browser does not let the app remember it."); return; } history.replaceState(null, "", "#star"); location.reload(); }
function setLook(v){ window.plTheme.set(v); $("theme").value = window.plTheme.get(); if(route() === "more") vMore(); }
$("theme").value = window.plTheme.get();
$("theme").onchange = function(){ setLook(this.value); };
window.addEventListener("online", function(){ flushQueue().then(plDraw); });

mergeAdded(); applyWeekEdits();
plDraw();
plLoad();
/* The app replaces itself when a newer build is published. An installed app is rarely opened afresh: it is
   resumed, and a resumed page keeps the code it was started with for days. So the published build number is
   asked for at start, on every return to the app and every five minutes, and a newer one reloads the page. */
var UPDATE_NOTE = "";
function plUpdate(){
  if(!window.fetch) return;
  fetch("version.json?t=" + Date.now(), {cache:"no-store"}).then(function(r){ return r.ok ? r.json() : null; }).then(function(j){
    if(!j || !j.build) return;
    if(j.build === BUILD){ try{ sessionStorage.removeItem("pl.upd"); }catch(e){} return; }
    if(busyHands()) return;
    var n = 0; try{ n = parseInt(sessionStorage.getItem("pl.upd") || "0", 10) || 0; }catch(e){}
    try{ sessionStorage.setItem("pl.upd", String(n + 1)); }catch(e){}
    if(n === 0){
      var go = function(){ location.reload(); };
      if(navigator.serviceWorker && navigator.serviceWorker.getRegistration)
        navigator.serviceWorker.getRegistration().then(function(r){ return r && r.update(); }).catch(function(){}).then(go);
      else go();
    }
    else if(n === 1) repairInstall();
    else { UPDATE_NOTE = "A newer version is waiting: More, then Repair this app"; plDraw(); }
  }).catch(function(){});
}
/* The minute reload never redraws under his hands: not while a sheet is open or he is typing. */
function busyHands(){
  var a = document.activeElement;
  return !!document.querySelector(".sheet.on") || !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
}
setInterval(function(){ if(!document.hidden && !busyHands()) plLoad(); }, 60000);
plUpdate();
setInterval(function(){ if(!document.hidden) plUpdate(); }, 300000);
if("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function(){});
pushRepair();
