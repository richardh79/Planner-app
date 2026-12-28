"use strict";
/* The balance: the eight areas as a hanging mobile, beside the star and from the same numbers.
   A shape fills with its area's share, the same percent the star shows. An arm leans to the side that is further along, so an area
   that falls behind rises; when the arms are level the week is balanced. An area with nothing in it has no weight. The dots under a
   shape are what waits today, the small gold ones above it are its rank, and the line at the top is the day with its prayers.
   The address holds the place: #balance   #balance/<area>   #balance/<area>/<group>
   Nothing is stored here but the sound switch: ticks and answers go through the same buttons as everywhere else. */

/* ---------- the rules, without the page: tests/balance.unit.js runs them alone ---------- */
/* The mean share under a branch, null when nothing there has a share. val: area -> 0..1 or null. */
function balMean(n, val){
  var s = 0, c = 0;
  (function walk(m){ if(m.k){ var v = val[m.k]; if(v != null){ s += v; c++; } } else { walk(m.l); walk(m.r); } })(n);
  return c ? s / c : null;
}
/* How far an arm leans, in radians: down on the right when the right is further along; level when a side has no weight. */
function balLean(n, val){ var a = balMean(n.l, val), b = balMean(n.r, val); return a == null || b == null ? 0 : Math.max(-.38, Math.min(.38, (b - a) * .5)); }
/* The seven days of a week for the things of an area that have a day. days: seven ISO dates; now(it): the day "today" means for it.
   Each day is a list of {it, iso, st}: done, today, missed or ahead. A day before the thing was added is not held against him. */
function balWeek(items, days, due, done, now){
  return days.map(function(iso){
    return items.filter(function(it){ return due(it, iso); }).map(function(it){
      var cur = now(it), ok = done(it, iso);
      return {it:it, iso:iso, st:ok ? "done" : iso === cur ? "today" : iso < cur ? (it.madeDay && iso < it.madeDay ? "" : "missed") : "ahead"};
    }).filter(function(j){ return j.st; });
  });
}

