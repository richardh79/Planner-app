"use strict";
/* The learning path, the reading timer, links to other apps, starters and rest. The sums are in life.js (pathBuild and the
   functions beside it); this file keeps what is on the device (the timer, the last link he opened), builds the cards and
   answers the taps. Everything he types is escaped and a link goes into an attribute only after linkClean() has passed it. */

var LP_AWAY_MS = 3 * 3600000, LP_LONG = 4 * 3600000;
var LP_STARTERS = {
  work:   [["A weekly review", {kind:"routine", days:[0], start:"09:00"}], ["A milestone to reach", {kind:"aim", st:["Not started", "Under way", "Done"]}], ["A deadline", {kind:"event"}]],
  know:   [["A book", {kind:"book"}], ["A certification", {kind:"aim", st:["Not started", "Studying", "Exam booked", "Passed"]}], ["A course", {kind:"aim", st:["Not started", "Enrolled", "Half way", "Done"]}]],
  faith:  [["Read each day", {kind:"routine", days:[0, 1, 2, 3, 4, 5, 6]}], ["Give each week", {kind:"routine", days:[5]}], ["A fast", {kind:"routine", days:[1, 4], fast:true}]],
  health: [["A walk", {kind:"routine", days:[0, 1, 2, 3, 4, 5, 6], start:"07:00", end:"07:30"}], ["Sleep before 11 pm", {kind:"routine", days:[0, 1, 2, 3, 4, 5, 6], start:"23:00", end:"07:00"}], ["A check-up", {kind:"event"}]],
  family: [["Call my parents", {kind:"routine", days:[5]}], ["A family meal", {kind:"routine", days:[5]}], ["A visit to plan", {kind:"event"}]],
  comm:   [["Visit a relative", {kind:"routine", days:[5]}], ["Volunteer", {kind:"routine", days:[6]}], ["Call a friend", {kind:"routine", days:[3]}]],
  wealth: [["Save a set amount", {kind:"measure", unit:"", target:null}], ["Emergency fund", {kind:"measure", unit:"", target:null}], ["A home repair", {kind:"aim", st:["Not started", "Quoted", "Booked", "Done"]}]],
  own:    [["A habit of my own", {kind:"routine", days:[0, 1, 2, 3, 4, 5, 6]}], ["A goal of my own", {kind:"aim", st:["Not started", "Under way", "Done"]}], ["A date to remember", {kind:"event"}]]};

/* ---------- what belongs to what ---------- */
/* An item belongs to what it names (of) when that is shown on the star, or is a plain item of its own. A thing that belongs
   to a thing that itself belongs to another, or whose parent is gone, stands alone. */
function learnKids(pids){
  var r = {of:Object.create(null), by:Object.create(null)};
  Object.keys(LS.items).forEach(function(k){
    var it = LS.items[k], p = it.of;
    if(!p || p === it.id) return;
    var par = pids[p] ? true : !!(LS.items[p] && !LS.items[p].of);
    if(!par) return;
    r.of[it.id] = 1; (r.by[p] = r.by[p] || []).push(it);
  });
  return r;
}
function learnKidsOf(id){ return Object.keys(LS.items).map(function(k){ return LS.items[k]; }).filter(function(it){ return it.of === id && it.id !== id; }); }
/* The stage of the thing itself: has it passed, has the exam been booked. */
function learnStage(th, it){
  var names = th ? (th.st || []) : it && it.kind === "aim" ? (it.st || []) : [], ix = th ? (isUnset(th) ? -1 : stageIx(th)) : it ? (it.stage || 0) : -1;
  if(names.length < 2 || ix < 0) return {};
  var b = -1; names.forEach(function(s, i){ if(b < 0 && /^booked|^exam booked/i.test(s)) b = i; });
  return {passed:ix >= names.length - 1, booked:b >= 0 && ix >= b};
}
/* A node of the star gets its path: its share and word replace the ones it had once something is linked. */
function learnNode(n, list, ak){
  var th = n.x && n.x.th, it = n.it, cert = !!(th && th.dom === "certs");
  n.canPath = cert || !!(it && it.kind === "aim") || ak === "know" || list.length > 0;
  n.path = null;
  if(!cert && !list.length) return;
  n.path = pathBuild(list, learnStage(th, it), localDay());
  if(list.length){ n.pct = Math.round(n.path.share * 100); if(n.path.word) n.word = n.path.word; if(n.path.passed) n.gold = true; }
}
/* The same for a project or thread of the Projects page. */
function learnNodeX(x){
  var th = x.th; if(!th) return null;
  var list = learnKidsOf(x.id), cert = th.dom === "certs";
  if(!cert && !list.length) return null;
  var n = {id:x.id, n:x.name, x:x, canPath:true}; learnNode(n, list, "");
  return n;
}
/* The word of a thread as every page says it: empty until something is linked, then the stage word is kept. */
function learnWordX(x){ var n = x && x.th ? learnNodeX(x) : null; return n && n.path && n.path.n ? n.path.word : ""; }

