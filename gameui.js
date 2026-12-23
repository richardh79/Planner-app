"use strict";
/* The game on the page: reading and keeping its two files, the cards, the labels' ranks, the promotion moment and the
   proof sheet. The rules are in game.js; this file only draws them and sends what is added.
   Nothing here is private: no routine, place or goal of anyone is written in this file. */

var GAME = {log:getAs("planner.game", []), ok:getRaw("planner.gameok") === "1", big:false, bad:false, ev:getAs("planner.evidence", []), evBig:false, evBad:false, rev:0, portTried:false, fail:false, unk:Object.create(null), back:null,
  G:null, A:null, key:"", moments:[], busy:false, trySig:"", tryAt:0, mt:0, EVS:null, RK:null};
var GAME_MAX = 3 * 1024 * 1024;
var GAME_NOREAD = "This device cannot read that picture (a HEIC photo often fails). Take a screenshot of it, or choose another photo.";
var GAME_HOW = ["Each area of your life has a rank: Stone, Glass, Crystal, Gold and Crown.",
  "An area's rank follows how much of its work is done over the year: project steps, stages, readings, events, and routine days counted against every due day of the year.",
  "Your own tick counts half until you send proof that the assistant accepts, and then it counts in full.",
  "Faith and family count in full from your own tick, and no proof is asked.",
  "Your star takes the rank of the area with the lowest rank, so a balanced life lifts it.",
  "An area keeps the highest rank it has reached this year, even when you add more to it.",
  "A star is earned by each project step, each accepted proof and each day on which all your faith or family tasks are done.",
  "An extra win is something good you did that was not planned: name it, add proof, and it adds 2% to its area, up to 10%."];

/* A send the checker gave up on after three tries comes back as a refusal that starts with this text; it is not an acceptance. */
var GAME_ASIDE = "The check could not read this proof";
function gameNoSay(why){ return why && why.indexOf(GAME_ASIDE) === 0 ? "Could not be read. Send it again." : "Not accepted" + (why ? ": " + why : ""); }
/* A proof that has waited more than three days has not been looked at: the PC is probably off. */
function gameWaitSay(at){ var t = new Date(at).getTime(); return t && Date.now() - t > 3 * 86400000 ? "The check has not run yet. Look at the PC." : "Waiting for the check"; }
function gameSync(){ GAME.EVS = evState(GAME.ev); GAME.RK = gameRanks(GAME.log); GAME.rev++; }
gameSync();
/* A queued write may hold several lines, one per line of the file. */
function gameQueued(kind, clean){ var out = []; queue.forEach(function(q){ if(q.kind === kind) String(q.line).split("\n").forEach(function(l){ try{ var o = clean(JSON.parse(l)); if(o) out.push(o); }catch(e){} }); }); return out; }
/* Ranks only grow: the highest line for each year and area, whoever wrote it and wherever it was kept. */
function gameReduce(list){
  var best = Object.create(null), out = [];
  list.forEach(function(o){ var k = o.year + "/" + o.area; if(!best[k] || o.r > best[k].r) best[k] = o; });
  Object.keys(best).forEach(function(k){ out.push(best[k]); });
  return out;
}
/* What is private for proof: the rule turned round. A board thread or a project is public only when the portfolio has been read
   and holds a row for it that is readable, carries a record and a health, and whose type and domain are both known and neither
   is a patent nor private (trimmed, any case). Everything else is private: no row, a dormant row, a missing or unknown type or
   domain, an empty list, a row marked private, an error. One function serves the sheet, Send and the tiles. */
/* Whether the projects have been read: "ok", "wait" (not yet this session) or "failed". That is a different thing from an item
   that has no record once they are read: that one is private. Nothing is accepted for a project item until they are "ok". */
function gamePortState(){ return PORT && PORT.projects ? (GAME.portFresh ? "ok" : "saved") : GAME.portTried ? "failed" : "wait"; }
/* "ok": read in this session. "saved": only the copy kept on this phone, used so that an offline phone still works; the sheet says so,
   and the PC's check reads the current files and refuses what has become private since. */
/* The Arabic word for a patent (براءة), its plural and dual, with or without vowel marks or a stretched letter, and the common misspelling. */
/* The patent word in Arabic, in every common spelling: with or without the hamza, the hamza on the alef, the plural, a hidden joiner inside the word,
   and the presentation forms (folded by NFKC). A word that only starts the same way (such as the plural of "proof") stays public. */
