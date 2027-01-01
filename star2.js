"use strict";
/* The star page: the whole life in one sky. The goal is one bright star, the eight areas are bands of light around it, every
   project and aim is a line of stars, every step a star with its time: lit when it is done, a ring when it is ahead, beating when
   it waits for today. sky.js draws it as a river or as a spiral (the switch on the page), trail.js says what stands where, and this
   file holds the page, the glass panel over the sky and the forms. The address holds the place, so the browser's own Back works at every level:
     #star   #star/next   #star/<area>   #star/<area>/<group>   #star/<area>/<group>/<item>
   Projects come from plModel() (the same list as the Projects page); the rest comes from life.js. */

var sWas = "", sSig = "", sLay = {side:false}, sSheet = {at:null, open:false}, sDragged = 0, sRose = 0, sRoseAt = -1e9, sTickAt = 0, sTickLast = null, sStepId = null, sParts = Object.create(null), sSent = {at:0, ids:[]}, sShut = false, sBare = false, sIn = null, sIn0 = "", sPhase = null, sFrom = null, sPlanet = null, sSys = null, sKeep = false, sCam = null;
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
  eye:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  planets:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="10" ry="4.6" transform="rotate(-28 12 12)"/></svg>',
  sound:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6l-5 4z"/><path class="wav" d="M16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/></svg>'};