/* ---------- the timer ---------- */
function lpTimer(){ var t = get("pl.timer", null); return t && typeof t === "object" && typeof t.id === "string" && typeof t.at === "number" && LS.items[t.id] ? t : null; }
function lpClock(ms){ var s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), p = function(n){ return (n < 10 ? "0" : "") + n; }; return (h ? h + ":" + p(m) : m) + ":" + p(s % 60); }
function lpPill(){
  var t = lpTimer(), el = $("lpPill");
  if(!t){ if(el) el.remove(); return; }
  if(!el){ el = document.createElement("button"); el.id = "lpPill"; el.className = "lp-pill"; el.setAttribute("data-lpstop", "1"); document.body.appendChild(el); lpPlace(); }
  var title = LS.items[t.id].n;
  if(el.getAttribute("data-t") !== t.id + title){
    el.setAttribute("data-t", t.id + title); el.setAttribute("aria-label", "Reading " + title + ". Tap to stop and save the page.");
    el.innerHTML = '<i aria-hidden="true"></i><span data-timer="1"></span><span class="any" dir="auto">' + esc(title) + '</span>';
  }
}
/* The pill sits on its own line just under the top bar (the app's, or the star's own), left of everything, and never over a button. */
function lpPlace(){
  var el = $("lpPill"); if(!el) return;
  var b = 0; [document.querySelector(".top"), $("sTop")].forEach(function(e){ if(e){ var r = e.getBoundingClientRect(); if(r.height && r.top < 200 && r.bottom > b) b = r.bottom; } });
  el.style.top = Math.round(b + 4) + "px";
}
function lpTick(){
  var t = lpTimer(); lpPill(); lpPlace();
  if(!t) return;
  [].forEach.call(document.querySelectorAll("[data-timer]"), function(e){ e.textContent = lpClock(Date.now() - t.at); });
}
setInterval(lpTick, 1000); document.addEventListener("DOMContentLoaded", lpPill);
function lpStart(id){
  var t = lpTimer(), it = LS.items[id]; if(!it) return;
  if(t && t.id !== id){ plToast("Stop the timer on " + LS.items[t.id].n + " first."); lpStopSheet(); return; }
  if(!t) put("pl.timer", {id:id, at:Date.now()});
  lpTick(); plDraw();
}
function lpPageSheet(id, stop){
  var it = LS.items[id]; if(!it) return;
  var t = stop ? lpTimer() : null, ms = t ? Date.now() - t.at : 0, long = ms > LP_LONG, min = Math.round(ms / 60000), last = bookPage(it);
  var minBox = '<div class="f"><label for="lpMin">Minutes read (optional)</label><input id="lpMin" type="text" inputmode="numeric" autocomplete="off" dir="ltr"></div>';
  openSheet('<div class="sh-k">' + (stop ? "Stop reading" : "Update the page") + '</div><div class="sh-t any" dir="auto">' + esc(it.n) + '</div>' +
    (stop ? (long ? '<p class="note">This timer ran for more than 4 hours, so that time is not counted. How many minutes did you read?</p>' + minBox :
      '<p class="note">' + (min < 1 ? "Under a minute" : esc(dur(min))) + ' of reading.</p>') : minBox) +
    '<div class="f"><label for="lpPg">Page reached' + (it.pages ? ' (of ' + it.pages + ')' : '') + '</label><input id="lpPg" type="text" inputmode="numeric" autocomplete="off" dir="ltr" value="' + last + '"></div>' +
    '<div class="lp-q" role="group" aria-label="Add pages"><button class="btn" data-lpq="5">+5</button><button class="btn" data-lpq="10">+10</button><button class="btn" data-lpq="20">+20</button></div>' +
    '<div class="btns"><button class="btn pri" data-lpsave="' + esc(id) + '" data-stop="' + (stop ? 1 : 0) + '">Save</button>' + (stop ? '<button class="btn warnb" data-lpdiscard="1">Discard the timer</button>' : '') + '</div>');
}
function lpStopSheet(){ var t = lpTimer(); if(t) lpPageSheet(t.id, true); }
function lpSavePage(id, stop){
  var it = LS.items[id], pg = $("lpPg"); if(!it || !pg) return;
  var v = Math.floor(+numIn(pg.value));
  if(!/^\d+$/.test(numIn(pg.value)) || !isFinite(v)){ pg.focus(); return; }
  if(it.pages) v = Math.min(v, it.pages);
  var o = {op:"log", id:id, day:localDay(), v:v}, t = stop ? lpTimer() : null, m = $("lpMin") ? Math.floor(+numIn($("lpMin").value)) : t ? Math.round((Date.now() - t.at) / 60000) : 0;
  if(m >= 1 && m <= 600) o.min = m;
  if(stop) del("pl.timer");
  closeSheet(); lpPill(); lifeWrite(o, "Page saved.");
}

