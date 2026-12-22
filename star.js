"use strict";
/* The star: the whole life on one screen. The centre is the goal, the eight points are the areas, each year is a ring.
   An area opens as a wide kite; its columns fill as the work moves and carry a gold star when others reward it.
   The address holds the place, so the browser's own Back works at every level:
     #star   #star/<area>   #star/<area>/<group>   #star/<area>/<group>/<item>
   Projects come from plModel() (the same list as the Projects page); the rest comes from life.js. */

var SR = [1.45, 1.38, 1.33, 1.30, 1.27, 1.25, 1.23, 1.21, 1.2, 1.19];      // ring growth
var sZoom = Math.max(1, Math.min(10, +getRaw("pl.szoom") || 2)), sWas = null, sSig = "", sCool = 0;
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
  M.projects.forEach(function(x){
    var s = recOf(x).status;
    if(s === "parked" || s === "dropped" || (x.th && (dropped[x.th.id] || /^dropped/i.test(x.th.tag || "")))) return;
    if(LS.map[x.id] === "hide") return;
    var area = starArea(x), dom = starDom(x), pct = pctOf(x);
    var g = area === "work" ? (DOM_GROUP[dom] || "Admin") : /\b(conference|congress)/i.test(x.name) ? "Conferences" : dom === "certs" ? "Certifications" : dom === "people" ? "People" : (domName(dom) || "Projects");
    put1(area, g, {id:x.id, n:x.name, x:x, pct:pct, gold:starGold(x), rest:/^parked/i.test((x.th && x.th.tag) || ""),
      next:(x.p && x.p.next) || (x.th && x.th.next) || "", word:x.th ? stageName(x.th) : (stageOf(x) ? stageOf(x).label : phaseOf(x))});
  });
  Object.keys(LS.items).forEach(function(k){
    var it = LS.items[k], p = lifePct(it);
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
    a.pct = mean(a.items);
  });
  return A;
}
function mean(l){ l = l.filter(function(n){ return n.pct != null; }); return l.length ? Math.round(l.reduce(function(s, n){ return s + n.pct; }, 0) / l.length) : null; }
function whenWord(it){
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
  var r = route().split("/"), o = {a:A[r[1]] || null, g:null, i:null}, dec = function(s){ try{ return decodeURIComponent(s); }catch(e){ return s; } };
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
function lifeYear(){ var b = LS.conf.began ? new Date(LS.conf.began) : null; return b && !isNaN(b) ? Math.max(1, Math.min(10, Math.floor((Date.now() - b) / 31557600000) + 1)) : 1; }

/* ---------- the page ---------- */
function vStar(M){
  var main = $("main"), A = starModel(M), p = sPlace(A), fresh = !$("sStage");
  if(fresh){
    main.innerHTML = '<div class="s-top"><div class="s-crumb" id="sCrumb"></div><div class="s-zoom" id="sZoom"><button data-sz="-1" aria-label="Fewer years">−</button><span id="sYr"></span><button data-sz="1" aria-label="More years">+</button></div><button class="btn pri s-add" data-addtab="todo">Add</button></div>' +
      '<div class="s-page"><div class="s-stage" id="sStage"><div class="s-star" id="sStar"></div><div class="s-labels" id="sLabels"></div><div class="s-kite" id="sKite"><div class="s-tilt" id="sTilt"><svg id="sBack" viewBox="0 0 900 900"></svg><svg id="sFront" viewBox="0 0 900 900"></svg></div></div></div><div class="s-panel" id="sPanel"></div></div>';
    sWas = null; sSig = "";
    sGestures($("sStage"));
  }
  var W = $("sStage").clientWidth, Hh = $("sStage").clientHeight;
  var sig = JSON.stringify([route(), sZoom, W, Hh, localDay(), Math.floor(nowMin() / 5), LS.conf, LIFE_AREAS.map(function(a){ return A[a.k].items.map(function(n){ return [n.id, n.n, n.pct, n.gold, n.word, n.next, n.x ? [(n.x.dec || []).length, n.x.th && [n.x.th.who, doDate(n.x.th)]] : 0, n.it ? [lifeDone(n.it, localDay()), n.it] : 0]; }); })]);
  if(sig === sSig) return;
  /* a reading being typed is not wiped by a redraw of the same place */
  var typing = document.activeElement; if(!fresh && typing && typing.id === "lfRead" && typing.value && sPanel.at === route()) return;
  sPanel.at = route();
  sSig = sig;
  var ak = p.a ? p.a.k : null, gk = p.g && p.g.items.length > 1 ? p.g.n : null, was = sWas || {}, still = !fresh && was.a === ak && was.g === gk && was.W === W && was.H === Hh;
  sCrumb(p);
  sDrawStar(A, p, W, Hh, fresh);
  if(p.a) sDrawKite(p, W, Hh, still, was.a === ak);
  else $("sKite").classList.remove("on");
  sPanel(A, p);
  sWas = {a:ak, g:gk, W:W, H:Hh};
}
function sCrumb(p){
  var c = [["#star", "Life"]];
  if(p.a) c.push([sHash(p.a.k), p.a.s]);
  if(p.g && (p.g.items.length > 1)) c.push([sHash(p.a.k, p.g.n), p.g.n]);
  if(p.i) c.push([null, p.i.n]);
  $("sCrumb").innerHTML = (p.a ? '<a class="s-back" href="' + sUp() + '">‹ Back</a>' : "") + c.map(function(x, i){
    return i < c.length - 1 ? '<a href="' + x[0] + '">' + esc(x[1]) + '</a>' : '<b class="any">' + esc(x[1]) + '</b>'; }).join('<i>›</i>');
  $("sZoom").style.display = p.a ? "none" : "";
  $("sYr").textContent = sZoom === 1 ? "Year 1" : sZoom + " years";
}

/* Which side the kite opens to, and where the small star sits. On a phone it always opens upward. */
function sSide(ix, W){ return W < 700 ? "up" : ix === 0 ? "up" : ix < 4 ? "right" : ix === 4 ? "down" : "left"; }
function sSmall(side, W, H){
  var r = Math.min(W, H) * (W < 700 ? .12 : .14);
  return {r:r, x:side === "right" ? r + 14 : side === "left" ? W - r - 14 : W / 2, y:side === "up" ? H - r - 8 : side === "down" ? r + 8 : H / 2};
}

function sDrawStar(A, p, W, H, fresh){
  var host = $("sStar"), R = sRadii(), yr = lifeYear();
  var u = Math.min(W, H), fit = u * (W < 700 ? .315 : .31);
  var ix = p.a ? LIFE_AREAS.map(function(a){ return a.k; }).indexOf(p.a.k) : 0;
  var small = p.a ? sSmall(sSide(ix, W), W, H) : null, zoom = p.a ? 1 : sZoom;
  var scale = (small ? small.r : fit) / R[zoom];
  if(!host.firstChild){
    for(var k = 0; k < 10; k++) sv0(host, k);
    var c = sv0(host, "c");
    c.classList.add("s-core");
  }
  LIFE_AREAS.forEach(function(d, i){ sTiles(host, A[d.k], i, yr); });
  sCore(host.querySelector(".s-core"), R[0]);
  [].forEach.call(host.querySelectorAll("svg[data-ring]"), function(s){
    var k = +s.getAttribute("data-ring");
    s.style.opacity = k < zoom ? 1 : k === zoom && !p.a ? .32 : 0;
    s.style.pointerEvents = k < zoom ? "auto" : "none";
    s.style.transform = "translate(-50%,-50%) translateZ(" + (-k * 26) + "px)";
  });
  if(fresh) host.classList.add("still");
  host.classList.toggle("small", !!p.a);
  host.style.transform = "translate(" + (small ? small.x : W / 2) + "px," + (small ? small.y : H / 2) + "px) scale(" + scale + ")";
  if(fresh){ void host.offsetWidth; host.classList.remove("still"); }
  sLabels(A, p, W, H, fit);
}
function sv0(host, k){
  var s = document.createElementNS(SNS, "svg"), R = sRadii();
  s.setAttribute("viewBox", "-100 -100 200 200"); s.setAttribute("width", 200); s.setAttribute("height", 200);
  if(k !== "c"){
    s.setAttribute("data-ring", k);
    var m = function(q){ var h = R[q + 1] - R[q], a = Math.min(.40, .854 - .146 * R[q] / h - .06); return (R[q] + a * h) / Math.cos(Math.PI / 8); };
    for(var i = 0; i < 8; i++){
      var a = -90 + 45 * i;
      /* the filler between two kites, joined to the ring inside it */
      sv(s, "polygon", {"class":"s-fill", points:ptsOf(k ? [pol(0, 0, R[k], a), pol(0, 0, m(k - 1), a + 22.5), pol(0, 0, R[k], a + 45), pol(0, 0, m(k), a + 22.5)] : [pol(0, 0, R[0], a), pol(0, 0, R[0], a + 45), pol(0, 0, m(0), a + 22.5)])});
      sv(s, "polygon", {"class":"s-edge", points:ptsOf([pol(0, 0, R[k + 1], a), pol(0, 0, m(k), a + 22.5), pol(0, 0, R[k + 1], a + 45)])});
      var kite = [pol(0, 0, R[k], a), pol(0, 0, m(k), a + 22.5), pol(0, 0, R[k + 1], a), pol(0, 0, m(k), a - 22.5)], c = pol(0, 0, (R[k] + R[k + 1]) / 2, a), h = R[k + 1] - R[k];
      var g = sv(s, "g", {"class":"s-tile", "data-i":i, role:"link"});
      g.style.setProperty("--a", LIFE_AREAS[i].c);
      sv(g, "polygon", {"class":"s-t", points:ptsOf(shrinkTo(kite, c, .95))});
      sv(g, "polygon", {"class":"s-f1", points:ptsOf([kite[0], kite[1], c])});
      sv(g, "polygon", {"class":"s-f2", points:ptsOf([kite[2], kite[3], c])});
      sv(g, "polygon", {"class":"s-in", points:ptsOf(shrinkTo(kite, c, .72))});
      sv(g, "polygon", {"class":"s-8", points:starPts(c[0], c[1], 8, h * .23, h * .115, a)});
      sv(g, "title", {}, LIFE_AREAS[i].n);
    }
  }
  host.appendChild(s);
  return s;
}
function sTiles(host, area, i, yr){
  [].forEach.call(host.querySelectorAll('.s-tile[data-i="' + i + '"]'), function(g){
    var k = +g.parentNode.getAttribute("data-ring"), on = k + 1 === yr && area.items.length;
    g.setAttribute("class", "s-tile" + (on ? (area.pct == null ? " new" : " on") + (area.items.some(function(n){ return n.gold; }) ? " gold" : "") : ""));
  });
}
function sCore(s, R0){
  var goal = String(LS.conf.goal || board.apex || "Tap to write your life goal").trim();
  if(s.dataset.g === goal) return;
  s.dataset.g = goal; s.innerHTML = "";
  var gr = sv(sv(s, "defs", {}), "radialGradient", {id:"sAura"}); sv(gr, "stop", {offset:.5, "class":"s-aura0"}); sv(gr, "stop", {offset:1, "class":"s-aura1"});
  sv(s, "circle", {"class":"s-aura", r:R0 * 1.7}); sv(s, "polygon", {"class":"s-cog", points:starPts(0, 0, 16, R0 * .95, R0 * .84)});
  var g = sv(s, "g", {"data-goal":1, role:"button"}); sv(g, "circle", {"class":"s-eye", r:R0 * .78});
  var ws = goal.split(/\s+/), lines = [""], per = goal.length > 60 ? 17 : 13;
  ws.forEach(function(w){ if((lines[lines.length - 1] + " " + w).trim().length > per && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = (lines[lines.length - 1] + " " + w).trim(); });
  if(lines.length > 5){ lines = lines.slice(0, 5); lines[4] = lines[4].replace(/[\s,.;:]+$/, "") + "…"; }
  var fs = per === 17 ? 13.5 : 17;
  lines.forEach(function(l, i){ sv(g, "text", {"class":"s-goal", y:(i - (lines.length - 1) / 2) * fs * 1.25 + fs * .35, "text-anchor":"middle", "font-size":fs}, l); });
  sv(g, "title", {}, goal);
}
function sLabels(A, p, W, H, fit){
  var L = $("sLabels");
  if(p.a){ L.innerHTML = ""; L.classList.remove("on"); return; }
  L.innerHTML = LIFE_AREAS.map(function(d, i){
    var a = A[d.k], c = pol(W / 2, H / 2, fit + (W < 700 ? 9 : 26), -90 + 45 * i), cs = Math.cos((-90 + 45 * i) * Math.PI / 180), sn = Math.sin((-90 + 45 * i) * Math.PI / 180);
    var tx = Math.abs(cs) < .1 ? "-50%" : cs > 0 ? "0" : "-100%", ty = Math.abs(sn) < .1 ? "-50%" : sn < 0 ? "-100%" : "0";
    var ph = W < 700, top = ph ? [] : a.items.filter(function(n){ return n.pct !== 100 || n.gold; }).slice(0, i % 4 === 0 ? 2 : 3);
    return '<a href="' + sHash(d.k) + '" class="s-lab" style="--a:' + d.c + ';left:' + c[0].toFixed(0) + 'px;top:' + c[1].toFixed(0) + 'px;transform:translate(' + tx + ',' + ty + ')' + (cs < -.1 ? ";text-align:right" : Math.abs(cs) < .1 ? ";text-align:center" : "") + '"><b>' + esc(ph ? d.s : d.n) + '</b>' +
      (ph ? '<small>' + (a.pct != null ? a.pct + "%" : a.items.length ? a.items.length : "empty") + '</small>' : top.length ? top.map(function(n){ return '<span>' + (n.gold ? "★ " : "") + esc(n.n) + '</span>'; }).join("") + (a.items.length > top.length ? '<small>' + a.items.length + ' in all' + (a.pct != null ? " · " + a.pct + "%" : "") + '</small>' : "") : '<small>Nothing here yet</small>') + '</a>';
  }).join("");
  L.classList.add("on");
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
  return {ux:ux, uy:uy, cc:cc, cap:cap};
}
function sDrawKite(p, W, H, still, open){
  var ix = LIFE_AREAS.map(function(a){ return a.k; }).indexOf(p.a.k), side = sSide(ix, W), sm = sSmall(side, W, H), ph = W < 700, K = $("sKite");
  sSet({up:0, right:90, down:180, left:-90}[side]);
  var len = side === "up" ? sm.y - sm.r - 10 : side === "down" ? H - (sm.y + sm.r) - 10 : side === "right" ? W - (sm.x + sm.r) - 90 : sm.x - sm.r - 90, wid = side === "up" || side === "down" ? W - 8 : H - 8;
  var S = Math.min(len / 805, wid / (ph ? 850 : 885)) * 900, k = S / 900;
  var bx = side === "right" ? sm.x + sm.r - 4 : side === "left" ? sm.x - sm.r + 4 : sm.x, by = side === "up" ? sm.y - sm.r + 4 : side === "down" ? sm.y + sm.r - 4 : sm.y;
  K.style.width = K.style.height = S + "px"; K.style.left = (bx - sGeo.base[0] * k) + "px"; K.style.top = (by - sGeo.base[1] * k) + "px";
  K.style.transformOrigin = (sGeo.base[0] * k) + "px " + (sGeo.base[1] * k) + "px";
  K.style.setProperty("--fold", side === "up" ? "rotateX(82deg)" : side === "down" ? "rotateX(-82deg)" : side === "right" ? "rotateY(-82deg)" : "rotateY(82deg)");
  K.style.setProperty("--lean", ph ? "none" : side === "up" ? "rotateX(9deg)" : side === "down" ? "rotateX(-9deg)" : side === "right" ? "rotateY(-9deg)" : "rotateY(9deg)");
  K.classList.toggle("still", still);
  if(!open || !K.classList.contains("on")){ K.classList.remove("on"); K.classList.add("still"); void K.offsetWidth; K.classList.remove("still"); }
  requestAnimationFrame(function(){ K.classList.add("on"); });

  var B = $("sBack"), F = $("sFront"), g = sGeo, fz = ph ? 26 : Math.max(14, 13 / k);
  B.innerHTML = ""; F.innerHTML = "";
  var kite = sv(B, "polygon", {"class":"s-kiteb", points:ptsOf([g.nl, g.L, g.T, g.R, g.nr])}); kite.style.setProperty("--a", p.a.c);
  sv(B, "polygon", {"class":"s-kitei", points:ptsOf(shrinkTo([g.nl, g.L, g.T, g.R, g.nr], [450, 450], .965))});

  var fan = p.g && p.g.items.length > 1, list = fan ? p.g.items.slice(0, 14) : p.a.groups, n = list.length;
  if(!n){
    sv(F, "text", {"class":"s-txt", x:450, y:440, "text-anchor":"middle", "font-size":fz * 1.3}, "Nothing here yet");
    var ad = sv(F, "g", {"class":"s-col", "data-lifeadd":p.a.k, role:"button"});
    sv(ad, "rect", {"class":"s-btn", x:330, y:480, width:240, height:70, rx:18}); sv(ad, "text", {"class":"s-btnt", x:450, y:524, "text-anchor":"middle", "font-size":fz * 1.1}, "Add the first");
  }
  var rays = sRays(n, n < 2 ? 0 : Math.min(.9, .24 + .13 * n)), numbered = ph || n > 7;
  list.forEach(function(q, i){
    var one = !fan && q.items.length === 1, pct = q.pct, gold = fan ? q.gold : q.items.some(function(z){ return z.gold; });
    var c = sv(F, "g", {"class":"s-col" + (fan && p.i && p.i !== q ? " dim" : "") + (q.rest ? " rest" : ""), role:"link", tabindex:0,
      "data-go":fan ? sHash(p.a.k, p.g.n, q.id) : sHash(p.a.k, q.n)});
    if(!fan && p.g && p.g !== q) c.classList.add("dim");
    var r = rays[i], w = n > 9 ? 13 : n > 6 ? 19 : 30, o = sColumn(c, r[0], r[1], w * .36, w, q.c, pct, gold, still ? 0 : .3 + i * .05);
    var name = fan ? q.n : q.n + (one ? "" : " · " + q.items.length), sub = pct == null ? "new" : pct + "%";
    var d = o.cap + (numbered && fan ? 20 : 26), lx = o.cc[0] + o.ux * d, ly = o.cc[1] + o.uy * d;
    if(fan && numbered) sv(c, "text", {"class":"s-txt", x:lx, y:ly + fz * .35, "text-anchor":"middle", "font-size":fz, "font-weight":700}, String(i + 1));
    else {
      var anchor = Math.abs(o.ux) < .35 ? "middle" : o.ux > 0 ? "start" : "end", cut = plCut(name, ph ? 13 : 26);
      /* near the edge of a phone the label turns inward so it is never cut */
      if(ph && lx < 190){ anchor = "start"; lx = 40; } else if(ph && lx > 710){ anchor = "end"; lx = 860; }
      else if(Math.abs(lx - 450) < 90 && Math.abs(lx - 450) > 8 && Math.abs(o.ux) < .35){ anchor = lx < 450 ? "end" : "start"; lx += lx < 450 ? 22 : -22; }
      var up = o.uy < -.35 ? -fz * .9 : o.uy > .35 ? fz * .9 : 0;
      var t1 = sv(c, "text", {"class":"s-name", x:lx, y:ly + up, "text-anchor":anchor, "font-size":fz * 1.05}, cut); t1.style.setProperty("--a", q.c);
      sv(c, "text", {"class":"s-sub", x:lx, y:ly + up + fz * 1.05, "text-anchor":anchor, "font-size":fz * .85}, sub);
    }
    var hw = Math.max(w + 8, 26), nx = -o.uy, ny = o.ux, e1 = [o.cc[0] + o.ux * (o.cap + 34), o.cc[1] + o.uy * (o.cap + 34)];
    sv(c, "polygon", {"class":"s-hit", points:ptsOf([[r[0][0] + nx * 12, r[0][1] + ny * 12], [e1[0] + nx * hw, e1[1] + ny * hw], [e1[0] - nx * hw, e1[1] - ny * hw], [r[0][0] - nx * 12, r[0][1] - ny * 12]])});
    sv(c, "title", {}, name + ", " + sub);
  });
  /* the hub: how far this part has come */
  var hc = fan ? p.g : p.a, val = hc.pct, r0 = 62, C2 = 2 * Math.PI * r0, hb = sv(F, "g", {});
  sv(hb, "circle", {"class":"s-hub", cx:g.H[0], cy:g.H[1], r:r0 + 14}); sv(hb, "circle", {"class":"s-rail", cx:g.H[0], cy:g.H[1], r:r0});
  if(val) sv(hb, "circle", {"class":"s-arc", cx:g.H[0], cy:g.H[1], r:r0, "stroke-dasharray":(C2 * val / 100).toFixed(1) + " " + C2.toFixed(1), transform:"rotate(-90 " + g.H[0] + " " + g.H[1] + ")"}).style.stroke = fan ? p.g.c : "";
  sv(hb, "text", {"class":"s-hubt", x:g.H[0], y:g.H[1] + 11, "text-anchor":"middle", "font-size":34}, val == null ? "–" : val + "%");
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
  return L.map(function(t){
    var live = t.from != null && t.from <= now && now < (t.to != null ? t.to : t.from + 20);
    return '<div class="s-day' + (t.done ? " done" : "") + (t === next ? " s-nx" : "") + (live ? " live" : "") + '"><button class="s-tick" data-lifetick="' + esc(t.it.id) + '" aria-pressed="' + t.done + '" aria-label="' + esc(t.it.n) + ' done">' + (t.done ? "✓" : "") + '</button>' +
      '<a class="any" dir="auto" href="' + sHash(t.it.area, t.it.group || t.it.n, t.it.id) + '">' + esc(t.it.n) + '</a><span>' + (live ? "now" : t.from != null ? hm(t.from) + (t.to != null ? "–" + hm(t.to) : "") : "today") + '</span></div>';
  }).join("") + ahead;
}
function sPanel(A, p){
  var h = "", P = $("sPanel");
  if(!p.a){
    var hj = hijri(new Date());
    h = '<div class="box"><h3>Today' + (hj ? ' <small class="s-hj">' + hj.d + ' ' + HMONTHS[hj.m - 1] + ' ' + hj.y + '</small>' : "") + (LS.conf.place ? '<a data-lifeplace="1" href="' + sHash() + '">' + esc(LS.conf.place) + '</a>' : "") + '</h3>' + sToday() +
      (typeof LS.conf.lat === "number" ? "" : '<button class="btn" data-lifeplace="1">Set the place for prayer times</button>') + '</div>' +
      '<div class="s-areas">' + LIFE_AREAS.map(function(d){ var a = A[d.k]; return '<a href="' + sHash(d.k) + '" style="--a:' + d.c + '"><b>' + esc(d.s) + '</b><span>' + (a.items.length ? a.items.length + (a.pct != null ? " · " + a.pct + "%" : "") : "empty") + '</span><i style="width:' + (a.pct || 0) + '%"></i></a>'; }).join("") + '</div>';
  }
  else if(p.i) h = sCard(p.i, p.a);
  else {
    var src = p.g || p.a, open = src.items.filter(function(n){ return n.pct !== 100 && !n.rest; }), pr = open.filter(function(n){ return n.x; });
    var near = pr.filter(function(n){ return n.pct >= 60; }).slice(0, 3), start = pr.filter(function(n){ return n.pct != null && n.pct <= 10; }).slice(0, 2);
    h = '<div class="box"><h3>' + esc(p.g ? p.g.n : p.a.n) + '</h3><div class="s-nums"><div><b>' + src.items.length + '</b>in all</div><div><b>' + open.length + '</b>open</div><div><b>' + src.items.filter(function(n){ return n.pct === 100; }).length + '</b>reached</div><div><b>' + src.items.filter(function(n){ return n.gold; }).length + '</b>★</div></div>' +
      (!p.g && near.length ? '<h4>Almost there</h4>' + near.map(function(n){ return sRow(n, (100 - n.pct) + "% left"); }).join("") : "") +
      (!p.g && start.length ? '<h4>Ready to start</h4>' + start.map(function(n){ return sRow(n, "first step"); }).join("") : "") +
      (!p.g && src.items.some(function(n){ return n.it; }) ? '<h4>Routines and aims</h4>' + src.items.filter(function(n){ return n.it; }).map(function(n){ return sRow(n); }).join("") : "") +
      (p.g ? src.items.map(function(n, i){ return sRow(n, String(i + 1)); }).join("") : "") +
      '<button class="btn" style="margin-top:10px" data-lifeadd="' + p.a.k + '">Add to ' + esc(p.a.s) + '</button></div>';
  }
  P.innerHTML = h;
}
function sCard(n, a){
  var h = '<div class="box s-card" style="--a:' + n.c + '"><h3>' + esc(a.s) + (n.g !== n.n ? " · " + esc(n.g) : "") + '</h3><h1 class="any" dir="auto">' + esc(n.n) + '</h1>';
  function track(st, ix, attr){
    return '<div class="s-track">' + st.map(function(s, i){ return '<button class="' + (i < ix ? "done" : i === ix ? "now" : "") + '" ' + attr(i) + '>' + esc(s) + '</button>'; }).join("") + '</div><p class="note">Tap a stage to update it.</p>';
  }
  if(n.x){
    var x = n.x, t = x.th, ix = t ? stageIx(t) : -1, dt = x.p && x.p.rec && x.p.rec.dates && x.p.rec.dates.due;
    if(t && (t.st || []).length) h += track(t.st, ix, function(i){ return 'data-stage="' + esc(t.id) + ":" + i + '"'; });
    else if(n.word) h += '<p class="stage">' + esc(n.word) + '</p>';
    if(n.next) h += '<div class="s-next"><small>Next step</small><span class="any" dir="auto">' + esc(n.next) + '</span></div>';
    var f = [["Progress", n.pct == null ? "Not set" : n.pct + "%"]];
    if(dt) f.push(["Due", fmtS(dt)]);
    if(t && t.who) f.push(["With", cleanWho(t)]);
    if(x.dec && x.dec.length) f.push(["Waits on you", String(x.dec.length)]);
    if(t && doDate(t)) f.push(["Your day for it", fmtS(doDate(t))]);
    h += '<div class="s-facts">' + f.map(function(q){ return '<div><small>' + q[0] + '</small><b class="any">' + esc(q[1]) + '</b></div>'; }).join("") + '</div>' +
      '<div class="f"><label>Area</label><select data-lifemap="' + esc(x.id) + '">' + LIFE_AREAS.map(function(z){ return '<option value="' + z.k + '"' + (z.k === a.k ? " selected" : "") + '>' + esc(z.n) + '</option>'; }).join("") + '<option value="hide">Hide for now</option></select></div>' +
      '<div class="btns"><a class="btn pri" href="#' + (x.path ? "t/" + encodeURIComponent(t.id) : "p/" + encodeURIComponent(x.id)) + '">Open the full page</a></div>';
  } else {
    var it = n.it, iso = localDay();
    if(it.kind === "aim") h += track(it.st || [], it.stage || 0, function(i){ return 'data-lifestage="' + esc(it.id) + ":" + i + '"'; });
    else if(it.kind === "measure"){
      var L = LS.logs[it.id] || [], last = L[L.length - 1];
      h += '<div class="s-facts"><div><small>Latest</small><b>' + (last ? esc(last.v) + " " + esc(it.unit || "") : "None yet") + '</b></div><div><small>Target</small><b>' + (it.target != null ? esc(it.target) + " " + esc(it.unit || "") : "Not set") + '</b></div></div>' +
        '<div class="f"><label>New reading' + (it.unit ? " (" + esc(it.unit) + ")" : "") + '</label><input id="lfRead" type="number" step="0.1" inputmode="decimal"></div><button class="btn pri" data-lifelog="' + esc(it.id) + '">Save reading</button>';
    } else {
      var pt = timesOn(new Date()), from = specMin(it.start, pt), to = specMin(it.end, pt), due = dueOn(it, new Date());
      h += '<p class="stage">' + esc(whenWord(it)) + (due && from != null ? " · today " + hm(from) + (to != null ? "–" + hm(to) : "") : "") + '</p>' +
        (it.kind === "event" ? "" : '<div class="s-week">' + weekOf(it).map(function(d){ return '<div class="' + (d.done ? "done" : d.due && !d.today ? "miss" : d.due ? "open" : "") + '"><i></i>' + DAYS[d.day].charAt(0) + '</div>'; }).join("") + '</div>') +
        (it.remind && (alarmOf(it.al) || []).length ? '<p class="note">Reminders: ' + esc(it.al) + '</p>' : "") +
        (it.kind === "event" && !due ? "" : '<button class="btn ' + (lifeDone(it, iso) ? "on" : "pri") + '" data-lifetick="' + esc(it.id) + '">' + (lifeDone(it, iso) ? "✓ Done today, tap to undo" : "Mark today done") + '</button>');
    }
    if(it.next) h += '<div class="s-next"><small>Next step</small><span class="any" dir="auto">' + esc(it.next) + '</span></div>';
    h += '<div class="btns" style="margin-top:12px"><button class="btn" data-lifeedit="' + esc(it.id) + '">Edit</button></div>';
  }
  return h + '</div>';
}

/* ---------- adding and editing ---------- */
function lifeSheet(area, id){
  var it = (id && LS.items[id]) || {area:area || "own", kind:"routine", days:[0,1,2,3,4,5,6]}, k = it.kind;
  var opt = function(v, w, cur){ return '<option value="' + v + '"' + (v === cur ? " selected" : "") + '>' + esc(w) + '</option>'; };
  openSheet('<div class="sh-k">' + (id ? "Edit" : "Add to your life") + '</div><div class="f"><label>Name</label><input id="lfN" dir="auto" value="' + esc(it.n || "") + '"></div>' +
    '<div class="f"><label>Area</label><select id="lfA">' + LIFE_AREAS.map(function(a){ return opt(a.k, a.n, it.area); }).join("") + '</select></div>' +
    '<div class="f"><label>What it is</label><select id="lfK">' + opt("routine", "A routine on certain days", k) + opt("aim", "An aim with stages", k) + opt("measure", "A number to move", k) + opt("event", "One date, such as an exam", k) + '</select></div>' +
    '<div data-lk="routine"><div class="f"><label>Days</label><div class="s-days">' + DAYS.map(function(d, i){ return '<label><input type="checkbox" value="' + i + '"' + ((it.days || []).indexOf(i) >= 0 ? " checked" : "") + '><span>' + d + '</span></label>'; }).join("") + '</div></div>' +
    '<details class="s-hij"' + ((it.hd || []).length || (it.hm || []).length || it.fast ? " open" : "") + '><summary>Hijri days</summary><div class="f"><label>Days of the Hijri month</label><input id="lfHd" value="' + esc((it.hd || []).join(", ")) + '" placeholder="1, 15"></div>' +
    '<div class="f"><label>Whole Hijri months</label><div class="s-mon">' + HMONTHS.map(function(m, i){ return '<label><input type="checkbox" value="' + (i + 1) + '"' + ((it.hm || []).indexOf(i + 1) >= 0 ? " checked" : "") + '><span>' + m + '</span></label>'; }).join("") + '</div></div>' +
    '<label class="s-chk"><input id="lfF" type="checkbox"' + (it.fast ? " checked" : "") + '> A fast: skip the Eids and 11 to 13 Dhul Hijjah</label></details></div>' +
    '<div data-lk="event"><div class="f"><label>Date</label><input id="lfD" type="date" value="' + esc(it.date || "") + '"></div></div><div data-lk="routine event">' +
    '<div class="s-two"><div class="f"><label>From</label><input id="lfS" value="' + esc(it.start || "") + '" placeholder="07:30 or asr"></div><div class="f"><label>To</label><input id="lfE" value="' + esc(it.end || "") + '" placeholder="asr+30"></div></div>' +
    '<label class="s-chk"><input id="lfR" type="checkbox"' + (it.remind ? " checked" : "") + '> Remind me</label><div class="f"><label>When to remind (empty: at the start)</label><input id="lfAl" value="' + esc(it.al || "") + '" placeholder="start-45, eve 22:00"></div></div>' +
    '<div data-lk="aim"><div class="f"><label>Stages, separated by commas</label><input id="lfSt" dir="auto" value="' + esc((it.st || ["Not started", "Planned", "Under way", "Done"]).join(", ")) + '"></div></div>' +
    '<div data-lk="measure"><div class="s-two"><div class="f"><label>Target</label><input id="lfT" type="number" step="0.1" value="' + esc(it.target == null ? "" : it.target) + '"></div><div class="f"><label>Unit</label><input id="lfU" value="' + esc(it.unit || "") + '" placeholder="kg"></div></div></div>' +
    '<div class="f"><label>Group (optional)</label><input id="lfG" dir="auto" value="' + esc(it.group || "") + '"></div><div class="f"><label>Next step (optional)</label><input id="lfX" dir="auto" value="' + esc(it.next || "") + '"></div>' +
    '<div class="btns"><button class="btn pri" data-lifesave="' + esc(id || "") + '">Save</button>' + (id ? '<button class="btn warnb" data-lifedrop="' + esc(id) + '">Remove</button>' : "") + '</div>');
  lifeKind();
}
function lifeKind(){ var k = $("lfK").value; [].forEach.call(document.querySelectorAll("#sheet [data-lk]"), function(e){ e.style.display = e.getAttribute("data-lk").split(" ").indexOf(k) >= 0 ? "" : "none"; }); }
function lifeSave(id){
  var n = $("lfN").value.trim(), k = $("lfK").value; if(!n){ $("lfN").focus(); return; }
  var o = {op:"set", id:id || slug(n) + "-" + Date.now().toString(36).slice(-5), n:n, area:$("lfA").value, kind:k, group:$("lfG").value.trim(), next:$("lfX").value.trim()};
  if(k === "routine" || k === "event"){
    if(k === "routine"){
      var picked = function(sel){ return [].map.call(document.querySelectorAll("#sheet " + sel + " input:checked"), function(c){ return +c.value; }); };
      o.days = picked(".s-days"); o.hm = picked(".s-mon"); o.fast = $("lfF").checked;
      o.hd = $("lfHd").value.split(/[^0-9]+/).filter(Boolean).map(Number);
      if(o.hd.some(function(d){ return d < 1 || d > 30; })){ plToast("Hijri days are 1 to 30."); return; }
    } else { o.date = $("lfD").value; if(!o.date){ plToast("Pick the date."); return; } }
    o.al = $("lfAl").value.trim().toLowerCase();
    if(!alarmOf(o.al)){ plToast("A reminder is like start-45 or eve 22:00."); return; }
    o.start = $("lfS").value.trim().toLowerCase(); o.end = $("lfE").value.trim().toLowerCase(); o.remind = $("lfR").checked;
    var ref = {fajr:1, sunrise:1, dhuhr:1, asr:1, maghrib:1, isha:1};
    if(k === "routine" && !o.days.length && !o.hd.length && !o.hm.length){ plToast("Pick at least one day."); return; }
    if((o.start && specMin(o.start, ref) == null) || (o.end && specMin(o.end, ref) == null)){ plToast("A time is like 07:30, asr or asr+20."); return; }
  }
  if(k === "aim"){ o.st = $("lfSt").value.split(/[,،]/).map(function(s){ return s.trim(); }).filter(Boolean); if(o.st.length < 2 || o.st.length > 20 || o.st.some(function(s){ return s.length > 80; })){ plToast("An aim needs 2 to 20 stages with short names."); return; } if(id) o.stage = Math.min((LS.items[id] || {}).stage || 0, o.st.length - 1); }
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
  if((x = t.closest("[data-sz]"))){ sSetZoom(sZoom + +x.getAttribute("data-sz")); return; }
  if((x = t.closest("[data-lifetick]"))){ var id = x.getAttribute("data-lifetick"), it = LS.items[id]; if(it) lifeWrite({op:"done", id:id, day:localDay(), undo:lifeDone(it, localDay()) || undefined}, "Saved."); return; }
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
  if(sWas && sWas.a){ if(t.closest("#sStar")) location.hash = "#star"; else if(!t.closest("#sFront")) location.hash = sUp() || "#star"; return; }
  if(t.closest("[data-goal]")){ openSheet('<div class="sh-k">Your life goal</div><div class="f"><textarea id="lgT" rows="4" dir="auto">' + esc(LS.conf.goal || board.apex || "") + '</textarea></div><button class="btn pri" data-lifegoalgo="1">Save</button>'); return; }
  if((x = t.closest(".s-tile"))) location.hash = sHash(LIFE_AREAS[+x.getAttribute("data-i")].k);
});

/* ---------- zoom, pinch and tilt ---------- */
function sSetZoom(z){ z = Math.max(1, Math.min(10, z)); if(z === sZoom) return; sZoom = z; putRaw("pl.szoom", String(z)); plDraw(); }
/* Out: one more year on the star, or one level back inside an area. In: fewer years. */
function sStep(out){
  if(Date.now() - sCool < (sWas && sWas.a ? 700 : 160)) return;
  sCool = Date.now();
  if(sWas && sWas.a){ if(out) location.hash = sUp() || "#star"; }
  else sSetZoom(sZoom + (out ? 1 : -1));
}
function sGestures(st){
  var d0 = 0, dist = function(t){ return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY); };
  /* One swipe is one stream of wheel events, and a trackpad keeps sending them for a second. Inside an area a stream
     goes up one level only; on the star it moves one year for each notch's worth of travel. */
  var last = 0, sum = 0, spent = false;
  st.addEventListener("wheel", function(e){
    if(window.innerWidth < 1000 && !e.ctrlKey) return;      // one column: the wheel scrolls the page, a pinch still zooms
    e.preventDefault();
    var now = Date.now(), px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
    if(now - last > 220 || px * sum < 0){ sum = 0; spent = false; }
    last = now; sum += px;
    if(spent || Math.abs(sum) < (sWas && sWas.a ? 60 : 90)) return;
    spent = !!(sWas && sWas.a); sStep(sum > 0); sum = 0;
  }, {passive:false});
  st.addEventListener("keydown", function(e){
    var c = (e.key === "Enter" || e.key === " ") && e.target.getAttribute && e.target.getAttribute("data-go") && e.target;
    if(c){ e.preventDefault(); location.hash = c.getAttribute("data-go"); }
  });
  st.addEventListener("touchstart", function(e){ d0 = e.touches.length === 2 ? dist(e.touches) : 0; }, {passive:true});
  st.addEventListener("touchmove", function(e){
    if(e.touches.length !== 2 || !d0) return;
    e.preventDefault(); var r = dist(e.touches) / d0;
    if(r < .78 || r > 1.28){ sStep(r < 1); d0 = sWas && sWas.a ? 0 : dist(e.touches); }
  }, {passive:false});
  st.addEventListener("pointermove", function(e){
    if(e.pointerType !== "mouse") return;
    var b = st.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5;
    st.style.setProperty("--rx", (-y * 9).toFixed(1) + "deg"); st.style.setProperty("--ry", (x * 11).toFixed(1) + "deg");
  });
}
