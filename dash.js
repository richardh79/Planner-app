"use strict";
/* The board: the whole life as one glass dashboard. Figures first, then the eight areas, today, what waits for an answer, the balance
   of the last seven days and what is coming. An area opens as its own page, and a project opens with everything it has on one page:
   overview, Gantt, tasks, links and files (all from pm.js and planner.js, nothing is kept twice).
   The address holds the place: #board   #board/<area>   #board/p/<project>
   Nothing is stored here: ticks, cards, to-dos and new things go through the same buttons as everywhere else. */

/* ---------- the rules, without the page: tests/dash.unit.js runs them alone ---------- */
/* Seven days of an area from its routines. weeks: for each routine the seven days weekOf() gives. A day still open today is not counted
   until it is ticked, so nothing looks missed before its day is over. */
function dashWeek(weeks){
  var out = [];
  for(var i = 0; i < 7; i++) out.push(weeks.reduce(function(o, w){ var d = w[i]; if(d && (d.done || (d.due && !d.today))){ o.n++; if(d.done) o.d++; } return o; }, {d:0, n:0}));
  return out;
}
var DASH_LOW = .6;
/* An area needs care when it had at least three things to do in the week and fewer than six in ten were done. */
function dashLow(days){ var d = 0, n = 0; days.forEach(function(q){ d += q.d; n += q.n; }); return n >= 3 && d / n < DASH_LOW; }
/* Where a to-do belongs: late, today, ahead (within 14 days), far, or on no day at all. */
function dashWhen(due, today, limit){ return !due ? "none" : due < today ? "late" : due === today ? "today" : due <= limit ? "ahead" : "far"; }
function dashCount(n, one, many){ return n + " " + (n === 1 ? one : many || one + "s"); }
function dashHead(left, low){      // low: the names of the areas that need care
  var c = !low.length ? "" : low.length === 1 ? low[0] + " needs care" : low.length + " areas need care";
  if(left) return dashCount(left, "thing") + " left today" + (c ? ", " + c : "");
  return "Nothing left today" + (c ? ", " + c : "");
}