var GAME_PAT = /patent|\u0628\u0631\u0627[\u0621\u0626\u0624\u0629]|\u0628\u0631\u0627\u0627(?=\u062a)|\u0628\u0631\u0627\u0647(?![\u0621-\u064a])/i;
function gamePatentIn(s){
  s = String(s); try{ s = s.normalize("NFKC"); }catch(e){}
  s = s.replace(/[\u064B-\u065F\u0670\u0640\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, "").replace(/[\u0622\u0623\u0625\u0671]/g, "\u0627");
  return GAME_PAT.test(s);
}
var GAME_TYPES = ["admin-report", "app", "chapter", "congress", "marketing", "paper", "research-pipeline", "sr", "teaching"];      // an exact match, after trim and lower case: any other type is private
/* An item of his own is private for proof when what it belongs to is not, all the way up, another item of his own: it may stand
   under a private project that is not shown. The checker (item_private) holds the same rule. */
function gamePrivateIt(it){
  for(var q = it, n = 0; n < 50; n++){ if(!q) return true; if(!q.of) return false; q = LS.items[q.of]; }
  return true;
}
function gamePrivateX(x){
  try{
    if(!x || !PORT || !Array.isArray(PORT.projects) || !PORT.projects.length) return true;
    var p = x.p; if(!p || typeof p !== "object" || !p.rec || typeof p.rec !== "object" || !p.health) return true;
    if("private" in p && p.private !== false) return true;
    if(typeof p.type !== "string") return true;
    var ty = p.type.trim().toLowerCase(), dom = x.th ? String(x.th.dom == null ? "" : x.th.dom).trim().toLowerCase() : "";
    if(GAME_TYPES.indexOf(ty) < 0) return true;
    if(x.th && (!dom || !domOf(x.th.dom) || /patent|private/.test(dom))) return true;
    if(p.thread && !x.th) return true;      // a row that names a thread the board does not hold
    if(gamePatentIn(String(p.name || "") + " " + String(x.th && x.th.n || ""))) return true;
    var other = (PORT.projects || []).concat(PORT.dormant || []), id = x.th && x.th.id;
    for(var i = 0; i < other.length; i++){      // any other row for the same thread that is private or a patent decides it
      var o = other[i]; if(!o || typeof o !== "object" || !id || o.thread !== id) continue;
      if("private" in o && o.private !== false) return true;
      if(o.type != null && o.type !== "" && (typeof o.type !== "string" || GAME_TYPES.indexOf(o.type.trim().toLowerCase()) < 0)) return true;      // a sibling whose type is given and is not on the list
    }
    return isPrivate(x);
  }catch(e){ return true; }
}
/* A line written here a moment ago may not be in what the repository returned yet. */
function gameRecent(list, mine, key){
  var have = Object.create(null); list.forEach(function(o){ have[key(o)] = 1; });
  mine.forEach(function(o){ if(o.via === WHERE && Date.now() - new Date(o.at) < 180000 && !have[key(o)]){ list.push(o); have[key(o)] = 1; } });
  return list;
}
function pullGame(){
  return gh("/contents/data/game.jsonl", {soft404:true}).then(function(r){
    if(r && r.sha && !r.content && r.size > 0){ GAME.big = true; return; }      // over 1 MB: keep the copy on this device, write nothing
    GAME.big = false;
    var P = gameParse(r && r.content ? b64d(r.content) : "", gameClean);
    if(P.broken){ GAME.ok = false; GAME.bad = true; putRaw("planner.gameok", ""); gameSync(); return; }
    var list = gameRecent(P.lines.concat(gameQueued("game", gameClean)), GAME.log, function(o){ return o.year + o.area + o.r + o.at; });
    list = gameReduce(list.concat(GAME.log));      // a damaged copy of the file never takes a rank away
    GAME.log = list; GAME.ok = true; GAME.bad = false; putRaw("planner.gameok", "1"); put("planner.game", list.slice(-400)); gameSync();
  });
}
function pullEvidence(){
  return gh("/contents/data/evidence.jsonl", {soft404:true}).then(function(r){
    if(r && r.sha && !r.content && r.size > 0){ GAME.evBig = true; return; }
    GAME.evBig = false;
    var P = gameParse(r && r.content ? b64d(r.content) : "", evClean);
    GAME.evBad = P.broken;
    if(P.broken) return;
    var list = gameRecent(P.lines.concat(gameQueued("evidence", evClean)), GAME.ev, function(o){ return o.op + o.id + (o.at || ""); });
    GAME.ev = list; put("planner.evidence", list.slice(-400)); gameSync();
  });
}

/* ---------- what the star page holds, as the rules want it ---------- */
function gameRefOf(n){ return n.x ? (n.x.p && n.x.p.rec && n.x.p.rec.total > 0 ? n.x.id : n.x.th ? "thread:" + n.x.th.id : n.x.id) : n.id; }
function gameNodes(A){
  var out = [], unk = Object.create(null), ps = gamePortState(), have = ps === "ok" || ps === "saved";
  GAME.unk = unk;
  LIFE_AREAS.forEach(function(d){
    A[d.k].items.forEach(function(n){
      if(n.rest) return;                                                  // a parked one is out
      var nd = {ref:gameRefOf(n), area:d.k, name:n.n};
      if(n.x){
        if(!have) unk[nd.ref] = 1;
        var rec = n.x.p && n.x.p.rec, th = n.x.th;
        nd.priv = gamePrivateX(n.x);
        if(rec && rec.total > 0){ nd.kind = "pack"; nd.passed = rec.passed || 0; nd.total = rec.total; nd.next = n.next; }
        else { nd.kind = "stage"; nd.frac = n.pct == null ? null : n.pct / 100; nd.step = th && (th.st || []).length > 1 ? 1 / (th.st.length - 1) : 0; }
      } else {
        var it = n.it; if(gamePrivateIt(it)) nd.priv = true;
        if(it.kind === "routine"){ var ln = lifeNow(it); nd.now = ln.iso; nd.when = !ln.over ? "today" : ln.tail ? "for last night" : "tonight"; nd.kind = "routine"; nd.made = it.made ? isoDay(new Date(it.made)) : ""; nd.done = LS.done[it.id] || {}; nd.sched = JSON.stringify([it.days, it.hd, it.hm, it.fast, it.rest || ""]); nd.dueFn = function(iso){ return dueOn(it, new Date(iso + "T12:00:00")); }; }
        else if(it.kind === "event"){ nd.kind = "event"; nd.date = it.date || ""; nd.doneNow = lifePct(it) === 100; nd.done = LS.done[it.id] || {}; nd.sched = "event " + (it.date || ""); nd.dueFn = function(iso){ return iso === it.date; }; }
        else if(it.kind === "measure"){ nd.kind = "measure"; nd.frac = n.pct == null ? null : n.pct / 100; }
        else { nd.kind = "stage"; nd.frac = n.pct == null ? null : n.pct / 100; nd.step = (it.st || []).length > 1 ? 1 / (it.st.length - 1) : 0; }
      }
      out.push(nd);
    });
  });
  return out;
}
/* Worked out once for each change in the data: the key is what the rules read. */
function gameOf(A){
  var nodes = gameNodes(A), today = localDay(), last = lifeLog.length ? lifeLog[lifeLog.length - 1].at : "";
  var key = JSON.stringify([GAME.rev, GAME.ok, today, lifeLog.length, last, LS.conf.began || "", nodes.map(function(n){ return [n.ref, n.area, n.kind, n.passed, n.total, n.frac, n.doneNow, n.priv, n.made, n.now, n.when]; })]);
  if(GAME.key === key && GAME.G) return GAME.G;
  var names = {}; LIFE_AREAS.forEach(function(d){ names[d.k] = d.s; });
  GAME.G = gameCompute({ok:GAME.ok, ring:gameRing(gameBegan(LS.conf.began, lifeLog, today), today), today:today, nodes:nodes, ev:GAME.EVS, ranks:GAME.RK, names:names});
  GAME.key = key; GAME.A = A;
  return GAME.G;
}
function gameNow(){ return GAME.G && !GAME.G.off ? GAME.G : null; }
function gameFind(ref){
  var G = gameNow(); if(!G || !ref) return null;
  for(var i = 0; i < GAME_AREAS.length; i++){
    var a = G.areas[GAME_AREAS[i]], hit = a.items.filter(function(it){ return it.ref === ref; })[0];
    if(hit) return {k:a.k, a:a, it:hit};
  }
  return null;
}
/* Proof is asked where a tick is not enough: not for a project's steps, and not in faith and family. */
function gameProofable(ref){ var f = gameFind(ref); return !!f && !GAME_FULL[f.k] && f.it.kind !== "pack"; }
function gameNeeds(ref){ var f = gameProofable(ref) && gameFind(ref); return !!f && f.it.half && !f.it.proof.sent.length && !f.it.proof.ok.length; }

/* ---------- the star ---------- */
function gameHex(G, k, theme){
  var d = LIFE_AREAS[GAME_AREAS.indexOf(k)], a = G && !G.off && G.areas[k];
  return a && a.n ? skyMixHex(SKY_GREY[theme] || SKY_GREY.dark, d.c, SKY_RANKMIX[a.rank]) : d.c;
}
function gameSky(G){
  if(!G || G.off){ skyGame(null, null); return; }
  skyGame(LIFE_AREAS.map(function(d){ var a = G.areas[d.k]; return a.n ? skyCrystal(d.c, a.rank) : skyRgb(d.c); }), G.star == null ? 2 : G.star);
  skySet({st:LIFE_AREAS.map(function(d){ var a = G.areas[d.k]; return !a.n ? 0 : a.rank < 1 ? 0 : a.rank < 2 ? 1 : 2; }), gold:LIFE_AREAS.map(function(d){ var a = G.areas[d.k]; return a.n && a.rank >= 3 ? 1 : 0; })});
}
/* Without the 3D scene the page colours come from variables on the stage. */
function gameFlat(G){
  var st = $("sStage"); if(!st) return;
  var v = ["--s-bg", "--s-gold", "--s-edge", "--s-fill", "--s-line"];
  if(!G || G.off || skyOk()){ v.forEach(function(k){ st.style.removeProperty(k); }); return; }
  var L = skyLookNow();
  st.style.setProperty("--s-bg", "radial-gradient(ellipse at 45% 50%," + L.b0 + " 0," + skyMixHex(L.b0, L.b1, .6) + " 55%," + L.b1 + " 100%)");
  st.style.setProperty("--s-gold", L.gold); st.style.setProperty("--s-edge", L.edge); st.style.setProperty("--s-fill", L.slab); st.style.setProperty("--s-line", L.line);
}
function gamePips(r){ var h = ""; for(var i = 0; i < 4; i++) h += '<i' + (i < r ? ' class="on"' : "") + '></i>'; return '<span class="gp" aria-hidden="true">' + h + '</span>'; }
/* The label beside a crystal: its name, its rank and four pips. */
function gameLab(G, d, i, wide){
  var a = G.areas[d.k], r = a.rank, rk = a.n ? gameName(r) : "empty";
  return '<a href="' + sHash(d.k) + '" class="s-lab g-lab" data-fa="' + i + '" style="--a:' + d.c + '" aria-label="' + esc(d.n + ", " + rk) + '"><b>' + esc(wide ? d.n : d.s) + '</b><small>' + esc(rk) + '</small>' + (a.n ? gamePips(r) : "") + '</a>';
}

/* ---------- the cards ---------- */
function gameYearCard(G){
  var n = G.near, h = '<div class="box s-gc g-year"><h3>Your year <small class="s-hj">Year ' + G.ring.n + '</small><span class="g-n"><b>' + G.stars + '</b> ' + (G.stars === 1 ? "star" : "stars") + '</span></h3><div class="g-big"><b>' + G.stars + '</b><span>' + (G.stars === 1 ? "star" : "stars") + ' earned</span></div>' +
    '<p class="g-line">' + esc(gameStarLine(G)) + '</p>';
  if(n) h += '<div class="g-next"><small>Closest promotion</small><b>' + esc(G.names[n.area] || n.area) + ' to ' + gameName(n.to) + ': ' + (n.days ? 'about ' + n.days + (n.days === 1 ? ' more day' : ' more days') + ' of ticks' : n.pct + '% to go') + '</b><span class="any" dir="auto">' + esc(n.act) + '</span></div>';
  return h + '<button class="btn gx" data-gamehow="1">How the game works</button></div>';
}
function gameAreasCard(G){
  return '<div class="box s-gc g-areas"><h3>Your areas</h3>' + LIFE_AREAS.map(function(d, i){
    var a = G.areas[d.k], rk = a.n ? gameName(a.rank) : "empty";
    return '<a class="g-row" data-fa="' + i + '" href="' + sHash(d.k) + '" style="--a:' + d.c + '" aria-label="' + esc(d.n + ", " + rk + (a.n ? ", " + gamePct(a) + " percent" : "")) + '"><b>' + esc(d.s) + '</b><span class="g-bar" aria-hidden="true"><i style="width:' + (a.n ? gamePct(a) : 0) + '%"></i></span><em>' + esc(rk) + '</em></a>';
  }).join("") + '</div>';
}
/* What waits for a check or for proof, the ones with an answer first. */
function gameWaiting(G){
  var rows = [], seen = Object.create(null), byRef = Object.create(null);
  G.sends.forEach(function(s){ byRef[s.ref] = s; });         // the newest send for each ref
  G.sends.slice().reverse().forEach(function(s){
    if(s.st === "ok") return;
    if(s.ref !== "win"){ if(seen[s.ref] || byRef[s.ref] !== s) return; seen[s.ref] = 1; var f = gameFind(s.ref); if(f && f.it.proof.ok.length) return; }
    rows.push({ref:s.ref, name:s.name, st:s.st, why:s.why, at:s.at});
  });
  rows.sort(function(a, b){ return (a.st === "no" ? 0 : 1) - (b.st === "no" ? 0 : 1); });
  GAME_AREAS.forEach(function(k){
    if(GAME_FULL[k]) return;
    G.areas[k].items.forEach(function(it){
      if(it.half && !seen[it.ref] && !it.proof.sent.length && !it.proof.ok.length && !it.proof.no.length && it.kind !== "pack") rows.push({ref:it.ref, name:it.name, st:"need"});
    });
  });
  return rows;
}
function gameWaitCard(G){
  var rows = gameWaiting(G), more = Math.max(0, rows.length - 5);
  return '<div class="box s-gc g-wait"><h3>Waiting for proof</h3>' + (rows.length ? rows.slice(0, 5).map(function(r){
    var say = r.st === "sent" ? gameWaitSay(r.at) : r.st === "no" ? gameNoSay(r.why) : "Counts half until proof";
    var act = r.ref === "win" && r.st !== "no" ? "" : '<button class="btn g-go" data-gproof="' + esc(r.ref) + '">' + (r.st === "no" ? "Send another" : r.st === "sent" ? "Add more" : "Add proof") + '</button>';
    return '<div class="g-st' + (r.st === "need" ? "" : " w") + '"><i aria-hidden="true">' + (r.st === "no" ? "!" : "") + '</i><div><span class="any" dir="auto">' + esc(r.name) + '</span><em>' + esc(say) + '</em></div>' + act + '</div>';
  }).join("") + (more ? '<p class="note">and ' + more + ' more</p>' : "") : '<p class="note">Nothing is waiting.</p>') + '</div>';
}
/* One slim line above Today on a wide screen: the stars and the star's rank. It scrolls to Your year. */
function gameSlim(G){
  return '<button class="g-slim" data-gslim="1"><span aria-hidden="true">\u2605</span> ' + G.stars + (G.stars === 1 ? " star" : " stars") + ' earned \u00b7 ' + esc(G.star == null ? "Your star begins with the first thing you add" : "Your star: " + gameName(G.star)) + '</button>';
}
function gameCards(G){ return gameYearCard(G) + gameAreasCard(G) + gameWaitCard(G); }
/* On an item's page: where its proof stands and the button. */
function gameItemHtml(n, a){
  var f = gameProofable(gameRefOf(n)) && gameFind(gameRefOf(n)); if(!f) return "";
  var b = f.it.proof, last = b.sent.length ? "sent" : b.ok.length ? "ok" : b.no.length ? "no" : "", why = "";
  if(last === "no") why = (GAME.EVS.checks[b.no[b.no.length - 1].id] || {}).why || "";
  var say = last === "sent" ? gameWaitSay(b.sent[b.sent.length - 1].at).replace(/(check)$/, "$1.") : last === "ok" ? "Proof accepted. It counts in full and earned a star." : last === "no" ? (why ? gameNoSay(why) : "Not accepted.") : f.it.half ? "Counts half until you add proof." : "Proof makes it count in full and earns a star.";
  return '<div class="g-item"><p class="note" role="status">' + esc(say) + '</p><button class="btn" data-gproof="' + esc(f.it.ref) + '">' + (last === "no" ? "Send another" : last ? "Add more proof" : "Add proof") + '</button></div>';
}

/* ---------- the promotion moment ---------- */
function gameBusyNow(){
  var e = document.activeElement;
  return $("sheet").classList.contains("on") || !!(e && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) || e.isContentEditable));
}
function gameMomentSoon(){
  if(GAME.mt || !GAME.moments.length) return;
  GAME.mt = setInterval(function(){ if(!GAME.moments.length){ clearInterval(GAME.mt); GAME.mt = 0; return; } gameMoment(); }, 1200);
  setTimeout(gameMoment, 300);
}
function gameMoment(){
  var G = gameNow(); if(!GAME.moments.length || $("gov") || gameBusyNow() || !G) return;
  var list = GAME.moments.splice(0), w = list.filter(function(m){ return m.t === "welcome"; })[0], k, h, p, extra = "", i;
  if(w){ k = "Welcome"; h = "Your year has begun"; p = gameStarLine(G) + " Each area keeps the highest rank it reaches this year."; }
  else {
    var m = list[0], nm = G.names[m.area] || m.area; k = "Promotion"; h = nm + " is now " + gameName(m.to);
    p = G.stars + (G.stars === 1 ? " star" : " stars") + " earned. " + (m.to >= 3 ? "New: a gold star on its crystal, kept for the year." : "Its crystal is brighter, and the rank is kept for the year.");
    for(i = 1; i < list.length; i++) extra += '<p class="g-also">' + esc((G.names[list[i].area] || list[i].area) + " is now " + gameName(list[i].to)) + '.</p>';
  }
  if(!$("gov")) GAME.back = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
  var d = document.createElement("div"); d.id = "gov"; d.className = "gov"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-labelledby", "govT");
  var lv = $("gLive"); if(!lv){ lv = document.createElement("div"); lv.id = "gLive"; lv.className = "sr"; lv.setAttribute("role", "status"); lv.setAttribute("aria-live", "polite"); document.body.appendChild(lv); }
  setTimeout(function(){ lv.textContent = h + ". " + p; }, 60);
  d.innerHTML = '<div class="k">' + esc(k) + '</div><h2 id="govT">' + esc(h) + '</h2><p>' + esc(p) + '</p>' + extra + '<button class="gbt" data-govx="1">Continue</button>';
  document.body.appendChild(d);
  var b = d.querySelector("button"); if(b) b.focus({preventScroll:true});
  if(!w && $("sStage")) list.forEach(function(m2){ skyCheer(sIx(m2.area)); });
}
function gameMomentClose(){
  var d = $("gov"), b = GAME.back; if(d) d.remove();
  if(b && document.contains(b) && b.focus) b.focus({preventScroll:true});      // back to where the person was
  GAME.back = null; gameMoment();
}

