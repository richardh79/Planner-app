"use strict";
/* The moves: the steps of one project (or today's own moves) in order, what is done first, the next job with its button. The sky
   draws each step as a star (trail.js gives it a time); the panel lists them here. Nothing here is stored: the steps come from the
   project's plan, his to-dos, his stages and the cards that wait for him.
   A step: {id, t, sub, who:"you"|"helper"|"other", done, sent, now, c, gate, act, label, ask}; act is the button's attribute. */

var FLY = {at:"", steps:[], draft:Object.create(null)}, ASKED = getAs("pl.asked", {});
var FWHO = {you:"You", helper:"The assistant", other:"Someone else"};

function flyAsked(k){ var at = ASKED[k]; return at && Date.now() - new Date(at) < 86400000 ? at : null; }
function flyWho(w){ return w === "author" ? "you" : w === "assistant" ? "helper" : "other"; }
function flyGate(t){ return String(t || "").replace(/( \([^()]*\))+\s*$/, ""); }
/* The plan as the PC writes it: "## phase (word)" and "- [x] step (owner)", with [ ] open and [~] in work. */
function flyPlan(doc){
  var out = [], gate = "";
  String(doc || "").split("\n").forEach(function(l){
    var h = /^## (.+)$/.exec(l), m = /^- \[([ x~])\] (.+?)(?: \(([^()]*)\))?\s*$/.exec(l);
    if(h) gate = flyGate(h[1]);
    else if(m) out.push({t:m[2], who:flyWho(m[3]), done:m[1] === "x", now:m[1] === "~", gate:gate});
  });
  return out;
}
/* The steps of one thing on the star, or null when it has none (a routine, a number, one date). */
function flySteps(n){
  var l = [];
  if(n.path && n.path.n) return lpSteps(n);      // with items linked, the road is the path's own stations
  if(n.it){
    if(n.it.kind !== "aim" || (n.it.st || []).length < 2) return null;
    l = n.it.st.slice(1).map(function(s, i){ return {id:"st" + i, t:s, who:"you", done:i + 1 <= (n.it.stage || 0), act:'data-lifestage="' + esc(n.it.id) + ":" + (i + 1) + '"', label:"Reached"}; });
  } else {
    var x = n.x, r = recOf(x), t = x.th, tasks = (Array.isArray(r.tasks) ? r.tasks : []).filter(Boolean), plan = flyPlan(r.doc_plan), phases = (Array.isArray(r.phases) ? r.phases : []).filter(Boolean), used = [];
    if(plan.length) l = plan.map(function(s, i){
      var k = tasks.filter(function(z){ return z.title === s.t && used.indexOf(z) < 0; })[0], q = k && "task-" + x.id + "-" + k.id;
      if(k) used.push(k);
      s.id = k ? k.id : "p" + i;
      if(k && k.blocks) s.sub = k.blocks + (k.blocks === 1 ? " step waits on it" : " steps wait on it");
      if(k && !s.done && s.who === "you"){
        if(ANS[q] || answers[q]){ s.sent = true; if((answers[q] && answers[q].a === "Done") || ANS[q]) s.undo = q; }
        else { s.act = 'data-flydone="' + esc(q) + '"'; s.label = "Done"; }
      }
      if(s.who === "helper" && !s.done){ s.ask = x.id + ":" + s.t; s.askT = x.name + ": please do this step of the plan next.\n\nThe step, copied from the plan:\n> " + s.t.slice(0, 300); }
      return s; });
    else if(phases.some(function(p){ return p.total > 0; })) phases.forEach(function(p, j){
      for(var m = Math.min(150, p.total || 0), i = 0; i < m; i++) l.push({id:"f" + j + "-" + i, t:flyGate(p.title), sub:"step " + (i + 1) + " of " + p.total, who:"other", quiet:true, done:i < Math.floor((p.done || 0) * m / p.total), gate:flyGate(p.title)}); });
    else if(t && (t.st || []).length > 1){
      var ix = isUnset(t) ? 0 : stageIx(t);
      l = t.st.slice(1).map(function(s, i){ return {id:"st" + i, t:s, who:"you", done:i + 1 <= ix, act:'data-stage="' + esc(t.id) + ":" + (i + 1) + '"', label:"Reached"}; });
    }
    l = l.concat(pmTodos(x).map(flyTodo));
  }
  if(!l.length) return null;
  l.forEach(function(s){ s.c = n.c; });
  l.filter(function(s){ return !s.done && s.label === "Reached"; }).slice(1).forEach(function(s){ s.act = ""; });      // one stage at a time
  return flySort(l);
}
function flyTodo(d){ return {id:d.id, t:d.text, sub:d.due ? "by " + fmtS(d.due) : "your to-do", who:"you", todo:true, done:!!d.done, act:'data-pmtick="' + esc(d.id) + '"', label:"Done"}; }
/* Done first, then his to-dos, then the open steps in the order of the plan. */
function flySort(l){
  var pick = function(f){ return l.filter(f); };
  return pick(function(s){ return s.done; }).concat(pick(function(s){ return !s.done && s.todo; }), pick(function(s){ return !s.done && !s.todo; }));
}
/* Today's own flight, over every project and area: what is finished today lies behind, what waits for him is ahead. */
function flyToday(M){
  var td = localDay(), now = nowMin(), done = [], soon = [], late = [], jobs = [], col = function(pid){
    var x = pid && M.projects.filter(function(z){ return z.id === pid; })[0]; return areaC(x ? starArea(x) : "work"); };
  lifeToday().forEach(function(t){
    var s = {id:t.it.id, t:t.it.n, sub:t.from == null ? "any time today" : (t.night ? t.night + " · " : "") + hm(t.from), who:"you", done:t.done, c:areaC(t.it.area), act:'data-lifetick="' + esc(t.it.id) + '" data-lifeday="' + esc(t.day) + '"', label:"Done"};
    (t.done ? done : t.from == null || t.from > now ? late : soon).push(s);
  });
  Object.keys(todos).forEach(function(k){ var d = todos[k]; if(d.done && d.text && !d.dropped && d.at && isoDay(new Date(d.at)) === td){ var s = flyTodo(d); s.c = areaC("work"); done.push(s); } });
  flyAnswered().forEach(function(a){
    if(isoDay(new Date(a.at)) !== td) return; var d = SENT[a.q] && SENT[a.q].d;
    done.push({id:a.q, t:d ? dQuestion(d) : /^task-/.test(a.q) ? "A project step" : "A question answered", sub:d ? d.project : "", who:"you", done:true, c:col(d && d.pid)}); });
  M.D.forEach(function(d){
    if(d.kind === "date" || d.stale) return;
    var ask = d.kind === "go" || d.kind === "question";
    var s = {id:d.q, t:ask ? dQuestion(d) : plCap(String(d.text || "")), sub:d.project + (d.kind === "todo" && d.detail.by ? " · by " + fmtS(d.detail.by) : ""), who:"you", c:col(d.pid)};
    if(d.kind === "todo"){ s.act = 'data-pmtick="' + esc(d.q) + '"'; s.label = "Done"; jobs.push([1, s]); }
    else { s.act = 'data-d="' + esc(d.q) + '"'; s.label = ask ? "Answer" : "Open"; if(ask) jobs.push([d.later ? 4 : 0, s]); else if(d.kind === "task") jobs.push([d.later ? 3 : 2, s]); }
  });
  /* what a session asks now, his to-dos, today's tasks, steps from the plans, then the old questions */
  jobs = jobs.sort(function(a, b){ return a[0] - b[0]; }).map(function(j){ return j[1]; });
  return done.concat(soon, jobs.slice(0, 40), late);
}
/* Every card he answered, with its time: the ones in the file and the ones still on their way. */
function flyAnswered(){
  return Object.keys(answers).map(function(q){ return {q:q, at:answers[q] && answers[q].at}; }).concat(Object.keys(ANS).filter(function(q){ return !answers[q]; }).map(function(q){ return {q:q, at:ANS[q]}; }))
    .filter(function(a){ return a.at && !isNaN(new Date(a.at)); });
}
/* How many things he finished on each of the last n days, today last. */
function flyDays(n){
  var by = Object.create(null), out = [], add = function(at){ var d = at ? new Date(at) : null; if(d && !isNaN(d)){ d = isoDay(d); by[d] = (by[d] || 0) + 1; } };
  Object.keys(todos).forEach(function(k){ if(todos[k].done && todos[k].text && !todos[k].dropped) add(todos[k].at); });
  flyAnswered().forEach(function(a){ add(a.at); });
  Object.keys(LS.done).forEach(function(id){ if(LS.items[id]) Object.keys(LS.done[id]).forEach(function(d){ if(LS.done[id][d]) by[d] = (by[d] || 0) + 1; }); });
  for(var i = n - 1; i >= 0; i--) out.push(by[isoDay(dayBack(i))] || 0);
  return out;
}
function flyStat(l){
  var d = l.filter(function(s){ return s.done; }).length;
  return {n:l.length, done:d, left:l.length - d, pct:l.length ? Math.round(d / l.length * 100) : 0};
}