/* ---------- links to other apps ---------- */
function lpHost(u){ try{ return new URL(u).hostname.replace(/^www\./, ""); }catch(e){ return ""; } }
function lpOpenHtml(it, cls, word){
  var u = it && it.url ? linkClean(it.url) : ""; if(!u) return "";
  return '<a class="btn lp-open' + (cls ? " " + cls : "") + '" data-open="' + esc(it.id) + '" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc((word || "Open") + " " + it.n + " in " + lpHost(u)) + '">' + (word || "Open") + '</a>';
}
function lpAway(){ var a = get("pl.away", null); return a && typeof a === "object" && typeof a.id === "string" && typeof a.at === "number" && a.back && Date.now() - a.at <= LP_AWAY_MS ? a : null; }
function lpBackHtml(it){
  var a = lpAway(); if(!a || !it || a.id !== it.id || !it.url) return "";
  var book = it.kind === "book", many = it.kind === "aim" && (it.st || []).length > 2, host = lpHost(it.url);
  return '<div class="lp-back" role="status"><span>Back from ' + esc(host) + '. ' + (book ? "Which page are you on?" : many ? "Move it to the next stage?" : "Mark it done?") + '</span>' +
    '<button class="btn" data-awaydone="' + esc(it.id) + '">' + (book ? "Update the page" : many ? "Next stage" : "Mark done") + '</button></div>';
}
function lpBack(){ var a = get("pl.away", null); if(a && a.id && !a.back && a.at){ a.back = true; put("pl.away", a); if(typeof plDraw === "function") plDraw(); } }
document.addEventListener("visibilitychange", function(){ if(document.visibilityState === "visible") lpBack(); });
window.addEventListener("pageshow", function(){ lpBack(); });
(function(){ var a = get("pl.away", null); if(a && a.id && !a.back){ a.back = true; put("pl.away", a); } })();      // opened again after leaving: he is back
function lpAwayDone(id){
  var it = LS.items[id]; if(!it) return;
  del("pl.away");
  if(it.kind === "book"){ lpPageSheet(id, false); return; }
  if(it.kind === "routine"){ var day = lifeNow(it).iso; if(lifeDone(it, day)){ plDraw(); return; } lifeWrite({op:"done", id:id, day:day}, "Saved."); return; }
  if(it.kind === "event"){ lifeWrite({op:"done", id:id, day:it.date || localDay()}, "Saved."); return; }
  if(it.kind === "aim"){ var n = (it.st || []).length - 1, to = n === 1 ? 1 : Math.min(n, (it.stage || 0) + 1); lifeWrite({op:"set", id:id, stage:to}, "Stage saved."); return; }
  plDraw();
}