/* Promotions and the first run of a year are written once: read the file again first, so that a second device that saw the
   same thing does not show it too. */
function gameCheck(){
  if(!GAME.ok && !GAME.G) return;
  var A = GAME.A || starModel(plModel()), G = gameOf(A);
  if(G.off || GAME.busy || GAME.big || !G.claims.length) return;
  var sig = JSON.stringify(G.claims); if(sig === GAME.trySig && Date.now() - GAME.tryAt < 90000) return;
  GAME.busy = true; GAME.trySig = sig; GAME.tryAt = Date.now();
  pullGame().then(function(){
    if(GAME.big || !GAME.ok) return;
    var G2 = gameOf(starModel(plModel())); if(G2.off || !G2.claims.length) return;
    var at = new Date().toISOString();
    var ls = G2.claims.map(function(c){ var o = {op:"rank", year:G2.ring.n, area:c.area, r:c.r, at:at, via:WHERE}; GAME.log.push(o); return JSON.stringify(o); });
    enqueue({kind:"game", line:ls.join("\n")});      // one write, one commit, for every rank earned
    put("planner.game", GAME.log.slice(-400)); gameSync();
    if(G2.first) GAME.moments.push({t:"welcome"}); else G2.promos.forEach(function(p){ GAME.moments.push({t:"promo", area:p.area, to:p.to}); });
    flushQueue().then(function(){ plDraw(); });
    gameMomentSoon(); plDraw();
  }).catch(function(){}).then(function(){ GAME.busy = false; });
}

