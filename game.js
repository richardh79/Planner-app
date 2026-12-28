"use strict";
/* The game: shares, ranks, balance and stars worked out from what is already on the star page, and the two files that
   hold what the game adds. Nothing here touches the page: every function takes its input and returns a value, so the
   rules can be tested alone. The rules are in the app's "How the game works" text; the numbers are these.

   data/game.jsonl      {op:"rank", year, area, r, at, via}      the highest rank an area reached in a year (0 Stone to 4 Crown)
   data/evidence.jsonl  {op:"send", id, ref, area, n, day, kind, path|url|text, extra?, at, via}   something sent as proof
                        {op:"check", id, ok, why, at, by:"pc"}                                      the answer to one send
   Both are append only, one JSON line per change. Each line is cleaned here, whoever wrote it. */

var GAME_AREAS = ["work", "know", "faith", "health", "family", "comm", "wealth", "own"];
var GAME_FULL = {faith:1, family:1};                       // his own tick is enough in these: no proof is asked
var GAME_RANKS = ["Stone", "Glass", "Crystal", "Gold", "Crown"];
var GAME_AT = [0, .03, .15, .45, .80];                      // the share an area needs for each rank
var GAME_WIN = .02, GAME_WINMAX = .10;
var GAME_KINDS = ["photo", "file", "link", "note"];

function gO(){ return Object.create(null); }
function gIsDay(v){ return typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v); }
function gStr(v, n){ if(typeof v !== "string") return ""; var s = v.slice(0, n || 300), c = s.charCodeAt(s.length - 1); return c >= 0xD800 && c <= 0xDBFF ? s.slice(0, -1) : s; }      // never cuts a pair in half
/* What a private item is called in the proof list: a reference that spells no name, made from its own. */
function gPrivRef(ref){
  var h1 = 0x811c9dc5, h2 = 0x1b873593, i, c, p = function(n){ return ("00000000" + n.toString(36)).slice(-8); };
  for(i = 0; i < ref.length; i++){ c = ref.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = Math.imul(h2 + c, 2246822519) >>> 0; h2 = (h2 ^ (h2 >>> 13)) >>> 0; }
  return "x" + p(h1) + p(h2);
}
function gBadKey(s){ return !s || s === "__proto__" || s === "constructor" || s === "prototype"; }
/* A day as text, moved by whole days, with no time zone in the way. */
function gAdd(iso, n){ var p = iso.split("-"), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)); return d.getUTCFullYear() + "-" + ("0" + (d.getUTCMonth() + 1)).slice(-2) + "-" + ("0" + d.getUTCDate()).slice(-2); }
function gDow(iso){ var p = iso.split("-"); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay(); }
function gWeek(iso){ return gAdd(iso, -gDow(iso)); }          // the Sunday that opens its week

/* ---------- the year ----------
   The one place that says which year it is: lifeYear() in star.js reads its n from here, so the label on the page and the
   ring the rules use cannot disagree. Year n runs from the n-th anniversary of the start to the next one, the start day
   included and the next anniversary not. An anniversary on 29 February falls on 28 February in a year without one.
   Work done before the start counts through the projects' steps and the stages, not through ticks. */
function gLeap(y){ return y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0); }
function gAnn(began, k){ var y = +began.slice(0, 4) + k, md = began.slice(5); if(md === "02-29" && !gLeap(y)) md = "02-28"; return y + "-" + md; }
/* The start: conf.began, else the day of the oldest line of the life file, else today. lines: the life lines (each may carry "at"). */
function gameBegan(began, lines, today){
  if(typeof began === "string" && gIsDay(began.slice(0, 10))) return began.slice(0, 10);
  var old = "";
  (lines || []).forEach(function(o){ var d = o && typeof o.at === "string" ? o.at.slice(0, 10) : ""; if(gIsDay(d) && (!old || d < old)) old = d; });
  return old || today;
}
function gameRing(began, today){
  var b = gIsDay(began) ? began : today, n = 1;
  while(n < 10 && gAnn(b, n) <= today) n++;
  return {n:n, start:gAnn(b, n - 1), end:gAnn(b, n)};
}