/* ---------- the path on a card ---------- */
var lpGem = 0;
function lpGemSvg(share){
  var id = "lpg" + (++lpGem), y = (24 - 24 * Math.max(0, Math.min(1, share || 0))).toFixed(1);
  return '<svg class="lp-gem" viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><defs><clipPath id="' + id + '"><rect x="0" y="' + y + '" width="24" height="24"/></clipPath></defs><path d="M12 2 21 9 12 22 3 9Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 2 21 9 12 22 3 9Z" fill="currentColor" clip-path="url(#' + id + ')"/></svg>';
}
function lpEdit(it){ return '<button class="btn" data-lifeedit="' + esc(it.id) + '" aria-label="Edit ' + esc(it.n) + '">Edit</button>'; }
function lpBar(label, pct){ return '<div class="lp-bar" role="progressbar" aria-label="' + esc(label) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + pct + '%"></i></div>'; }
function lpRowBook(b, tm){
  var it = b.it, run = tm && tm.id === it.id;
  return '<div class="lp-row"><div class="lp-rt"><span class="any" dir="auto">' + esc(it.n) + '</span>' + (it.by ? '<small class="any" dir="auto"> \u00b7 ' + esc(it.by) + '</small>' : "") + '</div>' + lpBar(it.n, b.pct) +
    '<div class="lp-pg">' + (b.pages ? "page " + b.page + " of " + b.pages + " \u00b7 " + b.pct + "%" : "Set the page count") + (b.min ? " \u00b7 " + esc(dur(b.min)) + " read" : "") + '</div>' + lpBackHtml(it) +
    '<div class="lp-act">' + (it.url ? lpOpenHtml(it, "pri", "Open the book") : '<button class="btn" data-lplink="' + esc(it.id) + '">Add its link</button>') +
    (run ? '<span class="lp-run" role="timer"><i aria-hidden="true"></i><span data-timer="1">' + lpClock(Date.now() - tm.at) + '</span></span><button class="btn pri" data-lpstop="1">Stop</button>' : '<button class="btn" data-lpstart="' + esc(it.id) + '">Start reading</button>') +
    '<button class="btn" data-lpupd="' + esc(it.id) + '">Update page</button>' + lpEdit(it) + '</div></div>';
}
function lpRowPractice(p){
  var it = p.it, L = LS.logs[it.id] || [], last = L.length ? L[L.length - 1].v : null, u = it.unit ? " " + esc(it.unit) : "";
  return '<div class="lp-row"><div class="lp-rt"><span class="any" dir="auto">' + esc(it.n) + '</span></div>' + lpBar(it.n, p.pct) +
    '<div class="lp-pg">' + (last == null ? "No score yet" : "Latest " + esc(last) + u) + (it.target != null ? " \u00b7 target " + esc(it.target) + u : " \u00b7 no target set") + '</div>' + lpBackHtml(it) +
    '<div class="lp-act">' + lpOpenHtml(it) + '<button class="btn" data-lpscore="' + esc(it.id) + '">Add a score</button>' + lpEdit(it) + '</div></div>';
}
function lpRowReq(r){
  var it = r.it, last = (it.st || []).length - 1;
  return '<div class="lp-row"><div class="lp-rt"><span class="any" dir="auto">' + esc(it.n) + '</span></div>' + lpBackHtml(it) + '<div class="lp-act">' + lpOpenHtml(it) +
    '<button class="btn' + (r.done ? " on" : "") + '" aria-pressed="' + r.done + '" data-lifestage="' + esc(it.id) + ':' + (r.done ? 0 : last) + '">' + (r.done ? "\u2713 Done, tap to undo" : "Mark done") + '</button>' + lpEdit(it) + '</div></div>';
}
function lpRowExam(it, today){
  var d = it.date ? pathDays(today, it.date) : null;
  return '<div class="lp-row"><div class="lp-rt"><span class="any" dir="auto">' + esc(it.n) + '</span><small> \u00b7 ' + (it.date ? esc(fmtS(it.date)) + (d === 0 ? " \u00b7 today" : d > 0 ? " \u00b7 in " + d + " day" + (d === 1 ? "" : "s") : " \u00b7 passed") : "no date") + '</small></div>' + lpBackHtml(it) +
    '<div class="lp-act">' + lpOpenHtml(it) + lpEdit(it) + '</div></div>';
}
function lpStation(P, key, title, state, pct, done, body){
  var here = P.here === key;
  if(done && !here && body.indexOf("lp-row") >= 0) body = '<details class="lp-fold"><summary>Show</summary>' + body + '</details>';      // what is behind him folds away
  return '<li class="lp-st' + (done ? " done" : "") + (here ? " here" : "") + '"' + (here ? ' aria-current="step"' : '') + '><span class="lp-dot" aria-hidden="true"></span><div class="lp-b"><div class="lp-t"><b>' + title + '</b><span class="lp-w">' + esc(state) + '</span>' +
    (pct != null ? '<span class="lp-p">' + pct + '%</span>' : "") + '</div>' + (here ? '<div class="lp-here">You are here</div>' : "") + body + '</div></li>';
}
function learnHtml(n){
  if(!n.canPath) return "";
  var P = n.path, id = n.id;
  if(!P) return '<div class="lp lp-bare"><button class="btn" data-lpadd="' + esc(id) + '">Add a book or a step</button></div>';
  var tm = lpTimer(), today = localDay(), th = n.x && n.x.th, it = n.it, ex = P.exams;
  var mean = function(l){ return l.length ? Math.round(l.reduce(function(a, v){ return a + v; }, 0) / l.length) : 0; };
  var lastIx = th ? (th.st || []).length - 1 : it && it.kind === "aim" ? (it.st || []).length - 1 : -1;
  var add = function(k, label){ return '<button class="btn lp-new" data-lpnew="' + esc(id) + ':' + k + '">' + label + '</button>'; };
  var books = P.books.length ? (P.pace ? '<p class="lp-pace' + (P.pace.tight ? " tight" : "") + '">' + esc(P.pace.text) + '</p>' : "") + P.books.map(function(b){ return lpRowBook(b, tm); }).join("") + add("book", "Add another book") :
    '<p class="lp-note">Nothing yet. Add the book you are reading for it.</p>' + add("book", "Add a book");
  var prac = P.practice.length ? P.practice.map(lpRowPractice).join("") + add("practice", "Add another") : '<p class="lp-note">Nothing yet. Add a practice test with the score you aim for.</p>' + add("practice", "Add a practice score");
  var reqs = P.reqs.length ? P.reqs.map(lpRowReq).join("") + add("req", "Add another") : '<p class="lp-note">Nothing yet. Add what is asked of you before the exam.</p>' + add("req", "Add a requirement");
  var exam = ex.length ? ex.map(function(e){ return lpRowExam(e, today); }).join("") : (P.examBooked ? '<p class="lp-note">The stage says it is booked. Add the day.</p>' : '<p class="lp-note">Not booked yet.</p>') + add("exam", "Set the exam date");
  var dd0 = P.examDate ? pathDays(today, P.examDate) : null, hot = dd0 != null && dd0 <= 0 ? " pri" : "";
  var passBtn = P.passed || lastIx < 1 ? "" : th ? '<button class="btn' + hot + '" data-stage="' + esc(th.id) + ':' + lastIx + '">Mark as passed</button>' : it ? '<button class="btn' + hot + '" data-lifestage="' + esc(it.id) + ':' + lastIx + '">Mark as passed</button>' : "";
  var passed = '<div class="lp-pass">' + lpGemSvg(P.passed ? 1 : P.share || 0) + '<div>' + (P.passed ? '<b>Passed</b>' : '<span class="lp-note">' + (P.share != null ? Math.round(P.share * 100) + "% of the way" : "Not yet") + '</span>') + '</div>' + passBtn + '</div>';
  var other = P.other.length ? '<div class="lp-other"><h5>Alongside</h5>' + P.other.map(function(o){ return '<div class="lp-row"><div class="lp-rt"><span class="any" dir="auto">' + esc(o.n) + '</span></div>' + lpBackHtml(o) + '<div class="lp-act">' + lpOpenHtml(o) + lpEdit(o) + '</div></div>'; }).join("") + '</div>' : "";
  var exWord = P.passed ? "Done" : dd0 == null ? (P.examBooked ? "Booked" : "Not booked") : dd0 < 0 ? "Did you pass?" : dd0 === 0 ? "Today" : "In " + dd0 + " day" + (dd0 === 1 ? "" : "s");
  var bp = P.P.bookPct, bAll = P.books.length && P.books.every(function(b){ return b.done; });
  var pAll = P.practice.length && P.practice.every(function(p){ return p.done; }), rAll = P.reqs.length && P.reqs.every(function(r){ return r.done; });
  return '<div class="lp" data-lp="' + esc(id) + '"><h4>Your path' + (P.n && P.word ? ' <small>' + esc(P.word) + '</small>' : '') + '</h4><ol class="lp-road" aria-label="Stations of the path">' +
    lpStation(P, "books", "Books", !P.books.length ? "None yet" : bAll ? "Done" : "Reading", P.books.length ? bp : null, bAll || P.passed, books) +
    lpStation(P, "practice", "Practice", !P.practice.length ? "None yet" : pAll ? "At target" : "Practising", P.practice.length ? mean(P.practice.map(function(p){ return p.pct; })) : null, pAll || P.passed, prac) +
    lpStation(P, "reqs", "Requirements", !P.reqs.length ? "None yet" : rAll ? "Done" : P.P.reqLeft + " left", P.reqs.length ? mean(P.reqs.map(function(r){ return r.done ? 100 : 0; })) : null, rAll || P.passed, reqs) +
    lpStation(P, "exam", "Exam", exWord, null, P.passed, exam) +
    lpStation(P, "passed", "Passed", P.passed ? "Passed" : "Not yet", null, P.passed, passed) +
    '</ol>' + other + '<button class="btn lp-addbtn" data-lpadd="' + esc(id) + '">Add a book or a step</button></div>';
}