/* ---------- proof ---------- */
var GP = null;
function gameId(){ return "e" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function gameB64(blob){
  return new Promise(function(ok, no){ var r = new FileReader(); r.onload = function(){ ok(String(r.result).split(",")[1] || ""); }; r.onerror = function(){ no(new Error("The file could not be read.")); }; r.readAsDataURL(blob); });
}
/* A photo is made smaller on this device: 1600 px on its long side, as a JPEG, which carries none of the picture's own details (place, time, device). */
function gameShrink(file){
  return new Promise(function(ok, no){
    function go(bm){
      var w = bm.width, h = bm.height, s = Math.min(1, 1600 / Math.max(w, h)), c = document.createElement("canvas"), q = [.85, .7, .55, .4];
      c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
      var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(bm, 0, 0, c.width, c.height); if(bm.close) bm.close();
      (function next(i){
        c.toBlob(function(b){
          if(!b) return no(new Error(GAME_NOREAD));
          if(b.size <= GAME_MAX) return ok(b);
          if(i >= q.length - 1) return no(new Error("This picture is over 3 MB even when made smaller. Choose another."));
          next(i + 1);
        }, "image/jpeg", q[i]);
      })(0);
    }
    function viaImage(){
      var r = new FileReader();
      r.onload = function(){ var im = new Image(); im.onload = function(){ go(im); }; im.onerror = function(){ no(new Error(GAME_NOREAD)); }; im.src = String(r.result); };
      r.onerror = function(){ no(new Error(GAME_NOREAD)); }; r.readAsDataURL(file);
    }
    if(window.createImageBitmap) createImageBitmap(file).then(go, viaImage); else viaImage();
  });
}
function gameMsg(t, bad){ var m = $("gpMsg"); if(!m) return; m.textContent = t; m.className = "g-msg" + (bad ? " bad" : ""); m.setAttribute("role", bad ? "alert" : "status"); }
function gameKind(k){
  if(!GP) return;
  GP.kind = k; GP.blob = null;
  [].forEach.call(document.querySelectorAll("#sheet [data-gk]"), function(b){ b.setAttribute("aria-pressed", b.getAttribute("data-gk") === k); b.classList.toggle("on", b.getAttribute("data-gk") === k); });
  [].forEach.call(document.querySelectorAll("#sheet [data-gp]"), function(p){ p.style.display = p.getAttribute("data-gp") === k ? "" : "none"; });
  if($("gpInfo")) $("gpInfo").textContent = ""; gameMsg("");
}
/* The sheet. ref "win" is an extra win: it asks for a name and an area as well. */
function gameProofSheet(ref){
  gameFresh();
  var f = ref === "win" ? null : gameFind(ref), win = ref === "win";
  if(!win && !f) return;
  if(!win && GAME.unk[ref]){      // the projects are not read: nothing is taken, and nothing is guessed
    var st = gamePortState();
    openSheet('<div class="sh-k">Proof</div><div class="sh-t any" dir="auto">' + esc(f.it.name) + '</div><div id="gpWait" class="note" role="status">' +
      (st === "wait" ? "Waiting for your projects to load. Proof can be added as soon as they have." : "Your projects could not be loaded, so this item cannot take proof yet. Check the connection and press Refresh.") + '</div>' +
      (st === "wait" ? "" : '<button class="gbt" data-gprefresh="1">Refresh</button>') + '<button class="btn" data-gdone="1">Close</button>');
    GP = {ref:ref, wait:true};
    return;
  }
  var priv = win ? false : !!f.it.priv || GAME.fail, nm = win ? "" : f.it.name, past = win ? [] : gameSends(ref), kinds = GAME_KINDS;
  GP = {ref:ref, win:win, kind:kinds[0], area:win ? "own" : f.k, name:nm, priv:priv, blob:null, busy:false, sid:""};
  if(priv){
    openSheet('<div class="sh-k">Proof</div><div class="sh-t">Private item</div>' +
      (gamePortState() === "saved" ? '<p class="note" id="gpSaved">Your projects are shown from the copy saved on this phone. The PC checks again and refuses what has become private since.</p>' : "") +
      '<p class="note" id="gpWhy">This work is private. Write no names or details: nothing is sent to be checked. Tick it as done here and it counts in full.</p>' +
      '<div id="gpMsg" class="g-msg" role="status"></div><button class="gbt" id="gpSend" data-gsend="1">Count it in full</button>');
    return;
  }
  var lab = {photo:"Photo", file:"File", link:"Link", note:"Note"};
  openSheet('<div class="sh-k">' + (win ? "Extra win" : "Proof") + '</div><div class="sh-t any" dir="auto">' + esc(win ? "Something you did that was not planned" : nm) + '</div>' +
    (!win && gamePortState() === "saved" ? '<p class="note" id="gpSaved">Your projects are shown from the copy saved on this phone. The PC checks again and refuses what has become private since.</p>' : "") +
    '<p class="note" id="gpWhy">' + esc(win ? "Name it, choose its area and add proof. When it is accepted it adds 2% to its area and earns a star." : f.it.half ? "Your tick is already counted, at half. Proof that the assistant accepts makes it count in full and earns a star." : "Proof that the assistant accepts earns a star.") + '</p>' +
    (win ? '<div class="f"><label for="gpName">What you did</label><input id="gpName" dir="auto" maxlength="120"></div><div class="f"><label for="gpArea">Area</label><select id="gpArea">' + LIFE_AREAS.map(function(a){ return '<option value="' + a.k + '">' + esc(a.n) + '</option>'; }).join("") + '</select></div>' : "") +
    (past.length ? '<div class="g-past">' + past.map(gamePastRow).join("") + '</div>' : "") +
    '<div class="g4" role="group" aria-label="Kind of proof">' + kinds.map(function(k){ return '<button class="btn" data-gk="' + k + '" aria-pressed="false">' + lab[k] + '</button>'; }).join("") + '</div>' +
    '<div class="g-pane" data-gp="photo"><label class="btn g-pick">Choose a photo<input class="sr" type="file" id="gpPhoto" accept="image/*"></label></div>' +
    '<div class="g-pane" data-gp="file"><label class="btn g-pick">Choose a PDF<input class="sr" type="file" id="gpFile" accept="application/pdf,.pdf"></label></div>' +
    '<div class="g-pane" data-gp="link"><div class="f"><label for="gpLink">Link (https only)</label><input id="gpLink" type="url" inputmode="url" placeholder="https://" autocapitalize="off" spellcheck="false"></div><div class="f"><label for="gpLinkNote">What the link shows (at least 8 characters)</label><textarea id="gpLinkNote" rows="2" dir="auto" maxlength="1000"></textarea></div><p class="note">The link is not opened. The assistant judges the words you give here.</p></div>' +
    '<div class="g-pane" data-gp="note"><div class="f"><label for="gpNote">Note</label><textarea id="gpNote" rows="3" dir="auto" maxlength="1000" placeholder="What was done, when, and what came of it"></textarea></div></div>' +
    '<p class="note g-warn">Never send patient, student or patent files, and write no names or details of patients, students or patents; for patent work say only that a step is done. A PDF keeps its own details (author, dates); a photo is made clean on this device.</p><div id="gpInfo" class="note" role="status"></div><div id="gpMsg" class="g-msg" role="status"></div>' +
    '<button class="gbt" id="gpSend" data-gsend="1">Send</button>');
  gameKind(kinds[0]);
}
function gameSends(ref){
  var G = gameNow(); return G ? G.sends.filter(function(s){ return s.ref === ref; }).slice(-3) : [];
}
function gamePastRow(s){
  var say = s.st === "ok" ? "Accepted: a star earned" : s.st === "no" ? (s.why && s.why.indexOf(GAME_ASIDE) === 0 ? "Could not be read" : "Not accepted") : gameWaitSay(s.at);
  return '<div class="g-st' + (s.st === "ok" ? " ok" : " w") + '"><i aria-hidden="true">' + (s.st === "ok" ? "\u2713" : s.st === "no" ? "!" : "") + '</i><div><span>' + esc(say) + '</span><em>' + esc((s.st === "sent" ? "" : s.why) || ({photo:"A photo", file:"A file", link:"A link", note:"A note"}[s.kind] || "")) + '</em></div></div>';
}
function gamePicked(inp, kind){
  var file = inp.files && inp.files[0]; if(!file || !GP) return;
  GP.blob = null; GP.sid = ""; gameMsg("");
  var shown = function(name, size){ if($("gpInfo")) $("gpInfo").textContent = name + " (" + Math.max(1, Math.round(size / 1024)) + " KB), ready to send."; };
  if(kind === "photo"){
    if(!/^image\//.test(file.type) && !/\.(heic|heif)$/i.test(file.name)){ gameMsg("That is not a picture.", true); return; }
    $("gpInfo").textContent = "Making it smaller…";
    gameShrink(file).then(function(b){ return gameB64(b).then(function(s){ GP.blob = {b64:s, ext:"jpg"}; shown(file.name.replace(/[<>]/g, ""), b.size); }); }).catch(function(e){ $("gpInfo").textContent = ""; gameMsg(e.message, true); });
  } else {
    if(file.size > GAME_MAX){ gameMsg("A file can be 3 MB at most.", true); return; }
    var head = new FileReader();
    head.onload = function(){
      if(String(head.result).indexOf("%PDF") !== 0){ gameMsg("Only a PDF can be sent as a file.", true); return; }
      gameB64(file).then(function(s){ GP.blob = {b64:s, ext:"pdf"}; shown(file.name.replace(/[<>]/g, ""), file.size); }, function(e){ gameMsg(e.message, true); });
    };
    head.readAsText(file.slice(0, 5));
  }
}
/* The upload may have arrived while its reply was lost: the same path with the same content is done, not an error. */
function gameUpload(path, b64){
  return gh("/contents/" + path, {method:"PUT", body:{message:"Proof sent from the " + WHERE, content:b64}}).catch(function(e){
    if(!e || (e.status !== 422 && e.status !== 409)) throw e;
    return gh("/contents/" + path, {soft404:true}).then(function(r){
      var pad = (b64.match(/=*$/) || [""])[0].length, n = Math.floor(b64.length * 3 / 4) - pad;
      var same = r && r.sha && ((r.content && r.content.replace(/\s/g, "") === b64) || (!r.content && r.size === n));
      if(!same) throw e;
    });
  });
}
/* The page as it is now, not as it was drawn: what is private is decided again at the moment it matters. */
function gameFresh(){ try{ GAME.fail = false; return gameOf(starModel(plModel())); }catch(e){ GAME.fail = true; return GAME.G; } }      // an error while deciding: private, nothing sent
function gameSend(){
  if(!GP || GP.busy || GP.wait) return;
  gameFresh();
  var G = gameNow(), win = GP.win, f = win ? null : gameFind(GP.ref), area = win ? $("gpArea").value : GP.area, name = win ? $("gpName").value.trim() : GP.name, k = GP.kind, o;
  if(!G){ gameMsg("The game is not ready yet. Try again in a moment.", true); return; }
  if(!win && !f){ gameMsg("That item is no longer on the page.", true); return; }
  if(GAME.fail){ gameMsg("It could not be worked out whether this is private, so nothing was sent.", true); return; }
  if(!win && GAME.unk[GP.ref]){ gameMsg("Your projects are not loaded, so nothing was sent.", true); return; }
  if(!win && !!f.it.priv !== !!GP.priv){ gameMsg("What is private changed. Close this and open it again.", true); return; }
  if(GP.priv){ k = "note"; name = "Private item"; area = f.k; }
  if(GAME.evBig || GAME.evBad){ gameMsg(GAME.evBig ? "The proof list is over 1 MB and cannot be extended from here." : "The proof list could not be read, so nothing was sent.", true); return; }
  if(win && name.length < 3){ gameMsg("Say in a few words what you did.", true); $("gpName").focus(); return; }
  if(!GP.sid) GP.sid = gameId();      // kept across tries, so a send that was half done is finished and not made twice
  var line = {op:"send", id:GP.sid, ref:GP.priv ? gPrivRef(GP.ref) : GP.ref, area:area, n:name.slice(0, 120), day:GP.day || (GP.day = localDay()), kind:k, at:new Date().toISOString(), via:WHERE};
  if(win) line.extra = true;
  if(GP.priv){ line.priv = true; line.text = "Kept private."; }
  else if(k === "photo" || k === "file"){
    if(!GP.blob){ gameMsg(k === "photo" ? "Choose a photo first." : "Choose a PDF first.", true); return; }
    if(gamePortState() === "saved"){ gameMsg("Your projects are shown from the saved copy. A photo or file waits until the fresh list has loaded; a note can be sent now.", true); return; }
    if(navigator.onLine === false){ gameMsg("There is no connection. Keep this open and send it again when it is back.", true); return; }
    line.path = "evidence/" + line.day.slice(0, 4) + "/" + line.id + "." + GP.blob.ext;
  } else if(k === "link"){
    line.url = $("gpLink").value.trim(); line.text = $("gpLinkNote").value.trim();
    if(!evUrlOk(line.url)){ gameMsg("A link must start with https://", true); $("gpLink").focus(); return; }
    if(line.text.length < 8){ gameMsg("Say in a few words what the link shows.", true); $("gpLinkNote").focus(); return; }
  }
  else if(!GP.priv){ line.text = $("gpNote").value.trim(); if(line.text.length < 8){ gameMsg("Write a short note: what was done, and what came of it.", true); $("gpNote").focus(); return; } }
  if(!(o = evClean(line))){ gameMsg("That could not be saved. Check what you wrote.", true); return; }
  if(!GP.priv && area === "health" && !getRaw("planner.healthok")){      // said once: a proof here may hold health data
    putRaw("planner.healthok", "1");
    gameMsg("A proof in Health may hold health data, and the assistant reads it. Send a short note instead if in doubt, or press Send again to go on.", false); return;
  }
  GP.busy = true; $("gpSend").disabled = true; gameMsg("Sending…");
  var up = k === "photo" || k === "file" ? gameUpload(o.path, GP.blob.b64) : Promise.resolve();
  up.then(function(){
    GAME.ev.push(o); put("planner.evidence", GAME.ev.slice(-400)); gameSync();
    enqueue({kind:"evidence", line:JSON.stringify(o)});
    flushQueue().then(function(){ plDraw(); });
    plDraw(); gameSentSheet(o, navigator.onLine === false);
  }).catch(function(e){ GP.busy = false; if($("gpSend")) $("gpSend").disabled = false; gameMsg("Not sent: " + (e && e.message ? e.message : "no connection") + ". Nothing was saved. Try again.", true); });
}
function gameSentSheet(o, later){
  var what = {photo:"Photo", file:"File", link:"Link", note:"Note"}[o.kind];
  openSheet('<div class="sh-k">Proof</div><div class="sh-t any" dir="auto">' + esc(o.n) + '</div><div class="g-st ok"><i aria-hidden="true">\u2713</i><div><span>' + what + ' sent</span><em>' + (later ? "Saved on this device; it goes when the connection is back." : "Just now") + '</em></div></div>' +
    '<div class="g-st w"><i aria-hidden="true"></i><div><span>The assistant checks it next</span><em>It asks whether this matches the job. You get the reason either way.</em></div></div><button class="gbt" data-gdone="1">Done</button>');
  GP = null;
  var b = document.querySelector("#sheet [data-gdone]"); if(b) b.focus({preventScroll:true});
}
function gameHowSheet(){
  openSheet('<div class="sh-k">The game</div><div class="sh-t">How the game works</div><ol class="g-how">' + GAME_HOW.map(function(s){ return '<li>' + esc(s) + '</li>'; }).join("") + '</ol><button class="gbt" data-gdone="1">Close</button>');
}

document.addEventListener("click", function(ev){
  var t = ev.target, x;
  if(!t.closest) return;
  if(t.closest("#gov")){ gameMomentClose(); return; }
  if((x = t.closest("[data-gproof]"))){ ev.preventDefault(); gameProofSheet(x.getAttribute("data-gproof")); return; }
  if((x = t.closest("[data-gk]"))){ gameKind(x.getAttribute("data-gk")); return; }
  if(t.closest("[data-gsend]")){ gameSend(); return; }
  if(t.closest("[data-gdone]")){ closeSheet(); return; }
  if(t.closest("[data-gprefresh]")){ closeSheet(); plRefresh(); return; }
  if(t.closest("[data-gamehow]")){ gameHowSheet(); return; }
});
document.addEventListener("change", function(ev){
  if(ev.target.id === "gpPhoto") gamePicked(ev.target, "photo");
  else if(ev.target.id === "gpFile") gamePicked(ev.target, "file");
});
document.addEventListener("click", function(ev){
  var b = ev.target.closest && ev.target.closest("[data-gslim]"), y = b && document.querySelector(".g-year");
  if(y) y.scrollIntoView({block:"start", behavior:skyStill.matches ? "auto" : "smooth"});
});
/* Captured first: while the dialog is open no key reaches the star behind it (Escape and the arrows would move it). */
document.addEventListener("keydown", function(ev){
  var g = $("gov"); if(!g) return;
  ev.stopPropagation();
  if(ev.key === "Escape") gameMomentClose();
  else if(ev.key === "Tab"){ ev.preventDefault(); var b = g.querySelector("button"); if(b) b.focus({preventScroll:true}); }      // the one button is the only place to be
}, true);