var BAL = (function(){
  var TAU = Math.PI * 2, KEYS = ["work", "family", "health", "know", "faith", "comm", "wealth", "own"];
  var COL = {work:"#3f6fe8", family:"#f0563f", health:"#12a88f", know:"#4fa845", faith:"#8b5fe0", comm:"#3fa9e0", wealth:"#f2a51e", own:"#e879a6"};
  var NOTE = {work:196, family:220, health:262, know:294, faith:330, comm:392, wealth:440, own:523};
  var GSH = {Papers:"sheet", Patents:"bulb", Teaching:"board", Products:"box", Recognition:"own", Certifications:"sheet", Admin:"work"};
  /* cut-out shapes in a 100 by 100 box round 0,0 */
  var SHAPE = {
    work:"M-40 -24H-20V-36Q-20 -46 -10 -46H10Q20 -46 20 -36V-24H40Q49 -24 49 -15V34Q49 44 39 44H-39Q-49 44 -49 34V-15Q-49 -24 -40 -24Z M-10 -24H10V-36H-10Z",
    family:"M-16 -50A15 15 0 1 1 -16.1 -50Z M-44 48V6Q-44 -16 -16 -16Q8 -16 11 4Q4 12 4 24V48Z M29 -9A12 12 0 1 1 28.9 -9Z M10 48V34Q10 18 29 18Q48 18 48 34V48Z",
    health:"M0 46C-20 30 -50 10 -50 -16C-50 -34 -37 -45 -24 -45C-12 -45 -4 -38 0 -28C4 -38 12 -45 24 -45C37 -45 50 -34 50 -16C50 10 20 30 0 46Z",
    know:"M-3 -30C-14 -40 -32 -42 -50 -38V32C-32 28 -14 31 -3 41Z M3 -30C14 -40 32 -42 50 -38V32C32 28 14 31 3 41Z",
    faith:"M0 -50C6 -36 40 -30 40 2V48H-40V2C-40 -30 -6 -36 0 -50Z M0 -14C3 -6 17 -2 17 14V48H-17V14C-17 -2 -3 -6 0 -14Z",
    comm:"M-24 -42H24Q48 -42 48 -20V4Q48 26 24 26H2L-24 48V26Q-48 26 -48 4V-20Q-48 -42 -24 -42Z",
    wealth:"M0 -48L48 -8V38Q48 46 40 46H-40Q-48 46 -48 38V-8Z M0 0A13 13 0 1 0 .1 0Z",
    own:(function(){ var s = ""; for(var i = 0; i < 16; i++){ var r = i % 2 ? 37 : 50, a = i * TAU / 16 - Math.PI / 2; s += (i ? "L" : "M") + (r * Math.cos(a)).toFixed(1) + " " + (r * Math.sin(a)).toFixed(1); } return s + "Z M0 -14A14 14 0 1 0 .1 -14Z"; })(),
    sheet:"M-36 -48H14L38 -24V48H-36Z M-20 -6V2H22V-6Z M-20 14V22H22V14Z",
    bulb:"M0 -50C22 -50 36 -34 36 -15C36 4 20 10 18 26H-18C-20 10 -36 4 -36 -15C-36 -34 -22 -50 0 -50Z M-16 32H16V38Q16 49 4 49H-4Q-16 49 -16 38Z",
    board:"M-49 -40H49V26H8L22 48H10L0 32L-10 48H-22L-8 26H-49Z",
    box:"M-46 -40H46V-16H-46Z M-41 -9H41V44H-41Z M-14 2V11H14V2Z"};
  var SH = null, MOST = 25;
  /* arms, with lengths and drops in a space of 390 by 590 */
  function leaf(k, drop){ return {k:k, drop:drop, sw:0, sv:0, yaw:0, yv:0}; }
  function arm(ll, rl, drop, l, r){ return {ll:ll, rl:rl, drop:drop, l:l, r:r, th:0, tv:0, yaw:0, yv:0, ph:(ll * 7 + drop) % 6}; }
  var TREE = arm(98, 98, 34,
    arm(47, 22, 30, leaf("work", 22), arm(34, 30, 104, arm(37, 62, 126, leaf("health", 28), leaf("know", 88)), leaf("family", 24))),
    arm(22, 47, 54, arm(30, 34, 112, leaf("comm", 22), arm(63, 38, 130, leaf("own", 84), leaf("wealth", 24))), leaf("faith", 18)));
  var arms = [], leaves = [], byK = {};
  (function walk(n){ if(n.k){ leaves.push(n); byK[n.k] = n; } else { arms.push(n); walk(n.l); walk(n.r); } })(TREE);

  /* ---------- the light of the hour ---------- */
  var SKYC = [[0, "#15343c"], [4.6, "#1f3f50"], [5.8, "#7a6a86"], [6.8, "#eab7a0"], [9, "#dfe9e4"], [12, "#eef2ec"], [15, "#f3e2b4"], [16.7, "#eda878"], [17.6, "#9f466d"], [18.9, "#43315f"], [21, "#15343c"], [24, "#15343c"]];
  function mix(a, b, t){ return a + (b - a) * t; }
  function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }
  function rgb(h){ return [1, 3, 5].map(function(i){ return parseInt(h.slice(i, i + 2), 16); }); }
  function css(c){ return "rgb(" + c.map(Math.round).join(",") + ")"; }
  function mixC(a, b, t){ return a.map(function(v, i){ return mix(v, b[i], t); }); }
  function lum(c){ var f = c.map(function(v){ v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; }
  function ratio(a, b){ var x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
  var LIGHT_INK = [255, 253, 246], DARK_INK = [18, 27, 33];
  /* Around sunrise and sunset the wall passes through tones on which no ink reads well: it steps over those, away from the ink. */
  function wallAt(h){
    var i = 0; while(i < SKYC.length - 2 && SKYC[i + 1][0] <= h) i++;
    var w = mixC(rgb(SKYC[i][1]), rgb(SKYC[i + 1][1]), clamp((h - SKYC[i][0]) / (SKYC[i + 1][0] - SKYC[i][0]), 0, 1)), k = inkOn(w), far = k === LIGHT_INK ? [0, 0, 0] : [255, 255, 255];
    for(var n = 0; n < 40 && ratio(k, k === LIGHT_INK ? mixC(w, [255, 250, 235], .1) : w) < 4.6; n++) w = mixC(w, far, .02);
    return w;
  }
  function inkOn(w){ return ratio(LIGHT_INK, w) > ratio(DARK_INK, w) ? LIGHT_INK : DARK_INK; }

  var cv = null, g = null, W = 0, H = 0, D = 1, LY = 64, yu = 1, xu = 1, LZ = 84, X0 = 0, bottom = 0;
  var hour = 0, back = false, drag = null, wall = [0, 0, 0], ink = LIGHT_INK, dark = true, gold = [243, 192, 74];
  var S = null, sel = null, peek = null, names = false, undo = null, undoT = 0, fly = null, skip = 0, loop = 0, last = 0, odd = 0, clock = 0, touched = 0, hand = 0;
  var hits = [], pics = [], e = 0, st = 1, box = {x:0, y:0, s:80}, at = "", val = {}, sound = getRaw("pl.chime") !== "0", ac = null;

  function nowH(){ var d = new Date(); return d.getHours() + d.getMinutes() / 60; }
  function sunX(){ return 22 + hour / 24 * (W - 44); }
  function still(){ return skyStill.matches; }
  function light(){
    wall = wallAt(hour); ink = inkOn(wall); dark = ink === LIGHT_INK; gold = dark ? [243, 192, 74] : [166, 104, 4];
    var b = document.body.style; b.setProperty("--b-ink", css(ink)); b.setProperty("--b-wall", css(wall));
    if(cv) cv.style.background = "radial-gradient(120% 90% at " + sunX().toFixed(0) + "px " + LY + "px," + css(mixC(wall, [255, 250, 235], dark ? .1 : .4)) + "," + css(wall) + " 62%)";
  }
  function measure(){
    var nav = $("nav"), low = getComputedStyle(nav).position === "fixed" ? nav.offsetHeight : 0, top = document.querySelector(".top"), al = $("alert");
    W = window.innerWidth; H = window.innerHeight; D = Math.min(window.devicePixelRatio || 1, 2.5);
    if(cv.width !== Math.round(W * D) || cv.height !== Math.round(H * D)){ cv.width = Math.round(W * D); cv.height = Math.round(H * D); }
    LY = Math.round(Math.max(28, top.getBoundingClientRect().bottom + 16, al && al.offsetHeight ? al.getBoundingClientRect().bottom + 16 : 0));
    bottom = H - low - 112; xu = Math.min(W, 1120) / 390; yu = clamp((bottom - LY) / 572, .25, 1.9); LZ = 84 * Math.min(xu, yu * 1.3); X0 = W / 2;
    var p = document.body.style; p.setProperty("--b-nav", low + "px"); p.setProperty("--b-y", LY + "px");
  }

  /* ---------- what it shows ---------- */
  function hasDay(n){ return !!n.it && (n.it.kind === "routine" || n.it.kind === "event"); }
  /* What waits for him today, the most pressing first: what runs now, what its hour has come, cards, to-dos and tasks, then the rest of the day. */
  function moves(M){
    var now = nowMin(), live = [], open = [], late = [], jobs = [], byP = Object.create(null);
    M.projects.forEach(function(x){ byP[x.id] = starArea(x); });
    lifeToday().forEach(function(t){
      if(t.done) return;
      var o = {id:t.it.id, k:t.it.area, n:t.it.n, sub:t.from == null ? "Any time today" : (t.night ? plCap(t.night) + " · " : "") + hm(t.from), tick:'data-lifetick="' + esc(t.it.id) + '" data-lifeday="' + esc(t.day) + '"',
        done:function(){ var it = LS.items[t.it.id]; return !!it && lifeDone(it, t.day); }};
      (t.from == null || t.from > now ? late : now < (t.to != null ? t.to : t.from + 20) ? live : open).push(o);
    });
    M.D.forEach(function(d){
      if(d.later || d.kind === "date") return;
      var ask = d.kind === "go" || d.kind === "question", o = {id:d.q, k:(d.pid && byP[d.pid]) || "work", n:ask ? dQuestion(d) : plCap(String(d.text || "")), sub:d.project};
      if(d.kind === "todo"){ o.tick = 'data-pmtick="' + esc(d.q) + '"'; o.done = function(){ return !!(todos[d.q] && todos[d.q].done); }; } else o.card = 'data-d="' + esc(d.q) + '"';
      jobs.push(o);
    });
    return live.concat(open.reverse(), jobs, late);      // of what its hour has come, the latest first: a morning missed long ago does not stand in front of the evening
  }
  function place(A){
    var r = route().split("/"), o = {a:null, g:null}, nm = r[2];
    if(LIFE_AREAS.some(function(d){ return d.k === r[1]; })) o.a = A[r[1]];
    if(o.a && nm){ try{ nm = decodeURIComponent(nm); }catch(x){} o.g = o.a.groups.filter(function(q){ return q.n === nm && q.items.length > 1; })[0] || null; }
    return o;
  }
  function hash(a, q){ return "#balance" + (a ? "/" + a : "") + (q ? "/" + encodeURIComponent(q) : ""); }
  function upTo(){ return S.g ? hash(S.a.k) : hash(); }
  function draw(M){
    var main = $("main"), A = starModel(M), G = gameOf(A), p = place(A), fresh = !$("bPage"), days = [], i;
    if(fresh){
      main.innerHTML = '<div class="b-page" id="bPage"><canvas class="b-cv" id="bCv" aria-hidden="true"></canvas><div class="b-keys" id="bKeys"></div>' +
        '<a class="b-ic b-l" id="bBack" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></a>' +
        '<button class="b-ic b-l" id="bNames" aria-label="Show names" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M4 7h10M4 12h16M4 17h7"/></svg></button>' +
        '<button class="b-ic b-r" id="bSnd" aria-label="Sound" aria-pressed="' + sound + '"><svg viewBox="0 0 24 24"><path d="M5 10v4h3l4 4V6L8 10z"/><path class="b-wave" d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg></button>' +
        '<div class="b-lab" id="bLab" aria-live="polite"></div></div>';
      cv = $("bCv"); g = cv.getContext("2d"); at = ""; undo = null; fly = null; peek = null; names = false; drag = null; back = false; e = p.a ? 1 : 0; st = 1; hour = nowH(); wire();
      if(!SH){ SH = {}; Object.keys(SHAPE).forEach(function(k){ SH[k] = new window.Path2D(SHAPE[k]); }); }
    }
    for(i = 0; i < 7; i++) days.push(thisWeekDate(i));
    var T = Object.create(null), Mv = moves(M);
    LIFE_AREAS.forEach(function(d){ var a = A[d.k]; T[d.k] = {n:a.items.length, pct:a.pct, rank:G && !G.off && G.areas[d.k].n ? G.areas[d.k].rank : 0, wait:Mv.filter(function(m){ return m.k === d.k; })}; });
    /* the thing the words speak of stays the same thing when the list is made again, while he is here */
    var was = S && at === route() && Date.now() - hand < 120000 && S.moves[skip % Math.max(1, S.moves.length)]; skip = was ? Math.max(0, Mv.map(function(m){ return m.id; }).indexOf(was.id)) : 0;
    S = {A:A, T:T, a:p.a, g:p.g, moves:Mv, wk:null, rest:[], pr:null, goal:String(LS.conf.goal || board.apex || "").trim()};
    if(p.a){
      var dated = p.a.items.filter(hasDay).map(function(n){ var o = Object.create(n.it); o.node = n; o.madeDay = n.it.made ? isoDay(new Date(n.it.made)) : ""; return o; });
      S.wk = dated.length ? balWeek(dated, days, function(it, iso){ return dueOn(it, new Date(iso + "T12:00:00")); }, function(it, iso){ return lifeDone(it, iso) || (it.kind === "event" && iso < localDay()); }, function(it){ return lifeNow(it).iso; }) : null;      // an event that has passed counts as reached, as on the star
      S.today = new Date().getDay();
      if(S.wk && !S.wk.some(function(d){ return d.length; })) S.wk = null;      // its days lie in another week: no empty calendar
      var inWk = Object.create(null); (S.wk || []).forEach(function(d){ d.forEach(function(j){ inWk[j.it.id] = 1; }); });
      S.rest = p.a.groups.filter(function(q){ return q.items.some(function(n){ return !inWk[n.id]; }); });      // whatever the week does not show hangs below it
    }
    var pt = timesOn(new Date()); if(pt && !PRAYERS.some(function(k){ return isNaN(pt[k]); })) S.pr = pt;
    LIFE_AREAS.forEach(function(d){ var v = T[d.k].pct == null ? null : T[d.k].pct / 100; T[d.k].v = v; if(fresh) val[d.k] = v; });
    if(fresh && still()) arms.forEach(function(a){ a.th = balLean(a, val); });
    if(at !== route()){ if(at && p.a && !still()) st = 0; at = route(); peek = null; undo = null; skip = 0; sel = first(); }
    else sel = sel ? again(sel) : first();
    if(!drag && !back) hour = nowH();
    measure(); light(); keys(); label(); touched = Date.now();
    if(!loop) loop = requestAnimationFrame(frame);
    setTimeout(gameCheck, 0);
  }
  /* what the words at the bottom speak of when a place opens, and the same thing again after a redraw */
  function first(){
    if(S.g){ var l = S.g.items; return {node:l.filter(cardOf)[0] || l[0]}; }
    if(!S.a) return null;
    var j = null, lead = (S.T[S.a.k].wait[0] || {}).id; (S.wk || []).forEach(function(d){ d.forEach(function(q){ if(q.st === "today" && (!j || q.it.id === lead)) j = q; }); });
    if(j) return {job:j};
    if((j = S.T[S.a.k].wait.filter(function(m){ return m.tick && /^data-lifetick/.test(m.tick); })[0])) return {wait:j};      // last night's, on a Sunday morning: its day is in the week before
    return S.rest.length ? {group:S.rest[0]} : null;
  }
  function again(o){
    if(o.wait) return first();
    if(o.job){ var hit = null; (S.wk || []).forEach(function(d){ d.forEach(function(q){ if(q.it.id === o.job.it.id && q.iso === o.job.iso) hit = q; }); }); return hit ? {job:hit} : first(); }
    if(o.group){ var q = S.rest.filter(function(z){ return z.n === o.group.n; })[0]; return q ? {group:q} : first(); }
    var n = S.a && S.a.items.filter(function(z){ return z.id === o.node.id; })[0]; return n ? {node:n} : first();
  }
  function cardOf(n){ return n.x ? (n.x.dec || []).filter(function(d){ return !d.later && d.kind !== "todo"; })[0] || null : null; }
  var CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>', ASK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 9a3.5 3.5 0 1 1 5.2 3.1c-1.2.7-1.7 1.3-1.7 2.6M12 18.6v.1"/></svg>';
  function txt(n, sub, href){ return (href ? '<a class="b-txt" href="' + href + '">' : '<div class="b-txt">') + '<b dir="auto">' + esc(n) + '</b><span dir="auto">' + esc(sub || "") + '</span>' + (href ? '</a>' : '</div>'); }
  function round(k, attr, word, card){ var c = card ? css(gold) : COL[k], ci = ratio(rgb(card ? (dark ? "#f3c04a" : "#a66804") : COL[k]), [255, 255, 255]) >= 3 ? "#fff" : "#1a1406"; return '<button class="b-do" ' + attr + ' style="--c:' + c + ';--ci:' + ci + '" aria-label="' + esc(word) + '">' + (card ? ASK : CHECK) + '</button>'; }
  function open(k, q, id){ return '<a class="b-btn" href="' + sHash(k, q, id) + '">Open</a>'; }
  function label(){
    var L = $("bLab"), h = "", m, n, d;
    $("bBack").style.display = S.a ? "" : "none"; $("bNames").style.display = S.a ? "none" : ""; if(S.a) $("bBack").setAttribute("href", upTo());
    if(undo) h = txt(undo.n, "Done") + '<button class="b-btn" ' + undo.tick + ' data-bundo="1">Undo</button>';
    else if(!S.a){
      if(names) h = txt("Fuller means more done.", "Lower is ahead, higher is behind. Dots wait today.");
      else if(peek) h = txt(S.goal || "No goal written yet", "Your goal. Change it on the star.");
      else if((m = S.moves[skip % Math.max(1, S.moves.length)])) h = round(m.k, m.tick || m.card, m.tick ? m.n + ", done" : "Open " + m.n, !m.tick) + txt(m.n, m.sub, hash(m.k)) + (S.moves.length > 1 ? '<button class="b-btn b-next" id="bNext" aria-label="Show the next one">›</button>' : "");
      else h = txt("Rest now", "Nothing waits for you today.");
    }
    else if(!sel) h = S.a.items.length ? txt(S.a.n, S.a.pct == null ? "" : S.a.pct + "%") + open(S.a.k) : txt(S.a.n, "Nothing here yet") + '<button class="b-btn pri" data-lifeadd="' + esc(S.a.k) + '">Add</button>';
    else if(sel.job){
      d = sel.job; n = d.it.node; var tick = 'data-lifetick="' + esc(d.it.id) + '" data-lifeday="' + esc(d.iso) + '"', when = d.st === "today" ? "Today" : DAYS[new Date(d.iso + "T12:00:00").getDay()];
      h = (d.st === "today" ? round(S.a.k, tick, d.it.n + ", done") : "") + txt(d.it.n, when + (d.it.start ? " · " + specWord(d.it.start) : "") + (d.st === "done" ? (lifeDone(d.it, d.iso) ? " · Done" : " · Passed") : d.st === "missed" ? " · Not ticked" : "")) + open(S.a.k, n.g, n.id);
    }
    else if(sel.wait) h = round(S.a.k, sel.wait.tick, sel.wait.n + ", done") + txt(sel.wait.n, sel.wait.sub);
    else if(sel.group){ n = sel.group; h = txt(n.n, n.items.length + (n.items.length === 1 ? " thing" : " things") + (n.pct == null ? "" : " · " + n.pct + "%")) + (n.items.length > 1 ? '<a class="b-btn" href="' + hash(S.a.k, n.n) + '">Open</a>' : open(S.a.k, n.n)); }
    else { n = sel.node; d = cardOf(n); h = (d ? round(S.a.k, 'data-d="' + esc(d.q) + '"', "Answer: " + dQuestion(d), true) : "") + txt(n.n, [n.word, n.pct == null ? "" : n.pct + "%"].filter(Boolean).join(" · ")) + open(S.a.k, n.g, n.id); }
    if(L.dataset.h !== h){
      var had = L.contains(document.activeElement) ? document.activeElement.className : "";
      L.dataset.h = h; L.innerHTML = h;
      if(had){ var f = [].filter.call(L.children, function(c){ return c.className === had; })[0] || L.querySelector("a,button"); if(f) f.focus({preventScroll:true}); }
    }
  }
  /* The picture is for the eye; these are the same places for the keyboard and a screen reader. */
  function keys(){
    var K = $("bKeys"), h = "", l = [];
    if(!S.a) h = LIFE_AREAS.map(function(d){ var t = S.T[d.k]; return '<a href="' + hash(d.k) + '">' + esc(d.n + (t.pct == null ? (t.n ? "" : ", empty") : ", " + t.pct + " percent") + (t.wait.length ? ", " + t.wait.length + " waiting today" : "")) + '</a>'; }).join("");
    else {
      if(S.g) l = S.g.items.slice(0, MOST).map(function(n){ return {node:n}; });
      else { (S.wk || []).forEach(function(d){ d.forEach(function(q){ l.push({job:q}); }); }); S.rest.forEach(function(q){ l.push({group:q}); }); }
      h = l.map(function(o, i){ return '<button data-bkey="' + i + '">' + esc(o.job ? o.job.it.n + ", " + DAYS[new Date(o.job.iso + "T12:00:00").getDay()] + ", " + o.job.st : o.group ? o.group.n : o.node.n) + '</button>'; }).join("");
    }
    S.keys = l; if(K.dataset.h !== h){ K.dataset.h = h; K.innerHTML = h; }
  }

  /* ---------- sound: small chimes made here, only after a touch ---------- */
  function chime(f, after, v){
    if(!sound) return;
    try{
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if(ac.state === "suspended") ac.resume();
      [[1, 1, 1.8], [2.76, .35, .8], [5.4, .12, .4]].forEach(function(p){
        var o = ac.createOscillator(), q = ac.createGain(), t = ac.currentTime + (after || 0);
        o.frequency.value = f * p[0] * 2; q.gain.setValueAtTime(0, t); q.gain.linearRampToValueAtTime((v || .1) * p[1], t + .006); q.gain.exponentialRampToValueAtTime(.0001, t + p[2]);
        o.connect(q); q.connect(ac.destination); o.start(t); o.stop(t + p[2]);
      });
    }catch(x){}
  }

  /* ---------- movement ---------- */
  function near(y){ return Math.round(y / TAU) * TAU; }
  function step(dt, t){
    var calm = still();
    arms.forEach(function(a){
      var want = balLean(a, val);
      if(calm){ a.th = want; a.yaw = 0; return; }
      a.tv += ((want - a.th) * 13 - a.tv * 1.5) * dt; a.th += a.tv * dt;
      if(!(drag && drag.spin && a === TREE)){ a.yv += ((near(a.yaw) + .13 * Math.sin(t * .35 + a.ph) - a.yaw) * 2.2 - a.yv * .8) * dt; a.yaw += a.yv * dt; }
      [a.l, a.r].forEach(function(c){ c.yv += (a.yv - c.yv) * (c.k ? .5 : .9) * dt; });
    });
    if(!calm) leaves.forEach(function(l){ l.sv += (-l.sw * 22 - l.sv * 1.3) * dt; l.sw += l.sv * dt; l.yv += ((near(l.yaw) + .2 * Math.sin(t * .5 + NOTE[l.k]) - l.yaw) * 3 - l.yv * .9) * dt; l.yaw += l.yv * dt; });
    KEYS.forEach(function(k){ var v = S.T[k].v; if(v == null || val[k] == null || calm) val[k] = v; else if(!(fly && fly.k === k)) val[k] += (v - val[k]) * (1 - Math.exp(-dt * 4)); });
    e = calm ? (S.a ? 1 : 0) : e + ((S.a ? 1 : 0) - e) * (1 - Math.exp(-dt * 7)); st = calm ? 1 : st + (1 - st) * (1 - Math.exp(-dt * 5));
    if(fly){ fly.t += dt / .55; if(fly.t >= 1){ var k = fly.k; fly = null; land(k); } }
  }
  function land(k){
    if(!still()){ byK[k].sv += 2.2; byK[k].yv += 2.5; arms.forEach(function(a, i){ a.tv += (i % 2 ? .2 : -.2); }); }
    chime(NOTE[k]);
    if(!S.moves.length){ if(!still()) TREE.yv += 5; KEYS.forEach(function(q, i){ chime(NOTE[q], .25 + i * .11, .07); }); }
  }

  /* ---------- the picture ---------- */
  function wireTo(x1, y1, x2, y2, cx, cy){ pics.push({w:[x1, y1, x2, y2, cx, cy], z:-1}); }
  function sway(i){ return still() ? 0 : Math.sin(clock * .6 + i * 1.7); }
  function hang(n, x, y, z, up){
    var Y = y + n.drop * yu;
    if(n.k){
      var t = S.T[n.k], s = LZ * (.82 + .05 * Math.min(6, t.n)) * (1 + clamp(z / (W * 1.5), -.25, .3)), foc = S.a && S.a.k === n.k && !S.g ? e : 0, cx = x + Math.sin(n.sw) * s / 2, cy = Y + s / 2;
      n.at = {x:cx, y:cy};
      if(foc > .001){ cx = mix(cx, box.x, foc); cy = mix(cy - up, box.y, foc); var q = mix(s, box.s, foc); pics.push({p:n.k, x:cx, y:cy, s:q, c:COL[n.k], v:val[n.k], rot:-n.sw * (1 - foc), yaw:n.yaw * (1 - foc), z:500}); wireTo(cx, mix(y - up, LY, foc), cx, cy - q * .45); return; }
      wireTo(x, y - up, cx - Math.sin(n.sw) * s * .46, cy - up - s * .46);
      for(var i = 0; i < t.rank; i++) pics.push({b:1, x:x, y:y - up + n.drop * yu * .5 + (i - (t.rank - 1) / 2) * 7, r:2.9, c:gold, z:z + 1});
      pics.push({p:n.k, x:cx, y:cy - up, s:s, c:COL[n.k], v:val[n.k], rot:-n.sw, yaw:n.yaw, z:z});
      var lead = S.moves[skip % Math.max(1, S.moves.length)], due = t.wait.slice(0, 3); if(lead && lead.k === n.k && due.indexOf(lead) < 0) due[due.length - 1] = lead;
      due.forEach(function(j, i){ var by = cy - up + s * .5 + 15 + i * 17, nx = j === lead; if(!i) wireTo(cx, cy - up + s * .42, cx, cy - up + s * .5 + 15 + (due.length - 1) * 17); pics.push({b:1, x:cx, y:by, r:nx ? 7.5 : 5.5, c:nx ? gold : ink, z:z + 2, pulse:nx}); });
      if(!S.a) hits.push({x:cx, y:cy, r:s * .56, k:n.k});
      if(names) pics.push({t:LIFE_AREAS[sIx(n.k)].s, x:cx, y:cy - up, z:600});
      return;
    }
    var c = Math.cos(n.yaw), q2 = Math.sin(n.yaw), ll = n.ll * xu, rl = n.rl * xu, ct = Math.cos(n.th), sn = Math.sin(n.th), f = .7 * Math.min(16 * yu, (ll + rl) * .11), k = ll / (ll + rl);
    var lx = x + (-ll * ct - f * sn) * c, ly = Y - ll * sn + f * ct, rx = x + (rl * ct - f * sn) * c, ry = Y + rl * sn + f * ct, m = 2 * k * (1 - k);
    var qx = (x - (1 - k) * (1 - k) * lx - k * k * rx) / m, qy = (Y - (1 - k) * (1 - k) * ly - k * k * ry) / m;
    wireTo(x, y - up, x, Y - up); wireTo(lx, ly - up, rx, ry - up, qx, qy - up);
    hang(n.l, lx, ly, z - ll * q2, up); hang(n.r, rx, ry, z + rl * q2, up);
  }
  function home(){
    var up = e * H * 1.15, b = Math.min(LY + 505 * yu, bottom - 22);
    hang(TREE, X0, LY, 0, up);
    if(e < .99){ wireTo(X0, LY + 34 * yu - up, X0, b - up); pics.push({bob:1, x:X0, y:b - up, z:0}); if(!S.a) hits.push({x:X0, y:b + 8, r:26, goal:1}); }
  }
  function bar(w, y, dy){ wireTo(X0 - w / 2, y + dy, X0 + w / 2, y + dy, X0, y - dy); }
  function gshape(q){ return (Object.prototype.hasOwnProperty.call(GSH, q.n) && GSH[q.n]) || S.a.k; }
  function inside(){
    var drop = -(1 - st) * H * .55, h = bottom - LY, two = !S.g && S.wk && S.rest.length, many = S.g ? Math.min(MOST, S.g.items.length) : 0;
    box.x = X0; box.s = Math.min(h * (S.g ? .2 : two ? .2 : .33), W * (two || S.g ? .36 : .48), 230); box.y = LY + 26 + box.s / 2;
    hits.push({x:box.x, y:box.y, r:box.s * .55, up:1});
    var y = box.y + box.s / 2 + 30 + drop;
    if(S.g){
      pics.push({p:gshape(S.g), x:X0, y:box.y + drop, s:box.s, c:COL[S.a.k], v:S.g.pct == null ? null : S.g.pct / 100, z:500}); wireTo(X0, LY, X0, box.y + drop - box.s * .45); wireTo(X0, box.y + drop + box.s * .42, X0, y);
      var per = W < 700 ? (many > 16 ? 5 : 4) : 8, rows = Math.ceil(many / per), room = (bottom - (box.y + box.s / 2 + 30)) / rows;
      for(var r = 0; r < rows; r++) row(S.g.items.slice(0, many).slice(r * per, (r + 1) * per).map(function(n){ return {node:n}; }), y + r * room, room, Math.min(W - 96, 760), 92);
      if(S.g.items.length > many) pics.push({t:"+" + (S.g.items.length - many), x:X0, y:box.y + drop, z:600});      // the rest is on the star
      if(rows > 1) [-.5, .5].forEach(function(q){ var gx = Math.min(W - 96, 760) / (per - 1) * q; wireTo(X0 + gx, y + 1, X0 + gx, y + (rows - 1) * room + 1); });
      return;
    }
    if(S.wk || S.rest.length) wireTo(X0, box.y + box.s * .42, X0, y);
    if(S.wk){
      var w = Math.min(W - 64, 560), gap = w / 6, most = S.wk.reduce(function(a, d){ return Math.max(a, d.length); }, 1), space = h * (two ? .3 : .56) - 30, rr = clamp((space - 20) / (most * 2.55), 4, Math.min(15, gap * .33)); bar(w, y, 14);
      S.wk.forEach(function(d, i){
        var x = X0 - w / 2 + gap * i, k = i / 6, cy = y + 14 - 56 * k * (1 - k), slack = Math.max(0, space - most * rr * 2.55 - 12), len = 12 + slack * ((i * 37) % 3) / 3 * .8;
        pics.push({t:FULL[i].charAt(0), x:x, y:cy - 13, z:3, plain:1, bold:i === S.today});
        d.forEach(function(j, n){ var yy = cy + len + rr + n * rr * 2.55; wireTo(x, n ? yy - rr * 1.55 : cy, x, yy - rr); pics.push({job:j.st, x:x, y:yy, r:rr, c:COL[S.a.k], z:5}); if(sel && sel.job === j) pics.push({ring:1, x:x, y:yy, r:rr + 5, z:4}); hits.push({x:x, y:yy, r:Math.max(rr + 3, Math.min(24, gap / 2)), pick:{job:j}}); });
      });
      if(two) [-.5, .5].forEach(function(q){ wireTo(X0 + gap * q, y + 1, X0 + gap * q, y + h * .33 + 1); });
    }
    if(S.rest.length > 8) pics.push({t:"+" + (S.rest.length - 8), x:X0, y:S.wk ? y + h * .33 : y, z:600});      // the rest is on the star
    if(S.rest.length) row(S.rest.slice(0, 8).map(function(q){ return {group:q}; }), S.wk ? y + h * .33 : y, h * (S.wk ? .26 : .5), Math.min(W - 100, 560), S.wk ? 70 : 104);
  }
  /* one arm with shapes on it: kinds of work, or the things of one kind */
  function row(l, y, room, w, big){
    var n = l.length, s = Math.min(big, w / Math.max(1.6, n - .3) * (n > 4 && room > 160 ? 1.2 : .74), room * .52), dy = Math.min(12, room * .1); w = Math.min(w, W - s * 1.34 - 12); if(n < 3) w = Math.min(w, n < 2 ? 0 : 260);      // the outer shapes and their rings stay on the screen
    if(n > 1) bar(w, y, dy);
    l.forEach(function(o, i){
      var k = n > 1 ? i / (n - 1) : .5, x = X0 - w / 2 + w * k, cy = n > 1 ? y + dy - 4 * dy * k * (1 - k) : y, it = o.group || o.node, sh = gshape(o.group || S.g), card = o.group ? o.group.items.some(cardOf) : cardOf(o.node);
      var yy = cy + 10 + (i % 2 ? Math.max(0, room - s - 52) * .6 : 0) + s / 2, on = sel && (o.group ? sel.group && sel.group.n === o.group.n : sel.node && sel.node.id === o.node.id);
      wireTo(x, cy, x, yy - s * .45); pics.push({p:sh, x:x, y:yy, s:s, c:COL[S.a.k], v:it.pct == null ? null : it.pct / 100, z:5, yaw:sway(i) * .3});
      if(card) pics.push({b:1, x:x, y:yy + s / 2 + 11, r:6, c:gold, z:6, pulse:1});
      if(on) pics.push({ring:1, x:x, y:yy, r:s * .66, z:4});
      hits.push({x:x, y:yy, r:Math.max(22, s * .6), pick:o});
    });
  }

  function dot(x, y, r){ g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fill(); }
  function line(a){ g.beginPath(); g.moveTo(a[0], a[1]); if(a[4] == null) g.lineTo(a[2], a[3]); else g.quadraticCurveTo(a[4], a[5], a[2], a[3]); g.stroke(); }
  function bob(o){ g.beginPath(); g.moveTo(o.x - 9, o.y - 8); g.quadraticCurveTo(o.x, o.y - 15, o.x + 9, o.y - 8); g.lineTo(o.x + 9, o.y + 3); g.lineTo(o.x, o.y + 20); g.lineTo(o.x - 9, o.y + 3); g.closePath(); g.fill(); }
  function shape(o, fill){ var w = Math.cos(o.yaw || 0); g.save(); g.translate(o.x, o.y); if(o.rot) g.rotate(o.rot); g.scale((Math.abs(w) < .08 ? .08 : w) * o.s / 100, o.s / 100); fill(); g.restore(); }
  function paint(){
    g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H); pics = []; hits = [];
    home(); if(S.a) inside();
    pics.sort(function(a, b){ return a.z - b.z; });
    /* shadows on the wall, away from the sun, in one flat tone so that they never pile up */
    var alt = Math.sin(clamp((hour - 5.5) / 12, 0, 1) * Math.PI), sh = css(mixC(wall, dark ? [0, 10, 20] : [70, 60, 90], dark ? .36 : .2));
    g.save(); g.translate((X0 - sunX()) / W * 70, mix(20, 40, alt)); g.fillStyle = g.strokeStyle = sh; g.lineWidth = 1.4;
    pics.forEach(function(o){ if(o.w) line(o.w); else if(o.p){ if(o.v != null) shape(o, function(){ g.fill(SH[o.p], "evenodd"); }); } else if(o.b || o.job) dot(o.x, o.y, o.r); else if(o.bob) bob(o); });
    g.restore(); g.lineCap = "round";
    pics.forEach(one); sun();
    if(fly){ var to = S.a ? box : byK[fly.k].at, u = fly.t * fly.t * (3 - 2 * fly.t); g.fillStyle = COL[fly.k]; dot(mix(fly.x, to.x, u), mix(fly.y, to.y, u) - Math.sin(fly.t * Math.PI) * 70, mix(26, 9, u)); }
  }
  function one(o){
    var c;
    if(o.w){ var thin = o.w[4] == null; g.strokeStyle = css(ink); g.globalAlpha = thin ? .7 : 1; g.lineWidth = thin ? 1.1 : 2.2; line(o.w); g.globalAlpha = 1; }
    else if(o.p){
      c = mixC(rgb(o.c), [255, 255, 255], dark ? .08 : 0);
      shape(o, function(){
        var path = SH[o.p];
        if(o.v == null){ g.strokeStyle = css(c); g.lineWidth = 180 / o.s; g.setLineDash([7, 7]); g.stroke(path); g.setLineDash([]); return; }      // nothing to count yet: an outline without weight
        g.save(); g.clip(path, "evenodd"); g.fillStyle = css(mixC(wall, c, dark ? .3 : .24)); g.fillRect(-52, -52, 104, 104);
        g.rotate(-(o.rot || 0)); g.fillStyle = css(Math.cos(o.yaw || 0) < 0 ? mixC(c, [0, 0, 0], .2) : c); g.fillRect(-90, 51 - 102 * o.v, 180, 200); g.restore();
        g.strokeStyle = css(c); g.lineWidth = 220 / o.s; g.stroke(path);
      });
    }
    else if(o.b){ g.fillStyle = css(o.c); if(o.pulse){ g.globalAlpha = .28; dot(o.x, o.y, o.r + 4 + (still() ? 1 : 2 * Math.sin(clock * 2.4))); g.globalAlpha = 1; } dot(o.x, o.y, o.r); }
    else if(o.job){ c = rgb(o.c); if(o.job !== "missed"){ g.fillStyle = css(o.job === "done" ? c : o.job === "today" ? ink : mixC(wall, c, .24)); dot(o.x, o.y, o.r); } g.strokeStyle = css(o.job === "today" ? ink : c); g.lineWidth = o.job === "missed" ? 1.3 : 2; g.beginPath(); g.arc(o.x, o.y, o.r, 0, TAU); g.stroke(); }
    else if(o.ring){ g.strokeStyle = css(ink); g.lineWidth = 2; g.setLineDash([2, 5]); g.beginPath(); g.arc(o.x, o.y, o.r, 0, TAU); g.stroke(); g.setLineDash([]); }
    else if(o.bob){ g.fillStyle = css(gold); bob(o); }
    else if(o.t){
      g.font = (o.plain && !o.bold ? "500 " : "700 ") + "13px Inter,system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      if(o.plain){ g.fillStyle = css(mixC(wall, [255, 250, 235], dark ? .03 : .1)); dot(o.x, o.y, 8); g.fillStyle = css(ink); g.fillText(o.t, o.x, o.y); }
      else { var w = g.measureText(o.t).width + 18; g.fillStyle = css(ink); g.beginPath(); g.roundRect(o.x - w / 2, o.y - 13, w, 26, 13); g.fill(); g.fillStyle = css(wall); g.fillText(o.t, o.x, o.y + 1); }
    }
  }
  function sun(){
    var x = sunX(), P = S.pr, up = P ? P.sunrise / 60 : 6, down = P ? P.maghrib / 60 : 18, night = hour < up || hour > down;
    g.strokeStyle = css(ink); g.lineWidth = 2.2; line([0, LY, W, LY]);
    if(P){
      var next = PRAYERS.filter(function(k){ return P[k] / 60 > hour; })[0] || "fajr";
      PRAYERS.forEach(function(k){
        var px = 22 + ((P[k] + 1440) % 1440) / 1440 * (W - 44), nx = k === next; g.fillStyle = css(nx ? gold : ink); dot(px, LY, nx ? 5.5 : 3.5);
        if(nx && !S.a){ var t1 = Math.abs(px - x) < 30 ? x + (px >= x ? 38 : -38) : px, tx = clamp(Math.abs(t1 - X0) < 46 ? X0 + (t1 >= X0 ? 46 : -46) : t1, 88, W - 88); g.font = "500 13px Inter,system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = css(ink); g.fillText(plCap(k) + " " + hm(P[k]), tx, LY + 28); }
      });
    }
    g.fillStyle = css(wall); dot(x, LY, 15); g.fillStyle = night ? "#f4efdc" : "#f6a821"; dot(x, LY, 12);
    if(night){ g.save(); g.beginPath(); g.arc(x, LY, 12, 0, TAU); g.clip(); g.fillStyle = css(mixC(wall, [255, 255, 255], .12)); dot(x + 6, LY - 3, 10.5); g.restore(); }
  }

  /* ---------- touch ---------- */
  function setNames(v){ names = v; $("bNames").setAttribute("aria-pressed", v); label(); }
  function pick(o){ sel = o; undo = null; label(); }
  function wire(){
    cv.addEventListener("pointerdown", function(ev){ if(!ev.isPrimary || ev.button) return; try{ cv.setPointerCapture(ev.pointerId); }catch(x){} touched = hand = Date.now(); drag = {x:ev.clientX, y:ev.clientY, lx:ev.clientX, t:performance.now(), mv:0, sun:Math.abs(ev.clientY - LY) < 24 && Math.abs(ev.clientX - sunX()) < 34}; });
    cv.addEventListener("pointermove", function(ev){
      if(!drag || !ev.isPrimary) return; touched = Date.now();
      var x = ev.clientX, dx = x - drag.lx; drag.mv = Math.max(drag.mv, Math.hypot(x - drag.x, ev.clientY - drag.y)); drag.lx = x;
      if(drag.sun){ hour = clamp((x - 22) / (W - 44) * 24, 0, 23.99); light(); return; }
      if(S.a || drag.mv < 6 || still()) return;
      var k = dx / (W < 700 ? 95 : 220), n = performance.now(), dt = Math.max(8, n - drag.t) / 1000; drag.spin = true; drag.t = n; TREE.yaw += k; TREE.yv = mix(TREE.yv, k / dt, .4);
    });
    cv.addEventListener("pointercancel", function(){ if(drag && drag.sun) back = true; drag = null; });
    cv.addEventListener("pointerup", function(ev){
      var d = drag; drag = null; if(!d || !ev.isPrimary) return;
      if(d.sun){ back = true; return; }
      if(d.mv < 9){ tap(ev.clientX, ev.clientY); return; }
      if(S.a){ var dx = ev.clientX - d.x; if(Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(ev.clientY - d.y)) beside(dx < 0 ? 1 : -1); return; }
      if(!d.spin) return;
      TREE.yv = clamp(TREE.yv, -9, 9); var v = Math.abs(TREE.yv);
      if(v > 2){ leaves.forEach(function(l, i){ l.sv += TREE.yv * .06 * (2 + i % 3); }); for(var i = 0; i < Math.min(6, v); i++) chime(NOTE[KEYS[(i * 3 + 1) % 8]], .08 + i * .15, .05); }
    });
    $("bPage").addEventListener("click", function(ev){
      var t = ev.target.closest("button,a"), o; if(!t) return; touched = hand = Date.now();
      if(t.id === "bNames"){ setNames(!names); return; }
      if(t.id === "bSnd"){ sound = !sound; putRaw("pl.chime", sound ? "1" : "0"); t.setAttribute("aria-pressed", sound); chime(330); return; }
      if(t.id === "bNext"){ skip = (skip + 1) % S.moves.length; label(); return; }
      if(t.hasAttribute("data-bkey")){ o = S.keys[+t.getAttribute("data-bkey")]; if(o) pick(o); return; }
      if(t.hasAttribute("data-bundo")){ var um = undo; setTimeout(function(){ if(!um || um.done()) return; clearTimeout(undoT); if(undo === um) undo = null; fly = null; if(S.a) sel = um.sel ? again(um.sel) : first(); else skip = Math.max(0, S.moves.map(function(q){ return q.id; }).indexOf(um.id)); if(cv && cv.isConnected) label(); }, 0); return; }      // the tick itself is taken back by the button's own handler
      if(t.classList.contains("b-do") && !t.hasAttribute("data-d")){
        var m = S.a && sel && sel.wait ? sel.wait : S.a ? sel && sel.job && {k:S.a.k, n:sel.job.it.n, done:(function(id, iso){ return function(){ var it = LS.items[id]; return !!it && lifeDone(it, iso); }; })(sel.job.it.id, sel.job.iso)} : S.moves[skip % S.moves.length], r = t.getBoundingClientRect(); if(!m) return;
        m = {k:m.k, n:m.n, id:m.id, sel:sel, done:m.done,      // sel: where the words go back to after Undo
          tick:["data-lifetick", "data-lifeday", "data-pmtick"].filter(function(a){ return t.hasAttribute(a); }).map(function(a){ return a + '="' + esc(t.getAttribute(a)) + '"'; }).join(" ")};
        setTimeout(function(){      // after the button's own handler: only a tick that was really written is shown as done
          if(!cv || !cv.isConnected || !m.done()) return;
          skip = 0; undo = m; clearTimeout(undoT); undoT = setTimeout(function(){ if(undo === m){ undo = null; if(cv && cv.isConnected){ if(S.a && sel && sel.job && sel.job.st === "done") sel = first(); label(); } } }, 4500);
          fly = {k:m.k, x:r.left + 28, y:r.top + 28, t:still() ? 1 : 0}; label();
        }, 0);
      }
    });
  }
  function beside(d){
    var l = S.g ? S.a.groups.filter(function(q){ return q.items.length > 1; }) : LIFE_AREAS, n = l.length, i = l.map(function(q){ return S.g ? q.n : q.k; }).indexOf(S.g ? S.g.n : S.a.k), q = l[(i + d + n) % n];
    if(n < 2) return;
    history.replaceState(null, "", S.g ? hash(S.a.k, q.n) : hash(q.k)); chime(S.g ? 330 : NOTE[q.k], 0, .06); plDraw();
  }
  function tap(x, y){
    var h = hits.map(function(q){ return {q:q, d:Math.hypot(q.x - x, q.y - y) / q.r}; }).filter(function(q){ return q.d <= 1; }).sort(function(a, b){ return a.d - b.d; })[0]; h = h && h.q;
    if(!h){ if(peek || names){ peek = null; setNames(false); } else if(S.a) location.hash = upTo(); return; }
    if(h.k){ names = false; $("bNames").setAttribute("aria-pressed", false); chime(NOTE[h.k], 0, .08); location.hash = hash(h.k); }
    else if(h.goal){ peek = !peek; chime(196, 0, .07); setNames(false); }
    else if(h.up) location.hash = upTo();
    else if(h.pick.group && h.pick.group.items.length > 1){ chime(294, 0, .07); location.hash = hash(S.a.k, h.pick.group.n); }
    else pick(h.pick);
  }

  /* ---------- the loop: it ends when the page is left, and rests when nothing moves and nobody touches it ---------- */
  function frame(ms){
    if(!cv || !cv.isConnected){ loop = 0; cv = null; return; }
    loop = requestAnimationFrame(frame);
    if($("sheet").classList.contains("on")){ last = ms; return; }
    var busy = drag || fly || back || Math.abs(e - (S.a ? 1 : 0)) > .002 || st < .995 || Math.abs(TREE.yv) > .3;
    if(!busy && ((Date.now() - touched > 20000 && Date.now() - touched < 3e8) || (odd ^= 1))){ if(Date.now() - touched > 20000) last = ms; return; }
    var dt = Math.min(.05, Math.max(0, (ms - last) / 1000)); last = ms; clock += dt;
    if(back){ var n = nowH(); hour += (n - hour) * (1 - Math.exp(-dt * 5)); if(Math.abs(n - hour) < .02 || still()){ hour = n; back = false; } light(); }
    step(dt / 2, clock); step(dt / 2, clock); paint();
  }
  return {draw:draw, wallAt:wallAt, inkOn:inkOn, ratio:ratio, tree:TREE, look:function(){ return {hits:hits, val:val, moves:S && S.moves, hour:hour, LY:LY, sun:sunX(), running:!!loop, S:S}; }};
})();