/* How far the whole thing has come: the one percent, said the same wherever it is said. */
function lpTotal(n){ return n.pct == null ? "" : '<p class="lp-total"><b>' + n.pct + '%</b> of the way' + (n.path && n.path.word ? ' <span>\u00b7 ' + esc(n.path.word) + '</span>' : "") + '</p>'; }
/* The road in the scene: the path's own stations, the one he is at in front with its main action. */
function lpSteps(n){
  var P = n.path, today = localDay(), order = ["books", "practice", "reqs", "exam", "passed"], hi = P.passed ? 5 : order.indexOf(P.here), th = n.x && n.x.th, it = n.it;
  var lastIx = th ? (th.st || []).length - 1 : it && it.kind === "aim" ? (it.st || []).length - 1 : -1, dd0 = P.examDate ? pathDays(today, P.examDate) : null, tm = lpTimer();
  var mean = function(l){ return l.length ? Math.round(l.reduce(function(a, v){ return a + v; }, 0) / l.length) : 0; };
  var subs = {books:P.books.length ? "Reading \u00b7 " + P.P.bookPct + "%" : "None yet", practice:P.practice.length ? mean(P.practice.map(function(p){ return p.pct; })) + "% of the target" : "None yet",
    reqs:P.reqs.length ? (P.P.reqLeft ? P.P.reqLeft + " left" : "Done") : "None yet", exam:P.passed ? "Done" : dd0 == null ? (P.examBooked ? "Booked" : "Not booked") : dd0 < 0 ? "Did you pass?" : dd0 === 0 ? "Today" : "In " + dd0 + " day" + (dd0 === 1 ? "" : "s"), passed:P.passed ? "Passed" : "Not yet"};
  var titles = {books:"Books", practice:"Practice", reqs:"Requirements", exam:"Exam", passed:"Passed"};
  var passAct = lastIx >= 1 ? (th ? 'data-stage="' + esc(th.id) + ":" + lastIx + '"' : it ? 'data-lifestage="' + esc(it.id) + ":" + lastIx + '"' : "") : "";
  return order.map(function(k, i){
    var s = {id:"lp-" + k, t:titles[k], sub:subs[k], who:"you", done:i < hi, now:i === hi, c:n.c};
    if(i !== hi) return s;
    if(k === "books"){
      var b = P.books.filter(function(z){ return !z.done; })[0];
      if(tm && b && tm.id === b.it.id){ s.act = 'data-lpstop="1"'; s.label = "Stop reading"; }
      else if(b && b.it.url){ s.href = b.it.url; s.hid = b.it.id; s.label = "Open the book"; }
      else if(b){ s.act = 'data-lpstart="' + esc(b.it.id) + '"'; s.label = "Start reading"; }
      if(b) s.sub += " \u00b7 " + b.it.n;
    } else if(k === "practice"){ var p = P.practice.filter(function(z){ return !z.done; })[0]; if(p){ s.act = 'data-lpscore="' + esc(p.it.id) + '"'; s.label = "Add a score"; } }
    else if(k === "reqs"){ var r = P.reqs.filter(function(z){ return !z.done; })[0]; if(r){ s.act = 'data-lifestage="' + esc(r.it.id) + ":" + ((r.it.st || []).length - 1) + '"'; s.label = "Mark done"; s.sub += " \u00b7 " + r.it.n; } }
    else if(k === "exam"){
      if(!P.exams.length){ s.act = 'data-lpnew="' + esc(n.id) + ':exam"'; s.label = "Set the exam date"; }
      else if(dd0 != null && dd0 <= 0 && passAct){ s.act = passAct; s.label = "Mark as passed"; }
    }
    return s;
  });
}

