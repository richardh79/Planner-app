"use strict";
/* The star page: the whole life in one sky. The goal is one bright star, the eight areas are bands of light around it, every
   project and aim is a line of stars, every step a star with its time: lit when it is done, a ring when it is ahead, beating when
   it waits for today. sky.js draws it as a river or as a spiral (the switch on the page), trail.js says what stands where, and this
   file holds the page, the glass panel over the sky and the forms. The address holds the place, so the browser's own Back works at every level:
     #star   #star/next   #star/<area>   #star/<area>/<group>   #star/<area>/<group>/<item>
   Projects come from plModel() (the same list as the Projects page); the rest comes from life.js. */

var sWas = "", sSig = "", sLay = {side:false}, sSheet = {at:null, open:false}, sDragged = 0, sRose = 0, sRoseAt = -1e9, sTickAt = 0, sTickLast = null, sStepId = null, sParts = Object.create(null), sSent = {at:0, ids:[]};
var DOM_GROUP = {research:"Papers", patents:"Patents", teaching:"Teaching", products:"Products", recognition:"Recognition"};
var DOM_AREA = {people:"comm", certs:"know", finance:"wealth"};
var GROUP_C = {Papers:"#6f97e8", Patents:"#a883ee", Teaching:"#2fae96", Products:"#d99a2b", Recognition:"#e0708a", Admin:"#8f9bb0"};
var HUES = ["#6f97e8", "#2fae96", "#d99a2b", "#a883ee", "#e0708a", "#4aa3df", "#7fb347", "#db7d4c", "#8f9bb0"];

/* ---------- what each area holds ---------- */
function starDom(x){
  if(x.th) return x.th.dom;
  var t = String((x.p && x.p.type) || "");
  if(/patent/.test(t)) return "patents";
  if(/teach|course/.test(t)) return "teaching";
  if(/app|product|market|venture/.test(t)) return "products";
  if(/admin/.test(t)) return "admin";
  return "research";
}
function starArea(x){
  if(LS.map[x.id] && LS.map[x.id] !== "hide") return LS.map[x.id];
  if((x.p && x.p.type === "congress") || /\b(conference|congress)/i.test(x.name)) return "know";
  return DOM_AREA[starDom(x)] || "work";
}
function starGold(x){
  if(!x.th) return false;
  return /^(accepted|published|granted|awarded|won|passed|certified)/i.test(stageName(x.th));
}
function starModel(M){
  var A = Object.create(null);
  LIFE_AREAS.forEach(function(a){ A[a.k] = {k:a.k, n:a.n, s:a.s, c:a.c, groups:[], by:Object.create(null)}; });
  function put1(area, group, node){
    var a = A[area] || A.own, g = a.by[group];
    if(!g){ g = a.by[group] = {n:group, items:[]}; a.groups.push(g); }
    g.items.push(node);
  }
  var pids = Object.create(null);      // the projects and threads that have a place in the star: what an item can belong to
  M.projects.forEach(function(x){
    var s = recOf(x).status;
    if(s === "parked" || s === "dropped" || (x.th && (dropped[x.th.id] || /^dropped/i.test(x.th.tag || "")))) return;
    if(LS.map[x.id] === "hide") return;
    pids[x.id] = 1;
    var area = starArea(x), dom = starDom(x), pct = pctOf(x);
    var g = area === "work" ? (DOM_GROUP[dom] || "Admin") : /\b(conference|congress)/i.test(x.name) ? "Conferences" : dom === "certs" ? "Certifications" : dom === "people" ? "People" : (domName(dom) || "Projects");
    put1(area, g, {id:x.id, n:x.name, x:x, pct:pct, gold:starGold(x), rest:/^parked/i.test((x.th && x.th.tag) || ""),
      next:(x.p && x.p.next) || (x.th && x.th.next) || "", word:x.th ? stageName(x.th) : (stageOf(x) ? stageOf(x).label : phaseOf(x))});
  });
  /* An item that belongs to something that exists is shown inside it, not as a crystal of its own and not counted twice. A thing
     that belongs to a thing that itself belongs to another stands alone, and so does one whose parent is gone. */
  var kids = learnKids(pids);
  Object.keys(LS.items).forEach(function(k){
    var it = LS.items[k], p = lifePct(it);
    if(kids.of[it.id]) return;
    put1(it.area, it.group || it.n, {id:it.id, n:it.n, it:it, pct:p, gold:it.kind === "aim" && p === 100, next:it.next || "",
      word:it.kind === "aim" ? (it.st || [])[it.stage || 0] || "" : it.kind === "measure" ? "Target " + (it.target != null ? it.target + " " + (it.unit || "") : "not set") : whenWord(it)});
  });
  LIFE_AREAS.forEach(function(d){
    var a = A[d.k];
    a.groups.forEach(function(g, i){
      g.c = (GROUP_C.hasOwnProperty(g.n) && GROUP_C[g.n]) || HUES[i % HUES.length];
      g.items.forEach(function(n){ n.c = g.c; n.g = g.n; });
      if(d.k === "work" || g.items[0].x) g.items.sort(function(p, q){ return (p.rest - q.rest) || ((p.pct === 100) - (q.pct === 100)) || (q.pct || 0) - (p.pct || 0); });
      g.pct = mean(g.items);
    });
    if(d.k === "work"){ var ord = Object.keys(GROUP_C); a.groups.sort(function(p, q){ return ord.indexOf(p.n) - ord.indexOf(q.n); }); }
    a.items = [].concat.apply([], a.groups.map(function(g){ return g.items; }));
    a.items.forEach(function(n){ learnNode(n, kids.by[n.id] || [], d.k); });      // a path gives its crystal its own share and word
    a.groups.forEach(function(g){ g.pct = mean(g.items); });
    a.pct = mean(a.items);
  });
  return A;
}
function mean(l){ l = l.filter(function(n){ return n.pct != null; }); return l.length ? Math.round(l.reduce(function(s, n){ return s + n.pct; }, 0) / l.length) : null; }
function whenWord(it){
  if(it.kind === "book") return it.pages ? "Page " + bookPage(it) + " of " + it.pages : "Pages not set";
  if(it.kind === "routine" && restNow(it, localDay())) return "Resting until " + fmtS(restNow(it, localDay())[1]);
  var d = it.days || [], days = d.length === 7 ? "Every day" : d.map(function(i){ return DAYS[i]; }).join(", ");
  if(it.kind === "event") days = it.date ? DAYS[new Date(it.date + "T12:00:00").getDay()] + " " + fmtS(it.date) : "No date";
  else if(d.length < 7) days = [days, (it.hd || []).length ? "Hijri " + it.hd.join(", ") : "", (it.hm || []).map(function(m){ return HMONTHS[m - 1]; }).join(", ")].filter(Boolean).join(" · ");
  var t = specWord(it.start) + (it.end ? " to " + specWord(it.end) : "");
  return days + (t ? " · " + t : "");
}

/* ---------- the place ---------- */
function sEnc(s){ try{ return encodeURIComponent(s); }catch(e){ return encodeURIComponent(String(s).replace(/[\ud800-\udfff]/g, "")); } }      // half a letter in a name must not stop the page
function sHash(a, g, i){ return "#star" + (a ? "/" + sEnc(a) : "") + (g != null ? "/" + sEnc(g) : "") + (i != null ? "/" + sEnc(i) : ""); }
function sPlace(A){
  var r = route().split("/"), o = {a:A[r[1]] || null, g:null, i:null, next:r[1] === "next"}, dec = function(s){ try{ return decodeURIComponent(s); }catch(e){ return s; } };
  if(o.a && r[2]) o.g = o.a.by[dec(r[2])] || null;
  if(o.g && r[3]) o.i = o.g.items.filter(function(n){ return n.id === dec(r[3]); })[0] || null;
  if(o.g && !o.i && o.g.items.length === 1) o.i = o.g.items[0];      // a group of one opens its only item
  return o;
}
function sUp(){
  var r = route().split("/"), A = starModel(plModel()), p = sPlace(A);
  if(p.i && p.g.items.length > 1) return sHash(p.a.k, p.g.n);
  if(p.g) return sHash(p.a.k);
  return r[1] ? "#star" : null;
}
function lifeYear(){ var t = localDay(); return gameRing(gameBegan(LS.conf.began, lifeLog, t), t).n; }      // one function with the rules' ring (game.js)

