"use strict";
/* The sky of the star page: past, present and future in one picture, in two shapes over the same data.
     river   the past flows in from the left, today is a line of light, the goal is the star on the far right
     spiral  the goal is the centre, today is a ring, the past lies outside it and the future runs in to the goal
   Stars, lines and names are drawn on a 2D canvas at the full sharpness of the screen; the glowing gas is one WebGL picture
   under it, and is simply missing where WebGL is. The data comes from trail.js; star.js says where to look and hears what was tapped.
   Time is stretched near today and squeezed far away: u = asinh(days / half a day), so hours and years fit on one screen. */

var skyStill = window.matchMedia ? matchMedia("(prefers-reduced-motion:reduce)") : {matches:false};

var SKY = (function(){
  var TAU = Math.PI * 2, PI = Math.PI, DAY = 86400000, TW = .95, SEC = TAU / 8, IN = .1, INK = "#f6f1e7", SOFT = "#c9c3d2", NIGHT = "#08070d";
  var P0 = 7, C0 = 7.4, amp = .2;                       // how far the picture reaches back and ahead, in u; the goal stands at C0
  function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }
  function mix(a, b, t){ return a + (b - a) * t; }
  function smooth(a, b, t){ t = clamp((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function rgb(c){ return [1, 3, 5].map(function(i){ return parseInt(c.slice(i, i + 2), 16) / 255; }); }
  function warp(d){ return Math.asinh(d / .5); }
  function uOf(t){ return warp((t - now) / DAY); }

  var st = null, sky, neb, g, gl = null, prog = {}, W = 0, H = 0, R = 1, T = 0, now = Date.now(), raf = 0, touched = 0, lastF = 0, gasAt = 0, dirty = 2, slow = 0, q0 = .42;
  var shape = "river", view = "all", place = {}, D = {areas:[], lines:[], dust:[], left:0, share:0}, lanes = [], byKey = Object.create(null), fx = [], labels = [], boxes = [], fades = new Map(), morph = 0;
  var reg = null, cur = {l:0, t:0, r:1, b:1}, cx = 0, yc = 0, bx = 1, by = 1, ar = 1, fly = null, vel = {x:0, y:0}, on = {}, sayEnd = 0, sayT = 0, sound = true, ac = null, hush = 0;
  var cam = {x:0, y:0, zx:1, zy:1, N:.6, S:.42, C:9.9};

  /* ---------- the two shapes ---------- */
  function MAPS(k){ return {all:{N:.6, S:.42, C:C0}, past:{N:.3, S:.72, C:C0}, today:{N:.64, S:2.1, C:Math.min(3.3, C0)}, future:{N:.95, S:.9, C:C0}}[k] || MAPS("all"); }
  function spread(u){ return 1 - .72 * smooth(C0 * .62, C0, u); }
  function wave(u){ return amp * Math.sin(u * .42 + .5) * (1 - smooth(C0 * .7, C0, u)); }
  function rad(u, m){ return u < 0 ? m.N - m.S * u / P0 : Math.max(.02, IN + (m.N - IN) * (1 - u / m.C)); }
  var SHAPES = {
    /* v is the place across the lanes, 0 to 8; the answer is a place in the world and how far from the goal it is */
    river:{
      spot:function(v, u){ return [u, 4 + (v - 4) * spread(u) + wave(u), 1]; },
      views:function(k){ var a = k === "past" ? -P0 - .3 : k === "today" ? -1.5 : k === "future" ? -1.6 : -P0 - .3, b = k === "past" ? .5 : k === "today" ? 2.45 : C0 + .75; return cams({x:(a + b) / 2, y:4, zx:(C0 + P0 + 1.05) / (b - a), zy:1}); },
      fit:function(pts, o){ var q = box(pts), near = pts.filter(function(z){ return z[0] < C0 * .45; }), e = box(near.length ? near : pts); q[1] = e[1]; q[3] = e[3]; var zy = clamp(Math.min(6.4 / Math.max(.3, (q[3] - q[1]) * 1.35), o.row ? o.row / (o.gap * by) : 40), 1, 40); return cams({x:(q[0] + q[2]) / 2, y:(q[1] + q[3]) / 2, zx:clamp((C0 + P0 + 1) / Math.max(.6, (q[2] - q[0]) * 1.3), 1, 40), zy:zy}); },
      hold:function(c){ c.zx = clamp(c.zx, 1, 90); c.zy = clamp(c.zy, 1, 40); var hx = (C0 + P0 + 1.05) / 2 / c.zx, hy = 4.07 / c.zy, a = -P0 - .3 + hx, b = C0 + .75 - hx; c.x = clamp(c.x, a, Math.max(a, b)); c.y = clamp(c.y, -.07 + hy, Math.max(-.07 + hy, 8.07 - hy)); return c; }
    },
    spiral:{
      spot:function(v, u, m){ m = m || cam; var r = rad(u, m), t = -PI / 2 + v * SEC + TW * (.6 - r); return [ar * r * Math.cos(t), r * Math.sin(t), r]; },
      views:function(k){ return cams({x:0, y:0, zx:1, zy:1}, MAPS(k)); },
      fit:function(pts, o){ var q = box(pts), z = clamp(Math.min((cur.r - cur.l - 70) / Math.max(20, (q[2] - q[0]) * by), (cur.b - cur.t - 60) / Math.max(20, (q[3] - q[1]) * by)), 1, o.max || 7); return cams({x:(q[0] + q[2]) / 2, y:(q[1] + q[3]) / 2, zx:z, zy:z}); },
      hold:function(c){ c.zx = c.zy = clamp(c.zx, 1, 60); var k = 1 - .8 / c.zx; c.x = clamp(c.x, -1.1 * ar * k, 1.1 * ar * k); c.y = clamp(c.y, -1.1 * k, 1.1 * k); return c; }
    }
  };
  function cams(o, m){ return Object.assign({}, m || MAPS("all"), o); }
  function box(p){ var a = [1e9, 1e9, -1e9, -1e9]; p.forEach(function(q){ a[0] = Math.min(a[0], q[0]); a[1] = Math.min(a[1], q[1]); a[2] = Math.max(a[2], q[0]); a[3] = Math.max(a[3], q[1]); }); return a; }
  function spot(v, u, m){ return SHAPES[shape].spot(v, u, m); }
  function X(x){ return cx + (x - cam.x) * bx * cam.zx; }
  function Y(y){ return yc + (y - cam.y) * by * cam.zy; }
  function iX(x){ return cam.x + (x - cx) / (bx * cam.zx); }
  function iY(y){ return cam.y + (y - yc) / (by * cam.zy); }
  /* the bend of the river in lanes: less when he is near, so a line is still a line */
  function bend(){ amp = .2 / Math.pow(cam.zy, .75); }
  function river(){ return shape === "river"; }

  /* ---------- size: the sky covers the screen, the picture stands in the part the cards leave free ---------- */
  function measure(){
    if(!st) return; var w = st.clientWidth, h = st.clientHeight, r = Math.min(3, window.devicePixelRatio || 1);
    if(w !== W || h !== H || r !== R || neb.q !== q0){
      W = w; H = h; R = r; neb.q = q0; sky.width = W * R; sky.height = H * R; var q = Math.min(1, R * q0); neb.width = Math.max(1, W * q); neb.height = Math.max(1, H * q);
    }
    frame();
  }
  function frame(){
    var fw = Math.max(60, cur.r - cur.l), fh = Math.max(80, cur.b - cur.t); cx = cur.l + fw / 2;
    if(river()){ yc = cur.t + 24 + (fh - 24) / 2; bx = fw / (C0 + P0 + 1.05); by = (fh - 30) / 8.15; ar = 1; }
    else { yc = cur.t + fh / 2; by = bx = fh / 2 - 12; ar = Math.min(fw / 2 - 8, by * 1.8) / by; if(fh > fw * 1.7) { ar = 1; by = bx = Math.min(by, (fw / 2 - 8) * 1.45); ar = (fw / 2 - 8) / by; } }
    dirty = 2;
  }
  function region(r, jump){
    var had = reg; reg = r; if(had && ["l", "t", "r", "b"].every(function(k){ return had[k] === r[k]; })) return;
    if(!had || jump || skyStill.matches){ cur = {l:r.l, t:r.t, r:r.r, b:r.b}; frame(); }
    wake();
  }

  /* ---------- where to look ---------- */
  function goTo(to, ms){
    vel.x = vel.y = 0; to = SHAPES[shape].hold(Object.assign({}, cam, to));
    if(skyStill.matches || !W){ cam = to; fly = null; dirty = 2; return; }
    fly = {a:Object.assign({}, cam), b:to, t:performance.now(), ms:ms || 1200}; wake();
  }
  function ptsOfLine(l, m){ var p = l.s.map(function(s){ return spot(l.v + s.w, uAt(s), m); }); if(l.end) p.push(spot(l.v, clamp(uOf(l.end), .02, C0), m)); return p; }
  function aim(ms){
    var S = SHAPES[shape], m = MAPS("all"), l, L, i, p, hit; amp = 0;
    if(place.item){ l = D.lines.filter(function(z){ return z.id === place.item && z.k === place.area; })[0]; }
    if(place.area){
      i = D.areas.map(function(a){ return a.k; }).indexOf(place.area); L = lanes[i];
      if(l && l.s.length){
        p = ptsOfLine(l, m); if(p.length < 2) p.push(spot(l.v, 0, m)); view = ""; return goTo(S.fit(p, {row:92, gap:l.gap, max:Math.min(16, Math.max(7, 90 / (l.gap * SEC * by)))}), ms);
      }
      hit = place.group ? D.lines.filter(function(z){ return z.k === place.area && z.g === place.group; }) : []; view = "";
      if(hit.length){ p = []; hit.forEach(function(z){ p = p.concat(ptsOfLine(z, m)); }); p.push(spot(hit[0].v, 0, m)); return goTo(S.fit(p, {row:64, gap:hit[0].gap}), ms); }
      p = []; [-P0 * .9, -3, 0, 3, C0 * .85].forEach(function(u){ [-.46, .46].forEach(function(f){ p.push(spot(L.c + L.w * f, u, m)); }); });
      return goTo(S.fit(p, {max:5}), ms);
    }
    if(!view) view = place.next ? "today" : "all";
    goTo(S.views(view), ms || 1400);
  }
  function setView(v){ view = v; goTo(SHAPES[shape].views(v), 1400); if(on.view) on.view(v); }

  /* ---------- the gas ---------- */
  var NOISE = "precision highp float;uniform vec2 res;uniform vec3 cam,lay;uniform vec4 map;uniform float tm,goal;uniform vec2 ln[8];uniform vec3 cl[8];" +
    "float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}" +
    "float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}" +
    "float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}";
  /* map: river = pixels per u, pixels per lane, the same at rest; spiral = pixels per unit, stretch, today's ring */
  var FS = {
    river:NOISE + "uniform float C0,amp;void main(){vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)*lay.z;float u=cam.x+(px.x-lay.x)/map.x,v=cam.y+(px.y-lay.y)/map.y;" +
      "float far=smoothstep(C0*.62,C0,u),sp=1.-.72*far,wv=amp*sin(u*.42+.5)*(1.-smoothstep(C0*.7,C0,u)),r=(v-4.-wv)/sp+4.;" +
      "float z=max(0.,log2(map.y/map.w));vec2 lg=max(vec2(0),vec2(log2(map.x/map.z),z)),li=floor(lg),lf=smoothstep(0.,1.,fract(lg));" +
      "vec2 p=vec2(u*.55,v*1.05);float w=fbm(p*1.3+vec2(tm*.012,0));vec2 q=p*exp2(li)*vec2(1.,1.7)+w*1.6-vec2(tm*.02,0),a=p*vec2(1.,1.7)*exp2(li);" +
      "float c=mix(mix(fbm(q),fbm(q+vec2(a.x,0)),lf.x),mix(fbm(q+vec2(0,a.y)),fbm(q+a),lf.x),lf.y),d=fbm(q*2.3+c*2.);" +
      "float past=1.-smoothstep(-.25,.5,u),lit=mix(.32,1.,past);vec3 o=vec3(.026,.022,.042)+vec3(.02,.012,.035)*c;float rr=r+(w-.5)*.9;" +
      "for(int i=0;i<8;i++){float k=(rr-ln[i].x)/(.47*ln[i].y);o+=cl[i]*exp(-k*k)*lit*(.05+.85*pow(c,2.4)*(.35+1.1*d));}" +
      "o*=1.-.62*smoothstep(.46,.74,fbm(q*1.4+c+9.))*mix(.4,1.,past);float e=abs(u)*map.x;o+=vec3(1.,.93,.8)*(.3*exp(-e/9.)+.13*exp(-e/60.));" +
      "vec2 gd=vec2((u-C0)*map.x,(v-4.)*map.y);float gr=length(gd)/(1.+.12*z);o+=vec3(1.,.9,.68)*(.28+.5*goal)*(exp(-gr/42.)*.8+.28*exp(-gr/150.));" +
      "o+=(h(gl_FragCoord.xy)-.5)/170.;gl_FragColor=vec4(o,1.);}",
    spiral:NOISE + "void main(){vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)*lay.z,wd=(cam.xy+(px-lay.xy)/map.x),e=wd/vec2(map.y,1.);float N=map.z;" +
      "float r=max(length(e),1e-4),tw=.95*(.6-r),lane=mod(atan(e.y,e.x)+1.570796-tw,6.283185)/.785398;" +
      "float a=-tw*1.9-tm*.004,ca=cos(a),sa=sin(a);vec2 sc=vec2(map.y,1.)/min(map.y,1.),p=mat2(ca,sa,-sa,ca)*(e*mix(vec2(1),sc,.6))*3.1+20.;float w=fbm(p*1.2+vec2(tm*.012,0));" +
      "float z=max(0.,log2(cam.z)),zi=floor(z),zf=smoothstep(0.,1.,z-zi);vec2 q=p*1.5*exp2(zi);float c=mix(fbm(q+w*1.7),fbm(q*2.+w*1.7),zf),d=fbm(q*2.6+c*2.);" +
      "float past=smoothstep(N-.05,N+.05,r),lit=mix(.4,1.,past)*(1.-smoothstep(1.,1.5,r)*.85);vec3 o=vec3(.024,.021,.04)+vec3(.018,.012,.034)*c;float l=lane+(w-.5)*1.1;" +
      "for(int i=0;i<8;i++){float k=(mod(l-ln[i].x+4.,8.)-4.)/(.43*ln[i].y);o+=cl[i]*exp(-k*k)*lit*(.05+.95*pow(c,2.3)*(.35+1.15*d));}" +
      "o*=1.-.62*smoothstep(.45,.75,fbm(q*1.3+c+9.))*mix(.4,1.,past);float g=abs(r-N)*length(wd)/r*map.x;o+=vec3(1.,.93,.8)*(.34*exp(-g/6.)+.15*exp(-g/36.));" +
      "float gr=length(wd)*map.x/(1.+.25*z);o+=vec3(1.,.9,.68)*(.3+.5*goal)*(exp(-gr/26.)*.9+.36*exp(-gr/100.));o+=(h(gl_FragCoord.xy)-.5)/170.;gl_FragColor=vec4(o,1.);}"
  };
  function start(){ prog = {}; try{ gl = neb.getContext("webgl", {antialias:false, alpha:false}); }catch(e){ gl = null; } }
  function program(k){
    if(!gl || gl.isContextLost()) return null; if(k in prog) return prog[k];
    function sh(t, s){ var x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }
    var P = gl.createProgram(), b; gl.attachShader(P, sh(gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}")); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS[k])); gl.bindAttribLocation(P, 0, "a"); gl.linkProgram(P);
    if(!gl.getProgramParameter(P, gl.LINK_STATUS)) return (prog[k] = null);
    b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    var u = {p:P}; ["res", "cam", "lay", "map", "tm", "goal", "ln", "cl", "C0", "amp"].forEach(function(n){ u[n] = gl.getUniformLocation(P, n); }); return (prog[k] = u);
  }
  function gas(){
    var u = program(shape); neb.style.visibility = u ? "" : "hidden"; if(!u || !lanes.length) return;
    gl.useProgram(u.p); gl.viewport(0, 0, neb.width, neb.height); gl.uniform2f(u.res, neb.width, neb.height); gl.uniform3f(u.cam, cam.x, cam.y, cam.zy); gl.uniform3f(u.lay, cx, yc, W / neb.width);
    if(river()){ gl.uniform4f(u.map, bx * cam.zx, by * cam.zy, bx, by); gl.uniform1f(u.C0, C0); gl.uniform1f(u.amp, amp); } else gl.uniform4f(u.map, by * cam.zx, ar, cam.N, 0);
    gl.uniform1f(u.tm, skyStill.matches ? 0 : T / 1000); gl.uniform1f(u.goal, D.share / 100);
    gl.uniform2fv(u.ln, [].concat.apply([], lanes.map(function(l){ return [l.c, l.w]; }))); gl.uniform3fv(u.cl, [].concat.apply([], D.areas.map(function(a){ return rgb(a.c); })));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* ---------- the stars ---------- */
  var seed = 77; function rnd(){ seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x9e3779b9 | 0; return ((seed ^ seed >>> 13) >>> 0) / 4294967296; }
  function hash(s){ var h = 7, i; for(i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i) | 0; return ((h ^ h >>> 13) >>> 0) / 4294967296; }
  var back = Array.apply(null, Array(800)).map(function(){ return {x:rnd(), y:rnd(), d:.15 + rnd() * .5, r:.3 + Math.pow(rnd(), 5) * 1.1, a:.12 + rnd() * .5, p:rnd() * TAU}; });
  var glow = {};
  function halo(c){
    if(glow[c]) return glow[c]; var k = document.createElement("canvas"); k.width = k.height = 256; var x = k.getContext("2d"), r = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    [[0, ""], [.12, "b0"], [.32, "42"], [.62, "12"], [1, "00"]].forEach(function(s){ r.addColorStop(s[0], c + s[1]); }); x.fillStyle = r; x.fillRect(0, 0, 256, 256); return (glow[c] = k);
  }
  function dot(x, y, r){ g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  function hoop(x, y, r){ g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }
  function puff(c, x, y, r, a){ g.globalAlpha = clamp(a, 0, 1); g.drawImage(halo(c), x - r, y - r, 2 * r, 2 * r); }
  function spikes(x, y, r, a, c){ g.globalAlpha = clamp(a, 0, 1); g.fillStyle = c || "#fff"; for(var q = 0; q < 4; q++){ var t = q * TAU / 4, a1 = Math.cos(t), b1 = Math.sin(t), w = Math.max(.6, r * .035); g.beginPath(); g.moveTo(x - b1 * w, y + a1 * w); g.lineTo(x + a1 * r, y + b1 * r); g.lineTo(x + b1 * w, y - a1 * w); g.fill(); } }
  function font(s, w){ return (w || 700) + " " + s + "px Inter,system-ui,sans-serif"; }

  /* A name asks for a place; it is drawn only where nothing stronger already stands. */
  function ask(key, txt, x, y, o){ labels.push(Object.assign({key:key, txt:txt.length > 34 ? txt.slice(0, 33).trim() + "…" : txt, x:x, y:y, s:13, w:600, c:INK, a:1, pr:0, al:"left"}, o)); }
  function names(){
    labels.sort(function(a, b){ return b.pr - a.pr; }); boxes = T < sayEnd ? [[cx - 170, cur.t + 26, cx + 170, cur.t + 92]] : []; var seen = Object.create(null);
    labels.forEach(function(l){
      g.font = font(l.s, l.w); var w = g.measureText(l.txt).width, h = l.s * 1.15 + (l.sub ? 14 : 0), ok = null, tries = l.at || [[l.x, l.y]], i;
      if(l.sub){ g.font = font(12, 500); w = Math.max(w, g.measureText(l.sub).width); }
      for(i = 0; i < tries.length && !ok; i++){
        var x = l.al === "center" ? tries[i][0] - w / 2 : tries[i][0], y = tries[i][1]; if(l.keep) x = clamp(x, cur.l + 6, Math.max(cur.l + 6, cur.r - w - 6));
        var b = [x - 4, y - h / 2 - 1, x + w + 4, y + h / 2 + 1]; if(b[0] < cur.l || b[2] > cur.r || b[1] < cur.t || b[3] > cur.b) continue;
        if(!boxes.some(function(q){ return b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]; })) ok = {x:x, y:y, b:b};
      }
      if(!ok) return; ok.b.of = l.of; ok.b.key = l.key; ok.b.txt = l.txt; boxes.push(ok.b); seen[l.key] = 1;
      var f = Math.min(1, (fades.get(l.key) || 0) + (skyStill.matches ? 1 : .1)), y1 = l.sub ? ok.y - 7 : ok.y; fades.set(l.key, f); if(f < 1) dirty = Math.max(dirty, 1);
      g.globalAlpha = l.a * f; g.textAlign = "left"; g.textBaseline = "middle"; g.lineJoin = "round"; g.strokeStyle = "rgba(8,7,13,.85)"; g.lineWidth = 4;
      g.font = font(l.s, l.w); g.strokeText(l.txt, ok.x, y1); g.fillStyle = l.c; g.fillText(l.txt, ok.x, y1);
      if(l.sub){ g.font = font(12, 500); g.strokeText(l.sub, ok.x, y1 + l.s + 2); g.fillStyle = SOFT; g.fillText(l.sub, ok.x, y1 + l.s + 2); }
    });
    fades.forEach(function(v, k){ if(!seen[k]) fades.delete(k); }); labels = [];
  }

  /* ---------- time in words ---------- */
  function midnight(){ var m = new Date(now); m.setHours(0, 0, 0, 0); return m; }
  function days(t){ var a = new Date(t); a.setHours(0, 0, 0, 0); return Math.round((a - midnight()) / DAY); }
  function dayAt(d, h){ var m = midnight(); m.setDate(m.getDate() + d); m.setHours(h || 0); return +m; }
  function fmt(t, o){ return new Date(t).toLocaleDateString("en-GB", o); }
  function two(n){ return ("0" + n).slice(-2); }
  function when(s){
    if(s.nodate && !s.done) return "No day set"; if(s.press && s.act.indexOf("data-d=") === 0) return "Waits for you";
    var t = s.done || s.t, d = days(t), h = new Date(t), w = !d ? (s.est || h.getHours() === 12 && !h.getMinutes() ? "Today" : "Today " + two(h.getHours()) + ":" + two(h.getMinutes())) : d === 1 ? "Tomorrow" : d === -1 ? "Yesterday" : d > 1 && d < 7 ? fmt(t, {weekday:"long"}) : fmt(t, Math.abs(d) > 150 ? {day:"numeric", month:"short", year:"numeric"} : {day:"numeric", month:"short"});
    return s.est ? "About " + w.replace(/^(Today|Tomorrow|Yesterday)/, function(m){ return m.toLowerCase(); }) : s.late ? "Late since " + w.replace(/^Y/, "y") : w;
  }
  /* Marks of time: hours, days, weeks, months or years, as far as there is room. */
  function axis(pu){
    var out = [], a0, far = Math.hypot(cam.x, cam.y) * by * cam.zx;
    if(!river()){ a0 = -PI / 2; if(far > 60) a0 = Math.atan2(cam.y, cam.x / ar) + Math.min(1.2, (cur.r - cur.l) * .3 / far) * (cam.x < 0 ? 1 : -1); }
    function put(t, txt, pr, strong){
      var u = uOf(t), x, y, r = 0; if(u > (river() ? C0 : cam.C) || u < -P0 - .3) return;
      if(river()){ x = X(u); y = cur.t + 11; if(x < cur.l - 40 || x > cur.r + 40) return; }
      else { r = rad(u, cam); x = X(ar * r * Math.cos(a0)); y = Y(r * Math.sin(a0)); if(x < cur.l - 40 || x > cur.r + 40 || y < cur.t - 20 || y > cur.b + 20){ out.push([r, x, strong, pr]); return; } }
      out.push([r, x, strong, pr]); ask("ax" + txt + days(t), txt, x, y, {al:"center", s:strong ? 14 : 12, w:strong ? 700 : 500, c:strong ? "#fff" : SOFT, pr:river() ? 1000 + pr : (strong ? 1100 : 840) + pr / 10});
    }
    put(now, "Today", 99, 1); var n = new Date(now), q, t, d, y0 = n.getFullYear();
    if(pu < 52) [[-1095, "3 years ago", 6], [1095, "3 years", 2], [-365, "1 year ago", 9], [365, "1 year", 9], [-90, "3 months ago", 5], [90, "3 months", 4], [-30, "1 month ago", 6], [30, "1 month", 8], [-7, "1 week ago", 8], [7, "1 week", 7], [-1, "1 day ago", 1], [1, "1 day", 1]].forEach(function(k){ if(k[2] > 1 || pu > 28) put(now + k[0] * DAY, k[1], k[2]); });
    else {
      for(q = y0 - 5; q < y0 + 6; q++){ t = +new Date(q, 0, 1); if(Math.abs(days(t)) > 40) put(t, "" + q, 50 - Math.abs(q - y0 - .4)); }
      for(q = -30; q <= 30; q++){ t = +new Date(y0, n.getMonth() + q, 1); d = Math.abs(days(t)); if((new Date(t).getMonth() || d < 41) && d > 6) put(t, fmt(t, {month:"short"}), 40 - Math.abs(q) * .1); }
      for(q = -20; q <= 20; q++) if(q) put(dayAt(q), q === 1 ? "Tomorrow" : q === -1 ? "Yesterday" : Math.abs(q) < 7 ? fmt(dayAt(q), {weekday:"short"}) : fmt(dayAt(q), {day:"numeric", month:"short"}), 30 - Math.abs(q) * .1 + (Math.abs(q) === 7 ? 2 : 0));
      if(pu > 150) for(q = 1; q < 24; q++) put(dayAt(0, q), two(q) + ":00", 10 + (q % 6 ? 0 : 4) + (q % 3 ? 0 : 2));
    }
    return out.sort(function(a, b){ return b[3] - a[3]; });
  }

  /* ---------- one picture ---------- */
  function uAt(s){
    var u = s.done ? Math.min(-.02, uOf(s.done)) : s.press && (s.t < now || s.act.indexOf("data-d=") === 0) ? .03 + s.i % 4 * .03 : s.t < now ? .05 : uOf(s.t);
    if(s.mv){ var e = smooth(0, 1, (T - s.mv.t) / 900); if(e >= 1) s.mv = 0; else u = mix(s.mv.u, u, e); } return u;
  }
  function own(l){ return !place.item || place.item === l.id && place.area === l.k; }
  function picked(s){ return place.step === s.id && (place.item ? own(s.l) : place.next && s.l.id === "todos"); }
  function draw(){
    g.setTransform(R, 0, 0, R, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.setLineDash([]);
    var lit = !!prog[shape]; if(lit) g.clearRect(0, 0, W, H); else { g.fillStyle = NIGHT; g.fillRect(0, 0, W, H); } if(!lanes.length) return;
    var still = skyStill.matches, z = Math.sqrt(cam.zx * cam.zy), small = cur.r - cur.l < 700, big = Math.pow(z, river() ? .3 : .4) * (small ? .86 : 1.05), base = by * Math.sqrt(ar), pu = river() ? bx * cam.zx : z * base * (cam.N - IN) / cam.C, p, k;
    var mo = morph ? smooth(0, 1, (T - morph) / 1300) : 1; if(mo >= 1) morph = 0; else dirty = 2;
    function lanePx(w, r, u){ return river() ? w * by * cam.zy * spread(u || 0) : base * r * SEC * z * w; }
    g.fillStyle = "#fff"; back.forEach(function(b){
      var m = (.04 + b.d * .12) * Math.sqrt(z), kx = bx * m, ky = by * m, x = (((b.x * W - cam.x * kx) % W) + W) % W, y = (((b.y * H - cam.y * ky) % H) + H) % H; g.globalAlpha = b.a * (still ? .8 : .7 + .3 * Math.sin(T / 900 + b.p)); if(b.r > .6) dot(x, y, b.r); else g.fillRect(x, y, b.r * 2, b.r * 2); });
    g.globalCompositeOperation = "lighter";
    if(!lit) lanes.forEach(function(L, k){ [-P0 * .8, -P0 * .5, -P0 * .2].forEach(function(u){ var p = spot(L.c, u), r = Math.max(30, lanePx(L.w, p[2]) * 1.5); puff(D.areas[k].c, X(p[0]), Y(p[1]), r, .22); }); });
    /* fine dust: the habits kept, day by day */
    D.dust.forEach(function(d){ var p = spot(d.v, uOf(d.t)), x = X(p[0]), y = Y(p[1]); if(x < -5 || x > W + 5 || y < 0 || y > H) return; g.globalAlpha = .75 * mo; g.fillStyle = d.c; dot(x, y, 1.1 * Math.min(2.2, big)); });
    D.lines.forEach(function(l){ l.s.forEach(function(s){
      s.u = uAt(s); var p = spot(l.v + s.w, s.u); s.x = X(p[0]); s.y = Y(p[1]); s.r = p[2]; s.see = river() ? 1 : smooth(.05, .1, s.r) * (1 - smooth(1.12, 1.4, s.r));
      if(mo < 1 && s.from){ s.x = mix(s.from[0], s.x, mo); s.y = mix(s.from[1], s.y, mo); } }); });
    /* the marks of time and today itself */
    g.globalCompositeOperation = "source-over"; g.lineWidth = 1; var seen = [], ticks = axis(pu);
    ticks.forEach(function(k){
      if(k[2]) return; var v = river() ? k[1] : k[0], gap = river() ? 34 : 19 / (Math.min(1, ar) * by * z); if(!river() && v < .07 || seen.some(function(q){ return Math.abs(q - v) < gap; })) return; seen.push(v); g.globalAlpha = .1 * mo; g.strokeStyle = "#fff";
      if(river()){ g.beginPath(); g.moveTo(v, cur.t + 24); g.lineTo(v, H); g.stroke(); } else ring(v); });
    function ring(r){ g.beginPath(); g.ellipse(X(0), Y(0), ar * r * by * z, r * by * z, 0, 0, TAU); g.stroke(); }
    g.globalAlpha = .92 * mo; g.strokeStyle = "#fff8e6"; g.lineWidth = 1.8; if(river()){ var tx = X(0), gr = g.createLinearGradient(0, cur.t + 22, 0, H); gr.addColorStop(0, "#fff8e6"); gr.addColorStop(.8, "#fff8e6aa"); gr.addColorStop(1, "#fff8e600"); g.fillStyle = gr; g.fillRect(tx - .8, cur.t + 22, 1.6, H); } else ring(cam.N);
    /* the lines between the steps of a project; the last star of an open one looks on to the goal */
    function run(u1, v1, u2, v2, e){ var p1 = spot(v1, u1), p2 = spot(v2, u2), n = Math.ceil(clamp(Math.hypot(X(p1[0]) - X(p2[0]), Y(p1[1]) - Y(p2[1])) / 14, 1, 48)), q, p; g.beginPath(); for(q = 0; q <= n; q++){ p = spot(mix(v1, v2, q / n * e), mix(u1, u2, q / n * e)); g.lineTo(X(p[0]), Y(p[1])); } g.stroke(); }
    D.lines.forEach(function(l){
      var hot = place.item && own(l), dim = (own(l) ? 1 : .3) * (mo < 1 ? mo : 1), a, b, k, lit2, e; l.s.sort(function(p, q){ return p.u - q.u; }); g.strokeStyle = l.c;
      for(k = 1; k < l.s.length; k++){
        a = l.s[k - 1]; b = l.s[k]; lit2 = a.done && b.done; e = 1; if(Math.max(a.x, b.x) < -30 || Math.min(a.x, b.x) > W + 30) continue; if(l.join){ e = clamp((T - l.join - k * 220) / 400, 0, 1); if(k === l.s.length - 1 && e >= 1) l.join = 0; }
        g.globalAlpha = (lit2 ? l.full ? .85 : .55 : l.thin < 8 ? .14 : .28) * (hot ? 1.5 : 1) * dim * Math.min(a.see, b.see); if(g.globalAlpha < .02) continue; g.lineWidth = (lit2 ? l.full ? 1.7 : 1.3 : 1) * (hot ? 1.5 : 1) * (l.thin < 9 ? .75 : 1); g.setLineDash(lit2 ? [] : [2, 5]); run(a.u, l.v + a.w, b.u, l.v + b.w, e);
      }
      if(!l.full && l.s.length && (hot || !river())){ a = l.s[l.s.length - 1]; g.globalAlpha = .18 * dim; g.lineWidth = 1; g.setLineDash([1, 6]); run(a.u, l.v + a.w, Math.max(a.u, river() ? C0 : cam.C), river() ? 4 : l.v, 1); }
      /* the likely finish */
      if(hot && l.end && l.s.length > 1){ var ue = clamp(uOf(l.end), .02, C0), pe = spot(l.v + l.gap * .3, ue), ex = X(pe[0]), ey = Y(pe[1]); g.globalAlpha = .8 * mo; g.strokeStyle = "#fff"; g.lineWidth = 1.3; g.setLineDash([7, 6]); g.lineDashOffset = still ? 0 : -T / 60; run(0, l.v, ue, l.v + l.gap * .3, 1); g.setLineDash([]); g.lineDashOffset = 0; hoop(ex, ey, 8);
        ask("end", l.endEst ? "Finish, a guess" : "Likely finish", ex, ey, {sub:when({t:l.end, est:l.endEst, act:""}), pr:940, at:[[ex + 14, ey], [ex - 104, ey], [ex - 40, ey + 28], [ex - 40, ey - 28]]}); }
    });
    g.setLineDash([]);
    /* the stars themselves */
    var first = D.first;
    D.lines.forEach(function(l){
      var row = 0, vis = null, dim0 = own(l) ? 1 : .35;
      l.s.forEach(function(s){
        var x = s.x, y = s.y, d = dim0 * s.see, r, t; if(d <= 0 || x < -60 || x > W + 60 || y < -60 || y > H + 60) return;
        row = lanePx(l.gap, s.r, s.u); l.thin = row; var k = big * (own(l) && place.item ? 1 : clamp(row / 11, .5, 1)), last = s.last && l.full, sel = picked(s);
        if(x > cur.l + 8 && x < cur.r - 8 && y > cur.t && y < cur.b && (s.done || !vis)) vis = s;
        if(s.done){
          t = still ? 1 : .88 + .12 * Math.sin(T / 700 + s.ph * 3); r = (last ? 3 : 2.1) * k; g.globalCompositeOperation = "lighter"; puff(l.c, x, y, r * 7.5 * t, .8 * d); if(last || z > 4 && row > 30) spikes(x, y, r * (last ? 7 : 4.5) * t, .55 * d);
          g.globalCompositeOperation = "source-over"; g.globalAlpha = d; g.fillStyle = "#fffdf6"; dot(x, y, r);
        } else if(s.press){
          t = still ? .4 : (T / 1700 + s.ph / TAU) % 1; r = 3.3 * Math.max(k, .8); g.globalCompositeOperation = "lighter"; puff(l.c, x, y, r * 5, .6 * d); g.globalCompositeOperation = "source-over"; g.globalAlpha = (1 - t) * .9 * d; g.strokeStyle = "#fff"; g.lineWidth = 1.5; hoop(x, y, r + t * 12);
          g.globalAlpha = d; g.fillStyle = "#0b0911"; dot(x, y, r); g.strokeStyle = "#fff"; g.lineWidth = 2; hoop(x, y, r); g.fillStyle = l.c; dot(x, y, r * .45);
        } else { r = 2.4 * k; g.globalAlpha = .92 * d; if(r < 1.7){ g.globalAlpha = .6 * d; g.fillStyle = l.c; dot(x, y, r * .8); } else { g.fillStyle = "#0b0911"; dot(x, y, r); g.strokeStyle = l.c; g.lineWidth = 1.4; hoop(x, y, r); } }
        if(sel){ g.globalAlpha = 1; g.strokeStyle = "#fff"; g.lineWidth = 2; hoop(x, y, 10 + 1.5 * big); }
        var mine = place.item && own(l), roomy = pu > 60 && row > 40, soon = l.next === s && !l.quiet && pu > 44 && row > 26, alone = !place.item && !l.solo, call = s.press && (view === "today" || place.area === l.k || !small || s === first);
        if(sel || mine && row > 24 || call && dim0 === 1 || alone && (roomy || soon)){
          var q = 8 + 4 * k + (sel ? 7 : 0), at = [], sides = !river() && x < X(0) ? [-1, 1] : [1, -1]; g.font = font(s.press ? 14 : 13, s.press ? 700 : 500); var w = g.measureText(s.n.length > 34 ? s.n.slice(0, 34) : s.n).width;
          sides.forEach(function(e){ at.push([e > 0 ? x + q : x - q - w, y]); }); sides.forEach(function(e){ at.push([e > 0 ? x + q : x - q - w, y - 14], [e > 0 ? x + q : x - q - w, y + 15]); }); at.push([x - w / 2, y + q + 11], [x - w / 2, y - q - 11]);
          ask("s" + l.k + l.id + s.id, s.n, x, y, {of:s, s:s.press ? 14 : 13, w:s.press ? 700 : 500, a:d, c:s.press ? "#fff" : "#e4dfd8", at:at, sub:sel || mine && row > 60 || roomy && row > 70 || s.press && view === "today" && !small ? when(s) : 0, pr:sel ? 980 : s.press ? 600 + (s === first ? 200 : 0) + (mine ? 40 : 0) - s.i * .01 : mine ? 420 - Math.abs(s.u) : 200 + (s.done ? 0 : 20) - Math.abs(s.u)});
        }
      });
      if(!vis || (l.id === "todos" || l.solo && l.s.some(function(s){ return s.press && !s.done; })) && !(place.item && own(l))) return; var isSel = place.item && own(l), inGroup = place.area === l.k && (!place.group || place.group === l.g);
      if(isSel && small || isSel || row > 15 || row > 9 && !small && !l.quiet || inGroup && row > 12) ask("p" + l.k + l.id, l.n, vis.x, 0, {of:l, c:l.c, a:dim0 < 1 ? .65 : 1, s:row > 200 ? 16 : 13, w:700, al:"center", keep:1, pr:isSel ? 950 : inGroup ? 430 : 380 - (l.quiet ? 60 : 0), at:[[vis.x, vis.y - 17], [vis.x, vis.y + 17], [vis.x - 34, vis.y - 27], [vis.x + 34, vis.y + 27]]});
    });
    /* the kinds inside the area he is in */
    if(place.area && !place.item) D.groups.forEach(function(q){ if(q.k !== place.area || q.n < 2) return; var at = [-P0 * .86, -P0 * .7, -P0 * .55, -2, C0 * .5].map(function(u){ var p = spot(q.v, u); return [X(p[0]), Y(p[1])]; }); ask("k" + q.g, q.g + " · " + q.n, 0, 0, {of:{group:q.g, k:q.k}, c:"#fff", s:13, w:700, al:"center", keep:1, pr:900, at:at}); });
    /* the areas */
    D.areas.forEach(function(a, k){
      var L = lanes[k], at = [], u, p, x, y; if(lanePx(L.w, cam.N) > (cur.b - cur.t) * .9 && place.area === a.k) return;
      if(river()){ y = Y(spot(L.c, iX(cur.l + (small ? 26 : 60)))[1]); var tall = lanePx(L.w); at = [[cur.l + 10, y - Math.min(tall * .3, 60)], [cur.l + 10, y], [cur.l + 10, y + Math.min(tall * .3, 60)]]; }
      else for(var r = 1.04; r > cam.N * .5; r -= .04){ u = -PI / 2 + L.c * SEC + TW * (.6 - r); x = X(ar * r * Math.cos(u)); y = Y(r * Math.sin(u)); if(x > cur.l - 20 && x < cur.r + 20) at.push([x, y]); }
      ask("a" + k, a.n, 0, 0, {of:a, c:a.c, a:!place.area || place.area === a.k ? 1 : .55, s:small ? 14 : 17, w:800, al:river() ? "left" : "center", keep:!river(), pr:970, sub:a.sub && !small ? a.sub : 0, at:at}); });
    /* the goal */
    p = river() ? [C0, 4] : [0, 0]; var gx = X(p[0]), gy = Y(p[1]), gs = (4.5 + 2.2 * Math.pow(z, .4)) * (small ? .85 : 1.1), sh = D.share / 100;
    if(gx > -200 && gx < W + 200 && gy > -200 && gy < H + 200){ g.globalCompositeOperation = "lighter"; puff("#ffe9b8", gx, gy, gs * 7, .9); spikes(gx, gy, gs * (5 + 3 * sh) * (still ? 1 : .95 + .05 * Math.sin(T / 800)), .85, "#fff3d6"); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.fillStyle = "#fff"; dot(gx, gy, gs); ask("goal", "My goal", gx, gy, {of:"goal", s:14, w:800, al:"center", keep:1, c:"#fff3d6", pr:1090, at:[[gx, gy + gs + 15], [gx, gy - gs - 15]]}); }
    /* a star that was just lit: a burst, and its light runs to the goal */
    for(k = fx.length; k--;){
      var f = fx[k], t = (T - f.t) / f.ms; if(t >= 1){ fx.splice(k, 1); continue; } if(t < 0) continue; var s = f.s, x, y; if(f.v != null){ var fp = spot(f.v, 0); x = X(fp[0]); y = Y(fp[1]); } else { x = s.x; y = s.y; } var e = 1 - Math.pow(1 - t, 3), q, an, len, b, pp;
      g.globalCompositeOperation = "lighter"; puff(f.c, x, y, 40 + f.r * 1.5 * e, 1 - t); spikes(x, y, f.r * 1.3 * Math.sin(t * PI), 1 - t); g.globalAlpha = 1 - t; g.strokeStyle = f.c; g.lineWidth = 3 * (1 - t); hoop(x, y, f.r * e); g.fillStyle = "#fff";
      for(q = 0; q < 22; q++){ an = q * 2.4; len = f.r * (.5 + .7 * ((q * 37 % 11) / 11)) * e; g.globalAlpha = (1 - t) * .9; dot(x + Math.cos(an) * len, y + Math.sin(an) * len + 30 * t * t, 1.6 * (1 - t) + .3); }
      if(f.r >= 70 && s) for(q = 0; q < 14; q++){ b = clamp(t * 1.25 - q * .018, 0, 1); pp = spot(mix(s.l.v, river() ? 4 : s.l.v, b), mix(0, river() ? C0 : cam.C, b * b)); g.globalAlpha = (1 - q / 14) * (1 - Math.max(0, t - .8) * 5) * .9; g.fillStyle = "#fff3d6"; dot(X(pp[0]), Y(pp[1]), 3.4 * (1 - q / 14)); }
    }
    g.globalCompositeOperation = "source-over"; names();
  }

  /* ---------- frames: it rests when nobody looks at it ---------- */
  function step(dt){
    var ks = ["l", "t", "r", "b"], off; if(reg && ks.some(function(k){ return cur[k] !== reg[k]; })){ off = 1 - Math.exp(-dt / 90); ks.forEach(function(k){ cur[k] = Math.abs(reg[k] - cur[k]) < .6 ? reg[k] : mix(cur[k], reg[k], off); }); frame(); }
    if(fly){
      var t = clamp((performance.now() - fly.t) / fly.ms, 0, 1), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, a = fly.a, b = fly.b;
      cam.zx = Math.exp(mix(Math.log(a.zx), Math.log(b.zx), e)); cam.zy = Math.exp(mix(Math.log(a.zy), Math.log(b.zy), e)); ["N", "S", "C"].forEach(function(k){ cam[k] = mix(a[k], b[k], e); });
      var f = function(p, q, za, zb, z){ return Math.abs(za - zb) < 1e-3 ? mix(p, q, e) : mix(p, q, (1 / za - 1 / z) / (1 / za - 1 / zb)); }; cam.x = f(a.x, b.x, a.zx, b.zx, cam.zx); cam.y = f(a.y, b.y, a.zy, b.zy, cam.zy);
      if(t >= 1){ cam = b; fly = null; } dirty = 2;
    } else if(!ptr.size && Math.abs(vel.x) + Math.abs(vel.y) > .1){ cam.x -= vel.x / (bx * cam.zx); cam.y -= vel.y / (by * cam.zy); vel.x *= .93; vel.y *= .93; SHAPES[shape].hold(cam); dirty = 2; }
  }
  function loop(t){
    raf = 0; if(!st || !st.isConnected) return; if(document.hidden) return;
    var idle = t - touched > 20000, busy = fly || ptr.size || fx.length || dirty || morph || Math.abs(vel.x) + Math.abs(vel.y) > .1 || reg && (cur.t !== reg.t || cur.b !== reg.b || cur.r !== reg.r); if(idle && !busy) return; raf = requestAnimationFrame(loop);
    if($("sheet").classList.contains("on") && !busy || !busy && t - lastF < (skyStill.matches ? 1000 : 40)) return;
    var dt = t - lastF; if(busy && dt < 400){ slow = dt > 36 ? slow + 1 : Math.max(0, slow - 1); if(slow > 14 && q0 > .1){ q0 *= .7; slow = 0; } }      // a slow device gets softer gas, never softer stars
    lastF = t; T = t; now = Date.now(); measureSoft(); step(Math.min(dt, 100)); bend(); if(fly || ptr.size || dirty || t - gasAt > 120){ gas(); gasAt = t; } if(dirty) dirty--; draw();
  }
  function measureSoft(){ if(st.clientWidth !== W || st.clientHeight !== H || neb.q !== q0) measure(); }
  function wake(){ touched = performance.now(); dirty = Math.max(dirty, 2); if(!raf && st) raf = requestAnimationFrame(loop); }

  /* ---------- sound and words ---------- */
  function chime(n){
    if(!sound || !(navigator.userActivation && navigator.userActivation.hasBeenActive)) return;
    try{ ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); n.forEach(function(f, i){ var t = ac.currentTime + i * .09, o = ac.createOscillator(), v = ac.createGain(); o.frequency.value = f; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(.12, t + .02); v.gain.exponentialRampToValueAtTime(.0004, t + 1.5); o.connect(v); v.connect(ac.destination); o.start(t); o.stop(t + 1.6); }); clearTimeout(hush); hush = setTimeout(function(){ ac.suspend(); }, 2000 + n.length * 90); }catch(e){}      // no sound is running between two chimes
  }
  function say(b, s, ms){ var e = $("sSay"); if(!e) return; e.innerHTML = "<b></b><span></span>"; e.firstChild.textContent = b; e.lastChild.textContent = s; e.className = "s-say on"; clearTimeout(sayT); sayEnd = performance.now() + ms; sayT = setTimeout(function(){ e.className = "s-say"; wake(); }, ms); }

  /* ---------- new data ---------- */
  function set(m){
    var old = byKey, had = D.lines.length, i, lit = [], done = [], ts = []; now = Date.now(); byKey = Object.create(null); D = m; D.groups = []; D.first = null;
    m.lines.forEach(function(l){ l.s.forEach(function(s){ ts.push(s.done || s.t); }); if(l.end) ts.push(l.end); });
    var re = trReach(ts, now); P0 = Math.ceil(warp(re.back) * 2) / 2; C0 = Math.ceil(warp(re.ahead) * 2) / 2 + .4;
    lanes = trLanes(m.areas.map(function(a){ return m.lines.filter(function(l){ return l.k === a.k; }).length; }));
    m.areas.forEach(function(a, k){
      var L = lanes[k], ls = m.lines.filter(function(l){ return l.k === a.k; }), n = ls.length, gs = Object.create(null);
      ls.forEach(function(l, j){
        l.gap = L.w * .8 / Math.max(1, n); l.v = L.c + (n < 2 ? 0 : (j - (n - 1) / 2) * l.gap); l.full = l.s.length > 1 && l.s.every(function(s){ return s.done; }); l.thin = 20; l.next = null; l.solo = l.s.every(function(s){ return s.n === l.n; });
        (gs[l.g] = gs[l.g] || []).push(l); var was = 0, lastT = 0, last = null;
        l.s.forEach(function(s, q){
          s.l = l; s.i = q; s.ph = (hash(l.id + s.id) * TAU); s.w = (hash(s.id + l.id) - .5) * l.gap * (n < 3 ? .5 : .62); var key = l.k + "|" + l.id + "|" + s.id, o = old[key]; byKey[key] = s; if((s.done || s.t) >= lastT){ lastT = s.done || s.t; last = s; }
          if(!s.done && (!l.next || s.t < l.next.t)) l.next = s;
          if(!s.done && s.press && (!D.first || s.t < D.first.t)) D.first = s;
          if(o){ s.from = [o.x, o.y]; s.x = o.x; s.y = o.y; s.u = o.u; if(o.mv) s.mv = o.mv; if(!!o.done !== !!s.done || !!o.sent !== !!s.sent){ s.mv = {u:o.u == null ? 0 : o.u, t:T}; if(s.done && !o.done && !s.past || s.sent && !o.sent){ lit.push(s); was = 1; } } }
        });
        if(last) last.last = true; if(was && l.full) done.push(l);
      });
      Object.keys(gs).forEach(function(q){ if(q) D.groups.push({g:q, k:a.k, n:gs[q].length, v:mean3(gs[q])}); });
    });
    var by1 = Object.create(null); m.areas.forEach(function(a, k){ by1[a.k] = k; }); m.dust.forEach(function(d){ var L = lanes[by1[d.k]]; d.v = L.c + (hash(d.id) + hash("b" + d.id) - 1) * .42 * L.w; d.c = m.areas[by1[d.k]].c; });
    if(had && lit.length && lit.length < 6) lit.forEach(function(s, k){ light(s, k, done.indexOf(s.l) >= 0); });
    wake(); return !had;
  }
  function mean3(l){ return l.reduce(function(a, b){ return a + b.v; }, 0) / l.length; }
  function light(s, k, end){
    var N = [523.3, 587.3, 659.3, 784, 880, 1046.5], n = s.l.s.filter(function(z){ return z.done; }).length, now2 = performance.now(); fx.push({s:s, c:s.l.c, t:now2 + k * 200, ms:1500, r:end ? 130 : 80});
    if(end){ if(!s.l.quiet) chime(N.concat(1318.5)); s.l.join = now2 + 900; s.l.s.forEach(function(q, i){ fx.push({s:q, c:s.l.c, t:now2 + 900 + i * Math.min(220, 3000 / s.l.s.length), ms:900, r:36}); }); say(s.l.n, "Finished. It stays in your sky.", 5200); }
    else { if(!s.l.quiet) chime([N[n % 5], N[n % 5 + 1]]); say(s.n, s.sent && !s.done ? "Sent. The PC checks it and records it." : D.left ? D.left + " left today" : "Today is clear", 3000); }
    wake();
  }
  function cheer(k){ var i = D.areas.map(function(a){ return a.k; }).indexOf(k); if(i < 0 || skyStill.matches) return; fx.push({v:lanes[i].c, c:D.areas[i].c, t:performance.now(), ms:1600, r:140}); wake(); }

  /* ---------- hands ---------- */
  var ptr = new Map(), down = null, pin = null;
  function free(){ if(cam.zx < 1.03 && cam.zy < 1.03 || !view) return; view = ""; if(on.view) on.view(""); }
  function zoomAt(x, y, k, ky){ fly = null; var u = iX(x), v = iY(y); cam.zx *= k; cam.zy *= river() ? (ky || k) : k; SHAPES[shape].hold(cam); cam.x = u - (x - cx) / (bx * cam.zx); cam.y = v - (y - yc) / (by * cam.zy); SHAPES[shape].hold(cam); free(); wake(); }
  function pan(dx, dy){ fly = null; cam.x -= dx / (bx * cam.zx); cam.y -= dy / (by * cam.zy); SHAPES[shape].hold(cam); wake(); }
  function hands(){
    sky.addEventListener("pointerdown", function(e){ if(e.button) return; try{ sky.setPointerCapture(e.pointerId); }catch(x){} ptr.set(e.pointerId, {x:e.clientX, y:e.clientY}); fly = null; vel.x = vel.y = 0; if(ptr.size === 1) down = {x:e.clientX, y:e.clientY, moved:false}; else { if(down) down.moved = true; pin = null; } wake(); });
    sky.addEventListener("pointermove", function(e){
      var p = ptr.get(e.pointerId); if(!p){ if(e.pointerType === "mouse"){ sky.style.cursor = hit(e.clientX, e.clientY) ? "pointer" : ""; wakeSoft(); } return; } var dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if(ptr.size === 1){ if(!down.moved && Math.hypot(p.x - down.x, p.y - down.y) < 7) return; if(!down.moved){ down.moved = true; dx = p.x - down.x; dy = p.y - down.y; } pan(dx, dy); vel.x = mix(vel.x, dx, .5); vel.y = mix(vel.y, dy, .5); }
      else { var a = Array.from(ptr.values()), d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), mx = (a[0].x + a[1].x) / 2, my = (a[0].y + a[1].y) / 2; if(pin){ pan(mx - pin.x, my - pin.y); zoomAt(mx, my, d / Math.max(1, pin.d)); } pin = {d:d, x:mx, y:my}; } });
    function up(e){ if(!ptr.delete(e.pointerId)) return; pin = null; if(skyStill.matches) vel.x = vel.y = 0; if(e.type === "pointerup" && !ptr.size && down && !down.moved) tap(e.clientX, e.clientY, e.timeStamp); if(ptr.size) down = {x:0, y:0, moved:true}; }
    sky.addEventListener("pointerup", up); sky.addEventListener("pointercancel", up);
    sky.addEventListener("wheel", function(e){ e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(-clamp(e.deltaY * (e.deltaMode ? 20 : 1), -120, 120) * (e.ctrlKey ? .01 : .0028))); }, {passive:false});
  }
  function wakeSoft(){ touched = performance.now(); if(!raf) raf = requestAnimationFrame(loop); }
  /* What lies under a finger: a name first, then the goal, then the nearest star. */
  function hit(x, y){
    var b = boxes.filter(function(q){ return q.of && x > q[0] - 4 && x < q[2] + 4 && y > q[1] - 8 && y < q[3] + 8; })[0], p = river() ? [C0, 4] : [0, 0], near = []; if(b) return b.of; if(Math.hypot(x - X(p[0]), y - Y(p[1])) < 26) return "goal";
    D.lines.forEach(function(l){ l.s.forEach(function(s){ var d = Math.hypot(s.x - x, s.y - y); if(d < 24 && s.see > .3) near.push([d, s]); }); }); near.sort(function(a, c){ return a[0] - c[0]; }); if(!near.length) return null;
    /* in a crowd the finger means the project he is in, then the area under it, not one star of many */
    if(near.length < 4 || place.item || near[0][0] < 5 && near[0][1].l.thin > 14) { var m = near.filter(function(q){ return own(q[1].l); }); return (place.item && m.length ? m : near)[0][1]; }
    return near[0][1].l.thin > 12 ? near[0][1].l : D.areas.filter(function(a){ return a.k === near[0][1].l.k; })[0];
  }
  function tap(x, y, at){ if(on.pick) on.pick(hit(x, y), at); }

  return {
    mount:function(stage, o){
      if(gl){ var ex = gl.getExtension("WEBGL_lose_context"); if(ex) ex.loseContext(); } on = o || {}; st = stage; sky = stage.querySelector("#sSky"); neb = stage.querySelector("#sGas"); g = sky.getContext("2d"); W = H = 0; reg = null; q0 = .42; fades = new Map(); fx = []; ptr = new Map(); down = pin = null; start(); hands();
      neb.addEventListener("webglcontextlost", function(e){ if(e.target !== neb) return; e.preventDefault(); prog = {}; wake(); }); neb.addEventListener("webglcontextrestored", function(){ prog = {}; wake(); }); cam = SHAPES[shape].views("all"); view = "all"; place = {}; measure();
    },
    set:set, region:region, wake:wake, cheer:cheer, zoom:function(k){ zoomAt(cx, yc, k); }, pan:pan,
    look:function(p, ms){ var was = JSON.stringify([place.area, place.group, place.item, place.next]), nw = JSON.stringify([p.area, p.group, p.item, p.next]); place = p; if(was !== nw || ms === 0) { if(!p.area) view = p.next ? "today" : view || "all"; aim(ms === 0 ? 1 : 0); if(on.view) on.view(view); } wake(); },
    view:function(v){ if(v) setView(v); return view; },
    shape:function(k){
      if(!k || k === shape || !Object.prototype.hasOwnProperty.call(SHAPES, k)) return shape; D.lines.forEach(function(l){ l.s.forEach(function(s){ s.from = [s.x, s.y]; }); }); shape = k; fly = null; frame(); cam = SHAPES[k].views(view || "all"); var v = view; aim(1); if(fly){ cam = fly.b; fly = null; } view = v;
      if(!skyStill.matches && W) morph = performance.now(); wake(); return shape; },
    sound:function(v){ if(v != null) sound = v; return sound; },
    ok:function(){ return !!prog[shape]; }, when:when, hit:hit,
    /* for the tests: where things stand now */
    peek:function(){ return {shape:shape, view:view, cam:cam, flying:!!fly, morphing:!!morph, resting:!raf, region:cur, boxes:boxes, fx:fx.length, lines:D.lines, areas:D.areas, at:function(l, s){ var z = D.lines.filter(function(q){ return q.id === l; })[0]; z = z && z.s.filter(function(q){ return q.id === s; })[0]; return z ? [z.x, z.y] : null; }}; }
  };
})();
document.addEventListener("visibilitychange", function(){ if(!document.hidden) SKY.wake(); });