/* ---------- adding to a path ---------- */
function lpAreaOf(id){
  if(LS.items[id]) return LS.items[id].area;
  var A = starModel(plModel()), k = "know";
  LIFE_AREAS.forEach(function(a){ if(A[a.k].items.some(function(n){ return n.id === id; })) k = a.k; });
  return k;
}
function lpAddSheet(id){
  openSheet('<div class="sh-k">Add to your path</div><div class="sh-t">What are you adding?</div><div class="lp-kinds">' +
    [["book", "A book to read", "Title, pages and a link"], ["practice", "A practice score", "A test and the score to reach"], ["req", "A requirement", "Something to finish once"], ["exam", "The exam date", "The day you sit it"]].map(function(k){
      return '<button class="btn lp-kind" data-lpnew="' + esc(id) + ':' + k[0] + '"><b>' + k[1] + '</b><small>' + k[2] + '</small></button>'; }).join("") + '</div>');
}
function lpNew(id, kind){
  var pre = {of:id};
  if(kind === "book") pre.kind = "book";
  else if(kind === "practice"){ pre.kind = "measure"; pre.n = "Practice test"; pre.target = 80; pre.unit = "%"; }
  else if(kind === "req"){ pre.kind = "aim"; pre.st = ["To do", "Done"]; }
  else { pre.kind = "event"; pre.n = "Exam"; }
  lifeSheet(lpAreaOf(id), null, pre);
}
function lpScoreSheet(id){
  var it = LS.items[id]; if(!it) return;
  openSheet('<div class="sh-k">Add a score</div><div class="sh-t any" dir="auto">' + esc(it.n) + '</div><div class="f"><label for="lpSc">Score' + (it.unit ? " (" + esc(it.unit) + ")" : "") + '</label><input id="lpSc" type="text" inputmode="decimal" autocomplete="off" dir="ltr"></div>' +
    '<button class="btn pri" data-lpscoresave="' + esc(id) + '">Save</button>');
}