/* ---------- the words beside it ---------- */
function flyRow(s, i){
  return '<div class="f-row' + (s.done ? " done" : "") + '" style="--a:' + s.c + '"><button class="f-see" data-flysee="' + i + '"><span class="any" dir="auto">' + esc(s.t) + '</span>' + (s.sub ? '<small class="any">' + esc(s.sub) + '</small>' : "") + '</button>' +
    (s.done || (!s.act && !s.href) ? '<em>' + (s.done ? "✓" : s.sent ? "sent" : s.now ? "in work" : "") + '</em>' : s.href ? '<a class="btn" data-open="' + esc(s.hid) + '" href="' + esc(linkClean(s.href)) + '" target="_blank" rel="noopener noreferrer">' + esc(s.label) + '</a>' : '<button class="btn" ' + s.act + '>' + s.label + '</button>') + '</div>';
}
function flyFold(word, rows){ return rows.length ? '<details class="f-more"><summary>' + word + '</summary>' + rows.join("") + '</details>' : ""; }
function flyRows(l, f){ return l.map(function(s, i){ return f(s) ? flyRow(s, i) : ""; }).filter(Boolean); }
function flyBar(st, word){ return '<div class="f-bar" role="img" aria-label="' + st.done + ' of ' + st.n + '"><i style="width:' + st.pct + '%"></i></div><p class="f-say"><b>' + st.done + ' of ' + st.n + '</b> ' + word + '</p>'; }
function flyTell(x){ return '<form class="f-tell" data-flytell="' + esc(x ? x.id : "") + '"><input id="flyTell" dir="auto" autocomplete="off" aria-label="Tell Richard" value="' + esc(FLY.draft[x ? x.id : ""] || "") + '" placeholder="' + (x ? "Tell Richard about it" : "Tell Richard to…") + '"><button class="btn pri">Send</button></form>'; }
/* Beside one project: how far, what is his, what the assistant does. */
function flyHead(l, x, pct){
  var st = flyStat(l), tr = x ? (recOf(x).trend || []).map(Number).filter(isFinite) : [], up = tr.length > 7 ? Math.round(tr[tr.length - 1] - tr[tr.length - 8]) : 0;
  var mine = flyRows(l, function(s){ return !s.done && s.who === "you"; }), help = flyRows(l, function(s){ return !s.done && s.who === "helper"; }), done = flyRows(l, function(s){ return s.done && !s.quiet; }).reverse();
  return (pct === 100 && st.left ? '<p class="f-met">★ Target reached. The plan still holds ' + (st.left === 1 ? "one open step" : st.left + " open steps") + '.</p>' : "") + flyBar(st, !st.left ? "steps. You are there." : "steps, " + st.left + " to the star." + (up > 0 ? " Up " + up + (up === 1 ? " point" : " points") + " this week." : "")) +
    (mine.length ? '<h4>Your moves</h4>' + mine.join("") : "") + (help.length ? '<h4>With the assistant</h4>' + help.slice(0, 5).join("") + flyFold((help.length - 5) + " more", help.slice(5)) : "") + flyFold("Done · " + done.length, done);
}
/* Beside today's flight: the whole day, who is at work, and a line to speak to the assistant. */
function flyPanel(l, M){
  var st = flyStat(l), days = flyDays(7), top = Math.max.apply(null, days.concat(1)), run = runningNow(M.projects), sum = days.reduce(function(a, b){ return a + b; }, 0), done = flyRows(l, function(s){ return s.done; });
  return '<div class="box s-card"><h3>Your moves</h3>' + flyBar(st, st.left ? "done today, " + st.left + " ahead." : "done today. Nothing is waiting for you.") + flyTell(null) +
    (run.length ? '<h4>At work for you now</h4>' + run.slice(0, 4).map(function(x){ return '<a class="f-run" href="#p/' + encodeURIComponent(x.id) + '"><i></i><span class="any" dir="auto">' + esc(x.name) + '</span></a>'; }).join("") : "") +
    '<h4>Finished in seven days · ' + sum + '</h4><div class="f-days">' + days.map(function(n, i){ return '<div' + (i === 6 ? ' class="on"' : "") + '><i style="height:' + Math.round(4 + 36 * n / top) + 'px"></i>' + n + '<small>' + DAYS[dayBack(6 - i).getDay()].charAt(0) + '</small></div>'; }).join("") + '</div>' +
    '<h4>Ahead</h4>' + flyRows(l, function(s){ return !s.done; }).join("") + flyFold("Done today · " + done.length, done) + '</div>';
}