/* The sky lies behind every page. On the star page it is alive; on the others it is one still picture under the glass. */
function sSky(){
  if($("sStage")) return; var d = document.createElement("div"); d.className = "s-stage"; d.id = "sStage";
  d.innerHTML = '<canvas id="sGas" aria-hidden="true"></canvas><canvas id="sSky" role="img" aria-label="Your sky: the past, today and the future of every area. Arrow keys move it, plus and minus zoom. Everything in it is also listed in the panels."></canvas>';
  document.body.insertBefore(d, document.body.firstChild); SKY.mount(d, {drawn:sRuns, pick:sPick, view:sBar, lean:function(n){ putRaw("pl.skylean", String(n)); }, into:sInto, out:sOut, planet:function(k){ sKeep = true; sPlanet = k; sStepId = null; sSig = ""; plDraw(); }}); SKY.shape(getRaw("pl.sky") || "river"); SKY.sound(getRaw("pl.skysound") !== "0"); SKY.lean((+getRaw("pl.skylean") || 0) - 1);      // each opening tries one step better than the last one ended
}
/* The new sky has drawn its first picture, so it runs: the count of openings that failed (skypick.js) starts again. */
function sRuns(){ putRaw("pl.newsky.try", "0"); }
function sBehind(M){
  var on = !document.body.classList.contains("starry") && !document.body.classList.contains("hung"); document.body.classList.toggle("skied", on); 
  if(document.body.classList.contains("starry")) return; document.body.classList.remove("s-deep", "s-bare"); if(!on){ sRuns(); if($("sStage")) $("sStage").hidden = true; return; }
  try{ sSky(); $("sStage").hidden = false; $("sSky").tabIndex = -1; SKY.calm(true); sIn = null; var sky = trailOf(M, starModel(M), []), sig = JSON.stringify([localDay(), $("sStage").clientWidth, $("sStage").clientHeight, sky]); if(sig !== sBehind.sig){ sBehind.sig = sig; SKY.set(sky); SKY.region({l:0, t:0, r:$("sStage").clientWidth, b:$("sStage").clientHeight}, true); } }catch(e){}      // the picture is never worth a broken page
}
function vStar(M){
  sSky(); $("sStage").hidden = false; var calm = SKY.calm(); SKY.calm(false); $("sSky").tabIndex = 0;
  var main = $("main"), A = starModel(M), p = sPlace(A), fresh = !$("sPage"), at = route(), moved;
  if(sWas !== at){ if(!sStep.keep) sStepId = null; sStep.keep = false; sShut = false; sIn = null; sPlanet = null; if(/^star\/./.test(at)) sBare = false; }
  p.day = flyToday(M); p.fly = p.next ? (p.day.length ? p.day : null) : p.i ? flySteps(p.i) : null;
  if(fresh){
    main.innerHTML = '<div class="s-page" id="sPage">' +
      '<div class="s-top" id="sTop"><div class="s-crumb" id="sCrumb"></div><button class="s-ico" data-sbare="1" aria-label="Only the sky">' + S_ICON.eye + '</button><button class="s-ico" data-ssound="1" aria-label="Sound" aria-pressed="true">' + S_ICON.sound + '</button><button class="btn pri s-add" data-addtab="todo">Add</button></div><div class="s-say" id="sSay" role="status"></div>' +
      '<div class="s-bar" id="sBar"><div class="s-seg" role="group" aria-label="Time">' + S_VIEWS.map(function(v){ return '<button data-sview="' + v[0] + '" aria-pressed="false">' + v[1] + '</button>'; }).join("") + '</div>' +
      '<div class="s-seg s-shape" role="group" aria-label="Shape of the sky">' + [["river", "River"], ["spiral", "Spiral"]].map(function(v){ return '<button data-sshape="' + v[0] + '" aria-label="' + v[1] + '" aria-pressed="false">' + S_ICON[v[0]] + '<span>' + v[1] + '</span></button>'; }).join("") + '</div></div>' +
      '<div class="s-panel" id="sPanel"><div class="s-glass" id="sGlass"><button class="s-grip" data-sgrip="1"></button><div class="s-hd"><span class="any" dir="auto" id="sHd"></span><b id="sHdP"></b><button class="s-x" data-sshut="1" aria-label="Close and see the sky">×</button></div><div class="s-scroll"></div></div><button class="s-orb" id="sOrb" tabindex="-1" aria-hidden="true"></button></div>' +
      '<button class="s-pill" id="sPill" data-sshut="0"></button></div>';
    sWas = ""; sSig = ""; sPanel.was = null; sGrip($("sPanel")); sBar();
  }
  main.dataset.pk = p.i && p.i.x ? (p.i.x.path ? "t/" + p.i.x.th.id : "p/" + p.i.x.id) : ""; main.dataset.pid = p.i && p.i.x ? p.i.x.id : "";      // the buttons of pm.js and "Plan" find the project here
  var W = $("sStage").clientWidth, H = $("sStage").clientHeight, over = Math.round($("sTop").getBoundingClientRect().top), sky = trailOf(M, A, p.day);
  var sig = JSON.stringify([at, W, H, over, localDay(), Math.floor(nowMin() / 5), LS.conf, sStepId, sIn, sShut, sPlanet, SKY.shape(), Object.keys(sParts), pmTF, pmGV, sky, p.day, p.fly, p.i ? [p.i.pct, p.i.next, p.i.word, p.i.it || recOf(p.i.x), p.i.x && [p.i.x.light, p.i.x.th, pmTodos(p.i.x), LS.map[p.i.x.id]], p.i.path && p.i.path.word] : LIFE_AREAS.map(function(a){ return A[a.k].items.map(function(n){ return [n.n, n.pct, n.gold, n.word]; }); }),
    runningNow(M.projects).length, GAME.rev, GAME.ok, lifeLog.length, Object.keys(UFILES).length, (lpTimer() || {}).id || "", getRaw("pl.away")]);
  if(sig === sSig && !calm) return;
  /* words being typed are not wiped by a redraw of the same place */
  var typing = document.activeElement; if(!fresh && sPanel.was === at && typing && $("sPanel").contains(typing) && !sGone(typing.id) && /^(INPUT|TEXTAREA|SELECT)$/.test(typing.tagName) && (typing.value || typing.tagName === "SELECT")) return;
  sSig = sig; var G = gameOf(A), gOn = !!GAME.G && !GAME.G.off;
  sky.areas.forEach(function(a){ var r = gOn && GAME.G.areas[a.k]; a.sub = r ? r.n ? gameName(r.rank) : "" : a.pct == null ? "" : a.pct + "%"; });
  FLY.steps = p.fly || []; FLY.at = p.fly ? at : "";
  if(sStepId && !sky.lines.some(function(l){ return l.id === (p.i ? p.i.id : p.next ? "todos" : null) && l.s.some(function(s){ return s.id === sStepId; }); })) sStepId = null;
  if(sSheet.at !== at) sSheet = {at:at, open:false};
  moved = sPanel.was !== at; p.sky = sky; sCrumb(p);
  var mid = trMs(localDay(), 0), own = p.i && sky.lines.filter(function(l){ return l.id === p.i.id && l.k === p.a.k && l.s.length; })[0], sys = own && own.s.length && !sIn ? trSystem(p.i, own, mid) : null, swap; if(!own || sIn !== p.i.id) sIn = null; if(own) p.i.c = own.c;
  if(sys && sStepId) sys.planets.forEach(function(q){ if(q.one === sStepId || q.moons.some(function(z){ return z.id === sStepId; })) sPlanet = q.k; });
  if(sys && !sys.planets.some(function(q){ return q.k === sPlanet; })) sPlanet = null; sSys = p.sys = sys; p.hasSys = !!own && !(sys || trSystem(p.i, own, mid)).planets[0].single; sPanel(A, p, M);
  var now0 = sIn ? "in" + sIn : sys ? "sys" + p.i.id : ""; swap = now0 !== sIn0;
  var page = swap && !fresh && !calm && (sIn || /^in/.test(sIn0));      // only its own river is another picture; the planets stand in the same sky
  if(page) SKY.leave(null);
  SKY.set(sIn ? trInside(p.i, own, mid) : sys || sky, sky); sMeasure(p, fresh || calm || page);
  if(sIn) SKY.look({step:sStepId, area:sPhase}, swap ? 0 : null); else if(sys) SKY.look({planet:sPlanet, step:sStepId, keep:sKeep && !swap}, page || fresh ? 0 : null); else SKY.look({area:p.a ? p.a.k : null, group:p.g ? p.g.n : null, item:p.i ? p.i.id : null, next:p.next, step:sStepId}, page || fresh && !calm ? 0 : null);
  sKeep = false; if(!now0){ if(swap && sCam && sCam.shape === SKY.shape() && sCam.h === (location.hash || "#star")) SKY.to(sCam.c, sCam.v); sCam = null; }
  if(page) SKY.arrive(null);
  sIn0 = now0; sWas = at; if(moved && sHas(p)) sGrow(p, false, null, swap && !fresh ? 700 : 0); setTimeout(gameCheck, 0);
}
function sHas(p){ return !!(p.a || p.next); }      // the home of the sky has no panel at all
/* What the glass is about: its colour, how far it is, and what stands in its head and on the pill. */
function sHead(p){
  var f = p.next && flyStat(p.day), o = p.i || p.g || p.a; if(p.next) return {c:"#f2c14e", pct:f.pct, n:"Today", t:f.n ? f.done + " of " + f.n + " done" : "clear", k:"Today"};
  return {c:o.c, pct:o.pct, n:p.i ? p.a.s + (p.i.g !== p.i.n ? " · " + p.i.g : "") : p.g ? p.g.n : p.a.n, t:p.i && p.i.gold ? "★" : o.pct == null ? "" : o.pct + "%", k:p.i ? p.i.n : p.g ? p.g.n : p.a.s};
}
/* The star comes out of the sky to the side, and the glass unfolds from it. Closing runs the same way back. */
function sGrow(p, back, then, wait){ wait = wait || 0;
  var O = $("sOrb"), G = $("sGlass"), r, o, from; if(!O || !O.animate || skyStill.matches || sShut && !back){ if(then) then(); return; }
  r = O.getBoundingClientRect(); o = [r.left + r.width / 2, r.top + r.height / 2]; from = !back && !p.next && sFrom && Date.now() - sFrom.at < 900 ? [sFrom.x, sFrom.y] : SKY.where(p.i ? {item:p.i.id} : p.a ? {area:p.a.k} : {}) || [sLay.W / 2, sLay.y + 80];
  var dx = clampN(from[0], 0, sLay.W) - o[0], dy = clampN(from[1], 0, sLay.H) - o[1], len = Math.hypot(dx, dy), g = G.getBoundingClientRect(), k = [{transform:"translate(" + dx + "px," + dy + "px) scale(.16)", opacity:wait ? 0 : .5}, {transform:"translate(" + (dx * .42 + dy * .12) + "px," + (dy * .42 - dx * .12) + "px) scale(1.25)", opacity:1, offset:.55}, {transform:"none", opacity:1}];
  G.style.transformOrigin = (o[0] - g.left) + "px " + (o[1] - g.top) + "px"; var h = [{transform:"scale(.04)", opacity:0}, {transform:"scale(.3,.12)", opacity:.7, offset:.3}, {transform:"none", opacity:1}], ms = back ? 380 : 520 + Math.min(260, len * .5), e = "cubic-bezier(.3,.75,.25,1)";
  [O, G].forEach(function(q){ q.getAnimations().forEach(function(z){ z.cancel(); }); });
  var a = O.animate(k, {duration:ms, delay:wait, easing:e, direction:back ? "reverse" : "normal", fill:"backwards"}), b = G.animate(h, {duration:back ? 300 : 460, delay:back ? 0 : wait + ms * .5, easing:e, direction:back ? "reverse" : "normal", fill:"both"});
  if(then) a.onfinish = function(){ then(); b.cancel(); }; else b.onfinish = function(){ b.cancel(); };
}
function clampN(v, a, b){ return Math.max(a, Math.min(b, v)); }
/* Close the glass and see the whole sky; the pill brings it back. Today closes to the open sky. */
/* A field that still holds the cursor would keep the glass as it is; its words are kept when the glass is drawn again. */
function sLetGo(){ var e = document.activeElement; if(e && $("sPanel") && $("sPanel").contains(e)) e.blur(); }
function sClose(v){ if(v) sLetGo();
  var p = sPlace(starModel(plModel())); if(!v){ sShut = false; sSig = ""; plDraw(); sGrow(p); return; }
  sGrow(p, true, function(){ if(p.next){ location.hash = "#star"; return; } sShut = true; sStepId = null; sSheet.open = false; plDraw(); });
}
function sBareGo(v){ sBare = v; sMeasure(sPlace(starModel(plModel()))); if(v) SKY.wake(); }
/* Into a star and out of it, by tap, by fingers or by wheel: one sky. He comes back to the very place he left, seen from as near as before. */
function sRemember(to, cam){ if(sSys || sIn) return; sCam = {h:location.hash || "#star", c:cam || Object.assign({}, SKY.peek().cam), v:cam ? "" : SKY.view(), to:to, shape:SKY.shape()}; }
function sHome(){ var ok = sCam && sCam.to === location.hash && sCam.h !== location.hash && !/^#star\/next/.test(sCam.h); return ok ? sCam.h : sUp() || "#star"; }
function sInto(l, cam){ if(location.hash === l.href){ if(sShut) sClose(false); return; } sRemember(l.href, cam); location.hash = l.href; }
function sOut(){ if(sIn){ sEnter(null); return; } location.hash = sHome(); }
function sEnter(id){ sLetGo(); sIn = id; sPhase = null; sStepId = null; sPlanet = null; sSheet.open = false; sSig = ""; plDraw(); }
function sIx(k){ return LIFE_AREAS.map(function(a){ return a.k; }).indexOf(k); }
/* The free part of the screen: under the top bar, above the bars or the glass (phone) or beside it (wide screen). */
function sMeasure(p, jump){
  var nav = $("nav"), low = getComputedStyle(nav).position === "fixed" ? nav.offsetHeight : 0, st = $("sStage"), W = st.clientWidth, H = st.clientHeight, side = W >= 900 || W > H * 1.15, P = $("sPage"), y, bar, has = sHas(p), card = has && !sShut && !sBare, B = document.body.classList;
  P.classList.toggle("side", side); P.classList.toggle("low", !side); P.classList.toggle("none", !has); P.classList.toggle("shut", has && sShut); P.classList.toggle("tod", !!p.next);
  B.toggle("s-bare", sBare); B.toggle("s-deep", !side && has && !p.next);
  y = Math.round($("sTop").getBoundingClientRect().bottom) + 4; sLay.side = side; sLay.y = y; sLay.W = W; sLay.H = H; bar = $("sBar").offsetHeight;
  P.style.setProperty("--s-nav", low + "px"); P.style.setProperty("--s-y", y + "px"); P.style.setProperty("--s-b", (p.next ? low + bar + 6 : 0) + "px");
  var free = H - y, q = sStepId && $("sPanel").querySelector(".s-step"), need = q ? q.offsetTop + q.offsetHeight + 60 : 0;      // a star in hand shows its button too
  P.style.setProperty("--s-card", (p.sys && !sPlanet && !sStepId ? Math.round(Math.max(176, free * .25)) : p.i ? Math.round(Math.max(230, free * .43, Math.min(need, free * .6))) : p.a ? Math.round(Math.max(200, free * .36)) : 132) + "px"); sOpenSheet(sSheet.open);
  var h = parseFloat(P.style.getPropertyValue("--s-card"));      // the glass that is pulled up covers the sky and does not move it
  SKY.region({l:0, t:sBare ? 10 : y, r:side && card ? $("sPanel").getBoundingClientRect().left - 14 : W, b:sBare ? H - 14 : side ? H - low - bar - 22 : card ? H - h - (p.next ? low + bar + 6 : 10) - 34 : has && !p.next ? H - 84 : H - low - bar - 12}, jump);
}
function sCrumb(p){
  var c = [["#star", "Life"]];
  if(p.a) c.push([sHash(p.a.k), p.a.s]);
  if(p.g && (p.g.items.length > 1)) c.push([sHash(p.a.k, p.g.n), p.g.n]);
  if(p.i) c.push([null, p.i.n]);
  if(sIn) c.push([null, sLay.side ? "Inside" : "Inside " + p.i.n]);
  if(c.length === 1){ var f = flyStat(p.day); $("sCrumb").innerHTML = '<a class="s-moves" href="#star/next"><b>Today</b><small>' + f.done + ' done · ' + f.left + ' ahead</small></a>'; return; }
  $("sCrumb").innerHTML = '<a class="s-back" href="' + esc(p.i ? sHome() : sUp() || "#star") + '">‹ Back</a>' + c.map(function(x, i){
    return i < c.length - 1 ? '<a href="' + x[0] + '">' + esc(x[1]) + '</a>' : '<b class="any' + (p.i ? " it" : "") + '">' + esc(x[1]) + '</b>'; }).join('<i>›</i>');
}
/* The bar under the sky: which part of time, which shape. */
function sBar(){
  var B = $("sBar"); if(!B) return; var v = SKY.view(), s = SKY.shape();
  [].forEach.call(B.querySelectorAll("[data-sview]"), function(b){ b.setAttribute("aria-pressed", String(b.getAttribute("data-sview") === v && (!!sIn || !/^star\/(?!next)/.test(route())))); });
  [].forEach.call(B.querySelectorAll("[data-sshape]"), function(b){ b.setAttribute("aria-pressed", String(b.getAttribute("data-sshape") === s)); });
  var q = document.querySelector("[data-ssound]"); if(q) q.setAttribute("aria-pressed", String(SKY.sound()));
}
function sGoal(){ openSheet('<div class="sh-k">Your life goal</div><div class="f"><textarea id="lgT" rows="4" dir="auto">' + esc(LS.conf.goal || board.apex || "") + '</textarea></div><button class="btn pri" data-lifegoalgo="1">Save</button>'); }
/* Something in the sky was tapped: an area, a kind, a line, one star, the goal, or nothing (then one level up). */
function sPick(o, at, x, y){
  sFrom = {x:x, y:y, at:Date.now()}; if(sBare){ sBareGo(false); return; }
  if(sSys){
    if(o && o.moon && o.moon.idle) o = null; if(o && o.moon){ sShut = false; sStep(o.moon.id); return; }
    if(o && o.planet){ var pn = o.planet, same = sPlanet === pn.k; sShut = false; if(same && sStepId === (pn.one || null) && !pn.one) return; sPlanet = pn.k; sSig = ""; sStep(pn.one || null); return; }
    if(sStepId || sPlanet){ if(!(sStepId && sPlanet && sSys.planets.some(function(q){ return q.k === sPlanet && !q.one; }))) sPlanet = null; sSig = ""; sStep(null); return; }
    if(o) { if(sShut) sClose(false); return; }
  }
  if(sIn){ if(!o){ if(sStepId) sStep(null); else if(sPhase){ sPhase = null; sSig = ""; plDraw(); } else sEnter(null); } else if(o.l){ sShut = false; sStep(o.id); } else if(o.k){ sPhase = o.k; sSig = ""; plDraw(); } return; }
  if(at - sRoseAt < 700) return;      // the second tap of a double tap on the grip: the glass has just moved away from under it
  if(o === "goal"){ sGoal(); return; }
  if(!o){ if(sStepId) sStep(null); else if(sUp()) location.hash = sHome(); else sBareGo(true); return; }
  if(sShut && (o.l || o.s) && sPlace(starModel(plModel())).i){ var li = o.l || o; if(location.hash === li.href){ if(o.l) sStepId = o.id; sClose(false); return; } }
  if(o.group) location.hash = sHash(o.k, o.group);
  else if(o.l){ sRemember(o.l.href); sStep(o.l.orb && !(o.l.x && o.press) ? null : o.id, o.l.href); }
  else if(o.href){ sRemember(o.href); location.hash = o.href; }
  else location.hash = o.href || sHash(o.k);
}
/* One star in hand: its words stand first in the panel of its project. */
function sStep(id, href){
  sStepId = id; if(id) sShut = false; if(href && location.hash !== href){ sStep.keep = true; location.hash = href; return; }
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
/* Today by topic: every project, routine and aim with something in it today, how far it is, and its next step. */
function sTopics(A, p){
  var it = Object.create(null), used = Object.create(null), out; LIFE_AREAS.forEach(function(d){ A[d.k].items.forEach(function(n){ it[d.k + "|" + n.id] = n; }); });
  out = p.sky.lines.map(function(l){
    var t = l.s.filter(function(s){ return s.tod && !(l.id === "todos" && s.done && !s.tod); }), o = t.filter(function(s){ return !s.done; }).sort(function(a, b){ return b.press - a.press || a.t - b.t; }); if(!t.length) return null;
    t.forEach(function(s){ used[s.id] = 1; used[s.act] = 1; if(s.id === "today") used[l.id] = 1; used["task-" + l.id + "-" + s.id] = 1; });
    return {l:l, n:it[l.k + "|" + l.id], open:o, done:t.length - o.length, all:t}; }).filter(Boolean);
  return {l:out.sort(function(a, b){ function w(q){ return !q.open.length ? 1e15 : q.open[0].press && q.open[0].act.indexOf("data-lifetick") < 0 ? 0 : q.open[0].t; } return w(a) - w(b); }), rest:p.day.map(function(s, i){ return used[s.id] || used[s.act] || s.done ? "" : flyRow(s, i); }).filter(Boolean)};
}
function sTopic(q){
  var l = q.l, n = q.n, f = q.open[0], one = f && f.n === l.n, pct = l.pct, done = !f, next = n && (n.next || l.next && l.next !== f && !l.next.tod && l.next.n) || "", href = l.id === "todos" ? "" : l.href;
  function btn(s){ return s.act && !s.sent ? '<button class="btn" ' + s.act + '>' + esc(s.label || "Done") + '</button>' : ""; }
  var sub = done ? "Done for today" : one ? SKY.when(f) : SKY.when(f) + ": " + f.n;
  return '<div class="s-tp' + (done ? " done" : "") + '" style="--a:' + l.c + ';--p:' + (done && pct == null ? 100 : pct || 0) + '"><div class="s-tr">' + (href ? '<a href="' + esc(href) + '">' : '<div class="s-ta">') + '<i class="s-ring">' + (pct == null ? done ? "✓" : "" : pct + "%") + '</i><span class="any" dir="auto"><b>' + esc(l.n) + '</b><small>' + esc(sub) + '</small>' + (next && !one && next !== (f && f.n) ? '<small>Next: ' + esc(next) + '</small>' : "") + '</span>' + (href ? '</a>' : '</div>') + (f ? btn(f) : "") + '</div>' +
    q.open.slice(1, 5).map(function(s){ return '<div class="s-tm"><span class="any" dir="auto">' + esc(s.n) + '<small>' + esc(SKY.when(s)) + '</small></span>' + btn(s) + '</div>'; }).join("") + '</div>';
}
function sFold(w, h){ return h ? '<details class="f-more"><summary>' + w + '</summary>' + h + '</details>' : ""; }
function sDay(A, p, M, Gm, gOn){
  var n = p.day.filter(function(s){ return !s.done && s.act; })[0], T = sTopics(A, p), run = runningNow(M.projects), days = flyDays(7), hj = hijri(new Date()), todo = T.l.filter(function(q){ return q.open.length; }), fin = T.l.filter(function(q){ return !q.open.length; });
  return '<div class="box s-now" style="--a:' + (n ? n.c : "var(--gold)") + '">' + (n ? '<div class="s-nxt"><span class="any" dir="auto"><small>Next' + (n.sub ? " · " + esc(n.sub) : "") + '</small><b>' + esc(n.t) + '</b></span><button class="s-go" ' + n.act + '>' + esc(n.label) + '</button></div>' : '<div class="s-nxt"><span><b>' + (p.day.length ? "Everything for today is lit" : "Nothing is waiting for you") + '</b></span></div>') + '</div>' +
    '<div class="s-deck" id="sDeck"><div class="box"><h4>' + todo.length + (todo.length === 1 ? " topic" : " topics") + ' today</h4>' + todo.map(sTopic).join("") + (T.rest.length ? '<h4>Also waiting</h4>' + T.rest.join("") : "") + (fin.length ? '<h4>Done today</h4>' + fin.map(sTopic).join("") : "") + flyTell(null) + '</div>' +
    '<div class="box s-folds">' + sFold("The day by the clock" + (hj ? " · " + hj.d + " " + HMONTHS[hj.m - 1] : ""), sToday() + (typeof LS.conf.lat === "number" ? "" : '<button class="btn" data-lifeplace="1">Set the place for prayer times</button>')) +
    sFold("At work for you now · " + run.length, run.slice(0, 6).map(function(x){ return '<a class="f-run" href="#p/' + encodeURIComponent(x.id) + '"><i></i><span class="any" dir="auto">' + esc(x.name) + '</span></a>'; }).join("")) +
    sFold("Finished in seven days · " + days.reduce(function(a, b){ return a + b; }, 0), '<div class="f-days">' + days.map(function(v, i){ var top = Math.max.apply(null, days.concat(1)); return '<div' + (i === 6 ? ' class="on"' : "") + '><i style="height:' + Math.round(4 + 36 * v / top) + 'px"></i>' + v + '<small>' + DAYS[dayBack(6 - i).getDay()].charAt(0) + '</small></div>'; }).join("") + '</div>') +
    (gOn ? sFold("Ranks and stars", gameSlim(Gm) + gameCards(Gm)) : "") + '<button class="s-goal" data-sgoal="1"><small>Your goal</small><span class="any" dir="auto">' + esc(LS.conf.goal || board.apex || "Write it down") + '</span></button></div></div>';
}
function sPanel(A, p, M){
  var Gm = GAME.G, gOn = !!Gm && !Gm.off, h = "", P = $("sPanel"), same = sPanel.was === route(), C = P.querySelector(".s-scroll"), top = same && C ? C.scrollTop : 0, held = same ? sHold(P) : null;
  if(!sHas(p)){ P.querySelector(".s-scroll").innerHTML = ""; sPanel.was = route(); return; }
  if(p.next) h = sStepHtml(p) + sDay(A, p, M, Gm, gOn);
  else if(p.i) h = sCard(p.i, p.a, p.fly, p, M);
  else {
    var src = p.g || p.a, open = src.items.filter(function(n){ return n.pct !== 100 && !n.rest; }), pr = open.filter(function(n){ return n.x; });
    var near = pr.filter(function(n){ return n.pct >= 60; }).slice(0, 3), start = pr.filter(function(n){ return n.pct != null && n.pct <= 10; }).slice(0, 2);
    h = '<div class="box"><div class="s-nums"><div><b>' + src.items.length + '</b>in all</div><div><b>' + open.length + '</b>open</div><div><b>' + src.items.filter(function(n){ return n.pct === 100; }).length + '</b>reached</div><div><b>' + (src.pct == null ? "–" : src.pct + "%") + '</b>so far</div></div>' +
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
  C.innerHTML = h; var z = sHead(p), O = $("sOrb"), pct = z.pct == null ? 0 : z.pct; $("sHd").textContent = z.n; $("sHdP").textContent = z.t; P.style.setProperty("--a", z.c); O.style.setProperty("--p", pct); O.innerHTML = "<i></i>"; $("sPill").style.setProperty("--a", z.c); $("sPill").innerHTML = "<i></i><span class='any' dir='auto'></span>"; $("sPill").lastChild.textContent = z.k + (z.t ? " · " + z.t : ""); $("sPill").setAttribute("aria-label", "Show " + z.k);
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
/* The planet in hand: how far it is and its moons, each with its button. */
function sPlanetHtml(p){
  var q = p.sys && p.sys.planets.filter(function(z){ return z.k === sPlanet; })[0]; if(!q || q.one || q.single || sStepId) return ""; var pct = Math.round(100 * q.done / q.n);
  return '<div class="s-step" style="--a:' + q.c + '"><button class="s-x" data-splanet="" aria-label="Back to the whole star">×</button><div class="s-ta"><i class="s-ring" style="--p:' + pct + '">' + pct + '%</i><span class="any"><b>' + esc(q.t) + '</b><small>' + q.done + ' of ' + q.n + ' done</small></span></div>' +
    q.moons.map(function(s){ return '<div class="s-tm' + (s.done ? " done" : "") + '"><button class="s-mn any" dir="auto" data-sstep="' + esc(s.id) + '">' + esc(s.n) + '<small>' + esc((s.done ? "Done · " : "") + SKY.when(s) + (s.blocks ? " · " + s.sub : "")) + '</small></button>' + (s.done ? '<em>✓</em>' : s.act && !s.sent ? '<button class="btn" ' + s.act + '>' + esc(s.label || "Done") + '</button>' : "") + '</div>'; }).join("") + (q.n > q.moons.length ? '<p class="note">and ' + (q.n - q.moons.length) + ' more</p>' : "") + '</div>';
}
function sCard(n, a, fly, p, M){
  var linked = !!(n.path && n.path.n), h = '<div class="box s-card" style="--a:' + n.c + '"><h1 class="any" dir="auto">' + esc(n.n) + '</h1>' + sStepHtml(p) + (p.hasSys ? '<div class="s-two" role="group" aria-label="How to see it"><button data-sin="" aria-pressed="' + !sIn + '">' + S_ICON.planets + 'Planets</button><button data-sin="' + esc(n.id) + '" aria-pressed="' + !!sIn + '">' + S_ICON[SKY.shape()] + (SKY.shape() === "river" ? "River" : "Spiral") + '</button></div>' + sPlanetHtml(p) : "");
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
  function drop(e){ if(!gr) return; sRoseAt = e.timeStamp; var m = gr.m; gr = null; P.classList.remove("held"); P.style.height = ""; sDragged = sRose = Date.now(); if(m < -40 && !sSheet.open){ sClose(true); return; } sToggle(Math.abs(m) <= 6 ? !sSheet.open : Math.abs(m) > 40 ? m > 0 : sSheet.open); }
  P.addEventListener("pointerup", drop); P.addEventListener("pointercancel", drop);
}
function sToggle(v){ sSheet.open = v; sOpenSheet(v); if($("sPage")){ sMeasure(sPlace(starModel(plModel()))); } }
/* The device can change from dark to bright by itself: draw the page again. */
function sRedraw(){ if(typeof route === "function" && /^star/.test(route()) && $("sPage")){ sSig = ""; plDraw(); } }
if(document.fonts && document.fonts.ready) document.fonts.ready.then(sRedraw);      // the names in the sky are measured by their letters
new MutationObserver(function(){ if(document.documentElement.dataset.theme !== "dark") sRedraw(); }).observe(document.documentElement, {attributes:true, attributeFilter:["data-theme"]});
document.addEventListener("click", function(ev){
  var t = ev.target, x; if(!t.closest || !$("sPage")) return;
  if((x = t.closest("[data-sview]"))){ var v = x.getAttribute("data-sview"), tod = route() === "star/next"; if(sIn){ sPhase = null; SKY.view(v); sBar(); return; } if(v === "today" && tod){ sToggle(!sSheet.open); return; } SKY.view(v); sBar(); if(v === "today") location.hash = "#star/next"; else if(/^star\/./.test(route())) location.hash = "#star"; return; }
  if((x = t.closest("[data-sshut]"))){ sClose(x.getAttribute("data-sshut") === "1"); return; }
  if(t.closest("[data-sbare]")){ sBareGo(true); return; }
  if((x = t.closest("[data-sin]"))){ sEnter(x.getAttribute("data-sin") || null); return; }
  if(t.closest("#sOrb") && !sLay.side){ sToggle(!sSheet.open); return; }
  if((x = t.closest("[data-splanet]"))){ sPlanet = null; sStepId = null; sSig = ""; plDraw(); return; }
  if(sSys && (x = t.closest("[data-sshape]"))){ putRaw("pl.sky", SKY.shape(x.getAttribute("data-sshape"))); sEnter(sSys.system.id); sBar(); return; }
  if((x = t.closest("[data-sshape]"))){ putRaw("pl.sky", SKY.shape(x.getAttribute("data-sshape"))); sBar(); return; }
  if(t.closest("[data-ssound]")){ putRaw("pl.skysound", SKY.sound(!SKY.sound()) ? "1" : "0"); sBar(); return; }
  if(t.closest("[data-sgoal]")){ sGoal(); return; }
  if((x = t.closest("[data-sstep]"))){ sStep(x.getAttribute("data-sstep") || null, x.getAttribute("data-sline")); return; }
  if((x = t.closest("[data-spart]"))){ var k = x.getAttribute("data-spart"); if(sParts[k]) delete sParts[k]; else sParts[k] = 1; plDraw(); return; }
});
document.addEventListener("click", function(ev){ var b = ev.target.closest && ev.target.closest("#sPanel [data-pmadd],#sPanel [data-pmlink],#sPanel [data-lifelog]"); if(b) sSent = {at:Date.now(), ids:S_FORM[Object.keys(S_FORM).filter(function(k){ return b.hasAttribute(k); })[0]]}; }, true);
document.addEventListener("keydown", function(e){
  if(!/^star/.test(route()) || !$("sPage") || $("sheet").classList.contains("on") || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.altKey || e.ctrlKey || e.metaKey) return;
  var d = {ArrowLeft:[60, 0], ArrowRight:[-60, 0], ArrowUp:[0, 60], ArrowDown:[0, -60]}[e.key];
  if(e.key === "Escape"){ if(sBare) sBareGo(false); else if(sPlanet && !sStepId){ sPlanet = null; sSig = ""; plDraw(); } else if(sIn && !sStepId) sEnter(null); else if(sStepId) sStep(null); else if(sUp()) location.hash = sUp(); }
  else if(e.key === "+" || e.key === "=") SKY.zoom(1.4);
  else if(e.key === "-") SKY.zoom(1 / 1.4);
  else if(d && !($("sPanel").contains(e.target) && d[1])){ e.preventDefault(); SKY.pan(d[0], d[1]); }
});
document.addEventListener("click", function(e){ if(e.isTrusted && e.target.id !== "sSky") sFrom = {x:e.clientX, y:e.clientY, at:Date.now()}; }, true);
window.addEventListener("resize", function(){ clearTimeout(sBehind.t); sBehind.t = setTimeout(function(){ if($("sStage") && document.body.classList.contains("skied")){ sBehind.sig = ""; sBehind(plModel()); } }, 200); });