/* ---------- starters and rest ---------- */
function lpStartersHtml(a){
  var l = LP_STARTERS[a.k]; if(!l) return "";
  return '<div class="lp-starters"><p class="note">Nothing here yet. Start with one of these; nothing is saved until you tap Save.</p>' + l.map(function(s, i){ return '<button class="btn" data-lpstarter="' + a.k + ':' + i + '">' + esc(s[0]) + '</button>'; }).join("") + '</div>';
}
function lpRestSheet(id){
  var it = LS.items[id]; if(!it) return;
  openSheet('<div class="sh-k">Rest</div><div class="sh-t any" dir="auto">' + esc(it.n) + '</div><p class="note">While it rests it is not due, not missed and not reminded. It counts again on the day you pick.</p>' +
    '<div class="f"><label for="lpRest">Rest until</label><input id="lpRest" type="date" min="' + dayOffset(1) + '" value="' + dayOffset(7) + '"></div>' +
    '<div class="lp-q" role="group" aria-label="Quick choices"><button class="btn" data-lprestq="7">1 week</button><button class="btn" data-lprestq="14">2 weeks</button><button class="btn" data-lprestq="30">1 month</button></div>' +
    '<div class="btns"><button class="btn pri" data-lprestgo="' + esc(id) + '">Rest</button></div>');
}
function lpRestHtml(it){
  if(it.kind !== "routine") return "";
  var rn = restNow(it, localDay());
  if(rn) return '<p class="lp-rest">Resting until ' + esc(fmtS(rn[1])) + '.</p><div class="btns"><button class="btn" data-lpresume="' + esc(it.id) + '">Resume now</button></div>';
  return '<div class="btns"><button class="btn" data-lprest="' + esc(it.id) + '">Rest until\u2026</button></div>';
}