document.addEventListener("input", function(e){ if(e.target.id === "flyTell") FLY.draft[e.target.form.getAttribute("data-flytell")] = e.target.value; });
document.addEventListener("submit", function(e){
  var f = e.target.closest && e.target.closest("[data-flytell]"); if(!f) return;
  e.preventDefault(); var i = f.querySelector("input"), v = i.value.trim(), id = f.getAttribute("data-flytell"), x = id ? plModel().projects.filter(function(z){ return z.id === id; })[0] : null;
  if(!v){ i.focus(); return; }
  i.value = ""; delete FLY.draft[id]; i.blur(); noteRichard((x ? x.name + ": " : "") + v);
});
/* After a finished job the list moves: the second tap of a double tap is dropped, because another job has taken that place by then. */
document.addEventListener("click", function(ev){
  var b = ev.target.closest && $("sStage") && ev.target.closest(".s-now .s-go,.s-step .s-go,.s-step .btn,.f-row .btn"); if(!b) return;
  if(b.matches("[data-flyundo]")){ if(Date.now() - flyTell.at < 600){ ev.stopPropagation(); ev.preventDefault(); } return; }      // Undo takes the place of Done: the second tap of a double tap is not an Undo
  if(Date.now() - flyTell.at < 700){ ev.stopPropagation(); ev.preventDefault(); return; }
  flyTell.at = Date.now(); if(b.matches("[data-d],[data-flyask]")) return;
  sBuzz();
}, true);
flyTell.at = 0;
document.addEventListener("click", function(ev){
  var t = ev.target, x; if(!t.closest) return;
  if((x = FLY.at && t.closest("[data-flysee]"))){ var fs = FLY.steps[+x.getAttribute("data-flysee")]; if(fs) sSee(fs); return; }
  if((x = t.closest("[data-flyundo]"))){
    var uq = x.getAttribute("data-flyundo"); if(!uq) return;
    answerLine(uq, "Undo"); delete ANS[uq]; delete answers[uq]; put("brief.answered", ANS);      // a later line that reverses the earlier one
    UI.afterWrite("Undone. The step is open again."); return;
  }
  if((x = t.closest("[data-flydone]"))){
    var q = x.getAttribute("data-flydone"); if(ANS[q]) return;
    answerLine(q, "Done"); UI.afterWrite("Marked done. The project's window checks it and records the step."); return;
  }
  if((x = FLY.at && t.closest("[data-flyask]"))){
    var s = FLY.steps[+x.getAttribute("data-flyask")]; if(!s || flyAsked(s.ask)) return;
    ASKED[s.ask] = new Date().toISOString(); put("pl.asked", ASKED); sSig = ""; noteRichard(s.askT);
  }
});