/* ---------- cleaning ---------- */
function gameClean(o){
  if(!o || typeof o !== "object" || o.op !== "rank") return null;
  var year = o.year, r = o.r;
  if(typeof year !== "number" || year !== Math.floor(year) || year < 1 || year > 10) return null;
  if(typeof r !== "number" || r !== Math.floor(r) || r < 0 || r > 4) return null;
  if(GAME_AREAS.indexOf(o.area) < 0) return null;
  return {op:"rank", year:year, area:o.area, r:r, at:gStr(o.at, 40), via:gStr(o.via, 20)};
}
/* A file kept in the private repository: evidence/<year>/<id>.<ext>, nothing else. */
function evPathOk(p){ return typeof p === "string" && /^evidence\/\d{4}\/[A-Za-z0-9_-]{1,64}\.(jpg|pdf)$/.test(p); }
function evUrlOk(u){ return typeof u === "string" && u.length <= 500 && /^https:\/\/[^\s\/?#]+[^\s]*$/i.test(u) && !/[\u0000-\u001f\s"'<>`\\]/.test(u); }
function evClean(o){
  if(!o || typeof o !== "object") return null;
  var id = gStr(o.id, 64);
  if(!/^[A-Za-z0-9_-]{1,64}$/.test(id) || gBadKey(id)) return null;
  if(o.op === "check"){
    if(typeof o.ok !== "boolean" || o.by !== "pc") return null;
    return {op:"check", id:id, ok:o.ok, why:gStr(o.why, 300), at:gStr(o.at, 40), by:"pc"};
  }
  if(o.op !== "send") return null;
  var ref = gStr(o.ref, 120);
  if(gBadKey(ref) || !gIsDay(o.day) || GAME_AREAS.indexOf(o.area) < 0 || GAME_KINDS.indexOf(o.kind) < 0) return null;
  var r = {op:"send", id:id, ref:ref, area:o.area, n:gStr(o.n, 120), day:o.day, kind:o.kind, at:gStr(o.at, 40), via:gStr(o.via, 20)};
  /* private work: a marker, no name, no words; the owner's word is enough and nothing is sent anywhere to be checked */
  if("priv" in o && o.priv !== false){      // anything but an absent or plain false counts as private
    r.priv = true;
    if(o.kind !== "note" || !/^x[0-9a-z]{8,24}$/.test(ref) || o.extra === true) return null;
    r.priv = true; r.n = "Private item"; r.text = "Kept private."; return r;
  }
  if(o.extra === true) r.extra = true;
  if(o.kind === "photo" || o.kind === "file"){ if(!evPathOk(o.path) || o.path.indexOf("/" + id + ".") < 0) return null; r.path = o.path; }
  else if(o.kind === "link"){ r.text = gStr(o.text, 1000).trim(); if(!evUrlOk(o.url) || r.text.length < 8) return null; r.url = o.url; }      // a link comes with a note: the link itself is never opened
  else { r.text = gStr(o.text, 1000); if(!r.text.trim()) return null; }
  return r;
}
/* Text of a jsonl file into clean lines. broken: there was text but not one line of it could be read. */
function gameParse(text, clean){
  var out = [], seen = 0;
  String(text || "").split("\n").forEach(function(ln){
    if(!ln.trim()) return;
    seen++;
    try{ var o = clean(JSON.parse(ln)); if(o) out.push(o); }catch(e){}
  });
  return {lines:out, broken:seen > 0 && !out.length};
}

/* ---------- ranks kept ---------- */
function gameRankOf(share){ var r = 0; for(var i = 1; i < GAME_AT.length; i++) if(share + 1e-9 >= GAME_AT[i]) r = i; return r; }
/* The highest rank written for each year and area, whoever wrote it and however often: "year/area" -> r. */
function gameRanks(lines){
  var m = gO();
  (lines || []).forEach(function(o){ o = gameClean(o); if(!o) return; var k = o.year + "/" + o.area; if(m[k] == null || o.r > m[k]) m[k] = o.r; });
  return m;
}
function gameYearSeen(ranks, year){ return Object.keys(ranks).some(function(k){ return k.split("/")[0] === String(year); }); }

/* ---------- proof ---------- */
function evState(lines){
  var S = {sends:gO(), order:[], checks:gO()};
  (lines || []).forEach(function(o){
    o = evClean(o); if(!o) return;
    if(o.op === "check") S.checks[o.id] = o;
    else if(!S.sends[o.id]){ S.sends[o.id] = o; S.order.push(o.id); }
  });
  return S;
}
function evStatus(S, id){ if(S.sends[id] && S.sends[id].priv) return "ok"; var c = S.checks[id]; return c ? (c.ok ? "ok" : "no") : "sent"; }
/* Everything sent for each ref: {ok:[send], sent:[send], no:[send]}, in the order sent. */
function evByRef(S){
  var m = gO();
  S.order.forEach(function(id){
    var s = S.sends[id], b = m[s.ref] = m[s.ref] || {ok:[], sent:[], no:[]}, st = evStatus(S, id);
    b[st].push(s);
  });
  return m;
}

/* ---------- the shares ----------
   A node is one thing in an area, as the star page lists it:
     {ref, area, name, kind:"pack", passed, total, next, note}
     {ref, area, name, kind:"stage"|"measure", frac (0..1 or null), step, note}
     {ref, area, name, kind:"event", date, doneNow, done:{day:1}, dueFn}
     {ref, area, name, kind:"routine", made:"YYYY-MM-DD", done:{day:1}, dueFn(iso), now:"YYYY-MM-DD", when:"today|tonight|for last night"}
   note: only a note may be sent for it (a private project). A share is 0..1, or null while there is nothing to count. */
function gNodeShare(nd, ring, today, full, proof){
  var ok = proof ? proof.ok.filter(function(s){ return s.day >= ring.start && s.day < ring.end; }) : [], has = ok.length > 0, w = full || has ? 1 : .5, o = {share:null, acts:[], half:false, due:0};
  if(nd.kind === "pack"){
    if(nd.total > 0){ o.share = Math.min(1, Math.max(0, nd.passed / nd.total)); if(o.share < 1) o.acts.push({g:1 / nd.total, t:nd.next ? "Do the next step: " + nd.next : "Finish the next step of " + nd.name}); }
    return o;
  }
  if(nd.kind === "stage" || nd.kind === "measure"){
    if(nd.frac == null) return o;
    if(nd.kind === "stage" && nd.frac === 0) return o;      // not started: left out of the mean, so an untouched far aim cannot hold an area back
    o.share = nd.frac * w; o.half = !full && !has && nd.frac > 0;
    if(nd.frac < 1) o.acts.push({g:(nd.kind === "stage" && nd.step ? nd.step : .05) * w, t:nd.kind === "measure" ? "Log a new reading of " + nd.name : "Move " + nd.name + " to its next stage"});
    if(o.half) o.acts.push({g:nd.frac * .5, t:"Add proof for " + nd.name, proof:true});
    return o;
  }
  if(nd.kind === "event"){
    o.share = nd.doneNow ? w : 0; o.half = !full && !has && !!nd.doneNow;
    if(o.half) o.acts.push({g:.5, t:"Add proof for " + nd.name, proof:true}); else if(!nd.doneNow) o.acts.push({g:w, t:"Do " + nd.name});
    return o;
  }
  if(nd.kind !== "routine") return o;
  /* Colour is earned over the whole year: the ticked due days of the ring, over every due day from the day it was added
     to the ring's end. A tick on a day that is not due counts nothing. */
  var weeks = gO();
  (proof ? proof.ok : []).forEach(function(s){ weeks[gWeek(s.day)] = 1; });
  var D = gDueDays(nd, ring), done = nd.done || {}, sum = 0, half = gO(), total = D.list.length;
  Object.keys(done).forEach(function(iso){
    if(!done[iso] || !D.set[iso] || iso > today) return;
    var wk = gWeek(iso), wt = full || weeks[wk] ? 1 : .5; sum += wt; if(wt < 1) half[wk] = (half[wk] || 0) + 1;
  });
  o.due = total;
  if(!total) return o;
  o.share = Math.min(1, sum / total); o.half = Object.keys(half).length > 0; o.tick = w / total;
  if(o.half){ var wk2 = Object.keys(half).sort().pop(); o.acts.push({g:half[wk2] * .5 / total, t:"Add proof for " + nd.name, proof:true}); }
  var cur = nd.now || today;      // the day a tick made now is written to: for a night, yesterday until noon
  if(D.set[cur] && !done[cur]) o.acts.push({g:w / total, t:"Tick " + nd.name + " " + (nd.when || "today")});
  return o;
}
/* The due days of a routine or event in this ring, from the day it was added (or its earliest tick) to the ring's end.
   Worked out once for each item and ring and kept: the Hijri lookups are slow, and the days do not change while the
   item's schedule (nd.sched) does not. Without a sched nothing is kept. */
var G_DUE = gO();
function gDueDays(nd, ring){
  var made = nd.made || "", first = made && made > ring.start ? made : ring.start;      // a tick before the start counts for nothing and is no error
  var key = nd.sched ? nd.ref + "|" + nd.sched + "|" + first + "|" + ring.end : "", hit = key && G_DUE[key];
  if(hit) return hit;
  var list = [], set = gO();
  for(var iso = first; iso < ring.end; iso = gAdd(iso, 1)) if(nd.dueFn(iso)){ list.push(iso); set[iso] = 1; }
  hit = {list:list, set:set};
  if(key){ if(Object.keys(G_DUE).length > 400) G_DUE = gO(); G_DUE[key] = hit; }
  return hit;
}
/* One day on which every due thing of an area was ticked: a star for faith and family. */
function gFullDays(nodes, ring, today){
  var due = nodes.filter(function(n){ return n.kind === "routine" || n.kind === "event"; }), want = gO(), got = gO(), c = 0;
  due.forEach(function(n){
    var D = gDueDays(n, ring), done = n.done || {};
    D.list.forEach(function(iso){ if(iso > today) return; want[iso] = (want[iso] || 0) + 1; if(done[iso]) got[iso] = (got[iso] || 0) + 1; });
  });
  Object.keys(want).forEach(function(iso){ if(want[iso] === got[iso]) c++; });
  return c;
}

/* inp: {ok, ring, today, nodes, ev (evState), ranks (gameRanks), names:{k:short}}
   The result says, for each area, what it holds, its share, its rank, and what to do next. ok false (a file that could not be read): off. */
function gameCompute(inp){
  if(!inp || !inp.ok) return {off:true};
  var ring = inp.ring, today = inp.today, byRef = evByRef(inp.ev || evState([])), A = gO(), stars = 0, wins = gO();
  var inRing = function(s){ return s.day >= ring.start && s.day < ring.end; };
  (inp.ev ? inp.ev.order : []).forEach(function(id){ var s = inp.ev.sends[id]; if(s.extra && evStatus(inp.ev, id) === "ok" && inRing(s)) wins[s.area] = (wins[s.area] || 0) + 1; });
  GAME_AREAS.forEach(function(k){ A[k] = {k:k, nodes:[], items:[], n:0, share:0, base:0, wins:0, rank:null, stored:null, stars:0, acts:[]}; });
  (inp.nodes || []).forEach(function(nd){
    if(!A[nd.area] || !nd.ref) return;
    if(nd.kind === "event" && !(nd.date >= ring.start && nd.date < ring.end)) return;      // an event counts in the year its date lies in
    A[nd.area].nodes.push(nd);
  });
  GAME_AREAS.forEach(function(k){
    var a = A[k], full = !!GAME_FULL[k], sum = 0, cnt = 0;
    a.n = a.nodes.length;
    a.nodes.forEach(function(nd){
      var b = byRef[nd.priv ? gPrivRef(nd.ref) : nd.ref] || {ok:[], sent:[], no:[]}, r = gNodeShare(nd, ring, today, full, b);
      a.items.push({ref:nd.ref, name:nd.name, kind:nd.kind, share:r.share, half:r.half, priv:!!nd.priv, proof:b, acts:r.acts});
      if(r.tick) a.tick = (a.tick || 0) + r.tick;
      /* a thing with no share yet (not started, or nothing to count) is in the mean at half weight and share 0; the rest weigh 1 */
      if(r.share != null){ sum += r.share; cnt += 1; } else cnt += .5;
      r.acts.forEach(function(x){ a.acts.push({g:x.g, t:x.t, proof:!!x.proof, ref:nd.ref}); });
      if(nd.kind === "pack") a.stars += Math.max(0, nd.passed || 0);
    });
    a.cnt = cnt; a.acts.forEach(function(x){ x.g /= (cnt || 1); });
    a.base = cnt ? sum / cnt : 0;
    a.wins = Math.min(GAME_WINMAX, GAME_WIN * (wins[k] || 0));
    a.share = Math.min(1, a.base + a.wins);
    if(full) a.stars += gFullDays(a.nodes, ring, today);
    if(a.n){
      var c = gameRankOf(a.share), st = inp.ranks ? inp.ranks[ring.n + "/" + k] : null;
      a.stored = st == null ? null : st; a.computed = c; a.rank = Math.max(c, st == null ? 0 : st);
    }
    if(!a.n && wins[k]) a.acts.push({g:0, t:"", proof:false});
    a.acts.sort(function(x, y){ return y.g - x.g; });
  });
  /* every accepted proof is one star, whether it is in an area that asks for proof or not */
  Object.keys(inp.ev ? inp.ev.sends : {}).forEach(function(id){ var s = inp.ev.sends[id]; if(evStatus(inp.ev, id) === "ok" && inRing(s) && A[s.area]) A[s.area].stars++; });
  GAME_AREAS.forEach(function(k){ stars += A[k].stars; });
  var held = GAME_AREAS.filter(function(k){ return A[k].n > 0; }), star = null, low = [];
  if(held.length){
    star = Math.min.apply(null, held.map(function(k){ return A[k].rank; }));
    low = held.filter(function(k){ return A[k].rank === star; }).sort(function(x, y){ return A[y].share - A[x].share; });
  }
  /* the promotions not yet written, and the welcome of a year's first run */
  /* only a rank above Stone is written, all of them in one write; a year that has earned nothing yet writes nothing */
  var seen = gameYearSeen(inp.ranks || gO(), ring.n), claims = [], promos = [];
  held.forEach(function(k){
    var a = A[k], st = a.stored;
    if(a.computed >= 1 && (st == null || a.computed > st)) claims.push({area:k, r:a.rank, from:st == null ? 0 : st});
  });
  var first = !seen && claims.length > 1;      // the first run of a year is one welcome; a single rank is a promotion
  if(!first) claims.forEach(function(c){ promos.push({area:c.area, from:c.from, to:c.r}); });
  /* the closest rank still to win: the smallest gap in share, and the biggest single step towards it */
  var near = null;
  held.forEach(function(k){
    var a = A[k]; if(a.rank >= 4) return;
    var gap = GAME_AT[a.rank + 1] - a.share; if(gap <= 0) return;
    if(!near || gap < near.gap) near = {area:k, to:a.rank + 1, gap:gap};
  });
  if(near){
    var ar = A[near.area], act = ar.acts.filter(function(x){ return x.t; })[0];
    near.pct = Math.max(1, Math.ceil(near.gap * 100 - 1e-9));
    near.act = act ? act.t : "Add an extra win in " + ((inp.names || {})[near.area] || near.area) + ": it adds 2%";
    near.proof = !!(act && act.proof);
    /* where routines are the way up, say it in days of ticks: all of them ticked every day, at today's weight */
    var left = Math.max(0, Math.round((Date.parse(ring.end) - Date.parse(today)) / 864e5));
    near.days = ar.tick ? Math.ceil((near.gap - 1e-9) / (ar.tick / (ar.cnt || 1))) : null;
    if(near.days != null && (near.days < 1 || near.days > left)) near.days = null;
    if(near.days != null){ near.act = "Tick what is due in " + ((inp.names || {})[near.area] || near.area) + " each day"; near.proof = false; }
  }
  var sends = (inp.ev ? inp.ev.order : []).map(function(id){ var s = inp.ev.sends[id], c = inp.ev.checks[id]; return {id:id, ref:s.ref, area:s.area, name:s.n, kind:s.kind, extra:!!s.extra, day:s.day, at:s.at || "", st:evStatus(inp.ev, id), why:c ? c.why : ""}; });
  return {off:false, areas:A, held:held, star:star, low:low, stars:stars, first:first, claims:claims, promos:promos, near:near, ring:ring, sends:sends, names:inp.names || {}};
}

/* ---------- words ---------- */
function gameName(r){ return GAME_RANKS[Math.max(0, Math.min(4, r))]; }
function gNames(G, ks){ return ks.map(function(k){ return G.names[k] || k; }); }
/* "Your star: Glass. It rises to Crystal when Health and Community do." Never more than two areas, never a scolding word. */
function gameStarLine(G){
  if(!G || G.off) return "";
  if(G.star == null) return "Your star begins when you add something to an area.";
  var head = "Your star: " + gameName(G.star) + ".";
  if(G.star >= 4) return head + " Every area has reached it.";
  var l = G.low, n = gNames(G, l.slice(0, 2)), up = gameName(G.star + 1);
  if(l.length === 1) return head + " It rises to " + up + " when " + n[0] + " does.";
  if(l.length === 2) return head + " It rises to " + up + " when " + n[0] + " and " + n[1] + " do.";
  return head + " It rises to " + up + " when every area at " + gameName(G.star) + " does, starting with " + n[0] + " and " + n[1] + ".";
}
/* The share an area has, as a whole number of percent. */
function gamePct(a){ return Math.round(a.share * 100); }