/* ---------- the page ---------- */
var S_VIEWS = [["all", "All"], ["past", "Past"], ["today", "Today"], ["future", "Future"]];
var S_ICON = {river:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8c4-4 7 3 11 0s5-2 9-1M2 13c4-4 7 3 11 0s5-2 9-1M2 18c4-4 7 3 11 0s5-2 9-1"/></svg>', spiral:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12c1-2 4-1 4 1.500S12.500 18 9.500 16.500 5 11 7.500 7.500 15 4 18.500 7.500 21 16 18 20"/></svg>',
  sound:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6l-5 4z"/><path class="wav" d="M16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/></svg>'};
function vStar(M){
  var main = $("main"), A = starModel(M), p = sPlace(A), fresh = !$("sStage"), at = route();
  if(sWas !== at) { if(!sStep.keep) sStepId = null; sStep.keep = false; }
  p.day = flyToday(M); p.fly = p.next ? (p.day.length ? p.day : null) : p.i ? flySteps(p.i) : null;
  if(fresh){
    main.innerHTML = '<div class="s-page" id="sPage"><div class="s-stage" id="sStage"><canvas id="sGas" aria-hidden="true"></canvas><canvas id="sSky" tabindex="0" role="img" aria-label="Your sky: the past, today and the future of every area. Arrow keys move it, plus and minus zoom. Everything in it is also listed in the panel."></canvas></div>' +
      '<div class="s-top" id="sTop"><div class="s-crumb" id="sCrumb"></div><button class="s-ico" data-ssound="1" aria-label="Sound" aria-pressed="true">' + S_ICON.sound + '</button><button class="btn pri s-add" data-addtab="todo">Add</button></div><div class="s-say" id="sSay" role="status"></div>' +
      '<div class="s-dock" id="sDock"><div class="s-bar" id="sBar"><div class="s-seg" role="group" aria-label="Time">' + S_VIEWS.map(function(v){ return '<button data-sview="' + v[0] + '" aria-pressed="false">' + v[1] + '</button>'; }).join("") + '</div>' +
      '<div class="s-seg s-shape" role="group" aria-label="Shape of the sky">' + [["river", "River"], ["spiral", "Spiral"]].map(function(v){ return '<button data-sshape="' + v[0] + '" aria-label="' + v[1] + '" aria-pressed="false">' + S_ICON[v[0]] + '<span>' + v[1] + '</span></button>'; }).join("") + '</div></div><div class="s-panel" id="sPanel"></div></div></div>';
    sWas = ""; sSig = ""; sPanel.was = null; SKY.mount($("sStage"), {pick:sPick, view:sBar}); SKY.shape(getRaw("pl.sky") || "river"); SKY.sound(getRaw("pl.skysound") !== "0"); sGrip($("sPanel")); sBar();
  }
  main.dataset.pk = p.i && p.i.x ? (p.i.x.path ? "t/" + p.i.x.th.id : "p/" + p.i.x.id) : ""; main.dataset.pid = p.i && p.i.x ? p.i.x.id : "";      // the buttons of pm.js and "Plan" find the project here
  var W = $("sStage").clientWidth, H = $("sStage").clientHeight, over = Math.round($("sTop").getBoundingClientRect().top), sky = trailOf(M, A, p.day);
  var sig = JSON.stringify([at, W, H, over, localDay(), Math.floor(nowMin() / 5), LS.conf, sStepId, Object.keys(sParts), pmTF, pmGV, sky, p.day, p.fly, p.i ? [p.i.pct, p.i.next, p.i.word, p.i.it || recOf(p.i.x), p.i.x && [p.i.x.light, p.i.x.th, pmTodos(p.i.x), LS.map[p.i.x.id]], p.i.path && p.i.path.word] : LIFE_AREAS.map(function(a){ return A[a.k].items.map(function(n){ return [n.n, n.pct, n.gold, n.word]; }); }),
    runningNow(M.projects).length, GAME.rev, GAME.ok, lifeLog.length, Object.keys(UFILES).length, (lpTimer() || {}).id || "", getRaw("pl.away")]);
  if(sig === sSig) return;
  /* words being typed are not wiped by a redraw of the same place */
  var typing = document.activeElement; if(!fresh && sPanel.was === at && typing && $("sPanel").contains(typing) && !sGone(typing.id) && /^(INPUT|TEXTAREA|SELECT)$/.test(typing.tagName) && (typing.value || typing.tagName === "SELECT")) return;
  sSig = sig; var G = gameOf(A), gOn = !!GAME.G && !GAME.G.off;
  sky.areas.forEach(function(a){ var r = gOn && GAME.G.areas[a.k]; a.sub = r ? r.n ? gameName(r.rank) : "" : a.pct == null ? "" : a.pct + "%"; });
  FLY.steps = p.fly || []; FLY.at = p.fly ? at : "";
  if(sStepId && !sky.lines.some(function(l){ return l.id === (p.i ? p.i.id : p.next ? "todos" : null) && l.s.some(function(s){ return s.id === sStepId; }); })) sStepId = null;
  if(sSheet.at !== at) sSheet = {at:at, open:false};
  p.sky = sky; sCrumb(p); sPanel(A, p, M); SKY.set(sky); sMeasure(p, fresh);
  SKY.look({area:p.a ? p.a.k : null, group:p.g ? p.g.n : null, item:p.i ? p.i.id : null, next:p.next, step:sStepId}, fresh ? 0 : null);
  sWas = at; setTimeout(gameCheck, 0);
}
function sIx(k){ return LIFE_AREAS.map(function(a){ return a.k; }).indexOf(k); }
/* The free part of the screen: under the top bar, above the cards (phone) or beside them (wide screen). */
function sMeasure(p, jump){
  var nav = $("nav"), low = getComputedStyle(nav).position === "fixed" ? nav.offsetHeight : 0, st = $("sStage"), W = st.clientWidth, H = st.clientHeight, side = W >= 900 || W > H * 1.15, P = $("sPage"), y, bar;
  P.classList.toggle("side", side); P.classList.toggle("low", !side); y = Math.round($("sTop").getBoundingClientRect().bottom) + 4; sLay.side = side; sLay.y = y; sLay.H = H;
  P.style.setProperty("--s-nav", low + "px"); P.style.setProperty("--s-y", y + "px"); var free = H - y - low, q = sStepId && $("sPanel").querySelector(".s-step"), need = q ? q.offsetTop + q.offsetHeight + 40 : 0;      // a star in hand shows its button too
  P.style.setProperty("--s-card", (p.i ? Math.round(Math.max(200, free * .36, Math.min(need, free * .56))) : p.a || p.next ? Math.round(Math.max(170, free * .3, Math.min(need, free * .56))) : 104) + "px");
  bar = $("sBar").offsetHeight; sOpenSheet(sSheet.open);
  var card = side ? 0 : parseFloat(P.style.getPropertyValue("--s-card"));      // the glass that is pulled up covers the sky and does not move it
  SKY.region({l:0, t:y, r:side ? $("sPanel").getBoundingClientRect().left - 6 : W, b:H - low - card - bar - (side ? 22 : 14)}, jump);
}
function sCrumb(p){
  var c = [["#star", "Life"]];
  if(p.a) c.push([sHash(p.a.k), p.a.s]);
  if(p.g && (p.g.items.length > 1)) c.push([sHash(p.a.k, p.g.n), p.g.n]);
  if(p.i) c.push([null, p.i.n]);
  if(p.next) c.push([null, "Your moves"]);
  if(c.length === 1){ var f = flyStat(p.day); $("sCrumb").innerHTML = '<a class="s-moves" href="#star/next"><b>Your moves</b><small>' + f.done + ' done · ' + f.left + ' ahead</small></a>'; return; }
  $("sCrumb").innerHTML = '<a class="s-back" href="' + (sUp() || "#star") + '">‹ Back</a>' + c.map(function(x, i){
    return i < c.length - 1 ? '<a href="' + x[0] + '">' + esc(x[1]) + '</a>' : '<b class="any' + (p.i ? " it" : "") + '">' + esc(x[1]) + '</b>'; }).join('<i>›</i>');
}
/* The bar under the sky: which part of time, which shape. */
function sBar(){
  var B = $("sBar"); if(!B) return; var v = SKY.view(), s = SKY.shape();
  [].forEach.call(B.querySelectorAll("[data-sview]"), function(b){ b.setAttribute("aria-pressed", String(b.getAttribute("data-sview") === v)); });
  [].forEach.call(B.querySelectorAll("[data-sshape]"), function(b){ b.setAttribute("aria-pressed", String(b.getAttribute("data-sshape") === s)); });
  var q = document.querySelector("[data-ssound]"); if(q) q.setAttribute("aria-pressed", String(SKY.sound()));
}
function sGoal(){ openSheet('<div class="sh-k">Your life goal</div><div class="f"><textarea id="lgT" rows="4" dir="auto">' + esc(LS.conf.goal || board.apex || "") + '</textarea></div><button class="btn pri" data-lifegoalgo="1">Save</button>'); }
/* Something in the sky was tapped: an area, a kind, a line, one star, the goal, or nothing (then one level up). */
function sPick(o, at){
  if(at - sRoseAt < 700) return;      // the second tap of a double tap on the grip: the glass has just moved away from under it
  if(o === "goal"){ sGoal(); return; }
  if(!o){ if(sStepId) sStep(null); else if(sUp()) location.hash = sUp(); return; }
  if(o.group) location.hash = sHash(o.k, o.group);
  else if(o.l) sStep(o.id, o.l.href);
  else location.hash = o.href || sHash(o.k);
}
/* One star in hand: its words stand first in the panel of its project. */
function sStep(id, href){
  sStepId = id; if(href && location.hash !== href){ sStep.keep = true; location.hash = href; return; }
  plDraw(); var c = document.querySelector("#sPanel .s-scroll"); if(c && id) c.scrollTop = 0;
}
/* A step named in a list: show its star. Today's moves come from every project, so there the step leads to its own line. */
function sSee(f){
  var A = starModel(plModel()), p = sPlace(A), hit = null;
  trailOf(plModel(), A, []).lines.forEach(function(q){ q.s.forEach(function(s){ if(!hit && (p.i ? q.id === p.i.id && s.id === f.id : s.id === f.id || f.act && s.act === f.act || f.id === q.id && s.id === "today" || f.id === "task-" + q.id + "-" + s.id)) hit = [q, s]; }); });
  if(!hit) return; sSheet.open = false; sStep(hit[1].id, p.i ? null : hit[0].href);
}
function sBuzz(){ try{ if(navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(7); }catch(e){} }
function sFit(){ var P = $("sPanel"), C = P && P.querySelector(".s-scroll"); return C ? Math.min(Math.round(sLay.H * .7), C.scrollHeight + 34) : 0; }
function sOpenSheet(v){
  var P = $("sPanel"), was = sSheet.open; if(!P) return; sSheet.open = v; P.classList.toggle("open", v && !sLay.side); $("sPage").style.setProperty("--s-fit", sFit() + "px");
  var b = P.querySelector(".s-grip"); if(b){ b.setAttribute("aria-label", v ? "Close" : "Show all"); b.setAttribute("aria-expanded", String(v)); }
  if(!v && was){ var C = P.querySelector(".s-scroll"); if(C) C.scrollTop = 0; }
}


/* ---------- the panel: words and buttons for wherever he is ---------- */
function sRow(n, tag){
  var a = LIFE_AREAS.filter(function(z){ return z.k === (n.it ? n.it.area : starArea(n.x)); })[0] || LIFE_AREAS[7];
  return '<a class="s-row' + (n.rest ? " rest" : "") + '" style="--a:' + n.c + '" href="' + sHash(a.k, n.g, n.id) + '">' + (tag ? '<span class="s-tag">' + esc(tag) + '</span>' : "") +
    '<span class="s-rn any" dir="auto">' + esc(n.n) + (n.word ? '<small>' + esc(n.word) + '</small>' : "") + '</span><b>' + (n.gold ? "★" : n.pct == null ? "–" : n.pct + "%") + '</b><i style="width:' + (n.pct || 0) + '%"></i></a>';
}
function sToday(){
  var now = nowMin(), L = lifeToday();
  var ahead = lifeAhead(14).map(function(it){
    var n = dd(it.date, localDay());
    return '<div class="s-day"><a class="any" dir="auto" href="' + sHash(it.area, it.group || it.n, it.id) + '">' + esc(it.n) + '</a><span>' + (n === 1 ? "tomorrow" : esc(DAYS[new Date(it.date + "T12:00:00").getDay()] + " " + fmtS(it.date))) + (it.start ? " " + esc(specWord(it.start)) : "") + '</span></div>'; }).join("");
  if(ahead) ahead = '<h4>Coming up</h4>' + ahead;
  if(!L.length) return '<p class="note">Routines you add in any area show here with their times.</p>' + ahead;
  var next = L.filter(function(t){ return !t.done && t.from != null && t.from > now; })[0];
  var up = L.filter(function(t){ return !t.done && (t.tail || t.from == null || t.from > now || now < (t.to != null ? t.to : t.from + 20)); }).slice(0, 2);
  return (up.length ? "" : '<p class="note s-allok">Everything for today is behind you.</p>') + L.map(function(t){
    var live = t.from != null && t.from <= now && now < (t.to != null ? t.to : t.from + 20);
    return '<div class="s-day' + (lpBackHtml(t.it) ? " has-back" : "") + (t.done ? " done" : "") + (t === next ? " s-nx" : "") + (live ? " live" : "") + (up.indexOf(t) >= 0 ? " s-up" : "") + '"><button class="s-tick" data-lifetick="' + esc(t.it.id) + '" data-lifeday="' + esc(t.day) + '" aria-pressed="' + t.done + '" aria-label="' + esc(t.it.n) + ' done">' + (t.done ? "✓" : "") + '</button>' +
      '<a class="any" dir="auto" href="' + sHash(t.it.area, t.it.group || t.it.n, t.it.id) + '">' + esc(t.it.n) + '</a>' + lpOpenHtml(t.it, "lp-sm") + (t.done && gameNeeds(t.it.id) ? '<button class="g-q" data-gproof="' + esc(t.it.id) + '">Add proof</button>' : "") + '<span>' + (t.night ? t.night + " · " : "") + (live ? "now" : t.from != null ? hm(t.from) + (t.to != null ? "–" + hm(t.end) : "") : "today") + '</span>' + lpBackHtml(t.it) + '</div>';
  }).join("") + ahead;
}
/* What comes first: the next thing with its button, and four numbers. */
function sNow(p, M){
  var n = p.day.filter(function(s){ return !s.done && s.act; })[0], f = flyStat(p.day), wk = flyDays(7).reduce(function(a, b){ return a + b; }, 0), run = runningNow(M.projects).length;
  return '<div class="box s-now" style="--a:' + (n ? n.c : "var(--gold)") + '">' + (n ? '<div class="s-nxt"><a class="any" dir="auto" href="#star/next"><small>Next' + (n.sub ? " · " + esc(n.sub) : "") + '</small><b>' + esc(n.t) + '</b></a><button class="s-go" ' + n.act + '>' + esc(n.label) + '</button></div>' :
      '<div class="s-nxt"><a href="#star/next"><small>Today</small><b>' + (p.day.length ? "Everything for today is lit" : "Nothing is waiting for you") + '</b></a></div>') +
    '<div class="s-nums"><div><b>' + f.done + '</b>done today</div><div><b>' + f.left + '</b>ahead</div><div><b>' + wk + '</b>in 7 days</div><div><b>' + run + '</b>running</div></div>' +
    '<button class="s-goal" data-sgoal="1"><small>Your goal</small><span class="any" dir="auto">' + esc(LS.conf.goal || board.apex || "Write it down") + '</span></button></div>';
}
function sPanel(A, p, M){
  var Gm = GAME.G, gOn = !!Gm && !Gm.off, h = "", P = $("sPanel"), same = sPanel.was === route(), C = P.querySelector(".s-scroll"), top = same && C ? C.scrollTop : 0, held = same ? sHold(P) : null;
  if(p.next) h = sStepHtml(p) + (p.fly ? flyPanel(p.fly, M) : '<div class="box"><h3>Your moves</h3><p class="note">Nothing is waiting for you.</p>' + flyTell(null) + '</div>');
  else if(!p.a){
    var hj = hijri(new Date());
    h = sNow(p, M) + '<div class="s-deck' + (gOn ? " gon" : "") + '" id="sDeck">' + (gOn ? gameSlim(Gm) : "") + '<div class="box s-tod"><h3>Today' + (hj ? ' <small class="s-hj">' + hj.d + ' ' + HMONTHS[hj.m - 1] + ' ' + hj.y + '</small>' : "") + (LS.conf.place ? '<a data-lifeplace="1" href="' + sHash() + '">' + esc(LS.conf.place) + '</a>' : "") + '</h3>' + sToday() +
      (typeof LS.conf.lat === "number" ? "" : '<button class="btn" data-lifeplace="1">Set the place for prayer times</button>') + '</div>' + (gOn ? gameCards(Gm) : "") +
      '<div class="s-areas">' + LIFE_AREAS.map(function(d){
        var a = A[d.k];
        return '<a class="s-ac" href="' + sHash(d.k) + '" style="--a:' + d.c + '"><b>' + esc(d.s) + '</b><span>' + (a.items.length ? a.items.length + (a.pct != null ? " · " + a.pct + "%" : "") : "empty") + '</span><i style="width:' + (a.pct || 0) + '%"></i></a>'; }).join("") + '</div></div>';
  }
  else if(p.i) h = sCard(p.i, p.a, p.fly, p, M);
  else {
    var src = p.g || p.a, open = src.items.filter(function(n){ return n.pct !== 100 && !n.rest; }), pr = open.filter(function(n){ return n.x; });
    var near = pr.filter(function(n){ return n.pct >= 60; }).slice(0, 3), start = pr.filter(function(n){ return n.pct != null && n.pct <= 10; }).slice(0, 2);
    h = '<div class="box"><h3>' + esc(p.g ? p.g.n : p.a.n) + '</h3><div class="s-nums"><div><b>' + src.items.length + '</b>in all</div><div><b>' + open.length + '</b>open</div><div><b>' + src.items.filter(function(n){ return n.pct === 100; }).length + '</b>reached</div><div><b>' + (src.pct == null ? "–" : src.pct + "%") + '</b>so far</div></div>' +
      sWaits(p, src) +
      (!p.g && near.length ? '<h4>Almost there</h4>' + near.map(function(n){ return sRow(n, (100 - n.pct) + "% left"); }).join("") : "") +
      (!p.g && start.length ? '<h4>Ready to start</h4>' + start.map(function(n){ return sRow(n, "first step"); }).join("") : "") +
      (!p.g && src.items.some(function(n){ return n.it; }) ? '<h4>Routines and aims</h4>' + src.items.filter(function(n){ return n.it; }).map(function(n){ return sRow(n); }).join("") : "") +
      (!p.g && p.a.groups.some(function(g){ return g.items[0].x; }) ? '<h4>All projects</h4>' + p.a.groups.filter(function(g){ return g.items[0].x; }).map(function(g){ return '<a class="s-row" style="--a:' + g.c + '" href="' + sHash(p.a.k, g.n) + '"><span class="s-rn">' + esc(g.n) + '<small>' + g.items.length + (g.items.length === 1 ? " project" : " projects") + '</small></span><b>' + (g.pct == null ? "–" : g.pct + "%") + '</b><i style="width:' + (g.pct || 0) + '%"></i></a>'; }).join("") : "") +
      (p.g ? src.items.map(function(n, i){ return sRow(n, String(i + 1)); }).join("") : "") +
      (!p.g && !src.items.length ? lpStartersHtml(p.a) : "") +
      '<button class="btn" style="margin-top:10px" data-lifeadd="' + p.a.k + '">Add to ' + esc(p.a.s) + '</button></div>';
  }
  var foc = P.contains(document.activeElement) && document.activeElement, key = foc && ["data-lifetick", "data-spart", "data-sstep", "data-flysee"].filter(function(k){ return foc.hasAttribute(k); })[0], val = key && foc.getAttribute(key);
  P.innerHTML = '<button class="s-grip" data-sgrip="1"></button><div class="s-scroll' + (same ? "" : " s-new") + '">' + h + '</div>';
  sPanel.was = route(); sBack(P, held);
  if(same && key){ var again = [].filter.call(P.querySelectorAll("[" + key + "]"), function(b){ return b.getAttribute(key) === val; })[0]; if(again) again.focus({preventScroll:true}); }
  P.querySelector(".s-scroll").scrollTop = top;
}
/* The fields of a form that was just sent come back empty; every other field keeps its words. */
var S_FORM = {"data-pmadd":["pmText", "pmStart", "pmDue", "pmAfter"], "data-pmlink":["pmLkT", "pmLkU"], "data-lifelog":["lfRead"]};
function sGone(id){ return Date.now() - sSent.at < 1500 && sSent.ids.indexOf(id) >= 0; }
/* A redraw of the same place keeps the words not yet sent and the lists he opened. */
function sHold(P){
  var h = {v:[], d:[], f:[]};
  [].forEach.call(P.querySelectorAll("input[id],select[id]"), function(e){ if(e.value && /^(pm|td|lfRead)/.test(e.id) && !sGone(e.id)) h.v.push([e.id, e.value]); });
  [].forEach.call(P.querySelectorAll("details[open]"), function(e){ var s = e.querySelector("summary"); h.d.push(s ? s.textContent.replace(/\d+/g, "") : ""); });
  [].forEach.call(P.querySelectorAll(".fold"), function(e, i){ if(e.classList.contains("open")) h.f.push(i); });
  return h;
}
function sBack(P, h){
  if(!h) return; h.v.forEach(function(q){ var e = $(q[0]); if(e && P.contains(e)) e.value = q[1]; });
  [].forEach.call(P.querySelectorAll("details"), function(e){ var s = e.querySelector("summary"); if(s && h.d.indexOf(s.textContent.replace(/\d+/g, "")) >= 0) e.open = true; });
  var f = P.querySelectorAll(".fold"); h.f.forEach(function(i){ if(f[i]) f[i].classList.add("open"); });
}
/* What waits for him today inside an area or a kind. */
function sWaits(p, src){
  var ids = src.items.map(function(n){ return n.id; }), l = [];
  p.sky.lines.forEach(function(q){ if(q.k === p.a.k && (ids.indexOf(q.id) >= 0 || !p.g && q.id === "todos")) q.s.forEach(function(s){ if(s.press && !s.done) l.push([q, s]); }); });
  if(!l.length) return ""; l.sort(function(a, b){ return a[1].t - b[1].t; });
  return '<h4>Waits for you today · ' + l.length + '</h4>' + l.slice(0, 6).map(function(z){ return '<div class="f-row" style="--a:' + z[0].c + '"><button class="f-see" data-sstep="' + esc(z[1].id) + '" data-sline="' + esc(z[0].href) + '"><span class="any" dir="auto">' + esc(z[1].n) + '</span>' + (z[0].n !== z[1].n ? '<small class="any">' + esc(z[0].n) + '</small>' : "") + '</button>' + (z[1].act ? '<button class="btn" ' + z[1].act + '>' + esc(z[1].label) + '</button>' : "") + '</div>'; }).join("") + (l.length > 6 ? '<a class="s-more" href="#star/next">and ' + (l.length - 6) + ' more</a>' : "");
}
/* The star he tapped: what it is, when, and its button. */
function sStepHtml(p){
  var l = p.sky.lines.filter(function(z){ return p.i ? z.id === p.i.id && z.k === p.a.k : z.id === "todos"; })[0], s = l && l.s.filter(function(z){ return z.id === sStepId; })[0]; if(!s) return "";
  var f = s.ix >= 0 && p.fly ? p.fly[s.ix] : null, asked = f && f.ask && flyAsked(f.ask), who = f && !s.done ? f.sent ? "Sent, the PC records it" : f.now ? "In work" : f.quiet ? "Ahead" : FWHO[f.who] : "";
  return '<div class="s-step" style="--a:' + l.c + '"><button class="s-x" data-sstep="" aria-label="Close this step">×</button><small>' + esc((s.done && !s.sent && !s.past ? "Done · " : "") + SKY.when(s) + (who ? " · " + who : "")) + '</small><b class="any" dir="auto">' + esc(s.n) + '</b>' +
    (s.gate || s.sub ? '<p class="any">' + esc([s.gate, s.sub].filter(Boolean).join(" · ")) + '</p>' : "") + (s.est && !s.nodate ? '<p class="note">The plan gives this step no date. The place is an estimate.</p>' : "") +
    (f && f.sent && f.undo && !f.done ? '<button class="btn" data-flyundo="' + esc(f.undo) + '">Undo</button>' : s.done || s.sent ? (s.act && f && f.todo ? '<button class="btn" ' + s.act + '>Open it again</button>' : "") : f && f.href ? '<a class="s-go" data-open="' + esc(f.hid) + '" href="' + esc(linkClean(f.href)) + '" target="_blank" rel="noopener noreferrer">' + esc(f.label) + '</a>' : s.act ? '<button class="s-go" ' + s.act + '>' + (s.label === "Done" || s.label === "Reached" ? "✓ " : "") + esc(s.label) + '</button>' :
      f && f.ask ? '<button class="btn" data-flyask="' + s.ix + '"' + (asked ? " disabled" : "") + '>' + (asked ? "Asked " + esc(ago(asked)) : "Ask for it now") + '</button>' : "") + '</div>';
}
/* Where a project stands: four numbers, its phases as one bar, and the line of the last two weeks. */
function sStand(n, fly, p){
  var x = n.x, r = recOf(x), st = fly ? flyStat(fly) : null, d = r.dates || {}, l = p.sky.lines.filter(function(z){ return z.id === n.id; })[0], end = l && l.end, ph = (Array.isArray(r.phases) ? r.phases : []).filter(Boolean), cur = ph.filter(function(q){ return q.status !== "passed"; })[0], days = d.started ? Math.max(0, dd(localDay(), d.started)) : null, tr = (Array.isArray(r.trend) ? r.trend : []).map(Number).filter(isFinite), up = tr.length > 7 ? Math.round(tr[tr.length - 1] - tr[tr.length - 8]) : null;
  var num = [[n.pct == null ? "–" : n.pct + "%", "so far"], [st ? st.done + "/" + st.n : r.total ? r.passed + "/" + r.total : "–", "steps"], [days == null ? "–" : days, days === 1 ? "day in" : "days in"], isClosed(x) ? [r.closed && r.closed.date ? fmtS(r.closed.date) : "–", "closed"] : [end ? (l.endEst ? "~" : "") + fmtS(isoDay(new Date(end))) : "–", l && l.endEst && end ? "a guess" : "likely end"]];
  return '<div class="s-nums">' + num.map(function(q){ return '<div><b>' + esc(q[0]) + '</b>' + esc(q[1]) + '</div>'; }).join("") + '</div>' +
    (ph.length ? '<div class="s-where"><small>Where it stands</small><b class="any">' + (cur ? esc(cur.title) + (cur.total ? ", " + esc(cur.done || 0) + " of " + esc(cur.total) + " steps" : "") : "Every phase is passed") + '</b><div class="s-ph" role="img" aria-label="' + ph.filter(function(q){ return q.status === "passed"; }).length + ' of ' + ph.length + ' phases passed">' + ph.map(function(q){ var full = q.status === "passed"; return '<i class="' + (q === cur ? "s-cur" : "") + '" style="flex:' + Math.max(1, q.total || 0) + '"><u style="width:' + (full ? 100 : q.total ? Math.round(100 * (q.done || 0) / q.total) : 0) + '%"></u></i>'; }).join("") + '</div></div>' : "") +
    '<div class="s-chips">' + [isClosed(x) ? "" : '<span class="light ' + x.light + '"><i></i>' + esc(LIGHT[x.light] || "") + '</span>', x.late ? '<span class="chip bad">' + x.late + ' d late</span>' : "", d.due ? '<span class="chip">Due ' + esc(fmtS(d.due)) + '</span>' : "", up ? '<span class="chip' + (up > 0 ? " good" : "") + '">' + (up > 0 ? "+" : "") + up + (up === 1 ? " point" : " points") + ' in 7 days</span>' : "", r.risk_count ? '<span class="chip">' + esc(r.risk_count) + (r.risk_count === 1 ? " risk" : " risks") + '</span>' : ""].join("") + '</div>';
}
/* The parts of the project page, folded: each is drawn when it is opened. */
function sMore(M, x){
  var has = {g:"Timeline", k:"Tasks", l:"Links", f:"Files"};
  return Object.keys(has).map(function(k){
    var open = sParts[k], h = "";
    if(open){
      pmWide = Math.max(280, (sLay.side ? 380 : $("sStage").clientWidth) - 60);
      try{ var d = document.createElement("div"); d.innerHTML = k === "g" ? pmGanttTab(x) : k === "k" ? pmTasksTab(M, x) : k === "l" ? pmLinksTab(x) : pmFilesTab(x); }finally{ pmWide = 0; }
      if(k !== "k") [].forEach.call(d.querySelectorAll(".pmadd"), function(e){ e.remove(); });      // one form for a new to-do, in Tasks: its fields are found by their ids
      [].forEach.call(d.querySelectorAll('h3 > a[href^="#"]'), function(e){ e.remove(); }); h = '<div class="pm s-part">' + d.innerHTML + '</div>';
    }
    return '<div class="s-fold' + (open ? " on" : "") + '"><button data-spart="' + k + '" aria-expanded="' + !!open + '">' + has[k] + '</button>' + h + '</div>'; }).join("");
}
function sCard(n, a, fly, p, M){
  var linked = !!(n.path && n.path.n), h = '<div class="box s-card" style="--a:' + n.c + '"><h3>' + esc(a.s) + (n.g !== n.n ? " · " + esc(n.g) : "") + '</h3><h1 class="any" dir="auto">' + esc(n.n) + '</h1>' + sStepHtml(p);
  if(linked) h += lpTotal(n) + learnHtml(n);      // the path first, right under the title and the total
  function track(st, ix, attr){
    return '<div class="s-track">' + st.map(function(s, i){ return '<button class="' + (i < ix ? "done" : i === ix ? "now" : "") + '" ' + attr(i) + '>' + esc(s) + '</button>'; }).join("") + '</div><p class="note">Tap a stage to update it.</p>';
  }
  if(n.x){
    var x = n.x, t = x.th, ix = t ? stageIx(t) : -1, dt = x.p && x.p.rec && x.p.rec.dates && x.p.rec.dates.due;
    if(!linked) h += sStand(n, fly, p);
    if(n.next) h += '<div class="s-next"><small>Next step</small><span class="any" dir="auto">' + esc(n.next) + '</span></div>';
    if(x.dec && x.dec.length){ var now = x.dec.filter(function(z){ return !z.later || z.stale; }); if(now.length) h += '<h4>Needs you · ' + now.length + '</h4>' + now.map(function(z){ return drow(z, false); }).join(""); }
    if(!linked && fly) h += flyHead(fly, x, n.pct);
    if(linked){}
    else if(t && (t.st || []).length) h += '<h4>Stage</h4>' + track(t.st, ix, function(i){ return 'data-stage="' + esc(t.id) + ":" + i + '"'; });
    else if(n.word) h += '<p class="stage">' + esc(n.word) + '</p>';
    if(!linked) h += learnHtml(n);
    var f = [["Progress", n.pct == null ? "Not set" : n.pct + "%"]];
    if(dt) f.push(["Due", fmtS(dt)]);
    if(t && t.who) f.push(["With", cleanWho(t)]);
    if(x.dec && x.dec.length) f.push(["Waits on you", String(x.dec.length)]);
    if(t && doDate(t)) f.push(["Your day for it", fmtS(doDate(t))]);
    h += '<div class="s-facts">' + f.map(function(q){ return '<div><small>' + q[0] + '</small><b class="any">' + esc(q[1]) + '</b></div>'; }).join("") + '</div>' + sMore(M, x) +
      '<div class="f"><label>Area</label><select data-lifemap="' + esc(x.id) + '">' + LIFE_AREAS.map(function(z){ return '<option value="' + z.k + '"' + (z.k === a.k ? " selected" : "") + '>' + esc(z.n) + '</option>'; }).join("") + '<option value="hide">Hide for now</option></select></div>' +
      '<div class="btns"><a class="btn" href="#' + (x.path ? "t/" + encodeURIComponent(t.id) : "p/" + encodeURIComponent(x.id)) + '">Open the full page</a></div>' + flyTell(x) + gameItemHtml(n, a);
  } else {
    var it = n.it, iso = lifeNow(it).iso;
    if(it.url) h += '<div class="btns lp-top">' + lpOpenHtml(it, "pri") + '</div>' + lpBackHtml(it);
    if(it.kind === "aim" && !linked){ if(fly) h += flyBar(flyStat(fly), "stages reached."); h += track(it.st || [], it.stage || 0, function(i){ return 'data-lifestage="' + esc(it.id) + ":" + i + '"'; }); }
    else if(it.kind === "book") h += lpRowBook((pathBuild([it], {}, localDay()).books[0]), lpTimer());
    else if(it.kind === "measure"){
      var L = LS.logs[it.id] || [], last = L[L.length - 1];
      h += '<div class="s-facts"><div><small>Latest</small><b>' + (last ? esc(last.v) + " " + esc(it.unit || "") : "None yet") + '</b></div><div><small>Target</small><b>' + (it.target != null ? esc(it.target) + " " + esc(it.unit || "") : "Not set") + '</b></div></div>' +
        '<div class="f"><label>New reading' + (it.unit ? " (" + esc(it.unit) + ")" : "") + '</label><input id="lfRead" type="number" step="0.1" inputmode="decimal"></div><button class="btn pri" data-lifelog="' + esc(it.id) + '">Save reading</button>';
    } else {
      var pt = timesOn(new Date()), from = specMin(it.start, pt), to = specMin(it.end, pt), due = dueOn(it, lifeNow(it).dt), kept = Object.keys(LS.done[it.id] || {}).filter(function(k){ return LS.done[it.id][k]; }), m30 = isoDay(dayBack(30));
      h += '<p class="stage">' + esc(whenWord(it)) + (due && from != null ? " · today " + hm(from) + (to != null ? "–" + hm(to) : "") : "") + '</p>' +
        (it.kind === "event" ? "" : '<div class="s-week">' + weekOf(it).map(function(d){ return '<div class="' + (d.done ? "done" : d.due && !d.today ? "miss" : d.due ? "open" : "") + '"><i></i>' + DAYS[d.day].charAt(0) + '</div>'; }).join("") + '</div>' +
          '<div class="s-facts"><div><small>Kept, last 30 days</small><b>' + kept.filter(function(k){ return k > m30; }).length + '</b></div><div><small>Kept in all</small><b>' + kept.length + '</b></div></div>') +
        (it.remind && (alarmOf(it.al) || []).length ? '<p class="note">Reminders: ' + esc(it.al) + '</p>' : "") +
        (it.kind === "event" && !due || (it.kind === "routine" && restNow(it, localDay()) && !lifeDone(it, iso)) ? "" : '<button class="btn ' + (lifeDone(it, iso) ? "on" : "pri") + '" data-lifetick="' + esc(it.id) + '" data-lifeday="' + esc(iso) + '">' + (lifeDone(it, iso) ? "✓ Done today, tap to undo" : "Mark today done") + '</button>');
    }
    if(it.next) h += '<div class="s-next"><small>Next step</small><span class="any" dir="auto">' + esc(it.next) + '</span></div>';
    h += lpRestHtml(it) + (linked ? "" : learnHtml(n));
    h += '<div class="btns" style="margin-top:12px"><button class="btn" data-lifeedit="' + esc(it.id) + '">Edit</button></div>' + gameItemHtml(n, a);
  }
  return h + '</div>';
}


/* ---------- adding and editing ---------- */
function lifeSheet(area, id, pre){
  var it = (id && LS.items[id]) || {area:area || "own", kind:"routine", days:[0,1,2,3,4,5,6]}, k;
  if(!id && pre){ it = {area:it.area, kind:"routine", days:[0,1,2,3,4,5,6]}; Object.keys(pre).forEach(function(q){ it[q] = pre[q]; }); if(pre.kind && pre.kind !== "routine" && !pre.days) it.days = []; }
  k = it.kind;
  var parents = lifeParents(id), emptyArea = !id && !pre && starModel(plModel())[it.area].items.length === 0;      // an empty area offers its starters here too
  var opt = function(v, w, cur){ return '<option value="' + v + '"' + (v === cur ? " selected" : "") + '>' + esc(w) + '</option>'; };
  openSheet('<div class="sh-k">' + (id ? "Edit" : k === "book" ? "Add a book" : "Add to your life") + '</div>' + (emptyArea ? lpStartersHtml({k:it.area}) : "") + '<div class="f"><label>Name</label><input id="lfN" dir="auto" value="' + esc(it.n || "") + '"></div>' +
    '<div class="f"><label>Area</label><select id="lfA">' + LIFE_AREAS.map(function(a){ return opt(a.k, a.n, it.area); }).join("") + '</select></div>' +
    '<div class="f"><label>What it is</label><select id="lfK">' + opt("routine", "A routine on certain days", k) + opt("aim", "An aim with stages", k) + opt("measure", "A number to move", k) + opt("event", "One date, such as an exam", k) + opt("book", "A book to read", k) + '</select></div>' +
    '<div data-lk="routine"><div class="f"><label>Days</label><div class="s-days">' + DAYS.map(function(d, i){ return '<label><input type="checkbox" value="' + i + '"' + ((it.days || []).indexOf(i) >= 0 ? " checked" : "") + '><span>' + d + '</span></label>'; }).join("") + '</div></div>' +
    '<details class="s-hij"' + ((it.hd || []).length || (it.hm || []).length || it.fast ? " open" : "") + '><summary>Hijri days</summary><div class="f"><label>Days of the Hijri month</label><input id="lfHd" value="' + esc((it.hd || []).join(", ")) + '" placeholder="1, 15"></div>' +
    '<div class="f"><label>Whole Hijri months</label><div class="s-mon">' + HMONTHS.map(function(m, i){ return '<label><input type="checkbox" value="' + (i + 1) + '"' + ((it.hm || []).indexOf(i + 1) >= 0 ? " checked" : "") + '><span>' + m + '</span></label>'; }).join("") + '</div></div>' +
    '<label class="s-chk"><input id="lfF" type="checkbox"' + (it.fast ? " checked" : "") + '> A fast: skip the Eids and 11 to 13 Dhul Hijjah</label></details></div>' +
    '<div data-lk="event"><div class="f"><label>Date</label><input id="lfD" type="date" value="' + esc(it.date || "") + '"></div></div><div data-lk="routine event">' +
    '<div class="s-two"><div class="f"><label>From</label><input id="lfS" value="' + esc(it.start || "") + '" placeholder="11 pm or asr"></div><div class="f"><label>To</label><input id="lfE" value="' + esc(it.end || "") + '" placeholder="7:30 am or asr+30"></div></div>' +
    '<label class="s-chk"><input id="lfR" type="checkbox"' + (it.remind ? " checked" : "") + '> Remind me</label><div class="f"><label>When to remind (empty: at the start)</label><input id="lfAl" value="' + esc(it.al || "") + '" placeholder="start-45, eve 22:00"></div></div>' +
    '<div data-lk="book"><div class="s-two"><div class="f"><label for="lfP">Pages</label><input id="lfP" type="text" inputmode="numeric" autocomplete="off" dir="ltr" value="' + esc(it.pages || "") + '" placeholder="320"></div><div class="f"><label for="lfBy">Author (optional)</label><input id="lfBy" dir="auto" value="' + esc(it.by || "") + '" placeholder="A. Writer"></div></div></div>' +
    '<div data-lk="aim"><div class="f"><label>Stages, separated by commas</label><input id="lfSt" dir="auto" value="' + esc((it.st || ["Not started", "Planned", "Under way", "Done"]).join(", ")) + '"></div></div>' +
    '<div data-lk="measure"><div class="s-two"><div class="f"><label>Target</label><input id="lfT" type="number" step="0.1" value="' + esc(it.target == null ? "" : it.target) + '"></div><div class="f"><label>Unit</label><input id="lfU" value="' + esc(it.unit || "") + '" placeholder="kg"></div></div></div>' +
    '<div data-lk="routine aim event book"><div class="f"><label for="lfL">Link it opens (optional, https)</label><input id="lfL" type="url" inputmode="url" autocomplete="off" value="' + esc(it.url || "") + '" placeholder="https://example.com/my-book"></div></div>' +
    '<div class="f"><label for="lfOf">Belongs to (optional)</label><select id="lfOf"><option value="">Nothing: on its own</option>' + parents.map(function(q){ return '<option value="' + esc(q[0]) + '"' + (q[0] === it.of ? " selected" : "") + '>' + esc(q[1]) + '</option>'; }).join("") + '</select></div>' +
    '<div class="f"><label>Group (optional)</label><input id="lfG" dir="auto" value="' + esc(it.group || "") + '"></div><div class="f"><label>Next step (optional)</label><input id="lfX" dir="auto" value="' + esc(it.next || "") + '"></div>' +
    '<div class="btns"><button class="btn pri" data-lifesave="' + esc(id || "") + '">Save</button>' + (id ? '<button class="btn warnb" data-lifedrop="' + esc(id) + '">Remove</button>' : "") + '</div>');
  lifeKind();
}
/* What an item can belong to: every thing on the star except the item itself. [id, name] */
function lifeParents(self){
  var A = starModel(plModel()), out = [];
  LIFE_AREAS.forEach(function(a){ A[a.k].items.forEach(function(n){ if(n.id !== self && out.length < 300) out.push([n.id, a.s + ": " + n.n]); }); });
  return out;
}
var LF_HINT = {routine:"Walk after dinner", aim:"Finish the course", measure:"Practice test", event:"Exam day", book:"The title of the book"};
function lifeKind(){ var k = $("lfK").value; if($("lfN")) $("lfN").placeholder = LF_HINT[k] || ""; [].forEach.call(document.querySelectorAll("#sheet [data-lk]"), function(e){ e.style.display = e.getAttribute("data-lk").split(" ").indexOf(k) >= 0 ? "" : "none"; }); }
/* What is wrong stays written beside the field until it is put right: a passing message hides behind the phone keyboard. */
function lfBad(id, msg){
  [].forEach.call(document.querySelectorAll("#sheet .f-bad"), function(e){ e.remove(); });
  var i = id === "lfDays" ? document.querySelector("#sheet .s-days") : $(id), p = document.createElement("p"), shut = i.closest("details");
  if(shut) shut.open = true;
  p.className = "f-bad"; p.setAttribute("role", "alert"); p.textContent = "Not saved yet. " + msg;
  (i.closest(".s-two") || i.closest(".f") || i).insertAdjacentElement("afterend", p);
  if(i.focus) i.focus(); p.scrollIntoView({block:"center"});
}
function lifeSave(id){
  var n = $("lfN").value.trim(), k = $("lfK").value; if(!n){ lfBad("lfN", "Give it a name."); return; }
  var o = {op:"set", id:id || slug(n) + "-" + Date.now().toString(36).slice(-5), n:n, area:$("lfA").value, kind:k, group:$("lfG").value.trim(), next:$("lfX").value.trim()};
  var old = (id && LS.items[id]) || {}, lk = $("lfL") && k !== "measure" ? $("lfL").value.trim() : "", of = $("lfOf").value;
  if(lk && !linkClean(lk)){ lfBad("lfL", "A link starts with https:// and has no spaces."); return; }
  if(lk || old.url) o.url = lk ? linkClean(lk) : "";
  if(of || old.of) o.of = of === o.id ? "" : of;
  if(k === "book"){
    var pgs = /^\d+$/.test(numIn($("lfP").value)) ? Math.floor(+numIn($("lfP").value)) : 0;
    if(!(pgs >= 1 && pgs <= 5000)){ lfBad("lfP", "Pages are a whole number from 1 to 5000."); return; }
    o.pages = pgs; o.by = $("lfBy").value.trim();
  }
  if(k === "routine" || k === "event"){
    if(k === "routine"){
      var picked = function(sel){ return [].map.call(document.querySelectorAll("#sheet " + sel + " input:checked"), function(c){ return +c.value; }); };
      o.days = picked(".s-days"); o.hm = picked(".s-mon"); o.fast = $("lfF").checked;
      o.hd = $("lfHd").value.split(/[^0-9]+/).filter(Boolean).map(Number);
      if(o.hd.some(function(d){ return d < 1 || d > 30; })){ lfBad("lfHd", "Hijri days are 1 to 30."); return; }
    } else { o.date = $("lfD").value; if(!o.date){ lfBad("lfD", "Pick the date."); return; } }
    o.al = $("lfAl").value.toLowerCase().split(/[,\u060c]/).map(function(s){ var m = /^\s*(eve\s+(?=\S))?(.*)$/.exec(s); return m[2].trim() ? (m[1] ? "eve " : "") + timeIn(m[2]) : ""; }).filter(Boolean).join(", ");
    if(!alarmOf(o.al)){ lfBad("lfAl", "A reminder is like start-45, 10 pm or eve 22:00."); return; }
    o.start = timeIn($("lfS").value); o.end = timeIn($("lfE").value); o.remind = $("lfR").checked;
    var ref = {fajr:1, sunrise:1, dhuhr:1, asr:1, maghrib:1, isha:1};
    if(k === "routine" && !o.days.length && !o.hd.length && !o.hm.length){ lfBad("lfDays", "Pick at least one day."); return; }
    var odd = o.start && specMin(o.start, ref) == null ? "lfS" : o.end && specMin(o.end, ref) == null ? "lfE" : "";
    if(odd){ lfBad(odd, "Write a time like 11 pm, 23:00, asr or asr+20."); return; }
  }
  if(k === "aim"){ o.st = $("lfSt").value.split(/[,،]/).map(function(s){ return s.trim(); }).filter(Boolean); if(o.st.length < 2 || o.st.length > 20 || o.st.some(function(s){ return s.length > 80; })){ lfBad("lfSt", "An aim needs 2 to 20 stages with short names."); return; } if(id) o.stage = Math.min((LS.items[id] || {}).stage || 0, o.st.length - 1); }
  if(k === "measure"){ o.target = $("lfT").value === "" ? null : +$("lfT").value; o.unit = $("lfU").value.trim(); }
  closeSheet(); lifeWrite(o, id ? "Saved." : "Added.");
}
document.addEventListener("change", function(ev){
  if(ev.target.id === "lfK") lifeKind();
  var m = ev.target.getAttribute && ev.target.getAttribute("data-lifemap");
  if(m){ var to = ev.target.value; lifeWrite({op:"map", id:m, area:to}, to === "hide" ? "Hidden. It is at the end of the Projects page." : "Moved."); location.hash = to === "hide" ? sUp() || "#star" : sHash(to); }
});
document.addEventListener("click", function(ev){
  var t = ev.target, x;
  if(!t.closest) return;
  if(t.closest("[data-sgrip]")){ if(Date.now() - sDragged > 120){ sRose = Date.now(); sToggle(!sSheet.open); } return; }
  if((x = t.closest("[data-lifetick]"))){
    /* the list moves up after a tick: a second tap of the same double tap must not mark the one that took its place */
    if(Date.now() - sTickAt < (x.hasAttribute("data-bundo") ? 250 : 700)){      // Undo on the balance page stands in a place of its own: a quick one is meant
      plToast("Counted once. Tap again to tick the next one."); return; }
    /* the next routine slides into the place of the one just ticked: a tap soon after, on a different routine in that same place, is the same tap */
    var rc = x.getBoundingClientRect(), tk = x.getAttribute("data-lifetick") + "|" + (x.getAttribute("data-lifeday") || "");
    if(sTickLast && Date.now() - sTickLast.at < 1800 && sTickLast.k !== tk){
      var ov = Math.min(rc.bottom, sTickLast.b) - Math.max(rc.top, sTickLast.t); if(ov > Math.min(rc.height, sTickLast.b - sTickLast.t) * .5){ plToast("Counted once. Tap again to tick the next one."); return; }
    }
    sTickLast = {at:Date.now(), k:tk, t:rc.top, b:rc.bottom};
    sTickAt = Date.now(); if(route() === "today") vToday.keep[x.getAttribute("data-lifetick")] = 1;
    var id = x.getAttribute("data-lifetick"), it = LS.items[id], day = x.getAttribute("data-lifeday") || (it ? lifeNow(it).iso : localDay());      // the day it belongs to, as the button showed it
    if(it && !lifeDone(it, day) && $("sStage"))sBuzz(); if(it && !lifeDone(it, day) && gameProofable(id)) UI.link = {ref:id, label:"Add proof"}; if(it) lifeWrite({op:"done", id:id, day:day, undo:lifeDone(it, day) || undefined}, "Saved."); return; }
  if((x = t.closest("[data-lifestage]"))){ var s = x.getAttribute("data-lifestage").split(":"); lifeWrite({op:"set", id:s[0], stage:+s[1]}, "Stage saved."); return; }
  if((x = t.closest("[data-lifelog]"))){ var v = parseFloat($("lfRead").value); if(isNaN(v)){ $("lfRead").focus(); return; } lifeWrite({op:"log", id:x.getAttribute("data-lifelog"), day:localDay(), v:v}, "Reading saved."); return; }
  if((x = t.closest("[data-lifeshow]"))){ lifeWrite({op:"map", id:x.getAttribute("data-lifeshow"), area:""}, "Shown again."); return; }
  if((x = t.closest("[data-lifeadd]"))){ lifeSheet(x.getAttribute("data-lifeadd")); return; }
  if((x = t.closest("[data-lifeedit]"))){ lifeSheet(null, x.getAttribute("data-lifeedit")); return; }
  if((x = t.closest("[data-lifesave]"))){ lifeSave(x.getAttribute("data-lifesave")); return; }
  if((x = t.closest("[data-lifedrop]"))){ closeSheet(); location.hash = sUp() || "#star"; lifeWrite({op:"drop", id:x.getAttribute("data-lifedrop")}, "Removed."); return; }
  if(t.closest("[data-lifeplace]")){
    ev.preventDefault();
    openSheet('<div class="sh-k">Prayer times</div><div class="f"><label>Place</label><input id="lpN" value="' + esc(LS.conf.place || "") + '"></div><div class="s-two"><div class="f"><label>Latitude</label><input id="lpA" type="number" step="any" value="' + esc(LS.conf.lat == null ? "" : LS.conf.lat) + '"></div><div class="f"><label>Longitude</label><input id="lpO" type="number" step="any" value="' + esc(LS.conf.lng == null ? "" : LS.conf.lng) + '"></div></div>' +
      '<div class="btns"><button class="btn pri" data-lifeplacego="1">Save</button><button class="btn" data-lifehere="1">Use where I am</button></div><p class="note">Umm al-Qura times, worked out on this device. The place is kept only in your private repository.</p>');
    return;
  }
  if(t.closest("[data-lifehere]")){
    if(navigator.geolocation) navigator.geolocation.getCurrentPosition(function(g){ if($("lpA")){ $("lpA").value = g.coords.latitude.toFixed(1); $("lpO").value = g.coords.longitude.toFixed(1); } }, function(){ plToast("The device did not give a place."); });
    return;
  }
  if(t.closest("[data-lifeplacego]")){
    var la = parseFloat($("lpA").value), lo = parseFloat($("lpO").value);
    if(!(Math.abs(la) <= 66) || !(Math.abs(lo) <= 180)){ plToast("Latitude and longitude, please."); return; }
    var pn = $("lpN").value.trim(); closeSheet(); lifeWrite({op:"conf", v:{lat:la, lng:lo, place:pn}}); return;
  }
  if(t.closest("[data-lifegoalgo]")){ var gl = $("lgT").value.trim(); closeSheet(); if(gl) lifeWrite({op:"conf", v:{goal:gl}}); return; }
});

/* ---------- the grip, the keys and the look ---------- */
function sGrip(P){
  var gr = null;
  P.addEventListener("click", function(e){ if(Date.now() - sRose < 350){ e.preventDefault(); e.stopPropagation(); } }, true);
  P.addEventListener("pointerdown", function(e){ if(sLay.side || !e.target.closest(".s-grip")) return; gr = {y:e.clientY, h:P.offsetHeight, m:0}; P.setPointerCapture(e.pointerId); });
  P.addEventListener("pointermove", function(e){ if(!gr) return; gr.m = gr.y - e.clientY; if(Math.abs(gr.m) > 6){ P.classList.add("held"); P.style.height = Math.max(90, Math.min(window.innerHeight * .8, gr.h + gr.m)) + "px"; } });
  function drop(e){ if(!gr) return; sRoseAt = e.timeStamp; var m = gr.m; gr = null; P.classList.remove("held"); P.style.height = ""; sDragged = sRose = Date.now(); sToggle(Math.abs(m) <= 6 ? !sSheet.open : Math.abs(m) > 40 ? m > 0 : sSheet.open); }
  P.addEventListener("pointerup", drop); P.addEventListener("pointercancel", drop);
}
function sToggle(v){ sSheet.open = v; sOpenSheet(v); if($("sStage")){ sMeasure({i:sPlace(starModel(plModel())).i, a:/^star\/./.test(route())}); } }
/* The device can change from dark to bright by itself: draw the page again. */
function sRedraw(){ if(typeof route === "function" && /^star/.test(route()) && $("sStage")){ sSig = ""; plDraw(); } }
if(document.fonts && document.fonts.ready) document.fonts.ready.then(sRedraw);      // the names in the sky are measured by their letters
new MutationObserver(function(){ if(document.documentElement.dataset.theme !== "dark") sRedraw(); }).observe(document.documentElement, {attributes:true, attributeFilter:["data-theme"]});
document.addEventListener("click", function(ev){
  var t = ev.target, x; if(!t.closest || !$("sStage")) return;
  if((x = t.closest("[data-sview]"))){ if(/^star\/./.test(route())){ SKY.view(x.getAttribute("data-sview")); location.hash = "#star"; } else SKY.view(x.getAttribute("data-sview")); return; }
  if((x = t.closest("[data-sshape]"))){ putRaw("pl.sky", SKY.shape(x.getAttribute("data-sshape"))); sBar(); return; }
  if(t.closest("[data-ssound]")){ putRaw("pl.skysound", SKY.sound(!SKY.sound()) ? "1" : "0"); sBar(); return; }
  if(t.closest("[data-sgoal]")){ sGoal(); return; }
  if((x = t.closest("[data-sstep]"))){ sStep(x.getAttribute("data-sstep") || null, x.getAttribute("data-sline")); return; }
  if((x = t.closest("[data-spart]"))){ var k = x.getAttribute("data-spart"); if(sParts[k]) delete sParts[k]; else sParts[k] = 1; plDraw(); return; }
});
document.addEventListener("click", function(ev){ var b = ev.target.closest && ev.target.closest("#sPanel [data-pmadd],#sPanel [data-pmlink],#sPanel [data-lifelog]"); if(b) sSent = {at:Date.now(), ids:S_FORM[Object.keys(S_FORM).filter(function(k){ return b.hasAttribute(k); })[0]]}; }, true);
document.addEventListener("keydown", function(e){
  if(!/^star/.test(route()) || !$("sStage") || $("sheet").classList.contains("on") || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.altKey || e.ctrlKey || e.metaKey) return;
  var d = {ArrowLeft:[60, 0], ArrowRight:[-60, 0], ArrowUp:[0, 60], ArrowDown:[0, -60]}[e.key];
  if(e.key === "Escape"){ if(sStepId) sStep(null); else if(sUp()) location.hash = sUp(); }
  else if(e.key === "+" || e.key === "=") SKY.zoom(1.4);
  else if(e.key === "-") SKY.zoom(1 / 1.4);
  else if(d && !($("sPanel").contains(e.target) && d[1])){ e.preventDefault(); SKY.pan(d[0], d[1]); }
});