var DASH = (function(){
  var IC = {
    work:"M4 8h16v11H4zM9 8V5h6v3M4 13h16", know:"M12 7c-2-2-5-2-8-2v13c3 0 6 0 8 2 2-2 5-2 8-2V5c-3 0-6 0-8 2zM12 7v13", faith:"M20 14A8.5 8.5 0 1 1 10 4a7 7 0 0 0 10 10z",
    health:"M12 20C5 15 3 12 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5C21 12 19 15 12 20z", family:"M8 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM17 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2.5 20c0-9 11-9 11 0M14 15.5c3-2 7-.5 7 4.5",
    comm:"M4 5h16v11h-8l-5 4v-4H4z", wealth:"M4 11l8-7 8 7v9H4zM10 20v-6h4v6", own:"M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.2-5.6-3.1-5.6 3.1 1.2-6.2L3 9.6l6.3-.8z",
    sun:"M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5",
    you:"M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-5 15-5 16 0", late:"M12 4l9 16H3zM12 10v4M12 17v.1", back:"M15 5l-7 7 7 7", ok:"M5 13l4 4L19 7"};
  var SCENE = '<defs><linearGradient id="dSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--d-s1)"/><stop offset=".34" style="stop-color:var(--d-s2)"/><stop offset=".6" style="stop-color:var(--d-s3)"/></linearGradient></defs>' +
    '<rect width="1440" height="900" fill="url(#dSky)"/><circle cx="1190" cy="160" r="50" fill="var(--d-sun)"/>' +
    '<g><path d="M0 470C150 400 260 380 390 430S640 500 770 410 1010 330 1130 400 1340 460 1440 410V900H0Z" fill="var(--d-a)"/><path d="M770 410C860 350 960 345 1040 362 960 400 990 470 1100 560H620C700 520 720 450 770 410Z" fill="var(--d-as)"/>' +
    '<path d="M0 560C190 600 330 590 480 520S760 440 900 540 1230 640 1440 540V900H0Z" fill="var(--d-b)"/><path d="M480 520C580 470 680 458 760 474 690 520 700 610 830 740H250C390 690 420 570 480 520Z" fill="var(--d-bs)"/>' +
    '<path d="M0 760C160 660 330 640 500 700S850 800 1010 700 1310 620 1440 670V900H0Z" fill="var(--d-c)"/><path d="M1010 700C1120 634 1240 628 1330 642 1230 690 1220 780 1300 900H760C900 850 940 750 1010 700Z" fill="var(--d-cs)"/></g>';
  var only = "", fold = "All", find = "", closed = false, doneOpen = false, sent = "", jump = null, spot = {}, backTo = null;

  function ic(n){ return '<svg class="d-i" viewBox="0 0 24 24" aria-hidden="true"><path d="' + IC[n] + '"/></svg>'; }
  function areaOf(k){ return LIFE_AREAS[sIx(k)]; }
  function disc(k, small){ return '<span class="d-disc' + (small ? " sm" : "") + '" style="--c:' + areaOf(k).c + '">' + ic(k) + '</span>'; }
  function ring(p){ return '<span class="d-ring"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="23"/>' + (p ? '<circle class="on" cx="26" cy="26" r="23" pathLength="100" stroke-dasharray="' + Math.max(0, Math.min(100, p)) + ' 100"/>' : "") + '</svg>' + (p == null ? "–" : Math.round(p) + "%") + '</span>'; }
  function tag(c, i, t, more){ return '<span class="' + c + '">' + ic(i) + t + (more ? '<span class="d-w">' + more + '</span>' : "") + '</span>'; }
  function box(h, body, cls, id, side){ return '<section class="box ' + (cls || "") + '"' + (id ? ' id="' + id + '"' : "") + '><div class="d-h"><h2>' + h + '</h2>' + (side || "") + '</div>' + body + '</section>'; }
  function none(t){ return '<p class="dsub">' + t + '</p>'; }
  function dayWord(iso){ var n = dd(iso, localDay()); return n === 0 ? "Today" : n === 1 ? "Tomorrow" : n < 0 ? dashCount(-n, "day") + " late" : n < 7 ? FULL[plDay(iso).getDay()] : fmtS(iso); }

  /* ---------- what there is ---------- */
  function model(M){
    var A = starModel(M), S = {A:A, M:M, k:Object.create(null), today:[], done:[], ask:[], ahead:[]}, byP = Object.create(null), hid = Object.create(null), td = localDay(), lim = dayOffset(14), now = nowMin();
    M.projects.forEach(function(x){ byP[x.id] = x; }); (M.hidden || []).forEach(function(x){ hid[x.id] = 1; });
    LIFE_AREAS.forEach(function(d){ S.k[d.k] = {k:d.k, d:d, a:A[d.k], today:[], ask:[], ahead:[], late:0, hab:[], days:null, low:false}; });
    function put1(list, o){ S[list].push(o); if(S.k[o.k][list]) S.k[o.k][list].push(o); }
    Object.keys(LS.items).forEach(function(id){ var it = LS.items[id]; if(it.kind === "routine") S.k[it.area].hab.push({it:it, w:weekOf(it)}); });
    lifeToday().forEach(function(t){
      var o = {id:t.it.id, k:t.it.area, n:t.it.n, sub:t.it.group && t.it.group !== t.it.n ? t.it.group : areaOf(t.it.area).n, href:sHash(t.it.area, t.it.group || t.it.n, t.it.id), at:t.from == null ? 1500 : t.from,
        when:(t.night ? t.night + " " : "") + (t.from == null ? "Any time" : hm(t.from)), live:t.from != null && t.from <= now && now < (t.to != null ? t.to : t.from + 20), tick:'data-lifetick="' + esc(t.it.id) + '" data-lifeday="' + esc(t.day) + '"', on:t.done, ev:t.it.kind === "event"};
      if(t.done) S.done.push(o); else put1("today", o);
    });
    M.D.forEach(function(d){
      if(d.later || (d.kind === "todo" && d.ref && d.ref.project && hid[d.ref.project])) return;      // a to-do of a hidden project waits with it
      var x = d.pid ? byP[d.pid] : null, p = d.ref && d.ref.project ? byP[d.ref.project] : null; x = x || p;
      var o = {id:d.q, k:x ? starArea(x) : "work", n:d.kind === "todo" ? plCap(String(d.text || "")) : d.kind === "task" ? plCap(String(d.text || "").replace(/\s+/g, " ").trim()) : dQuestion(d), sub:x ? x.name : d.project};
      if(d.kind !== "todo"){ o.card = d.q; o.when = d.kind === "task" ? "Open" : "Answer"; put1("ask", o); return; }
      o.tick = 'data-pmtick="' + esc(d.q) + '"'; o.edit = d.q; o.due = d.detail.by || null;
      var w = dashWhen(o.due, td, lim); o.when = o.due ? dayWord(o.due) : "No day";
      if(w === "late" || w === "today"){ o.late = w === "late"; o.at = o.late ? -1 : 1501; if(o.late) S.k[o.k].late++; put1("today", o); } else { o.on2 = o.due || "9999"; put1("ahead", o); }
    });
    lifeAhead(14).forEach(function(it){ put1("ahead", {id:it.id, k:it.area, n:it.n, sub:it.group && it.group !== it.n ? it.group : areaOf(it.area).n, href:sHash(it.area, it.group || it.n, it.id), on2:it.date, when:dayWord(it.date) + (it.start ? " " + specWord(it.start) : "")}); });
    M.projects.forEach(function(x){
      if(isClosed(x) || (x.t && x.t.submitted)) return;
      var due = (recOf(x).dates || {}).due, k = starArea(x);
      if(x.late && !standOf(x).rest) S.k[k].late++;
      if(due && due >= td && due <= lim) put1("ahead", {id:"due-" + x.id, k:k, n:x.name, sub:"The project is due", href:at(x), on2:due, when:dayWord(due)});
    });
    function by(f){ return function(p, q){ return p[f] < q[f] ? -1 : p[f] > q[f] ? 1 : 0; }; }
    LIFE_AREAS.forEach(function(d){ var q = S.k[d.k]; q.days = dashWeek(q.hab.map(function(h){ return h.w; })); q.low = dashLow(q.days); q.today.sort(by("at")); q.ahead.sort(by("on2")); });
    S.today.sort(by("at")); S.ahead.sort(by("on2"));
    S.low = LIFE_AREAS.filter(function(d){ return S.k[d.k].low; });
    S.late = LIFE_AREAS.reduce(function(n, d){ return n + S.k[d.k].late; }, 0);
    return S;
  }
  function at(x){ return "#board/p/" + encodeURIComponent(x.id); }

  /* ---------- pieces ---------- */
  function row(o, inArea){
    var name = '<b class="any" dir="auto">' + esc(o.n) + '</b>' + (inArea && o.sub === areaOf(o.k).n ? "" : '<small class="any" dir="auto">' + esc(o.sub) + '</small>');
    var when = '<span class="d-when' + (o.late ? " bad" : o.live ? " live" : "") + '">' + (o.late ? ic("late") : "") + esc(o.live ? "Now" : o.when) + '</span>', mark = inArea ? "" : disc(o.k, true);
    if(o.card) return '<button class="d-row card2" data-d="' + esc(o.card) + '">' + mark + '<span class="d-t">' + name + '</span><span class="d-go">' + esc(o.when) + '</span></button>';
    return '<div class="d-row">' + (o.tick ? '<button class="d-ck" ' + o.tick + ' aria-pressed="' + !!o.on + '" aria-label="' + esc(o.n) + ' done"><i>' + ic("ok") + '</i></button>' : "") + mark +
      (o.edit ? '<button class="d-t" data-pmtd2="' + esc(o.edit) + '">' + name + '</button>' : '<a class="d-t" href="' + esc(o.href) + '">' + name + '</a>') + when + '</div>';
  }
  function rows(l, inArea, empty){ return l.length ? '<div class="d-list">' + l.map(function(o){ return row(o, inArea); }).join("") + '</div>' : none(empty); }
  function prayers(){
    var pt = timesOn(new Date()); if(!pt || PRAYERS.some(function(k){ return isNaN(pt[k]); })) return "";
    var n = nowMin(), nx = PRAYERS.filter(function(k){ return pt[k] > n; })[0];
    return '<div class="d-pray" role="group" aria-label="Prayer times">' + PRAYERS.map(function(k){ return '<span' + (k === nx ? ' class="nx"' : "") + '>' + plCap(k) + '<b>' + hm(pt[k]) + '</b></span>'; }).join("") + '</div>';
  }
  function dot(d, n, iso){ var t = fmtS(iso) + ": " + (n ? d + " of " + n + " done" : "nothing planned"); return '<i class="d-dot' + (n ? "" : " no") + '" style="--p:' + (n ? Math.round(100 * d / n) : 0) + '%" role="img" aria-label="' + esc(t) + '" title="' + esc(t) + '"></i>'; }
  function days7(){ var l = []; for(var i = 6; i >= 0; i--) l.push(isoDay(dayBack(i))); return l; }
  function fig(k, n, word, c, i){ return '<button class="d-fig" ' + (k === "late" || k === "low" ? 'data-donly="' + k + '" aria-pressed="' + (only === k) + '"' : 'data-dgo="' + k + '"') + '><b>' + n + '</b><span class="' + (n ? c : "") + '">' + ic(i) + word + '</span></button>'; }

  /* ---------- the whole life ---------- */
  function home(S){
    var L = LIFE_AREAS.map(function(d){ return S.k[d.k]; }), show = only ? L.filter(function(q){ return only === "late" ? q.late : q.low; }) : L, iso = days7(), any = L.some(function(q){ return q.a.items.length; });
    var head = any || S.today.length ? dashHead(S.today.length, S.low.map(function(d){ return d.n; })) : pcAt() ? "Nothing here yet" : "Waiting for your data";
    return '<div class="d-hero"><p>' + esc(new Date().toLocaleDateString("en-GB", {weekday:"long", day:"numeric", month:"long"})) + '</p><h1>' + esc(head) + '</h1></div><div class="d-grid">' +
      '<section class="box d-figs" aria-label="Key figures">' + fig("dToday", S.today.length, "Today", "", "sun") + fig("dAsk", S.ask.length, "Need you", "warn", "you") + fig("late", S.late, "Late", "bad", "late") + fig("low", S.low.length, "Care", "care", "health") + '</section>' +
      box("Eight areas", '<div class="d-areas">' + (show.map(function(q){
        var nx = q.today.filter(function(o){ return o.at < 0 || o.at >= nowMin() || o.live; })[0] || q.today[0] || q.ahead[0];
        return '<a class="d-area" href="#board/' + q.k + '"><span class="d-a1">' + disc(q.k) + ring(q.a.pct) + '</span><h3>' + esc(q.d.s) + '</h3><span class="d-tags">' + (q.ask.length ? tag("warn", "you", q.ask.length, q.ask.length === 1 ? "answer" : "answers") : "") + (q.late ? tag("bad", "late", q.late, "late") : "") + (q.low ? tag("care", "health", "Care") : "") + '</span>' +
          '<small dir="auto">' + (nx ? esc(nx.n) : q.a.items.length ? "Nothing planned" : "Empty") + '</small></a>'; }).join("") || none("No area here.")) + '</div>', "", "dAreas", only ? '<button class="btn" data-donly="' + only + '">Show all</button>' : '<span class="dsub">Share done, as on the star</span>') +
      box("Today", prayers() + rows(S.today, false, "Nothing is left today.") + (S.done.length ? '<details class="d-done"' + (doneOpen ? " open" : "") + '><summary>Done today · ' + S.done.length + '</summary>' + rows(S.done) + '</details>' : ""), "c7", "dToday") +
      '<div class="d-side c5">' + box("Waiting for you", rows(S.ask.slice(0, 6), false, "Nothing waits for your answer.") + (S.ask.length > 6 ? '<a class="btn d-more" href="#you">All ' + S.ask.length + '</a>' : ""), "", "dAsk") +
      box("Coming up", rows(S.ahead.slice(0, 8), false, "Nothing in the next 14 days.")) + '</div>' +
      box("Last seven days", '<div class="d-week"><span></span>' + iso.map(function(d, i){ return '<span class="d-hd">' + (i === 6 ? "Now" : DAYS[plDay(d).getDay()]) + '</span>'; }).join("") + L.map(function(q){
        return '<a href="#board/' + q.k + '">' + disc(q.k, true) + '<span>' + esc(q.d.s) + '</span></a>' + q.days.map(function(d, i){ return dot(d.d, d.n, iso[i]); }).join(""); }).join("") + '</div>' + KEY) + '</div>';
  }
  var KEY = '<div class="d-key"><span><i class="d-dot" style="--p:100%"></i>All done</span><span><i class="d-dot" style="--p:50%"></i>Part</span><span><i class="d-dot" style="--p:0%"></i>Not done</span><span><i class="d-dot no"></i>Nothing planned</span></div>';

  /* ---------- one area ---------- */
  function card(n){
    var x = n.x, st = x && !x.path ? standOf(x) : null, asks = x ? x.dec.filter(function(d){ return !d.later && (d.kind === "question" || d.kind === "go"); }).length : 0, tags = "";
    if(asks) tags += tag("warn", "you", dashCount(asks, "answer")); if(x && x.late && !(st && st.rest)) tags += tag("bad", "late", x.late + " d late");
    if(!tags) tags = '<span>' + esc(st ? st.word : n.word || "") + '</span>';
    return '<a class="d-card" data-dname="' + esc(String(n.n).toLowerCase()) + '" href="' + esc(x ? at(x) : sHash(n.area, n.g, n.id)) + '">' + ring(n.pct) + '<span class="d-c"><b class="any" dir="auto">' + esc(n.n) + '</b>' + (n.next ? '<small dir="auto">' + esc("Next: " + n.next) + '</small>' : "") + '<span class="d-tags">' + tags + '</span></span></a>';
  }
  function areaNav(k){ return '<nav class="box d-jump" aria-label="Areas">' + LIFE_AREAS.map(function(d){ return '<a href="#board/' + d.k + '"' + (d.k === k ? ' class="on" aria-current="page"' : "") + '>' + ic(d.k) + esc(d.s) + '</a>'; }).join("") + '</nav>'; }
  function area(S, k){
    var q = S.k[k], a = q.a, iso = days7(), t = localDay(), sum = q.days.reduce(function(o, d){ o.d += d.d; o.n += d.n; return o; }, {d:0, n:0}), out = [];
    a.items.forEach(function(n){ n.area = k; });
    var P = a.items.filter(function(n){ return n.x; }), live = P.filter(function(n){ return !isClosed(n.x); }), old = P.length - live.length, aims = a.items.filter(function(n){ return n.it && n.it.kind !== "routine" && n.it.kind !== "event"; });
    if(k === "faith"){ var pr = prayers(); if(pr) out.push(box("Prayer times", pr)); }
    if(q.ask.length) out.push(box("Waiting for you · " + q.ask.length, rows(q.ask, true, ""), k === "work" && q.today.length ? "c5" : ""));
    if(k === "work" && q.today.length) out.push(box("Left today", rows(q.today, true, ""), q.ask.length ? "c7" : ""));
    var projects = "";
    if(P.length){
      var L = closed ? P : live, folds = []; L.forEach(function(n){ if(folds.indexOf(n.g) < 0) folds.push(n.g); }); if(folds.indexOf(fold) < 0) fold = "All";
      var sh = fold === "All" ? L : L.filter(function(n){ return n.g === fold; });
      projects = box("Projects · " + sh.length, (folds.length > 1 ? '<div class="d-chips">' + ["All"].concat(folds).map(function(f){ return '<button class="btn" data-dfold2="' + esc(f) + '" aria-pressed="' + (fold === f) + '">' + esc(f) + '</button>'; }).join("") + '</div>' : "") +
        '<div class="d-cards" id="dCards">' + sh.map(card).join("") + '</div><p class="dsub" id="dNone" hidden>No project has that name.</p>' + (sh.length ? "" : none("No open project.")) + (old ? '<button class="btn d-more" data-dclosed="1">' + (closed ? "Hide closed projects" : "Show " + dashCount(old, "closed project")) + '</button>' : ""), "", "dProjects",
        P.length > 6 ? '<input id="dFind" type="search" placeholder="Find a project" aria-label="Find a project" value="' + esc(find) + '">' : "");
    }
    if(k === "work") out.push(projects);
    if(q.hab.length) out.push(box("Habits", '<div class="d-list">' + q.hab.map(function(h){
      var ln = lifeNow(h.it), due = dueOn(h.it, ln.dt), on = lifeDone(h.it, ln.iso), rest = restNow(h.it, t);
      return '<div class="d-row d-hab"><button class="d-ck" data-lifetick="' + esc(h.it.id) + '" data-lifeday="' + esc(ln.iso) + '" aria-pressed="' + on + '"' + (due || on ? "" : " disabled") + ' aria-label="' + esc(h.it.n) + ' done"><i>' + ic("ok") + '</i></button><a class="d-t" href="' + esc(sHash(k, h.it.group || h.it.n, h.it.id)) + '"><b class="any" dir="auto">' + esc(h.it.n) + '</b></a>' +
        '<span class="d-when">' + esc(rest ? "Resting" : on ? "Done" : due ? specWord(h.it.start) || "Today" : "Not today") + '</span><span class="d-7">' + h.w.map(function(d, i){ return dot(d.done ? 1 : 0, d.done || (d.due && !d.today) ? 1 : 0, iso[i]); }).join("") + '</span></div>'; }).join("") + '</div>', "c7", "", '<span class="dsub">Last seven days</span>'));
    out.push(box("Coming up", rows((k === "work" ? [] : q.today.filter(function(o){ return o.edit || o.ev; })).concat(q.ahead), true, "Nothing in the next 14 days.") + '<button class="btn d-more" data-lifeadd="' + k + '">Add to ' + esc(q.d.s) + '</button>', q.hab.length ? "c5" : ""));
    if(aims.length) out.push(box("Aims and books", '<div class="d-cards">' + aims.map(card).join("") + '</div>'));
    if(k !== "work") out.push(projects);
    if(live.length > 1 || (k === "work" && live.length)) out.push(box("Timeline", '<div class="d-tl">' + pmTimeline(live.map(function(n){ return n.x; })).replace(/href="#p\/([^"]*)\/g"/g, 'href="#board/p/$1"') + '</div>'));
    return back("#board", "My life") + '<div class="d-hero sm"><h1>' + esc(q.d.n) + '</h1><p>' + (a.pct == null ? "Nothing here yet" : a.pct + "% done" + (sum.n ? " · habits " + sum.d + " of " + sum.n + " in seven days" : "")) + '</p></div>' + areaNav(k) + '<div class="d-grid">' + out.join("") + '</div>';
  }
  function back(href, word){ return '<a class="d-back" href="' + href + '">' + ic("back") + esc(word) + '</a>'; }

  /* ---------- one project, everything on one page ---------- */
  /* a redraw of the same project keeps the place on the page, the words not yet sent and the parts he opened */
  function hold(main, id){
    if(main.dataset.pid !== id || !$("dP-k")) return null;
    var h = {y:window.scrollY, v:[], f:[], s:[]};
    [].forEach.call(main.querySelectorAll(".pmadd [id],[id^=pmLk],#tdText"), function(e){ if("value" in e && e.value && !(sent === "thread" && e.id === "tdText") && !(sent === "link" && e.id.indexOf("pmLk") === 0) && !(sent === "todo" && e.closest(".pmadd"))) h.v.push([e.id, e.value]); });
    [].forEach.call(main.querySelectorAll(".fold"), function(e, i){ if(e.classList.contains("open")) h.f.push(i); });
    [].forEach.call(main.querySelectorAll("details[open]"), function(e){ h.s.push(stepOf(e)); });
    return h;
  }
  function stepOf(e){ return (e.closest("section,li,.box") || e).textContent.slice(0, 60); }      // a finished step is known by its words: its place in the list moves
  function putBack(main, h){
    if(!h) return;
    h.v.forEach(function(p){ var e = $(p[0]); if(e) e.value = p[1]; });
    var f = main.querySelectorAll(".fold"); h.f.forEach(function(i){ if(f[i]) f[i].classList.add("open"); });
    [].forEach.call(main.querySelectorAll("details"), function(e){ if(h.s.indexOf(stepOf(e)) >= 0) e.open = true; });
    if(jump && Date.now() - jump.at < 1200 && $(jump.id)) $(jump.id).scrollIntoView({block:"start"}); else window.scrollTo(0, h.y);
  }
  function project(M, id){
    var main = $("main"), held = hold(main, id), x = M.projects.filter(function(z){ return z.id === id; })[0];
    if(!x){ main.innerHTML = back("#board", "My life") + '<div class="box"><p>This project is not in the latest data.</p></div>'; return; }
    if(x.path) vPath(M, x.th.id); else vProject(M, id);
    main.dataset.pk = x.path ? "t/" + x.th.id : "p/" + x.id; main.dataset.pid = x.id;
    var k = starArea(x), g = main.querySelector(":scope > .pgrid"), b = main.querySelector(":scope > .back"), nav = document.createElement("nav");
    if(b) b.outerHTML = back("#board/" + k, areaOf(k).n);
    if(!g) return;
    g.id = "dP-o"; nav.className = "box d-jump"; nav.setAttribute("aria-label", "Parts of the project");
    nav.innerHTML = PMTAB.map(function(t){ return '<button data-dgo="dP-' + t[0] + '">' + t[1] + '</button>'; }).join("");
    g.parentNode.insertBefore(nav, g);
    [["g", pmGanttTab(x)], ["k", pmTasksTab(M, x)], ["l", pmLinksTab(x)], ["f", pmFilesTab(x)]].forEach(function(p){
      var s = document.createElement("section"); s.id = "dP-" + p[0]; s.className = "pgrid pm d-part"; s.innerHTML = p[1];
      if(p[0] !== "k") [].forEach.call(s.querySelectorAll(".pmadd"), function(e){ e.remove(); });      // one form for a new to-do, in Tasks: its fields are found by their ids
      [].forEach.call(s.querySelectorAll('h3 > a[href^="#"]'), function(e){ e.remove(); });      // those lead to the tabs of the other page
      main.appendChild(s);
    });
    putBack(main, held);
  }

  function sift(){
    var l = document.querySelectorAll("#dCards > *"), q = find.trim().toLowerCase(), n = 0;
    [].forEach.call(l, function(e){ var hit = e.getAttribute("data-dname").indexOf(q) >= 0; e.hidden = !hit; if(hit) n++; });
    if($("dNone")) $("dNone").hidden = !!n || !q;
  }
  function draw(M){
    if(!window.SKY_NEW && !$("dScene")){ var s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.id = "dScene"; s.setAttribute("viewBox", "0 0 1440 900"); s.setAttribute("preserveAspectRatio", "xMidYMax slice"); s.setAttribute("aria-hidden", "true"); s.innerHTML = SCENE; document.body.appendChild(s); }
    var r = route().split("/"), id = r.slice(2).join("/"), k = LIFE_AREAS.some(function(d){ return d.k === r[1]; }) ? r[1] : null, main = $("main"), j;
    if(r[1] === "p" && id){ try{ id = decodeURIComponent(id); }catch(e){} project(M, id); }
    else { var S = model(M); main.innerHTML = '<div id="dPage">' + (k ? area(S, k) : home(S)) + '</div>'; if(k) sift(); }
    if((j = document.querySelector(".d-jump .on"))) j.parentNode.scrollLeft = j.offsetLeft - (j.parentNode.clientWidth - j.offsetWidth) / 2;
    setTimeout(gameCheck, 0);
  }

  document.addEventListener("click", function(ev){
    var t = ev.target, x;
    if(!t.closest || route().split("/")[0] !== "board") return;
    if((x = t.closest("#main a[href^='#']"))){ spot[route()] = window.scrollY; backTo = x.classList.contains("d-back") ? x.getAttribute("href").slice(1) : null; return; }
    if((x = t.closest("[data-pmadd],[data-pmlink],[data-addtodo]"))){ sent = x.hasAttribute("data-pmadd") ? "todo" : x.hasAttribute("data-pmlink") ? "link" : "thread"; setTimeout(function(){ sent = ""; }, 0); return; }      // a form that was just sent comes back empty
    if((x = t.closest("[data-dgo]"))){ go(x.getAttribute("data-dgo")); return; }
    if((x = t.closest("[data-donly]"))){ var o = x.getAttribute("data-donly"); only = only === o ? "" : o; plDraw(); if(only) go("dAreas"); return; }
    if((x = t.closest("[data-dfold2]"))){ fold = x.getAttribute("data-dfold2"); plDraw(); return; }
    if(t.closest("[data-dclosed]")){ closed = !closed; plDraw(); return; }
    if((x = t.closest("[data-pmtd2]"))){ var td = todos[x.getAttribute("data-pmtd2")], M = plModel(); if(!td) return; pmTodoSheet(M.projects.filter(function(p){ return p.id === td.project || (td.thread && p.th && p.th.id === td.thread); })[0] || {id:"", th:null}, td.id); }
  });
  document.addEventListener("input", function(ev){ if(ev.target.id === "dFind"){ find = ev.target.value; sift(); } });
  document.addEventListener("toggle", function(ev){ if(ev.target.classList && ev.target.classList.contains("d-done")) doneOpen = ev.target.open; }, true);
  window.addEventListener("hashchange", function(){ find = ""; if(backTo && backTo === route()){ var y = spot[backTo] || 0; setTimeout(function(){ window.scrollTo(0, y); }, 0); } backTo = null; });
  function go(id){ var e = $(id); jump = {id:id, at:Date.now()}; if(e) e.scrollIntoView({block:"start", behavior:window.matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth"}); }
  return {draw:draw, model:model};
})();
