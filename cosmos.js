"use strict";
/* What makes the sky look like the real one: far stars in their true colours, clusters, galaxies,
   painted once on two plates; and worlds lit by their own star. Everything is made by rule from a seed, nothing is loaded.
   sky.js draws the picture and asks for these parts. */
var COSMOS = (function(){
  var TAU = Math.PI * 2;
  function dice(seed){ return function(){ seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
  function smooth(a, b, t){ t = clamp((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function hex(c){ return [1, 3, 5].map(function(i){ return parseInt(c.slice(i, i + 2), 16); }); }
  function canvas(w, h){ var c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }

  /* ---------- the far plates ---------- */
  /* The colours of stars by heat, from blue-white to red, in about the share the eye sees them. */
  var HEAT = ["#9fbcff", "#b9ceff", "#dbe5ff", "#f8f7ff", "#fff3e6", "#ffe3bd", "#ffcb94", "#ffb078"];
  function heat(r){ return HEAT[Math.min(7, Math.floor(Math.pow(r(), .85) * 8))]; }
  function glowAt(x, px, py, r, c, a){ var q = x.createRadialGradient(px, py, 0, px, py, r), v = hex(c).join(","); [[0, a], [.12, a * .55], [.35, a * .16], [1, 0]].forEach(function(s){ q.addColorStop(s[0], "rgba(" + v + "," + s[1] + ")"); }); x.fillStyle = q; x.fillRect(px - r, py - r, 2 * r, 2 * r); }
  function point(x, px, py, r, c, a){ x.globalAlpha = a; x.fillStyle = c; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); x.globalAlpha = 1; }
  function galaxy(x, px, py, s, r){
    var tilt = .25 + r() * .6, turn = r() * TAU, warm = "#ffe2b8", i, a, d, arm = 2; x.save(); x.translate(px, py); x.rotate(turn); x.scale(1, tilt); x.globalCompositeOperation = "lighter";
    glowAt(x, 0, 0, s, "#8fa6e8", .2); glowAt(x, 0, 0, s * .42, warm, .75);
    for(i = 0; i < 260; i++){ d = Math.pow(r(), .7); a = d * 5.2 + (i % arm) * TAU / arm + (r() - .5) * (.9 - d * .4); point(x, Math.cos(a) * d * s * .92, Math.sin(a) * d * s * .92, s * (.008 + r() * .016), r() < .12 ? "#ff9db0" : d < .3 ? warm : "#bcd0ff", .5 * (1 - d * .6)); } x.restore();
  }
  function egg(x, px, py, s, r){ x.save(); x.translate(px, py); x.rotate(r() * TAU); x.scale(1, .3 + r() * .5); glowAt(x, 0, 0, s, "#ffdcb0", .6); x.restore(); }
  function cluster(x, px, py, s, n, r, c){ x.globalCompositeOperation = "lighter"; glowAt(x, px, py, s * 1.3, c, .13); for(var i = 0; i < n; i++){ var a = r() * TAU, d = Math.pow(r(), 1.7) * s, b = Math.pow(r(), 4); point(x, px + Math.cos(a) * d, py + Math.sin(a) * d, .35 + b * 1.1, r() < .8 ? HEAT[Math.floor(r() * 3)] : "#ffcb94", .35 + b * .6); if(b > .5) glowAt(x, px + Math.cos(a) * d, py + Math.sin(a) * d, 7, "#b9ceff", .5); } x.globalCompositeOperation = "source-over"; }
  /* deep: many faint stars and the distant things. near: fewer and brighter ones. A plate is wider than the screen, so no corner of it is seen twice. */
  function plate(W, H, R, near){
    var w = Math.round(W * 1.35 + 60), h = Math.round(H * 1.25 + 60), k = canvas(w * R, h * R), x = k.getContext("2d"), r = dice(near ? 91 : 17), area = w * h, i, b, px, py, s = Math.min(1.5, Math.max(.8, Math.sqrt(area) / 800)); x.scale(R, R);
    /* stars stand in drifts, not evenly */
    var drift = Array.apply(null, Array(9)).map(function(){ return [r() * w, r() * h, 60 + r() * 190]; });
    for(i = area / (near ? 5200 : 420); i > 0; i--){
      if(r() < .45){ var d = drift[Math.floor(r() * 9)], a = r() * TAU, e = Math.pow(r(), .6) * d[2]; px = d[0] + Math.cos(a) * e; py = d[1] + Math.sin(a) * e * .7; } else { px = r() * w; py = r() * h; }
      b = Math.pow(r(), near ? 3 : 7); if(px < 9 || py < 9 || px > w - 9 || py > h - 9) continue; var c = heat(r); point(x, px, py, near ? .55 + b * .85 : .28 + b * .6, c, near ? .5 + b * .5 : .22 + r() * .34 + b * .4); if(b > (near ? .35 : .55)) glowAt(x, px, py, near ? 5 + 9 * b : 6, c, near ? .5 : .32);
    }
    if(!near){
      cluster(x, w * .17, h * .72, 34 * s, 110, r, "#8fb0ff"); cluster(x, w * .78, h * .2, 20 * s, 150, r, "#ffdcb0"); cluster(x, w * .58, h * .9, 26 * s, 60, r, "#9fbcff");
      galaxy(x, w * .3, h * .2, 11 * s, r); galaxy(x, w * .86, h * .62, 8 * s, r); for(i = 0; i < 9; i++) (i % 3 ? egg : galaxy)(x, 20 + r() * (w - 40), 20 + r() * (h - 40), (2.5 + r() * 4) * s, r);
    }
    return {c:k, w:w, h:h};
  }

  /* ---------- worlds ---------- */
  var perm = (function(){ var r = dice(5), p = new Uint8Array(512), i; for(i = 0; i < 256; i++) p[i] = Math.floor(r() * 256); for(i = 0; i < 256; i++) p[i + 256] = p[i]; return p; })();
  function v3(x, y, z){
    var i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, e = y - j, h = z - k; i &= 255; j &= 255; k &= 255; f = f * f * (3 - 2 * f); e = e * e * (3 - 2 * e); h = h * h * (3 - 2 * h);
    function q(a, b, c){ return perm[(perm[(perm[a & 255] + b) & 255] + c) & 255]; } function m(a, b, t){ return a + (b - a) * t; }
    return m(m(m(q(i, j, k), q(i + 1, j, k), f), m(q(i, j + 1, k), q(i + 1, j + 1, k), f), e), m(m(q(i, j, k + 1), q(i + 1, j, k + 1), f), m(q(i, j + 1, k + 1), q(i + 1, j + 1, k + 1), f), e), h) / 255;
  }
  function f3(x, y, z, n){ var a = .5, s = 0, t = 0; while(n--){ s += a * v3(x, y, z); t += a; a *= .5; x = x * 2.03 + 11.3; y = y * 2.03 + 4.7; z = z * 2.03 + 7.9; } return s / t; }
  function mix3(a, b, t){ return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  /* The ground of a world, as a map of the whole globe. kind: gas with bands, sea with land and cloud, rock with craters, ice. Its own colour leads in all of them. */
  function ground(kind, c, seed, w){
    var h = w / 2, o = new Uint8Array(w * h * 3), C = hex(c), dark = mix3(C, [14, 12, 26], .62), pale = mix3(C, [255, 250, 240], .62), sand = mix3(C, [214, 186, 142], .55), x, y, i = 0, r = dice(seed * 1000 | 0), pits = [], q = kind === "rock" ? 26 : 0, sd = seed * 37;
    while(q--){ var u = r() * TAU, v = Math.acos(2 * r() - 1); pits.push([Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u), .05 + Math.pow(r(), 3) * .28]); }
    /* a large map is made a few rows at a time, so coming near a world never stops the picture */
    var m0 = {w:w, h:h, o:o, y:0, more:function(ms){ var end = performance.now() + ms; while(m0.y < h && performance.now() < end) row(m0.y++); return m0.y >= h; }};
    function row(y){ var la = Math.PI * (y + .5) / h, sy = Math.cos(la), sr = Math.sin(la);
      for(x = 0; x < w; x++){
        var lo = TAU * x / w, px = sr * Math.cos(lo), pz = sr * Math.sin(lo), n, m, t, k;
        if(kind === "gas"){ m = f3(px * 2.2 + sd, sy * 5, pz * 2.2, 4); n = f3(sd, sy * 7 + m * 1.5, 3, 3); t = f3(px * 5 + sd, sy * 15 + m * 3, pz * 5, 3); k = n < .5 ? mix3(dark, C, smooth(.2, .5, n)) : mix3(C, pale, smooth(.5, .74, n)); k = mix3(k, t > .5 ? pale : dark, Math.abs(t - .5) * 1.1); }
        else if(kind === "sea"){ n = f3(px * 1.7 + sd, sy * 1.7, pz * 1.7, 5); m = f3(px * 2.6 + sd + 40, sy * 4.6, pz * 2.6, 5); t = f3(px * 7 + sd, sy * 7, pz * 7, 3); k = n < .53 ? mix3(dark, C, smooth(.3, .53, n)) : mix3(sand, dark, smooth(.54, .72, n) * .6 + (t - .5) * .5); k = mix3(k, [246, 249, 255], smooth(.53, .7, m) * .9); if(Math.abs(sy) > .86) k = mix3(k, [240, 246, 255], smooth(.86, .95, Math.abs(sy) + (t - .5) * .1)); }
        else if(kind === "ice"){ n = f3(px * 2 + sd, sy * 2, pz * 2, 5); t = Math.abs(f3(px * 3 + sd, sy * 3, pz * 3, 4) - .5) * 2; k = mix3(C, pale, smooth(.3, .62, n)); k = mix3(dark, k, smooth(0, .16, t) * .4 + .6); }
        else { n = f3(px * 2.4 + sd, sy * 2.4, pz * 2.4, 5); t = f3(px * 9 + sd, sy * 9, pz * 9, 3); k = mix3(dark, mix3(C, sand, .35), smooth(.25, .7, n)); k = mix3(k, t > .5 ? pale : dark, Math.abs(t - .5) * .9); for(q = 0; q < pits.length; q++){ var p = pits[q]; if(Math.abs(sy - p[1]) > p[3] * 1.25) continue; var d = Math.hypot(px - p[0], sy - p[1], pz - p[2]) / p[3]; if(d < 1.25) k = d < .86 ? mix3(k, dark, .42 * (1 - d * .5)) : mix3(k, pale, .5 * (1 - Math.abs(d - 1) * 4)); } }
        o[i++] = clamp(k[0], 0, 255); o[i++] = clamp(k[1], 0, 255); o[i++] = clamp(k[2], 0, 255);
      } }
    return m0;
  }
  /* Where every pixel of a disc looks on the globe; the axis leans a little. */
  var discs = {};
  function disc(s){
    if(discs[s]) return discs[s]; var n = s * s, d = {nx:new Float32Array(n), ny:new Float32Array(n), nz:new Float32Array(n), la:new Float32Array(n), lo:new Float32Array(n), al:new Float32Array(n)}, R = s / 2 - 1, i = 0, ca = Math.cos(.32), sa = Math.sin(.32);
    for(var y = 0; y < s; y++) for(var x = 0; x < s; x++, i++){ var a = (x + .5 - s / 2) / R, b = (y + .5 - s / 2) / R, q = Math.sqrt(a * a + b * b); d.al[i] = clamp((1 - q) * R + .5, 0, 1); if(q > 1){ a /= q; b /= q; q = 1; } var c = Math.sqrt(1 - q * q), u = a * ca - b * sa, v = a * sa + b * ca; d.nx[i] = a; d.ny[i] = b; d.nz[i] = c; d.la[i] = Math.acos(clamp(v, -1, 1)) / Math.PI; d.lo[i] = Math.atan2(u, c) / TAU + 1; }
    return (discs[s] = d);
  }
  var worlds = Object.create(null), count = 0;
  /* The maps grow from coarse to fine. Only the coarse one is made at once; a finer one comes when there is time, and until then the best one that is ready serves. */
  var TIERS = [48, 96, 256, 512], spent = 0, frame = -1;
  function map(w, o, tw){
    var t = w.t, i; if(!t[48]){ t[48] = ground(o.kind, o.c, o.seed, 48); t[48].more(1e9); } if(tw > 48){ if(!t[tw]) t[tw] = ground(o.kind, o.c, o.seed, tw); if(t[tw].y < t[tw].h && spent < (o.fast ? 2 : 6)){ var a = performance.now(); t[tw].more(o.fast ? 2 : 5); spent += performance.now() - a; } }
    for(i = TIERS.indexOf(tw); i > 0; i--) if(t[TIERS[i]] && t[TIERS[i]].y >= t[TIERS[i]].h) return t[TIERS[i]]; return t[48];
  }
  /* A world as a picture, lit from the side where its star stands: full day, a soft edge where the sun is setting, and a dark night with
     only starlight. lx, ly: the way to the star. air: the thin bright edge of its air, on the day side only. */
  var SIZES = [18, 34, 66, 98, 162, 258, 386];      // a few sizes only: on the way in a world is stretched a little, not made again for every step
  function world(key, o){
    if(frame !== o.T){ frame = o.T; spent = 0; } var need = o.r * 2 * o.R + 2, s = SIZES.filter(function(q){ return q >= need; })[0] || 386, w = worlds[key]; if(o.fast && s > 162) s = w && w.s > 162 ? w.s : 162; var big = s > 90, tw = s > 170 ? 512 : big ? 256 : s > 40 ? 96 : 48; if(!w){ if(++count > 120){ worlds = Object.create(null); count = 1; } w = worlds[key] = {c:canvas(s, s), t:{}, at:-1e9}; }
    if(w.s && spent > (o.fast ? 5 : 12)) return w.c; var t0 = performance.now(), moved = Math.abs((w.lx || 0) - o.lx) + Math.abs((w.ly || 0) - o.ly) > .03; if(w.s === s && !moved && o.T - w.at < (s > 300 ? 110 : big ? 70 : 130)) return w.c;
    if(w.s !== s){ w.c.width = w.c.height = s; w.s = s; w.im = null; } w.at = o.T; w.lx = o.lx; w.ly = o.ly; var G = map(w, o, tw), d = disc(s), x = w.c.getContext("2d"), im = w.im || (w.im = x.createImageData(s, s)), p = im.data, sun = o.sun || [1, .98, .94], spin = o.still ? 0 : o.T / 52000 * (1 + o.seed), air = hex(o.c).map(function(v){ return v * .55 + 105; }), i, n = s * s, j = 0;
    for(i = 0; i < n; i++, j += 4){
      var a = d.al[i]; if(!a){ p[j + 3] = 0; continue; } var l = d.nx[i] * o.lx * .955 + d.ny[i] * o.ly * .955 + d.nz[i] * .3, day = l <= -.1 ? 0 : l < .18 ? (l + .1) * (l + .1) * 2.3 : l; day = Math.min(1.12, day * 1.22);
      var u = ((d.lo[i] + spin) % 1) * G.w, v = d.la[i] * (G.h - 1), x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, x1 = (x0 + 1) % G.w, y1 = Math.min(G.h - 1, y0 + 1), A = (y0 * G.w + x0 % G.w) * 3, B = (y0 * G.w + x1) * 3, C = (y1 * G.w + x0 % G.w) * 3, D = (y1 * G.w + x1) * 3, g = G.o, rim = 1 - d.nz[i], e = rim * rim * rim * day * .8, k = .028 + day * (1 - .25 * rim), warm = l > -.1 && l < .3 ? (1 - Math.abs(l - .08) / .22) * .16 : 0;
      for(var q = 0; q < 3; q++){ var c = (g[A + q] * (1 - fx) + g[B + q] * fx) * (1 - fy) + (g[C + q] * (1 - fx) + g[D + q] * fx) * fy; p[j + q] = c * k * sun[q] * (q === 0 ? 1 + warm : q === 2 ? 1 - warm : 1) + air[q] * e + (q === 2 ? 5 : 2); }
      p[j + 3] = a * 255;
    }
    x.putImageData(im, 0, 0); spent += performance.now() - t0; return w.c;
  }
  /* The burning edge of a star: two veils of light that turn slowly against each other. */
  var veils = {};
  function veil(c, n){
    var k = c + n; if(veils[k]) return veils[k]; var s = 256, v = canvas(s, s), x = v.getContext("2d"), im = x.createImageData(s, s), C = hex(c), i = 0;
    for(var y = 0; y < s; y++) for(var z = 0; z < s; z++, i += 4){ var a = (z - s / 2) / (s / 2), b = (y - s / 2) / (s / 2), d = Math.sqrt(a * a + b * b) || 1e-4, r = f3(a / d * 2.6 + n * 9, b / d * 2.6, d * 1.5, 4), l = Math.pow(clamp(1 - d, 0, 1), 2.1) * clamp(.25 + (r - .33) * 2.6, 0, 1.3) * smooth(.06, .2, d); im.data[i] = C[0] * .6 + 102; im.data[i + 1] = C[1] * .6 + 98; im.data[i + 2] = C[2] * .6 + 92; im.data[i + 3] = l * 255; }
    x.putImageData(im, 0, 0); return (veils[k] = v);
  }
  /* The face of a star: grains of hot gas, a few darker spots, and the light a little lower at the edge. */
  var suns = {};
  function sun(c){
    if(suns[c]) return suns[c]; var n = 200, v = canvas(n, n), x = v.getContext("2d"), im = x.createImageData(n, n), C = mix3(hex(c), [255, 196, 120], .6), i = 0;
    for(var b = 0; b < n; b++) for(var a = 0; a < n; a++, i += 4){ var u = (a + .5) / n * 2 - 1, w = (b + .5) / n * 2 - 1, d = Math.sqrt(u * u + w * w), z = Math.sqrt(Math.max(0, 1 - d * d)), t = Math.abs(f3(u * 9, w * 9, z * 9, 3) - .5) * 2, p = smooth(.66, .76, f3(u * 2.6 + 4, w * 2.6, z * 2.6, 3)); im.data[i] = C[0]; im.data[i + 1] = C[1]; im.data[i + 2] = C[2]; im.data[i + 3] = d > 1 ? 0 : 255 * clamp((1 - t) * .12 + p * .16 + Math.pow(1 - z, 2.4) * .6, 0, .7) * smooth(1, .96, d); }
    x.putImageData(im, 0, 0); return (suns[c] = v);
  }
  var pales = {}; function pale(c){ return pales[c] || (pales[c] = "rgb(" + mix3(hex(c), [255, 246, 226], .45).map(Math.round).join(",") + ")"); }
  /* What a star needs is made beforehand, a piece at a time while nothing else happens, so the way in never waits for it. */
  var todo = [], known = {};
  function work(){ var f = todo.shift(); if(!f) return; f(); if(todo.length) later(); }
  function later(){ if(window.requestIdleCallback) window.requestIdleCallback(work, {timeout:1500}); else setTimeout(work, 60); }
  function warm(cs){ var idle = !todo.length; cs.forEach(function(c){ if(known[c]) return; known[c] = 1; todo.push(function(){ veil(c, 1); }, function(){ veil(c, 2); }, function(){ sun(c); }); }); if(idle && todo.length) later(); }
  return {warm:warm, sun:sun, pale:pale, plate:plate, world:world, veil:veil, heat:HEAT};
})();
