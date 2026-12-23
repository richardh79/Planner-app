"use strict";
/* The flight: one project (or today's own moves) as a road through space that ends at the star. Every step of the plan
   is a stop on the road; phases are gates across it. What is done lies behind, the next job stands in front with its
   button, and the star ahead grows with every step that is finished. Nothing here is stored: the steps come from the
   project's plan, his to-dos, his stages and the cards that wait for him.
   A step: {id, t, sub, who:"you"|"helper"|"other", done, sent, now, c, gate, act, label, ask}; act is the button's attribute. */

var FLY = {cam:0, to:0, home:0, done:0, at:"", steps:[], el:[], pos:[], size:[], draft:Object.create(null), last:0}, ASKED = getAs("pl.asked", {});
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
    var x = n.x, r = recOf(x), t = x.th, tasks = r.tasks || [], plan = flyPlan(r.doc_plan), phases = r.phases || [], used = [];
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

/* ---------- the road ---------- */
function flyShow(p){
  var F = $("sFly"), on = !!p.fly; F.classList.toggle("on", on); $("sRoad").classList.toggle("on", on);
  if(!on){ F.innerHTML = ""; FLY.at = ""; FLY.steps = []; FLY.el = []; return; }
  var l = p.fly, st = flyStat(l), at = route(), fresh = FLY.at !== at;
  FLY.steps = l; FLY.home = Math.min(st.done, l.length - 1);
  if(fresh) FLY.cam = skyStill.matches ? FLY.home : Math.max(-1, FLY.home - 1.6);
  if(fresh || st.done !== FLY.done) FLY.to = FLY.home;
  FLY.at = at; FLY.done = st.done; FLY.to = Math.max(0, Math.min(l.length - 1, FLY.to));
  F.innerHTML = l.map(function(s, i){
    var word = s.done ? "Done" : s.sent ? "Sent, the PC records it" : s.quiet ? "Ahead" : s.now ? "In work" : FWHO[s.who], asked = s.ask && flyAsked(s.ask);
    return '<div class="f-card ' + (s.done ? "done" : s.who) + '" data-fly="' + i + '" tabindex="' + (i === FLY.to ? 0 : -1) + '" role="group" aria-label="' + esc(word + ": " + s.t) + '" style="--a:' + s.c + '"><small>' + esc(word + (s.sub ? " · " + s.sub : s.gate && !s.done ? " · " + s.gate : "")) + '</small><b class="any" dir="auto">' + esc(s.t) + '</b>' +
      (s.sent && s.undo && !s.done ? '<button class="f-go undo" data-flyundo="' + esc(s.undo) + '">Undo</button>' : s.done || s.sent ? "" : s.href ? '<a class="f-go" data-open="' + esc(s.hid) + '" href="' + esc(linkClean(s.href)) + '" target="_blank" rel="noopener noreferrer">' + esc(s.label) + '</a>' : s.act ? '<button class="f-go" ' + s.act + '>' + (s.label === "Done" || s.label === "Reached" ? "✓ " : "") + s.label + '</button>' :
       s.ask ? '<button class="f-go ask" data-flyask="' + i + '"' + (asked ? " disabled" : "") + '>' + (asked ? "Asked " + esc(ago(asked)) : "Ask for it now") + '</button>' : "") + '</div>'; }).join("");
  FLY.el = [].slice.call(F.children); FLY.last = 0; flyFocus(); skyWake();
}
/* One card is a stop of the Tab key (the one the road is at); the arrow keys move along the road, and the focus goes with them. */
function flyFocus(){
  var had = FLY.el.some(function(e){ return e === document.activeElement; });
  FLY.el.forEach(function(e, i){ e.classList.toggle("on", i === FLY.to); e.tabIndex = i === FLY.to ? 0 : -1; });
  if(had && FLY.el[FLY.to]) FLY.el[FLY.to].focus({preventScroll:true});
  FLY.size = [];
}
/* A card is measured once for each place he stands, not with every picture. */
function flySize(i){ var e = FLY.el[i]; return FLY.size[i] || (FLY.size[i] = [e.offsetWidth, e.offsetHeight]); }
function flyTo(i){ FLY.to = Math.max(0, Math.min(FLY.steps.length - 1, i)); flyFocus(); skyWake(); }
/* One step along the road. Back from the place where he stands answers false: that leaves the road. */
function flyMove(d){ if(!FLY.at || (d < 0 && FLY.to <= FLY.home)) return false; flyTo(FLY.to + d); return true; }
/* Where the road is: d steps ahead of the eye, side -1 to 1. Far away it ends just under the star. */
function flyAt(d, side){
  var n = SKY.now, r = n.s * sRadii()[1], yb = Math.max(sLay.H * .3, sLay.y + sLay.H * (sLay.side ? .74 : .76) - n.cy), lo = Math.min(.6, (r + 12) / yb), f = lo + (1 - lo) / (1 + .62 * Math.max(-.95, d));
  return {x:n.cx + side * f * Math.min(sLay.W * .30, 330), y:n.cy + yb * f, f:f};
}
function flySide(i, d){ return (i % 2 ? 1 : -1) * Math.min(1, Math.abs(d)); }
function flyTall(){ var e = FLY.el[FLY.to]; if(e && e.style.display) e.style.display = ""; return e ? flySize(FLY.to)[1] : 0; }
function flyTick(){
  if(!FLY.at) return;
  var now = performance.now(), dt = FLY.last ? Math.min(.1, (now - FLY.last) / 1000) : .016; FLY.last = now;
  FLY.cam += (FLY.to - FLY.cam) * (skyStill.matches ? 1 : 1 - Math.exp(-dt * 5)); if(Math.abs(FLY.to - FLY.cam) < .002) FLY.cam = FLY.to;
  var over, few = FLY.el.length < 7, top = null;      // over: the upper edge of the card in hand; a short road keeps every card whole and apart; top: the edge of the farthest card
  FLY.pos = [];
  FLY.el.forEach(function(e, i){
    var d = i - FLY.cam, s = e.style;
    if(d <= -.75 || d >= 3.6){ if(s.display !== "none") s.display = "none"; return; }
    if(s.display) s.display = "";
    var z = flySize(i), q = flyAt(d, flySide(i, d)), k = Math.max(.72, Math.min(1.12, .42 + .58 * q.f)), o = d < 0 ? 1 + d * 1.33 : few ? (d > 3.1 ? (3.6 - d) / .5 : 1) : d > 2.4 ? (3.6 - d) / 1.2 : 1, hw = z[0] * k / 2;
    if(i !== FLY.to && d > 0){ if(over == null) over = flyAt(0, 0).y - flyTall() * .5 - 8; var free = over - z[1] * k * .5 - (d - 1) * z[1] * k * (few ? 1.22 : .56); q.y += Math.min(0, free - q.y) * Math.min(1, d); }
    q.x = Math.max(hw + 6, Math.min(sLay.W - hw - 6, q.x)); FLY.pos[i] = q;
    if(few && i !== FLY.to && d > 0) top = Math.min(top == null ? 1e9 : top, q.y - z[1] * k * .5);
    s.opacity = Math.max(0, o).toFixed(2); s.zIndex = 50 - Math.round(d * 4); s.pointerEvents = o < .35 ? "none" : "";
    s.transform = "translate(" + q.x.toFixed(1) + "px," + q.y.toFixed(1) + "px) translate(-50%,-50%) scale(" + k.toFixed(3) + ")";
  });
  FLY.top = top; flyRoad();
}
function flyRoad(){
  var c = $("sRoad"), W = c.clientWidth, H = c.clientHeight, dpr = Math.min(1.5, window.devicePixelRatio || 1), look = document.documentElement.dataset.theme; if(!W) return;
  if(c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)){ c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
  var g = c.getContext("2d"), l = FLY.steps, n = l.length, dark = !look || look === "dark", gold = (SKY_LOOK[look] || SKY_LOOK.dark).gold, cold = dark ? "#6fd3ef" : "#2b6f86", end = n + 6 - FLY.cam, k, q;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.lineJoin = g.lineCap = "round";
  function line(a, b, side, col, w, al){
    if(b <= a) return;
    var p = flyAt(a, side), e = flyAt(b, side); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(e.x, e.y); g.strokeStyle = col; g.lineWidth = w; g.globalAlpha = al; g.stroke();
  }
  function octagon(x, y, r){ g.beginPath(); for(k = 0; k <= 8; k++){ q = pol(x, y, r, 22.5 + 45 * k); g[k ? "lineTo" : "moveTo"](q[0], q[1]); } g.stroke(); }
  /* the bed of the road, narrowing to the star */
  var a0 = flyAt(-.8, -.34), a1 = flyAt(-.8, .34), b0 = flyAt(end, -.34), b1 = flyAt(end, .34), bed = g.createLinearGradient(0, a0.y, 0, b0.y);
  bed.addColorStop(0, cold); bed.addColorStop(1, gold); g.globalAlpha = dark ? .12 : .18; g.fillStyle = bed; g.beginPath(); g.moveTo(a0.x, a0.y); g.lineTo(b0.x, b0.y); g.lineTo(b1.x, b1.y); g.lineTo(a1.x, a1.y); g.fill();
  line(-.8, end, -.34, cold, 1.4, .5); line(-.8, end, .34, cold, 1.4, .5);
  /* gold where he has been, cold where he goes */
  var here = Math.max(-.8, FLY.done - .5 - FLY.cam); line(-.8, here, 0, gold, 5, .9); line(here, end, 0, cold, 2, .55);
  /* light runs up the road to the star */
  if(!skyStill.matches) for(k = 0; k < 5; k++){ q = flyAt(Math.pow((SKY.t * .11 + k / 5) % 1, 1.6) * (end + 1) - .8, 0); g.globalAlpha = .85; g.fillStyle = gold; g.beginPath(); g.arc(q.x, q.y, 1.2 + 3 * q.f, 0, 7); g.fill(); }
  for(var i = n - 1; i >= 0; i--){
    var s = l[i], d = i - FLY.cam, w; if(d < -.9) continue;
    /* a gate where a phase begins */
    if(s.gate && (!l[i - 1] || l[i - 1].gate !== s.gate || l[i - 1].done !== s.done)){
      var m = flyAt(d - .45, 0), R = Math.min(sLay.W * .46, sLay.H * .62) * m.f, seen = Math.min(1, Math.max(0, (d + .9) * 1.4));
      if(m.f < 1.25 && d < 6){
        g.strokeStyle = s.done ? gold : s.c; g.globalAlpha = .55 * seen * Math.min(1, .25 + m.f); g.lineWidth = 1 + 2.4 * m.f; octagon(m.x, m.y - R * .72, R);
        g.globalAlpha *= .5; g.lineWidth = 1; octagon(m.x, m.y - R * .72, R * .94);
        if(d > .3 && d < 9){ g.globalAlpha = Math.min(.9, m.f * 2) * seen; g.fillStyle = dark ? "#dff3fa" : "#3a2c10"; g.font = "600 " + Math.max(12, 15 * m.f).toFixed(1) + "px Inter,system-ui,sans-serif"; g.textAlign = "right"; g.fillText(plCut(s.gate, 28), m.x + R * .90, m.y - R * .72 - R * .42); }
      }
    }
    /* the stop itself: a diamond on its own arm */
    var at = FLY.pos[i], o = flyAt(d, 0), z = at || flyAt(d, flySide(i, d)); if(at) o.y = at.y; w = 4 + 11 * z.f; var top = n < 7 && FLY.top != null && d > 0 && !(at && FLY.el[i].style.display !== "none");      // on a short road the last stop stands on the road above the cards, never on one
    if(top) z = {x:o.x, y:Math.min(z.y, FLY.top - w - 4), f:z.f};
    g.globalAlpha = Math.min(1, .35 + z.f) * (d < 0 ? Math.max(0, 1 + d) : 1);
    if(Math.abs(d) > .5 && !top){ g.strokeStyle = s.done ? gold : cold; g.lineWidth = 1; g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(z.x, z.y); g.stroke(); }
    if(at && (d < 3 || n < 7)) continue;                                             // its card stands there
    g.beginPath(); g.moveTo(z.x, z.y - w); g.lineTo(z.x + w * .7, z.y); g.lineTo(z.x, z.y + w); g.lineTo(z.x - w * .7, z.y); g.closePath();
    g.fillStyle = s.done ? gold : s.c; g.fill(); g.strokeStyle = gold; g.lineWidth = 1; g.stroke();
  }
  g.globalAlpha = 1;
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
  return (pct === 100 && st.left ? '<p class="f-met">★ Target reached. The plan still holds ' + (st.left === 1 ? "one open step" : st.left + " open steps") + '.</p>' : "") + flyBar(st, !st.left ? "steps. You are there." : "steps, " + st.left + " to the star." + (up > 0 ? " Up " + up + " points this week." : "")) +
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
/* A finished job throws sparks where it was tapped, before the list moves; the second tap of a double tap is dropped,
   because another job has taken that place by then. */
document.addEventListener("click", function(ev){
  var b = ev.target.closest && FLY.at && ev.target.closest(".f-card .f-go,.f-row .btn"); if(!b) return;
  if(b.matches("[data-flyundo]")) return;      // taking something back is quiet: no burst, and no wait after the tap it undoes
  if(Date.now() - flyTell.at < 700){ ev.stopPropagation(); ev.preventDefault(); return; }
  flyTell.at = Date.now(); if(b.matches("[data-d],[data-flyask]")) return;
  var r = b.getBoundingClientRect(); skyBurst(r.left + r.width / 2, r.top + r.height / 2, skyRgb("#f2c14e")); sBuzz();
}, true);
flyTell.at = 0;
document.addEventListener("click", function(ev){
  var t = ev.target, x; if(!t.closest || !FLY.at) return;
  if((x = t.closest("[data-flysee]"))){ flyTo(+x.getAttribute("data-flysee")); if(!sLay.side && sSheet.open) sOpenSheet(false); return; }
  if((x = t.closest("[data-flyundo]"))){
    var uq = x.getAttribute("data-flyundo"); if(!uq) return;
    answerLine(uq, "Undo"); delete ANS[uq]; delete answers[uq]; put("brief.answered", ANS);      // a later line that reverses the earlier one
    UI.afterWrite("Undone. The step is open again."); return;
  }
  if((x = t.closest("[data-flydone]"))){
    var q = x.getAttribute("data-flydone"); if(ANS[q]) return;
    answerLine(q, "Done"); UI.afterWrite("Marked done. The project's window checks it and records the step."); return;
  }
  if((x = t.closest("[data-flyask]"))){
    var s = FLY.steps[+x.getAttribute("data-flyask")]; if(!s || flyAsked(s.ask)) return;
    ASKED[s.ask] = new Date().toISOString(); put("pl.asked", ASKED); sSig = ""; noteRichard(s.askT);
  }
});
