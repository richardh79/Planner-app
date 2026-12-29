"use strict";
/* The star: the whole life on one screen. The centre is the goal, the eight points are the areas, each year is a ring.
   The star fills the page and is drawn in 3D by sky.js; every card floats over it. On a phone the cards are a deck at the
   bottom: swiping them turns the star, and turning the star moves them. An area opens as a wide kite; its columns fill as the work moves and carry a gold star when others reward it.
   The address holds the place, so the browser's own Back works at every level:
     #star   #star/<area>   #star/<area>/<group>   #star/<area>/<group>/<item>
   Projects come from plModel() (the same list as the Projects page); the rest comes from life.js. */

var SR = [1.45, 1.38, 1.33, 1.30, 1.27, 1.25, 1.23, 1.21, 1.2, 1.19];      // ring growth
var sZoom = Math.max(1, Math.min(10, +getRaw("pl.syears") || 1)), sWas = null, sSig = "", sCool = 0;
var sLay = {W:0, H:0, y:0, side:false}, sFoc = {i:null, today:true}, sSheet = {at:null, open:false}, sLock = 0, sDragged = 0, sRose = 0, sSettle = 0, sTickAt = 0, sTickLast = null;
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

/* ---------- drawing helpers ---------- */
var SNS = "http://www.w3.org/2000/svg";
function sv(p, t, a, txt){ var e = document.createElementNS(SNS, t); Object.keys(a || {}).forEach(function(k){ e.setAttribute(k, a[k]); }); if(txt != null) e.textContent = txt; p.appendChild(e); return e; }
function pol(x, y, r, d){ return [x + r * Math.cos(d * Math.PI / 180), y + r * Math.sin(d * Math.PI / 180)]; }
function ptsOf(a){ return a.map(function(p){ return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" "); }
function starPts(x, y, n, r, ri, rot){ var a = []; for(var k = 0; k < n * 2; k++) a.push(pol(x, y, k % 2 ? ri : r, (rot || -90) + k * 180 / n)); return ptsOf(a); }
function shrinkTo(p, c, f){ return p.map(function(q){ return [c[0] + (q[0] - c[0]) * f, c[1] + (q[1] - c[1]) * f]; }); }
function sRadii(){ var r = [100]; SR.forEach(function(g){ r.push(r[r.length - 1] * g); }); return r; }
function sHash(a, g, i){ return "#star" + (a ? "/" + encodeURIComponent(a) : "") + (g != null ? "/" + encodeURIComponent(g) : "") + (i != null ? "/" + encodeURIComponent(i) : ""); }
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
function vStar(M){
  var main = $("main"), A = starModel(M), p = sPlace(A), fresh = !$("sStage");
  p.day = flyToday(M); p.fly = p.next ? (p.day.length ? p.day : null) : p.i ? flySteps(p.i) : null;
  if(fresh){
    FLY.at = "";
    main.innerHTML = '<div class="s-page" id="sPage"><div class="s-stage" id="sStage"><svg class="s-flat" id="sFlat" aria-hidden="true"></svg><canvas class="s-road" id="sRoad" aria-hidden="true"></canvas><div class="s-goalt" id="sGoal" data-goal="1" role="button" tabindex="0"><span dir="auto"></span></div><div class="s-labels" id="sLabels"></div><div class="s-kite" id="sKite"><div class="s-tilt" id="sTilt"><svg id="sBack" viewBox="0 0 900 900"></svg><svg id="sFront" viewBox="0 0 900 900"></svg></div></div><div class="s-fly" id="sFly"></div></div>' +
      '<div class="s-top" id="sTop"><div class="s-crumb" id="sCrumb"></div><div class="s-zoom" id="sZoom"><button data-sz="-1" aria-label="Fewer years">−</button><span id="sYr"></span><button data-sz="1" aria-label="More years">+</button></div><button class="btn pri s-add" data-addtab="todo">Add</button></div><div class="s-panel" id="sPanel"></div></div>';
    sWas = null; sSig = ""; sFoc = {i:null, today:true}; sPanel.was = null;
    skyMount($("sStage")); SKY.each = sTick;
    sGestures($("sStage"));
  }
  var W = $("sStage").clientWidth, Hh = $("sStage").clientHeight, over = Math.round($("sTop").getBoundingClientRect().top);
  var sig = JSON.stringify([route(), sZoom, W, Hh, over, document.documentElement.dataset.theme, localDay(), Math.floor(nowMin() / 5), LS.conf, LIFE_AREAS.map(function(a){ return A[a.k].items.map(function(n){ return [n.id, n.n, n.pct, n.gold, n.word, n.next, n.x ? [(n.x.dec || []).length, n.x.th && [n.x.th.who, doDate(n.x.th)]] : 0, n.it ? [lifeDone(n.it, lifeNow(n.it).iso), n.it] : 0]; }); }), p.day, p.fly, runningNow(M.projects).length, GAME.rev, GAME.ok, lifeLog.length, (lpTimer() || {}).id || "", getRaw("pl.away"), A["know"].items.map(function(n){ return n.path ? [n.path.here, n.path.word] : 0; })]);
  if(sig === sSig) return;
  /* a reading being typed is not wiped by a redraw of the same place */
  var typing = document.activeElement; if(!fresh && typing && /^(lfRead|flyTell)$/.test(typing.id) && typing.value && sPanel.at === route()) return;
  sPanel.at = route();
  sSig = sig; gameOf(A);
  sCrumb(p);
  sMeasure(p, W, Hh);
  var ak = p.a ? p.a.k : p.next ? "next" : null, gk = p.g && p.g.items.length > 1 ? p.g.n : null, was = sWas || {}, still = !fresh && was.a === ak && was.g === gk && was.W === W && was.H === Hh;
  if(sSheet.at !== route()) sSheet = {at:route(), open:!!p.i && !p.fly};
  sDrawStar(A, p);
  if(p.a && !p.fly) sDrawKite(p, sLay.W, sLay.H, still, was.a === ak);
  else { $("sKite").classList.remove("on"); skyKiteShow(null); }
  flyShow(p);
  sPanel(A, p, M);
  sWas = {a:ak, g:gk, W:W, H:Hh};
  sFocus(p.a ? sIx(ak) : sFoc.i, !p.a && sFoc.today);
  if($("sheet").classList.contains("on")) sTick();      // the scene rests under a form: put the new names in place once
  setTimeout(gameCheck, 0);
}
function sIx(k){ return LIFE_AREAS.map(function(a){ return a.k; }).indexOf(k); }
/* The free part of the screen: under the top bar, above the cards (phone) or beside them (wide screen). */
function sMeasure(p, W, H){
  var nav = $("nav"), low = getComputedStyle(nav).position === "fixed" ? nav.offsetHeight : 0, side = W >= 900 || W > H * 1.15, P = $("sPage"), y, card = side ? 0 : p.a || p.next ? 168 : 186;
  P.classList.toggle("side", side); P.classList.toggle("low", !side); y = Math.round($("sTop").getBoundingClientRect().bottom) + 4;
  sLay = {side:side, y:y, W:side ? W - Math.min(372, W * .42) : W, H:Math.max(180, H - y - low - card - (side ? 12 : 4)), full:W};
  P.classList.toggle("in", !!(p.a || p.next)); P.classList.toggle("gl", skyOk());
  P.style.setProperty("--s-nav", low + "px"); P.style.setProperty("--s-y", y + "px"); P.style.setProperty("--s-card", card + "px");
}
function sCrumb(p){
  var c = [["#star", "Life"]];
  if(p.a) c.push([sHash(p.a.k), p.a.s]);
  if(p.g && (p.g.items.length > 1)) c.push([sHash(p.a.k, p.g.n), p.g.n]);
  if(p.i) c.push([null, p.i.n]);
  if(p.next) c.push([null, "Your moves"]);
  $("sZoom").style.display = c.length > 1 ? "none" : "";
  $("sYr").textContent = sZoom === 1 ? "Year 1" : sZoom + " years";
  if(c.length === 1){ var f = flyStat(p.day); $("sCrumb").innerHTML = '<a class="s-moves" href="#star/next"><b>Your moves</b><small>' + f.done + ' done · ' + f.left + ' ahead</small></a>'; return; }
  $("sCrumb").innerHTML = (p.a || p.next ? '<a class="s-back" href="' + sUp() + '">‹ Back</a>' : "") + c.map(function(x, i){
    return i < c.length - 1 ? '<a href="' + x[0] + '">' + esc(x[1]) + '</a>' : '<b class="any' + (p.i ? " it" : "") + '">' + esc(x[1]) + '</b>'; }).join('<i>›</i>');
}

/* Which side the kite opens to, and where the small star sits. On a phone it always opens upward. */
function sSide(ix, W){ return sLay.side && sLay.H < 420 ? "right" : W < 700 ? "up" : ix === 0 ? "up" : ix < 4 ? "right" : ix === 4 ? "down" : "left"; }
function sSmall(side, W, H){
  var r = Math.min(W, H) * (W < 700 ? .165 : .14);
  return {r:r, x:side === "right" ? r + 14 : side === "left" ? W - r - 14 : W / 2, y:side === "up" ? H - r - 8 : side === "down" ? r + 8 : H / 2};
}

function sDrawStar(A, p){
  var inn = !!(p.a || p.next), fl = p.fly && flyStat(p.fly), far = p.i && p.i.path && p.i.path.n ? p.i.pct : fl ? fl.pct : 0, W = sLay.W, H = sLay.H, R = sRadii(), ix = p.a ? sIx(p.a.k) : -1, side = p.a ? sSide(ix, W) : null, small = inn && (fl || !p.a) ? {r:Math.min(W, H) * (.10 + .10 * far / 100), x:W / 2, y:H * (sLay.side ? .22 : .19)} : p.a ? sSmall(side, W, H) : null;      // on the road the star grows with what is done
  var zoom = inn ? 1 : sZoom, fit = small ? small.r : sLay.side ? Math.min(W * .33, H * .37) : Math.min(W * .355, H * .40), k = fit / R[zoom];
  skySet({cx:small ? small.x : W / 2, cy:sLay.y + (small ? small.y : H * .5), s:k, zoom:zoom, open:inn ? 1 : 0, tilt:inn ? 10 : sLay.side ? 24 : 26, year:lifeYear(),
    st:LIFE_AREAS.map(function(d){ var a = A[d.k]; return !a.items.length ? 0 : a.pct == null ? 1 : 2; }), gold:LIFE_AREAS.map(function(d){ return A[d.k].items.some(function(n){ return n.gold; }) ? 1 : 0; })});
  if(p.a && !fl) skySet({spin:{up:0, right:90, down:180, left:-90}[side] - 45 * ix});
  var Gm = GAME.G, gOn = !!Gm && !Gm.off; gameSky(gOn ? Gm : null); gameFlat(gOn ? Gm : null);
  var goal = String(LS.conf.goal || board.apex || "Tap to write your life goal").trim(), G = $("sGoal");
  G.firstChild.textContent = fl ? far + "%" : inn ? "‹ Life" : goal; G.title = inn ? "Back to the star" : goal; G.style.width = G.style.height = 132 * k + "px"; G.style.fontSize = inn ? Math.max(13, 30 * k) + "px" : (goal.length > 60 ? 13.5 : 17) * k + "px";
  if(!inn) for(var fs = parseFloat(G.style.fontSize), sp = G.firstChild; fs > 10.5 && sp.scrollHeight > 98 * k; fs -= .5) G.style.fontSize = fs - .5 + "px";
  var L = $("sLabels"); L.classList.toggle("on", !inn);
  L.innerHTML = inn ? "" : LIFE_AREAS.map(function(d, i){
    var a = A[d.k], wide = sLay.side && sLay.H > 480, top = wide ? a.items.filter(function(n){ return n.pct !== 100; })[0] : null;
    if(gOn) return gameLab(Gm, d, i, wide);
    return '<a href="' + sHash(d.k) + '" class="s-lab" data-fa="' + i + '" style="--a:' + d.c + '"><b>' + esc(wide ? d.n : d.s) + '</b><small>' + (a.pct != null ? a.pct + "%" : a.items.length ? a.items.length + (a.items.length === 1 ? " thing" : " things") : "empty") + '</small>' + (top ? '<span class="any">' + esc(top.n) + '</span>' : "") + '</a>'; }).join("");
  sTick.sz = null;
  var F = $("sFlat"); F.innerHTML = "";
  if(!skyOk()){
    for(var j = 0; j < 24; j++) sv(F, "polygon", {"class":"s-tile" + (j < 8 && (gOn ? Gm.areas[LIFE_AREAS[j].k].n && Gm.areas[LIFE_AREAS[j].k].rank >= 1 : A[LIFE_AREAS[j].k].items.length) ? " on" : "")}).style.setProperty("--a", gOn ? gameHex(Gm, LIFE_AREAS[j % 8].k, document.documentElement.dataset.theme) : LIFE_AREAS[j % 8].c);
    sv(F, "polygon", {"class":"s-cog"}); sv(F, "polygon", {"class":"s-eye"});
  }
}
function sFlatDraw(F){
  var R = sRadii(), P = function(l, z){ return ptsOf(l.map(function(q){ return skyAt(q[0], q[1], z); })); }, ring = function(n, r, ri){ var a = []; for(var k = 0; k < n * 2; k++) a.push(pol(0, 0, k % 2 ? ri : r, k * 180 / n)); return a; };
  for(var j = 0; j < 24; j++){ var c = pol(0, 0, (R[j >> 3] + R[(j >> 3) + 1]) / 2, -90 + 45 * (j % 8)); F.children[j].setAttribute("points", P(shrinkTo(skyKite(R, j >> 3, j % 8), c, .94), 0)); F.children[j].style.opacity = j < 8 ? 1 : SKY.to.open ? 0 : j < 16 ? .4 : .2; }
  F.children[24].setAttribute("points", P(ring(16, 95, 84), 14)); F.children[25].setAttribute("points", P(ring(24, 77, 77), 20));
}
/* Runs with every picture: names, goal and road stay with the star. */
function sTick(){
  var L = $("sLabels"), n = SKY.now, r = sRadii()[SKY.to.zoom]; if(!L) return;
  var l = L.children, F = $("sFlat"); if(F.firstChild) sFlatDraw(F);
  if(l.length && (!sTick.sz || sTick.sz.length !== l.length)) sTick.sz = [].map.call(l, function(e){ return [e.offsetWidth, e.offsetHeight]; });
  for(var i = 0; i < l.length; i++){
    var a = (-90 + 45 * i + n.spin) * Math.PI / 180, w = sTick.sz[i][0], h = sTick.sz[i][1], q = pol(0, 0, r, -90 + 45 * i), c = skyAt(q[0], q[1], 0), pad = sLay.side ? 16 : 4;
    var x = c[0] + Math.cos(a) * (w / 2 + pad), y = c[1] + Math.sin(a) * (h / 2 + pad);
    x = Math.max(w / 2 + 5, Math.min(sLay.W - w / 2 - 5, x)); y = Math.max(sLay.y + h / 2, Math.min(sLay.y + sLay.H - h / 2, y));
    l[i].style.transform = "translate(" + (x - w / 2).toFixed(1) + "px," + (y - h / 2).toFixed(1) + "px)";
  }
  var g = skyAt(0, 0, 22); $("sGoal").style.transform = "translate(-50%,-50%) translate(" + g[0].toFixed(1) + "px," + g[1].toFixed(1) + "px)";
  /* the names ride on the plate: each moves by as much as its place on the leaning plate moved */
  if(skyOk() && SKY.kt && SKY.foldTo) [].forEach.call($("sFront").children, function(e){
    var at = e.sAt; if(!at) return;
    var c = skyKiteAt(at[0], at[1], 20), k = SKY.kt; e.setAttribute("transform", "translate(" + ((c[0] - k.at[0]) / k.s + k.base[0] - at[0]).toFixed(1) + " " + ((c[1] - k.at[1]) / k.s + k.base[1] - at[1]).toFixed(1) + ")"); });
  flyTick();
}
/* The area in hand: its tile rises, the page takes its colour and, on a phone, the star turns it towards the card. */
function sNextArea(){ var now = nowMin(), t = lifeToday().filter(function(t){ return !t.done && (t.from == null || t.from > now || now < (t.to != null ? t.to : t.from + 20)); })[0]; return t ? sIx(t.it.area) : -1; }
function sFocus(i, today){
  if(today){ i = sNextArea(); if(i < 0) i = null; }
  sFoc = {i:i, today:!!today};
  var o = {lift:LIFE_AREAS.map(function(d, j){ return j === i ? 1 : 0; }), tint:skyRgb(i == null ? "#1a4a5a" : LIFE_AREAS[i].c)};
  if(SKY.to.open !== 1 && !SKY.held && !sLay.side) o.spin = today || i == null ? 0 : 180 - 45 * i;
  skySet(o);
  [].forEach.call(document.querySelectorAll("#sPage [data-fa]"), function(e){ e.classList.toggle("hot", +e.getAttribute("data-fa") === i); });
}
/* The deck: card 0 is Today, then one card for each area. */
function sNG(){ var D = $("sDeck"); return D ? D.querySelectorAll(".s-gc").length : 0; }
function sDeckTo(n, jump){ var D = $("sDeck"), c = D && D.querySelectorAll(".s-tod,.s-gc,.s-ac")[n]; if(!c || sLay.side) return; sLock = Date.now() + (jump ? 80 : 650); D.scrollTo({left:c.offsetLeft - (D.clientWidth - c.offsetWidth) / 2, behavior:jump || skyStill.matches ? "auto" : "smooth"}); }
function sDeckMoved(){
  var D = $("sDeck"); if(!D || sLay.side || sSheet.open) return;
  if(Date.now() < sLock){ sLock = Date.now() + 120; clearTimeout(sSettle); sSettle = setTimeout(function(){ sLock = 0; sDeckMoved(); }, 160); return; }
  var m = D.scrollLeft + D.clientWidth / 2, best = 0, far = 1e9; [].forEach.call(D.querySelectorAll(".s-tod,.s-gc,.s-ac"), function(c, j){ var d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - m); if(d < far){ far = d; best = j; } });
  var ai = best > sNG() ? best - 1 - sNG() : -1;      // Today and the game's cards look at the plain star; each area card lifts its crystal
  if(ai >= 0 ? sFoc.today || sFoc.i !== ai : !sFoc.today){ sFocus(ai >= 0 ? ai : null, ai < 0); sBuzz(); }
}
function sBuzz(){ try{ if(navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(7); }catch(e){} }
function sOpenSheet(v){
  var P = $("sPanel"), g = P.querySelector(".s-grip"), c = P.querySelector(".s-scroll"); sSheet.open = v; P.classList.toggle("open", v); P.style.height = "";
  if(v && !sLay.side && c && c.firstChild) P.style.setProperty("--s-fit", c.firstChild.offsetHeight + 44 + "px");
  if(g){ g.setAttribute("aria-expanded", v); g.setAttribute("aria-label", v ? "Show less" : "Show more"); }
  if(!v && !sLay.side && c) c.scrollTop = 0;
  skyWake();
}
/* The one beside this: the next area, kind or project, in a ring. */
function sSib(d){
  var A = starModel(plModel()), p = sPlace(A), l; if(!p.a) return;
  function by(l, x){ return l[(l.indexOf(x) + d + l.length) % l.length]; }
  if(p.i && p.g.items.length > 1) location.hash = sHash(p.a.k, p.g.n, by(p.g.items, p.i).id);
  else if(p.g){ l = p.a.groups; if(l.length > 1) location.hash = sHash(p.a.k, by(l, p.g).n); }
  else location.hash = sHash(LIFE_AREAS[(sIx(p.a.k) + d + 8) % 8].k);
  sBuzz();
}

/* ---------- an open area ---------- */
var sGeo = {};
function sSet(rot){
  var t = function(q){ var a = rot * Math.PI / 180, x = q[0] - 450, y = q[1] - 450; return [450 + x * Math.cos(a) - y * Math.sin(a), 450 + x * Math.sin(a) + y * Math.cos(a)]; };
  sGeo = {rot:rot, nl:t([395, 845]), nr:t([505, 845]), base:t([450, 845]), L:t([12, 430]), T:t([450, 40]), R:t([888, 430]), H:t([450, 660])};
}
function sEdge(t){
  var g = sGeo, a = t < .5 ? g.L : g.T, b = t < .5 ? g.T : g.R, f = t < .5 ? t * 2 : (t - .5) * 2;
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}
function sRays(n, spread){
  var out = [], h = sGeo.H;
  for(var i = 0; i < n; i++){
    var e = sEdge(n === 1 ? .5 : .5 - spread / 2 + spread * i / (n - 1)), dx = e[0] - h[0], dy = e[1] - h[1], m = Math.hypot(dx, dy);
    out.push([[h[0] + dx / m * 98, h[1] + dy / m * 98], [h[0] + dx * .84, h[1] + dy * .84]]);
  }
  return out;
}
/* A column of four stage tiles with a star tile on top. pct fills it from the base; the tile being worked on pulses. */
function sColumn(g, a, b, w0, w1, c, pct, gold, delay){
  var dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy), ux = dx / m, uy = dy / m, nx = -uy, ny = ux, cap = Math.max(12, w1 * .95), seg = (m - cap * 2 - 6) / 4;
  var at = function(t, w){ return [a[0] + ux * t + nx * w, a[1] + uy * t + ny * w]; }, full = Math.floor((pct || 0) / 25), part = (pct || 0) % 25;
  for(var i = 0; i < 4; i++){
    var s0 = i * seg + 2, s1 = (i + 1) * seg - 2, wa = w0 + (w1 - w0) * i / 4, wb = w0 + (w1 - w0) * (i + 1) / 4, tip = Math.min(9, seg * .25);
    var on = i < full, now = i === full && part > 0;
    var e = sv(g, "polygon", {"class":"s-seg" + (on ? " on" : now ? " now" : ""), points:ptsOf([at(s0, 0), at(s0 + tip, wa), at(s1 - tip, wb), at(s1, 0), at(s1 - tip, -wb), at(s0 + tip, -wa)])});
    e.style.setProperty("--a", c); e.style.animationDelay = (delay + i * .08).toFixed(2) + "s";
  }
  var cc = [a[0] + ux * (m - cap), a[1] + uy * (m - cap)];
  sv(g, "polygon", {"class":"s-cap" + (gold ? " gold" : ""), points:ptsOf([[cc[0] + ux * cap, cc[1] + uy * cap], [cc[0] + nx * cap * .85, cc[1] + ny * cap * .85], [cc[0] - ux * cap, cc[1] - uy * cap], [cc[0] - nx * cap * .85, cc[1] - ny * cap * .85]])});
  sv(g, "polygon", {"class":"s-cap8" + (gold ? " gold" : ""), points:starPts(cc[0], cc[1], 8, cap * .6, cap * .28)});
  var P = function(e){ return e.getAttribute("points").split(" ").map(function(q){ return q.split(",").map(Number); }); }, l = g.children, n = l.length;
  return {ux:ux, uy:uy, cc:cc, cap:cap, gem:{segs:[0, 1, 2, 3].map(function(i){ return P(l[n - 6 + i]); }), cap:P(l[n - 2]), star:P(l[n - 1]), c:c, on:full, part:part > 0, gold:gold}};
}
function sDrawKite(p, W, H, still, open){
  var ix = LIFE_AREAS.map(function(a){ return a.k; }).indexOf(p.a.k), side = sSide(ix, W), sm = sSmall(side, W, H), ph = W < 700, K = $("sKite");
  sSet({up:0, right:90, down:180, left:-90}[side]);
  var len = side === "up" ? sm.y - sm.r - 10 : side === "down" ? H - (sm.y + sm.r) - 10 : side === "right" ? W - (sm.x + sm.r) - 90 : sm.x - sm.r - 90, wid = side === "up" || side === "down" ? W - 8 : H - 8;
  var S = Math.min(len / 805, wid / (ph ? 850 : 885)) * 900, k = S / 900;
  var bx = side === "right" ? sm.x + sm.r - 4 : side === "left" ? sm.x - sm.r + 4 : sm.x, by = side === "up" ? sm.y - sm.r + 4 : side === "down" ? sm.y + sm.r - 4 : sm.y;
  K.style.width = K.style.height = S + "px"; K.style.left = (bx - sGeo.base[0] * k) + "px"; K.style.top = (sLay.y + by - sGeo.base[1] * k) + "px";
  K.style.transformOrigin = (sGeo.base[0] * k) + "px " + (sGeo.base[1] * k) + "px";
  K.style.setProperty("--fold", side === "up" ? "rotateX(82deg)" : side === "down" ? "rotateX(-82deg)" : side === "right" ? "rotateY(-82deg)" : "rotateY(82deg)");
  K.style.setProperty("--lean", side === "up" ? "rotateX(9deg)" : side === "down" ? "rotateX(-9deg)" : side === "right" ? "rotateY(-9deg)" : "rotateY(9deg)");
  K.classList.toggle("still", still);
  if(!open || !K.classList.contains("on")){ K.classList.remove("on"); K.classList.add("still"); void K.offsetWidth; K.classList.remove("still"); }
  requestAnimationFrame(function(){ K.classList.add("on"); });

  var B = $("sBack"), F = $("sFront"), g = sGeo, fz = ph ? 26 : Math.max(14, 13 / k);
  B.innerHTML = ""; F.innerHTML = "";
  var kite = sv(B, "polygon", {"class":"s-kiteb", points:ptsOf([g.nl, g.L, g.T, g.R, g.nr])}); kite.style.setProperty("--a", p.a.c);
  sv(B, "polygon", {"class":"s-kitei", points:ptsOf(shrinkTo([g.nl, g.L, g.T, g.R, g.nr], [450, 450], .965))});

  var fan = p.g && p.g.items.length > 1, list = fan ? p.g.items.slice(0, 16) : p.a.groups, n = list.length;
  if(!n){
    sv(F, "text", {"class":"s-txt", x:450, y:440, "text-anchor":"middle", "font-size":fz * 1.3}, "Nothing here yet");
    var ad = sv(F, "g", {"class":"s-col", "data-lifeadd":p.a.k, role:"button"});
    sv(ad, "rect", {"class":"s-btn", x:330, y:480, width:240, height:70, rx:18}); sv(ad, "text", {"class":"s-btnt", x:450, y:524, "text-anchor":"middle", "font-size":fz * 1.1}, "Add the first");
  }
  var rays = sRays(n, n < 2 ? 0 : Math.min(.9, .24 + .13 * n)), numbered = ph || n > 7, gems = [];
  list.forEach(function(q, i){
    var one = !fan && q.items.length === 1, pct = q.pct, gold = fan ? q.gold : q.items.some(function(z){ return z.gold; });
    var c = sv(F, "g", {"class":"s-col" + (fan && p.i && p.i !== q ? " dim" : "") + (q.rest ? " rest" : ""), role:"link", tabindex:0,
      "data-go":fan ? sHash(p.a.k, p.g.n, q.id) : sHash(p.a.k, q.n)});
    if(!fan && p.g && p.g !== q) c.classList.add("dim");
    var r = rays[i], w = n > 14 ? 11 : n > 9 ? 13 : n > 6 ? 19 : n > 3 ? 32 : 46, o = sColumn(c, r[0], r[1], w * .36, w, q.c, pct, gold, still ? 0 : .3 + i * .05);
    o.gem.dim = /dim|rest/.test(c.getAttribute("class")); gems.push(o.gem);
    var name = fan ? q.n : q.n + (one ? "" : " · " + q.items.length), sub = pct == null ? "new" : pct + "%";
    var d = o.cap + (numbered && fan ? 20 : 26), lx = o.cc[0] + o.ux * d, ly = o.cc[1] + o.uy * d;
    if(fan && numbered) sv(c, "text", {"class":"s-txt", x:lx, y:ly + fz * .35, "text-anchor":"middle", "font-size":fz, "font-weight":700}, String(i + 1));
    else {
      var cut = plCut(name, ph ? (n < 4 ? 20 : 14) : 26);
      if(Math.abs(o.ux) > .35 && !ph) lx += (o.ux > 0 ? 1 : -1) * Math.min(60, cut.length * 3.2);
      var up = o.uy < -.35 ? -fz * .9 : o.uy > .35 ? fz * .9 : 0;
      var t1 = sv(c, "text", {"class":"s-name", x:lx, y:ly + up, "text-anchor":"middle", "font-size":fz * 1.05}, cut); t1.style.setProperty("--a", q.c);
      var t2 = sv(c, "text", {"class":"s-sub", x:lx, y:ly + up + fz * 1.05, "text-anchor":"middle", "font-size":fz * .85}, sub);
    }
    var hw = Math.max(w + 8, 26), nx = -o.uy, ny = o.ux, e1 = [o.cc[0] + o.ux * (o.cap + 34), o.cc[1] + o.uy * (o.cap + 34)];
    sv(c, "polygon", {"class":"s-hit", points:ptsOf([[r[0][0] + nx * 12, r[0][1] + ny * 12], [e1[0] + nx * hw, e1[1] + ny * hw], [e1[0] - nx * hw, e1[1] - ny * hw], [r[0][0] - nx * 12, r[0][1] - ny * 12]])});
    if(!(fan && numbered)){
      var bb = [t1.getBBox(), t2.getBBox()], x0 = Math.min(bb[0].x, bb[1].x) - 12, x1 = Math.max(bb[0].x + bb[0].width, bb[1].x + bb[1].width) + 12, dx0 = ph ? Math.max(0, 14 - x0) - Math.max(0, x1 - 886) : 0;
      if(dx0){ t1.setAttribute("x", +t1.getAttribute("x") + dx0); t2.setAttribute("x", +t2.getAttribute("x") + dx0); }
      var tag = sv(c, "rect", {"class":"s-tagb", x:x0 + dx0, y:bb[0].y - 6, width:x1 - x0, height:bb[1].y + bb[1].height - bb[0].y + 12, rx:14}); tag.style.setProperty("--a", q.c); c.insertBefore(tag, t1);
    }
    sv(c, "title", {}, name + ", " + sub); c.sAt = [lx, ly];
  });
  /* the hub: how far this part has come */
  var hc = fan ? p.g : p.a, val = p.i && p.i.path && p.i.path.n ? p.i.pct : hc.pct, r0 = 62, C2 = 2 * Math.PI * r0, hb = sv(F, "g", {});
  sv(hb, "circle", {"class":"s-hub", cx:g.H[0], cy:g.H[1], r:r0 + 14}); sv(hb, "circle", {"class":"s-rail", cx:g.H[0], cy:g.H[1], r:r0});
  if(val) sv(hb, "circle", {"class":"s-arc", cx:g.H[0], cy:g.H[1], r:r0, "stroke-dasharray":(C2 * val / 100).toFixed(1) + " " + C2.toFixed(1), transform:"rotate(-90 " + g.H[0] + " " + g.H[1] + ")"}).style.stroke = fan ? p.g.c : "";
  sv(hb, "text", {"class":"s-hubt", x:g.H[0], y:g.H[1] + 11, "text-anchor":"middle", "font-size":34}, val == null ? "–" : val + "%");
  hb.sAt = [g.H[0], g.H[1]]; if(ad) ad.sAt = [450, 515];
  var L0 = {up:[-1, 0], right:[0, -1], down:[1, 0], left:[0, 1]}[side];
  skyKiteShow({base:g.base, axis:L0, at:[bx, sLay.y + by], s:k, shape:[g.nl, g.L, g.T, g.R, g.nr], c:p.a.c, cols:gems, hub:{x:g.H[0], y:g.H[1], pct:val || 0, c:fan ? p.g.c : "#f2c14e"}}, !open, still);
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
function sPanel(A, p, M){
  var Gm = GAME.G, gOn = !!Gm && !Gm.off, h = "", P = $("sPanel"), same = sPanel.was === route(), D = $("sDeck"), C = P.querySelector(".s-scroll"), left = same && D ? D.scrollLeft : 0, top = same && C ? C.scrollTop : 0;
  if(p.next) h = p.fly ? flyPanel(p.fly, M) : '<div class="box"><h3>Your moves</h3><p class="note">Nothing is waiting for you.</p>' + flyTell(null) + '</div>';
  else if(!p.a){
    var hj = hijri(new Date());
    h = '<div class="s-deck' + (gOn ? " gon" : "") + '" id="sDeck">' + (gOn ? gameSlim(Gm) : "") + '<div class="box s-tod"><h3>Today' + (hj ? ' <small class="s-hj">' + hj.d + ' ' + HMONTHS[hj.m - 1] + ' ' + hj.y + '</small>' : "") + (LS.conf.place ? '<a data-lifeplace="1" href="' + sHash() + '">' + esc(LS.conf.place) + '</a>' : "") + '</h3>' + sToday() +
      (typeof LS.conf.lat === "number" ? "" : '<button class="btn" data-lifeplace="1">Set the place for prayer times</button>') + '<button class="btn s-more" data-sgrip="1">All of today</button></div>' + (gOn ? gameCards(Gm) : "") +
      '<div class="s-areas">' + LIFE_AREAS.map(function(d, i){
        var a = A[d.k], o = a.items.filter(function(n){ return n.pct !== 100 && !n.rest; }).slice(0, 2);
        return '<a class="s-ac" data-fa="' + i + '" href="' + sHash(d.k) + '" style="--a:' + d.c + '"><b>' + esc(d.s) + '</b><span>' + (a.items.length ? a.items.length + (a.pct != null ? " · " + a.pct + "%" : "") : "empty") + '</span><em>' + (o.length ? o.map(function(n){ return '<u class="any" dir="auto">' + esc(n.n) + '</u>'; }).join("") : '<u>' + (a.items.length ? "All reached" : "Add the first") + '</u>') + '</em><i style="width:' + (a.pct || 0) + '%"></i></a>'; }).join("") + '</div></div>';
  }
  else if(p.i) h = sCard(p.i, p.a, p.fly);
  else {
    var src = p.g || p.a, open = src.items.filter(function(n){ return n.pct !== 100 && !n.rest; }), pr = open.filter(function(n){ return n.x; });
    var near = pr.filter(function(n){ return n.pct >= 60; }).slice(0, 3), start = pr.filter(function(n){ return n.pct != null && n.pct <= 10; }).slice(0, 2);
    h = '<div class="box"><h3>' + esc(p.g ? p.g.n : p.a.n) + '</h3><div class="s-nums"><div><b>' + src.items.length + '</b>in all</div><div><b>' + open.length + '</b>open</div><div><b>' + src.items.filter(function(n){ return n.pct === 100; }).length + '</b>reached</div><div><b>' + src.items.filter(function(n){ return n.gold; }).length + '</b>★</div></div>' +
      (!p.g && near.length ? '<h4>Almost there</h4>' + near.map(function(n){ return sRow(n, (100 - n.pct) + "% left"); }).join("") : "") +
      (!p.g && start.length ? '<h4>Ready to start</h4>' + start.map(function(n){ return sRow(n, "first step"); }).join("") : "") +
      (!p.g && src.items.some(function(n){ return n.it; }) ? '<h4>Routines and aims</h4>' + src.items.filter(function(n){ return n.it; }).map(function(n){ return sRow(n); }).join("") : "") +
      (p.g ? src.items.map(function(n, i){ return sRow(n, String(i + 1)); }).join("") : "") +
      (!p.g && !src.items.length ? lpStartersHtml(p.a) : "") +
      '<button class="btn" style="margin-top:10px" data-lifeadd="' + p.a.k + '">Add to ' + esc(p.a.s) + '</button></div>';
  }
  var foc = P.contains(document.activeElement) && document.activeElement, tick = foc && foc.getAttribute("data-lifetick");
  P.innerHTML = '<button class="s-grip" data-sgrip="1"></button><div class="s-scroll' + (same ? "" : " s-new") + '">' + h + '</div>';
  sPanel.was = route(); sOpenSheet(sSheet.open);
  if(same && tick) [].forEach.call(P.querySelectorAll("[data-lifetick]"), function(b){ if(b.getAttribute("data-lifetick") === tick) b.focus({preventScroll:true}); });
  P.querySelector(".s-scroll").scrollTop = top; D = $("sDeck");
  if(D){ D.addEventListener("scroll", sDeckMoved, {passive:true}); if(!sLay.side){ sLock = Date.now() + 80; if(left) D.scrollLeft = left; else if(!sFoc.today && sFoc.i != null) sDeckTo(sFoc.i + 1 + sNG(), true); } }
}
function sCard(n, a, fly){
  var h = '<div class="box s-card" style="--a:' + n.c + '"><h3>' + esc(a.s) + (n.g !== n.n ? " · " + esc(n.g) : "") + '</h3><h1 class="any" dir="auto">' + esc(n.n) + '</h1>' + (fly && !(n.path && n.path.n) ? flyHead(fly, n.x, n.pct) : "");
  var linked = !!(n.path && n.path.n);
  if(linked) h += lpTotal(n) + learnHtml(n);      // the path first, right under the title and the total
  function track(st, ix, attr){
    return '<div class="s-track">' + st.map(function(s, i){ return '<button class="' + (i < ix ? "done" : i === ix ? "now" : "") + '" ' + attr(i) + '>' + esc(s) + '</button>'; }).join("") + '</div><p class="note">Tap a stage to update it.</p>';
  }
  if(n.x){
    var x = n.x, t = x.th, ix = t ? stageIx(t) : -1, dt = x.p && x.p.rec && x.p.rec.dates && x.p.rec.dates.due;
    if(linked){}
    else if(t && (t.st || []).length) h += track(t.st, ix, function(i){ return 'data-stage="' + esc(t.id) + ":" + i + '"'; });
    else if(n.word) h += '<p class="stage">' + esc(n.word) + '</p>';
    if(!linked) h += learnHtml(n);
    if(n.next) h += '<div class="s-next"><small>Next step</small><span class="any" dir="auto">' + esc(n.next) + '</span></div>';
    var f = [["Progress", n.pct == null ? "Not set" : n.pct + "%"]];
    if(dt) f.push(["Due", fmtS(dt)]);
    if(t && t.who) f.push(["With", cleanWho(t)]);
    if(x.dec && x.dec.length) f.push(["Waits on you", String(x.dec.length)]);
    if(t && doDate(t)) f.push(["Your day for it", fmtS(doDate(t))]);
    h += '<div class="s-facts">' + f.map(function(q){ return '<div><small>' + q[0] + '</small><b class="any">' + esc(q[1]) + '</b></div>'; }).join("") + '</div>' +
      '<div class="f"><label>Area</label><select data-lifemap="' + esc(x.id) + '">' + LIFE_AREAS.map(function(z){ return '<option value="' + z.k + '"' + (z.k === a.k ? " selected" : "") + '>' + esc(z.n) + '</option>'; }).join("") + '<option value="hide">Hide for now</option></select></div>' +
      '<div class="btns"><a class="btn pri" href="#' + (x.path ? "t/" + encodeURIComponent(t.id) : "p/" + encodeURIComponent(x.id)) + '">Open the full page</a></div>' + flyTell(x) + gameItemHtml(n, a);
  } else {
    var it = n.it, iso = lifeNow(it).iso;
    if(it.url) h += '<div class="btns lp-top">' + lpOpenHtml(it, "pri") + '</div>' + lpBackHtml(it);
    if(it.kind === "aim" && !linked) h += track(it.st || [], it.stage || 0, function(i){ return 'data-lifestage="' + esc(it.id) + ":" + i + '"'; });
    else if(it.kind === "book") h += lpRowBook((pathBuild([it], {}, localDay()).books[0]), lpTimer());
    else if(it.kind === "measure"){
      var L = LS.logs[it.id] || [], last = L[L.length - 1];
      h += '<div class="s-facts"><div><small>Latest</small><b>' + (last ? esc(last.v) + " " + esc(it.unit || "") : "None yet") + '</b></div><div><small>Target</small><b>' + (it.target != null ? esc(it.target) + " " + esc(it.unit || "") : "Not set") + '</b></div></div>' +
        '<div class="f"><label>New reading' + (it.unit ? " (" + esc(it.unit) + ")" : "") + '</label><input id="lfRead" type="number" step="0.1" inputmode="decimal"></div><button class="btn pri" data-lifelog="' + esc(it.id) + '">Save reading</button>';
    } else {
      var pt = timesOn(new Date()), from = specMin(it.start, pt), to = specMin(it.end, pt), due = dueOn(it, lifeNow(it).dt);
      h += '<p class="stage">' + esc(whenWord(it)) + (due && from != null ? " · today " + hm(from) + (to != null ? "–" + hm(to) : "") : "") + '</p>' +
        (it.kind === "event" ? "" : '<div class="s-week">' + weekOf(it).map(function(d){ return '<div class="' + (d.done ? "done" : d.due && !d.today ? "miss" : d.due ? "open" : "") + '"><i></i>' + DAYS[d.day].charAt(0) + '</div>'; }).join("") + '</div>') +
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
  if(t.closest("[data-sgrip]")){ if(Date.now() - sDragged > 120){ sRose = Date.now(); sOpenSheet(!sSheet.open); } return; }
  if((x = t.closest("[data-sz]"))){ sSetZoom(sZoom + +x.getAttribute("data-sz")); return; }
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
    if(it && !lifeDone(it, day) && $("sStage")){ sBuzz(); skyCheer(sIx(it.area)); } if(it && !lifeDone(it, day) && gameProofable(id)) UI.link = {ref:id, label:"Add proof"}; if(it) lifeWrite({op:"done", id:id, day:day, undo:lifeDone(it, day) || undefined}, "Saved."); return; }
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
  if(!t.closest("#sStage")) return;
  if((x = t.closest("[data-go]"))){ location.hash = x.getAttribute("data-go"); return; }
  if((x = t.closest("[data-fly]"))){ if(!t.closest("button")) flyTo(+x.getAttribute("data-fly")); return; }
  var hit = t.closest("[data-goal]") ? "goal" : t.closest(".s-lab") ? null : skyHit(ev.clientX, ev.clientY);
  if(FLY.at && hit !== "goal") return;
  if(sWas && sWas.a){ if(hit != null) location.hash = "#star"; else if(!t.closest("#sFront .s-col")) location.hash = sUp() || "#star"; return; }
  if(hit === "goal"){ skyRipple(); openSheet('<div class="sh-k">Your life goal</div><div class="f"><textarea id="lgT" rows="4" dir="auto">' + esc(LS.conf.goal || board.apex || "") + '</textarea></div><button class="btn pri" data-lifegoalgo="1">Save</button>'); return; }
  if(hit != null) location.hash = sHash(LIFE_AREAS[hit].k);
});

/* ---------- zoom, pinch and tilt ---------- */
function sSetZoom(z){ z = Math.max(1, Math.min(10, z)); if(z === sZoom) return; sZoom = z; putRaw("pl.syears", String(z)); plDraw(); }
/* Out: one more year on the star, or one level back inside an area. In: fewer years. */
function sStep(out){
  if(Date.now() - sCool < (sWas && sWas.a ? 700 : 160)) return;
  sCool = Date.now();
  if(sWas && sWas.a){ if(flyMove(out ? -1 : 1)) return; if(out) location.hash = sUp() || "#star"; }
  else sSetZoom(sZoom + (out ? 1 : -1));
}
function sGestures(st){
  var d0 = 0, dist = function(t){ return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY); };
  /* A stream ends when a timer finds the page free and quiet, not by comparing times: during a slow draw the browser merges the
     waiting events under the newest time, so one long swipe would look like two. A waiting event is handled before a due timer. */
  /* One swipe is one stream of wheel events, and a trackpad keeps sending them for a second. Inside an area a stream
     goes up one level only; on the star it moves one year for each notch's worth of travel. */
  var quiet = 0, sum = 0, spent = false, fresh = function(){ sum = 0; spent = false; };
  st.addEventListener("wheel", function(e){
    e.preventDefault();
    var px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
    clearTimeout(quiet); quiet = setTimeout(fresh, 220);
    if(px * sum < 0) fresh();
    sum += px;
    if(spent || Math.abs(sum) < (sWas && sWas.a ? 60 : 90)) return;
    spent = !!(sWas && sWas.a); sStep(sum > 0); sum = 0;
  }, {passive:false});
  st.addEventListener("keydown", function(e){
    if(e.key !== "Enter" && e.key !== " ") return;
    var go = e.target.getAttribute && e.target.getAttribute("data-go"); if(go){ e.preventDefault(); location.hash = go; } else if(e.target.id === "sGoal"){ e.preventDefault(); e.target.click(); }
  });
  st.addEventListener("touchstart", function(e){ d0 = e.touches.length === 2 ? dist(e.touches) : 0; }, {passive:true});
  st.addEventListener("touchmove", function(e){
    if(e.touches.length !== 2 || !d0) return;
    e.preventDefault(); var r = dist(e.touches) / d0;
    if(r < .78 || r > 1.28){ sStep(r < 1); d0 = sWas && sWas.a ? 0 : dist(e.touches); }
  }, {passive:false});
  /* One finger (or the mouse) turns the star; inside an area a sideways swipe goes to the one beside it. */
  var dr = null, many = 0, ang = function(e){ return Math.atan2(e.clientY - SKY.now.cy, e.clientX - SKY.now.cx) * 180 / Math.PI; };
  st.addEventListener("dragstart", function(e){ e.preventDefault(); });
  st.addEventListener("pointerdown", function(e){
    skyWake(); if(!e.isPrimary){ many = Date.now(); SKY.held = false; if(dr && dr.on && !(sWas && sWas.a)) sFocus(sFoc.i, sFoc.today); dr = null; return; }
    if(!e.button) dr = {x:e.clientX, y:e.clientY, a:ang(e), t:Date.now(), v:0, on:false};
  });
  st.addEventListener("click", function(e){ if(Date.now() - sDragged < 120 || Date.now() - sRose < 400){ e.preventDefault(); e.stopPropagation(); } }, true);
  window.addEventListener("pointermove", sMove); window.addEventListener("pointerup", sLift); window.addEventListener("pointercancel", sLift);
  function gone(){
    if(st.isConnected) return false;
    window.removeEventListener("pointermove", sMove); window.removeEventListener("pointerup", sLift); window.removeEventListener("pointercancel", sLift); SKY.held = false; return true;
  }
  function sMove(e){
    if(gone()) return;
    var inside = sWas && sWas.a;
    if(e.pointerType === "mouse"){
      SKY.tx = e.clientX / window.innerWidth * 2 - 1; SKY.ty = e.clientY / window.innerHeight * 2 - 1; skyWake();
      if(!dr && sLay.side && !inside && st.contains(e.target)){
        var lb = e.target.closest(".s-lab"), h = lb ? +lb.getAttribute("data-fa") : skyHit(e.clientX, e.clientY); st.style.cursor = h == null ? "grab" : "pointer";
        if(typeof h === "number"){ if(sFoc.today || sFoc.i !== h) sFocus(h, false); } else if(!sFoc.today) sFocus(null, true);
      }
    }
    if(!dr) return;
    if(!dr.on && Math.hypot(e.clientX - dr.x, e.clientY - dr.y) > 9){ dr.on = true; if(!inside) SKY.held = true; }
    if(!dr.on || inside) return;
    var a = ang(e), d = a - dr.a, now = Date.now(); d = d > 180 ? d - 360 : d < -180 ? d + 360 : d;
    if(Math.hypot(e.clientX - SKY.now.cx, e.clientY - SKY.now.cy) < 45) d = 0;
    dr.a = a; SKY.now.spin += d; SKY.to.spin = SKY.now.spin; dr.v = dr.v * .6 + d / Math.max(8, now - dr.t) * .4; dr.t = now; skyWake();
  }
  function sLift(e){
    if(gone() || !dr) return;
    var q = dr; dr = null; if(!q.on) return;
    sDragged = Date.now(); SKY.held = false;
    if(sWas && sWas.a){ var dx = e.clientX - q.x, dy = e.clientY - q.y; if(e.type === "pointerup" && Date.now() - many > 500 && Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.8) sSib(dx < 0 ? 1 : -1); else if(FLY.at && Math.abs(dy) > 40) flyTo(FLY.to + (dy > 0 ? 1 : -1) * Math.max(1, Math.round(Math.abs(dy) / 90))); return; }
    var end = SKY.now.spin + (Date.now() - q.t < 90 ? q.v * 220 : 0);
    if(sLay.side){ SKY.to.spin = Math.round(end / 45) * 45; skyWake(); return; }
    var i = ((Math.round((180 - end) / 45) % 8) + 8) % 8; sFocus(i, false); sDeckTo(i + 1 + sNG()); sBuzz();
  }
  /* the cards: a hand on the grip pulls them up, and looking at one lifts its tile */
  var P = $("sPanel"), gr = null;
  function look(e){ var c = sLay.side && e.target.closest("[data-fa]"), i = c && +c.getAttribute("data-fa"); if(c && (sFoc.today || sFoc.i !== i)) sFocus(i, false); }
  P.addEventListener("pointerover", function(e){ if(e.pointerType === "mouse") look(e); });
  P.addEventListener("click", function(e){ if(Date.now() - sRose < 400){ e.preventDefault(); e.stopPropagation(); } }, true);
  P.addEventListener("focusin", look);
  P.addEventListener("pointerleave", function(e){ if(e.pointerType === "mouse" && sLay.side && !(sWas && sWas.a)) sFocus(null, true); });
  P.addEventListener("pointerdown", function(e){ skyWake(); if(sLay.side || !e.target.closest(".s-grip")) return; gr = {y:e.clientY, h:P.offsetHeight, m:0}; P.setPointerCapture(e.pointerId); });
  P.addEventListener("pointermove", function(e){ if(!gr) return; gr.m = gr.y - e.clientY; if(Math.abs(gr.m) > 6){ P.classList.add("held"); P.style.height = Math.max(110, Math.min(window.innerHeight * .8, gr.h + gr.m)) + "px"; } });
  function drop(){ if(!gr) return; var m = gr.m; gr = null; P.classList.remove("held"); sDragged = sRose = Date.now(); sOpenSheet(Math.abs(m) <= 6 ? !sSheet.open : Math.abs(m) > 40 ? m > 0 : sSheet.open); }
  P.addEventListener("pointerup", drop); P.addEventListener("pointercancel", drop);
  P.addEventListener("scroll", function(e){ if(!sLay.side && !sSheet.open && sWas && sWas.a && e.target.classList.contains("s-scroll") && e.target.scrollTop > 6) sOpenSheet(true); }, true);
}
/* The device can change from dark to bright by itself, and the scene can be lost or come back: draw the page again. */
function sRedraw(){ if(typeof route === "function" && /^star/.test(route()) && $("sStage")){ sSig = ""; plDraw(); } }
if(document.fonts && document.fonts.ready) document.fonts.ready.then(sRedraw);      // the name tags are cut to the letters
new MutationObserver(sRedraw).observe(document.documentElement, {attributes:true, attributeFilter:["data-theme"]});
document.addEventListener("keydown", function(e){
  if(!/^star/.test(route()) || !$("sStage") || $("sheet").classList.contains("on") || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.altKey || e.ctrlKey || e.metaKey) return;
  var inside = sWas && sWas.a, d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
  if(e.key === "Escape" && inside) location.hash = sUp() || "#star";
  else if(FLY.at && /^Arrow(Up|Down)$/.test(e.key)){ e.preventDefault(); flyTo(FLY.to + (e.key === "ArrowUp" ? 1 : -1)); }
  else if(d && inside) sSib(d);
  else if(d){ var i = ((sFoc.today || sFoc.i == null ? (d > 0 ? 0 : 7) : sFoc.i + d) + 8) % 8; sFocus(i, false); sDeckTo(i + 1 + sNG()); }
  else if(e.key === "Enter" && !inside && e.target === document.body && !sFoc.today && sFoc.i != null) location.hash = sHash(LIFE_AREAS[sFoc.i].k);
});