/* ---------- taps ---------- */
document.addEventListener("click", function(ev){
  var t = ev.target, x;
  if(!t.closest) return;
  if((x = t.closest("[data-open]"))){ put("pl.away", {id:x.getAttribute("data-open"), at:Date.now(), back:false}); return; }      // the link itself opens; this only notes where he went
  if((x = t.closest("[data-lpstart]"))){ lpStart(x.getAttribute("data-lpstart")); return; }
  if(t.closest("[data-lpstop]")){ lpStopSheet(); return; }
  if((x = t.closest("[data-lpupd]"))){ lpPageSheet(x.getAttribute("data-lpupd"), false); return; }
  if((x = t.closest("[data-lpq]"))){
    var pg = $("lpPg"), sv = $("sheet").querySelector("[data-lpsave]"), it0 = sv ? LS.items[sv.getAttribute("data-lpsave")] : null;
    if(pg){ var v = (Math.floor(+numIn(pg.value)) || 0) + (+x.getAttribute("data-lpq")); if(it0 && it0.pages) v = Math.min(v, it0.pages); pg.value = v; }
    return;
  }
  if((x = t.closest("[data-lpsave]"))){ lpSavePage(x.getAttribute("data-lpsave"), x.getAttribute("data-stop") === "1"); return; }
  if(t.closest("[data-lpdiscard]")){ del("pl.timer"); closeSheet(); lpPill(); plDraw(); return; }
  if((x = t.closest("[data-lpadd]"))){ lpAddSheet(x.getAttribute("data-lpadd")); return; }
  if((x = t.closest("[data-lpnew]"))){ var pa = x.getAttribute("data-lpnew"), cut = pa.lastIndexOf(":"); lpNew(pa.slice(0, cut), pa.slice(cut + 1)); return; }
  if((x = t.closest("[data-lpscore]"))){ lpScoreSheet(x.getAttribute("data-lpscore")); return; }
  if((x = t.closest("[data-lpscoresave]"))){ var sv0 = /^-?\d+(\.\d+)?$/.test(numIn($("lpSc").value)) ? parseFloat(numIn($("lpSc").value)) : NaN; if(isNaN(sv0)){ $("lpSc").focus(); return; } var sid = x.getAttribute("data-lpscoresave"); closeSheet(); lifeWrite({op:"log", id:sid, day:localDay(), v:sv0}, "Score saved."); return; }
  if((x = t.closest("[data-lplink]"))){ lifeSheet(null, x.getAttribute("data-lplink")); setTimeout(function(){ if($("lfL")) $("lfL").focus(); }, 0); return; }
  if((x = t.closest("[data-awaydone]"))){ lpAwayDone(x.getAttribute("data-awaydone")); return; }
  if((x = t.closest("[data-lpstarter]"))){
    var sp = x.getAttribute("data-lpstarter").split(":"), s0 = (LP_STARTERS[sp[0]] || [])[+sp[1]];
    if(s0){ var pre = {}; Object.keys(s0[1]).forEach(function(k){ pre[k] = s0[1][k]; }); pre.n = s0[0]; if(pre.kind === "book") pre.n = ""; lifeSheet(sp[0], null, pre); }
    return;
  }
  if((x = t.closest("[data-lprest]"))){ lpRestSheet(x.getAttribute("data-lprest")); return; }
  if((x = t.closest("[data-lprestq]"))){ if($("lpRest")) $("lpRest").value = dayOffset(+x.getAttribute("data-lprestq")); return; }
  if((x = t.closest("[data-lprestgo]"))){
    var rd = $("lpRest").value, rid = x.getAttribute("data-lprestgo");
    if(!/^\d{4}-\d\d-\d\d$/.test(rd) || rd <= localDay()){ $("lpRest").focus(); plToast("Pick a day after today."); return; }
    var ri = LS.items[rid]; if(!ri) return;
    var rl = restAdd(ri, localDay(), rd, !!(LS.done[rid] || {})[localDay()], dayOffset(1));
    if(!rl){ $("lpRest").focus(); plToast("Today is ticked already. Pick a later day."); return; }
    closeSheet(); lifeWrite({op:"set", id:rid, rest:rl}, "Resting."); return;
  }
  if((x = t.closest("[data-lpresume]"))){ var rb = LS.items[x.getAttribute("data-lpresume")]; if(rb) lifeWrite({op:"set", id:rb.id, rest:restEnd(rb, localDay())}, "Back on."); return; }
});
/* What is typed into a number field becomes Latin digits as it is typed, whatever digits the keyboard gives. */
document.addEventListener("input", function(e){ var t = e.target; if(t && /^(lpPg|lpMin|lpSc|lfP)$/.test(t.id)){ var v = numIn(t.value); if(v !== t.value) t.value = v; } });
window.addEventListener("resize", lpPlace);
