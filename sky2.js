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
  var WD = .5, WK = 1;                                  // how strongly time is stretched near today: strongly for a life, gently inside one project
  var P0 = 7, C0 = 7.4, amp = .2;                       // how far the picture reaches back and ahead, in u; the goal stands at C0
  function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }
  function mix(a, b, t){ return a + (b - a) * t; }
  function smooth(a, b, t){ t = clamp((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function rgb(c){ return [1, 3, 5].map(function(i){ return parseInt(c.slice(i, i + 2), 16) / 255; }); }
  function warp(d){ return WK * Math.asinh(d / WD); }
  function uOf(t){ return warp((t - now) / DAY); }

  var st = null, sky, neb, g, gl = null, prog = {}, W = 0, H = 0, R = 1, T = 0, now = Date.now(), raf = 0, touched = 0, lastF = 0, gasAt = 0, dirty = 2, slow = 0, q0 = 1, lean = 0, moving = false, pace = 16, glide = 0, glideAt = [0, 0], wheelAt = -1e9, plates = null;
  var shape = "river", view = "all", place = {}, D = {areas:[], lines:[], dust:[], left:0, share:0}, lanes = [], byKey = Object.create(null), fx = [], labels = [], boxes = [], fades = new Map(), morph = 0;
  var reg = null, cur = {l:0, t:0, r:1, b:1}, cx = 0, yc = 0, bx = 1, by = 1, ar = 1, fly = null, vel = {x:0, y:0}, on = {}, sayEnd = 0, sayT = 0, sound = true, ac = null, hush = 0;
  var cam = {x:0, y:0, zx:1, zy:1, N:.6, S:.42, C:9.9}, still0 = true, calm = false, tv = 0;      // calm: the sky is the background of another page; tv: how far today is lit, 0 to 1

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
      hold:function(c){ c.zx = clamp(c.zx, .42, 90); c.zy = clamp(c.zy, .42, 40); var hx = (C0 + P0 + 1.05) / 2 / c.zx, hy = 4.07 / c.zy, a = -P0 - .3 + hx, b = C0 + .75 - hx; c.x = a > b ? (a + b) / 2 : clamp(c.x, a, b); c.y = hy > 4 ? 4 : clamp(c.y, -.07 + hy, 8.07 - hy); return c; }
    },
    spiral:{
      spot:function(v, u, m){ m = m || cam; var r = rad(u, m), t = -PI / 2 + v * SEC + TW * (.6 - r); return [ar * r * Math.cos(t), r * Math.sin(t), r]; },
      views:function(k){ return cams({x:0, y:0, zx:1, zy:1}, MAPS(k)); },
      fit:function(pts, o){ var q = box(pts), z = clamp(Math.min((cur.r - cur.l - 70) / Math.max(20, (q[2] - q[0]) * by), (cur.b - cur.t - 60) / Math.max(20, (q[3] - q[1]) * by)), 1, o.max || 7); return cams({x:(q[0] + q[2]) / 2, y:(q[1] + q[3]) / 2, zx:z, zy:z}); },
      hold:function(c){ if(D.system){ c.zx = c.zy = clamp(c.zx, .0005, 60); var f = c.zx < 1 ? 4 * (1 / c.zx - 1) : 0, q = 1.1 * Math.max(0, 1 - .8 / c.zx) + f; c.x = clamp(c.x, -q * ar, q * ar); c.y = clamp(c.y, -q, q); return c; } c.zx = c.zy = clamp(c.zx, .38, 60); var k = Math.max(0, 1 - .8 / c.zx); c.x = clamp(c.x, -1.1 * ar * k, 1.1 * ar * k); c.y = clamp(c.y, -1.1 * k, 1.1 * k); return c; }
    }
  };
  function cams(o, m){ return Object.assign({}, m || MAPS("all"), o); }
  function box(p){ var a = [1e9, 1e9, -1e9, -1e9]; p.forEach(function(q){ a[0] = Math.min(a[0], q[0]); a[1] = Math.min(a[1], q[1]); a[2] = Math.max(a[2], q[0]); a[3] = Math.max(a[3], q[1]); }); return a; }
  function spot(v, u, m){ return SHAPES[kind()].spot(v, u, m); }
  function X(x){ return cx + (x - cam.x) * bx * cam.zx; }
  function Y(y){ return yc + (y - cam.y) * by * cam.zy; }
  function iX(x){ return cam.x + (x - cx) / (bx * cam.zx); }
  function iY(y){ return cam.y + (y - yc) / (by * cam.zy); }
  /* the bend of the river in lanes: less when he is near, so a line is still a line */
  function bend(){ amp = .2 / Math.pow(cam.zy, .75); }
  function river(){ return kind() === "river"; }
  function kind(){ return D.system ? "spiral" : shape; }      // a star with planets is seen from above, like the spiral

  /* ---------- size: the sky covers the screen, the picture stands in the part the cards leave free ---------- */
  function measure(){
    if(!st) return; var w = st.clientWidth, h = st.clientHeight, r = Math.min(lean > 2 ? 2 : 3, window.devicePixelRatio || 1);
    if(w !== W || h !== H || r !== R || neb.q !== q0){
      W = w; H = h; R = r; neb.q = q0; sky.width = W * R; sky.height = H * R; var q = q0; neb.width = Math.max(1, W * q); neb.height = Math.max(1, H * q);
    }
    frame();
  }
  function frame(){
    var fw = Math.max(60, cur.r - cur.l), fh = Math.max(80, cur.b - cur.t); cx = cur.l + fw / 2;
    if(river()){ yc = cur.t + 24 + (fh - 24) / 2; bx = fw / (C0 + P0 + 1.05); by = (fh - 30) / 8.15; ar = 1; }
    else { yc = cur.t + fh / 2; by = bx = fh / 2 - 12; ar = Math.min(fw / 2 - 8, by * 1.8) / by; if(fh > fw * 1.7) { ar = 1; by = bx = Math.min(by, (fw / 2 - 8) * 1.45); ar = (fw / 2 - 8) / by; } if(D.system){ by = bx = Math.min(fh / 2 - 16, fw / 2 - 22); ar = clamp((fw / 2 - 90) / by, 1, 1.3); } }
    dirty = 2;
  }
  function region(r, jump){
    var had = reg; reg = r; if(had && ["l", "t", "r", "b"].every(function(k){ return had[k] === r[k]; })) return;
    /* on the way out of a star the free part of the screen changes at once, and the star keeps its place and size on it */
    if(had && inner && !D.system && !D.inside){
      var z = trail(inner), px, py, size, R1, h; if(z > .03){ within(inner, function(){ px = X(0); py = Y(0); size = outer() * z; }); cur = {l:r.l, t:r.t, r:r.r, b:r.b}; frame(); within(inner, function(){ R1 = outer(); }); h = hub(R1);
        if(h){ var an = cam.zx / cam.zy; cam.zy = h.full * size / R1; cam.zx = cam.zy * an; bend(); h = hub(R1); cam.x = h.p[0] - (px - cx) / (bx * cam.zx); cam.y = h.p[1] - (py - yc) / (by * cam.zy); } wake(); return; }
    }
    if(!had || jump || skyStill.matches){ cur = {l:r.l, t:r.t, r:r.r, b:r.b}; frame(); }
    wake();
  }

  /* ---------- where to look ---------- */
  function goTo(to, ms){
    vel.x = vel.y = 0; to = SHAPES[kind()].hold(Object.assign({}, cam, to));
    if(skyStill.matches || !W){ cam = to; fly = null; dirty = 2; return; }
    ms = ms || 1200; if(ms > 1) ms = clamp(700 + 300 * Math.abs(Math.log(to.zy / cam.zy)), ms, Math.max(ms, 2300)); fly = {a:Object.assign({}, cam), b:to, p:0, ms:ms}; wake();      // a long way takes longer, at the same pace
  }
  function ptsOfLine(l, m){ var p = l.s.map(function(s){ return spot(l.v + s.w, uAt(s), m); }); if(l.end) p.push(spot(l.v, clamp(uOf(l.end), .02, C0), m)); return p; }
  function aim(ms){
    var S = SHAPES[kind()], m = MAPS("all"), l, L, i, p, hit; amp = 0;
    if(D.system){ view = ""; l = D.planets.filter(function(q){ return q.k === place.planet; })[0]; if(!l) return goTo({x:0, y:0, zx:1, zy:1}, ms || 900); p = turn(l.v != null ? l.v : l.n ? l.done / l.n : 0); i = Math.min(cur.r - cur.l, cur.b - cur.t) * .3 / (l.rw * 2.6 * by); return goTo({x:ar * l.or * Math.cos(p), y:l.or * Math.sin(p), zx:i, zy:i}, ms || 1100); }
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
  function setView(v){ view = v; goTo(SHAPES[kind()].views(v), 1400); if(on.view) on.view(v); }

  /* ---------- the gas ---------- */
  /* The noise has slopes at its corners in place of plain values, so it has no squares to show when he comes near; each finer layer is turned.
     It is worked out once, into one picture that repeats without a seam (TILE); the clouds only look it up, so a phone can draw them sharp in every frame. */
  var TILE = "precision highp float;vec2 h2(vec2 p){p=mod(p,16.);vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.xx+a.yz)*a.zy)*2.-1.;}" +
    "float n(vec2 p){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);return .5+.62*mix(mix(dot(h2(i),f),dot(h2(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(h2(i+vec2(0,1)),f-vec2(0,1)),dot(h2(i+vec2(1,1)),f-vec2(1,1)),u.x),u.y);}" +
    /* each finer layer is turned by whole steps (2,1), so the sum still repeats without a seam. Red: four layers. Green: three. Blue: one */
    "void main(){vec2 p=gl_FragCoord.xy/64.,q=p,r=p+5.;float a=.5,b=.55,s=0.,t=0.;for(int i=0;i<4;i++){s+=a*n(q);q=mat2(2.,1.,-1.,2.)*q+vec2(7.3,3.1);a*=.5;}for(int i=0;i<3;i++){t+=b*n(r);r=mat2(2.,1.,-1.,2.)*r+vec2(2.7,9.2);b*=.5;}gl_FragColor=vec4(s,t,n(p),1.);}";
  var NOISE = "precision highp float;uniform sampler2D nz;uniform vec2 res;uniform vec3 cam,lay;uniform vec4 map;uniform float tm,goal,dim;uniform vec2 ln[8];uniform vec3 cl[8];" +
    "float fbm(vec2 p){return texture2D(nz,p*.0625).r+.031*texture2D(nz,mat2(1.28,.96,-.96,1.28)*p).b;}float fb3(vec2 p){return texture2D(nz,p*.0625).g;}" +
    /* gas in the colour of its lane, with the red of glowing hydrogen and the blue of lit dust in it */
    "vec3 glow(vec3 k,float c,float d,float f){float b=smoothstep(.3,.78,c);return k*(.05+1.05*b*b*(.4+1.1*d))+mix(k,vec3(1.,.34,.42),.45)*pow(f,7.)*b*.5+mix(k,vec3(.5,.72,1.),.5)*pow(b,4.)*.3;}" +
    /* dark dust in front of it: torn lanes with a thin warm edge */
    "vec3 dust(vec3 o,float q,float k){float e=smoothstep(.46,.64,q);o*=1.-.8*e*k;return o+vec3(.16,.075,.035)*e*(1.-e)*k*(.25+2.*max(o.r,o.b));}" +
    "float dit(){return (fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/255.;}";
  /* Two levels of detail, the finer one coming up as he comes near. Each is fixed in the sky, so zooming brings the same clouds closer and never other ones. */
  var LEVELS = "float c1=fbm(q),c2=fbm(qq),c=mix(c1,c2,lf),d=mix(fb3(q*1.9+c1*2.4),fb3(qq*1.9+c2*2.4),lf),f=1.-abs(2.*mix(fb3(q*1.2+w*3.+4.),fb3(qq*1.2+w*3.+4.),lf)-1.),du=mix(fb3(q*.95+c1*.9+9.),fb3(qq*.95+c2*.9+9.),lf);";
  /* map: river = pixels per u, pixels per lane, the same at rest; spiral = pixels per unit, stretch, today's ring */
  var FS = {
    river:NOISE + "uniform float C0,amp;void main(){vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)*lay.z;float u=cam.x+(px.x-lay.x)/map.x,v=cam.y+(px.y-lay.y)/map.y;" +
      "float far=smoothstep(C0*.62,C0,u),sp=1.-.72*far,wv=amp*sin(u*.42+.5)*(1.-smoothstep(C0*.7,C0,u)),r=(v-4.-wv)/sp+4.;" +
      "float z=.5*(log2(map.x/map.z)+log2(map.y/map.w)),li=floor(z),lf=smoothstep(0.,1.,z-li);" +
      "vec2 p=vec2(u*.55,v*1.05);float w=fbm(p*1.3+vec2(tm*.008,0));vec2 wp=w*1.7+vec2(fb3(p*.9+5.),0.)-vec2(tm*.014,0),q=p*vec2(1.,1.5)*exp2(li),qq=q*2.+wp;q+=wp;" + LEVELS +
      "float past=1.-smoothstep(-.35,.7,u),lit=mix(.36,1.,past);vec3 o=vec3(.018,.016,.032)+vec3(.02,.014,.036)*c;float rr=r+(w-.5)*1.1;" +
      "for(int i=0;i<8;i++){float k=(rr-ln[i].x)/(.47*ln[i].y);o+=glow(cl[i],c,d,f)*exp(-k*k)*lit*.82;}" +
      "o=dust(o,du,mix(.5,1.,past));float e=abs(u+(w-.5)*.5*min(1.,60./map.x))*map.x;o+=(vec3(1.,.76,.4)*.3*exp(-e*e/700.)+vec3(1.,.62,.26)*.16*exp(-e/60.))*(.12+1.5*smoothstep(.25,.8,c*.6+d*.4));" +
      "vec2 gd=vec2((u-C0)*map.x,(v-4.)*map.y);float gr=length(gd)/(1.+.12*max(0.,z));o+=vec3(1.,.88,.64)*(.28+.5*goal)*(exp(-gr/34.)*.8+.26*exp(-gr/130.));" +
      "gl_FragColor=vec4(o*dim+dit(),1.);}",
    spiral:NOISE + "void main(){vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)*lay.z,wd=(cam.xy+(px-lay.xy)/map.x),e=wd/vec2(map.y,1.);float N=map.z;" +
      "float r=max(length(e),1e-4),tw=.95*(.6-r),lane=mod(atan(e.y,e.x)+1.570796-tw,6.283185)/.785398;" +
      "float a=-tw*1.9,ca=cos(a),sa=sin(a);vec2 sc=vec2(map.y,1.)/min(map.y,1.),p=mat2(ca,sa,-sa,ca)*(e*mix(vec2(1),sc,.6))*3.1+20.;float w=fbm(p*1.2+vec2(tm*.008,0));" +
      "float z=log2(cam.z),li=floor(z),lf=smoothstep(0.,1.,z-li);vec2 q=p*1.5*exp2(li),qq=q*2.+w*1.8-vec2(tm*.01,0);q+=w*1.8-vec2(tm*.01,0);" + LEVELS +
      "float past=smoothstep(N-.07,N+.07,r),edge=1.-smoothstep(.95,1.7,r)*.94,lit=mix(.42,1.,past)*edge;vec3 o=vec3(.017,.015,.03)+vec3(.018,.013,.034)*c;float l=lane+(w-.5)*1.2;" +
      "for(int i=0;i<8;i++){float k=(mod(l-ln[i].x+4.,8.)-4.)/(.43*ln[i].y);o+=glow(cl[i],c,d,f)*exp(-k*k)*lit*.9;}" +
      "o=dust(o,du,mix(.5,1.,past)*edge);o+=vec3(1.,.8,.55)*.1*exp(-r*r*9.)*(.4+c);" +
      "float g=abs(r-N+(w-.5)*.03)*length(wd)/r*map.x;o+=(vec3(1.,.76,.4)*.34*exp(-g*g/420.)+vec3(1.,.62,.26)*.18*exp(-g/48.))*(.2+1.4*smoothstep(.25,.8,c*.6+d*.4));" +
      "float gr=length(wd)*map.x/(1.+.25*max(0.,z));o+=vec3(1.,.88,.64)*(.3+.5*goal)*(exp(-gr/24.)*.9+.34*exp(-gr/90.));gl_FragColor=vec4(o*dim+dit(),1.);}"
  };
  function start(){ prog = {}; try{ gl = neb.getContext("webgl", {antialias:false, alpha:false}); }catch(e){ gl = null; } }
  function link2(fs){
    function sh(t, q){ var x = gl.createShader(t); gl.shaderSource(x, q); gl.compileShader(x); return x; } var P = gl.createProgram();
    gl.attachShader(P, sh(gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}")); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(P, 0, "a"); gl.linkProgram(P); return gl.getProgramParameter(P, gl.LINK_STATUS) ? P : null;
  }
  function tile(){
    var t = gl.createTexture(), f = gl.createFramebuffer(), P = link2(TILE), b = gl.createBuffer(); if(!P) return false;
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1024, 1024, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.viewport(0, 0, 1024, 1024); gl.useProgram(P); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteProgram(P);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return true;
  }
  function program(k){
    if(!gl || gl.isContextLost()) return null; if(k in prog) return prog[k]; if(!prog.tile && !(prog.tile = tile())) return (prog[k] = null);
    var P = link2(FS[k]); if(!P) return (prog[k] = null);
    var u = {p:P}; ["res", "cam", "lay", "map", "tm", "goal", "dim", "ln", "cl", "C0", "amp"].forEach(function(n){ u[n] = gl.getUniformLocation(P, n); }); return (prog[k] = u);
  }
  function gas(){ if(D.system && big){ link(); within(big, gasOf); } else gasOf(); }
  function gasOf(){
    var u = program(shape); neb.style.visibility = u ? "" : "hidden"; if(!u || !lanes.length) return;
    gl.useProgram(u.p); gl.viewport(0, 0, neb.width, neb.height); gl.uniform2f(u.res, neb.width, neb.height); gl.uniform3f(u.cam, cam.x, cam.y, cam.zy); gl.uniform3f(u.lay, cx, yc, W / neb.width);
    if(river()){ gl.uniform4f(u.map, bx * cam.zx, by * cam.zy, bx, by); gl.uniform1f(u.C0, C0); gl.uniform1f(u.amp, amp); } else gl.uniform4f(u.map, by * cam.zx, ar, cam.N, by);
    gl.uniform1f(u.tm, skyStill.matches ? 0 : T / 1000); gl.uniform1f(u.goal, D.share / 100); gl.uniform1f(u.dim, mix(1, .5, near.inn));
    gl.uniform2fv(u.ln, [].concat.apply([], lanes.map(function(l){ return [l.c, l.w]; }))); gl.uniform3fv(u.cl, [].concat.apply([], D.areas.map(function(a){ return rgb(a.c); })));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* ---------- one sky, and the planets in it ----------
     A star with planets has its own camera (the star at 0, its outer orbit near 1), but it stands at the place of that star in the big sky.
     While he is in it, the camera of the big sky follows from his (link); after he has left, the other way round (trail). So the clouds, the
     far stars and the other stars are the same ones all the way in and out. big: the sky round the star he is in. inner: the star he has left. */
  var big = null, inner = null, HOME = null, near = {inn:0, sa:0, s:0, t:0}, crossing = false, turned = false;
  function grab(){ return {D:D, lanes:lanes, byKey:byKey, WD:WD, WK:WK, P0:P0, C0:C0, place:place, cam:cam}; }
  function give(w){ D = w.D; lanes = w.lanes; byKey = w.byKey; WD = w.WD; WK = w.WK; P0 = w.P0; C0 = w.C0; place = w.place; cam = w.cam; }
  function within(w, f){ var me = grab(), d = dirty, a = amp, o; give(w); frame(); bend(); o = f(); w.cam = cam; give(me); frame(); amp = a; dirty = d; return o; }
  function hubStar(l){ return l.x && l.s.filter(function(q){ return q.done; }).pop() || l.s.filter(function(q){ return q.tod; })[0] || l.next || l.s[l.s.length - 1]; }
  function small1(thin, m){ var r0 = clamp(thin * .1, 4, 15), gap = m === 1 ? clamp(thin * .2, 5, 30) : clamp((thin * .55 - r0) / m, 2.4, 20); return {r0:r0, gap:gap, r:r0 + m * gap}; }
  function outer(){ return Math.max.apply(null, D.planets.map(function(p){ return p.or; }).concat(.3)) * by; }
  /* in the big sky: where the star is, and the zoom at which its planets fill the view */
  function hub(R0){
    var l = D.lines.filter(function(q){ return q.id === HOME.id && (!HOME.k || q.k === HOME.k); })[0]; if(!l || !l.s.length) return null; var s = hubStar(l), u = uAt(s), p = spot(l.v + s.w, u), t = river() ? l.gap * by * spread(u) : by * Math.sqrt(ar) * p[2] * SEC * l.gap;
    return {l:l, p:p, full:100 / Math.max(.01, t) * R0 / small1(100, (l.orb || [0]).length).r};
  }
  function link(){
    var z = cam.zx, px = X(0), py = Y(0), R0 = outer();
    within(big, function(){ var h = hub(R0); if(!h) return; cam.zy = h.full * z; cam.zx = cam.zy * HOME.an; bend(); h = hub(R0); cam.x = h.p[0] - (px - cx) / (bx * cam.zx); cam.y = h.p[1] - (py - yc) / (by * cam.zy); });
  }
  function trail(w){
    var me = grab(), R0, h, z, px, py; give(w); frame(); R0 = outer(); give(me); frame(); bend(); h = hub(R0); if(!h) return 0; z = cam.zy / h.full; px = X(h.p[0]); py = Y(h.p[1]);
    give(w); frame(); cam.zx = cam.zy = z; cam.x = -(px - cx) / (bx * z); cam.y = -(py - yc) / (by * z); give(me); frame(); bend(); return z;
  }
  function measureNear(){
    var dt = clamp(T - (near.at || T), 0, 100), z = 0, to; near.at = T; if(D.system && big){ link(); z = cam.zx; } else if(inner && !D.inside){ z = trail(inner); }
    to = D.system ? 1 : z > .22 ? 1 : 0; near.t = skyStill.matches ? to : clamp(near.t + (to > near.t ? dt : -dt) / 320, 0, 1); near.s = z; near.inn = D.system && !big ? 1 : smooth(.28, .8, z); near.sa = D.system && !big ? 1 : smooth(.05, .14, z) * near.t;
    if(!D.system && inner && near.sa <= 0 && !to) inner = null; if(near.t > 0 && near.t < 1) dirty = Math.max(dirty, 1);
  }

  /* ---------- the stars ---------- */
  var seed = 77; function rnd(){ seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x9e3779b9 | 0; return ((seed ^ seed >>> 13) >>> 0) / 4294967296; }
  function hash(s){ var h = 7, i; for(i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i) | 0; h = Math.imul(h ^ h >>> 16, 0x45d9f3b); h = Math.imul(h ^ h >>> 13, 0x45d9f3b); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
  var back = Array.apply(null, Array(36)).map(function(){ return {x:rnd(), y:rnd(), d:.15 + rnd() * .5, r:.3 + Math.pow(rnd(), 5) * 1.1, a:.12 + rnd() * .5, p:rnd() * TAU}; });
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
  var solids = [];
  /* A name is written once, with its dark edge, and then only moved: writing it anew in every frame was the slowest thing on the page. */
  var stamps = new Map(), wide = new Map();
  function width(t, s, w){ var k = s + "|" + w + "|" + t, v = wide.get(k); if(v == null){ if(wide.size > 900) wide.clear(); g.font = font(s, w); v = g.measureText(t).width; wide.set(k, v); } return v; }
  function stamp(t, s, w, c){
    var k = R + "|" + s + "|" + w + "|" + c + "|" + t, v = stamps.get(k); if(v) return v; if(stamps.size > 360) stamps.clear();
    var b = document.createElement("canvas"), x = b.getContext("2d"), W1 = Math.ceil(width(t, s, w)) + 10, H1 = Math.ceil(s * 1.5) + 8; b.width = Math.ceil(W1 * R); b.height = Math.ceil(H1 * R); x.scale(R, R); x.font = font(s, w); x.textBaseline = "middle"; x.lineJoin = "round"; x.strokeStyle = "rgba(8,7,13,.85)"; x.lineWidth = 4; x.strokeText(t, 5, H1 / 2); x.fillStyle = c; x.fillText(t, 5, H1 / 2);
    v = {c:b, w:b.width / R, h:b.height / R, m:H1 / 2}; stamps.set(k, v); return v;
  }
  if(document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", function(){ stamps.clear(); wide.clear(); wake(); });
  /* long words in two lines, never cut in the middle of a word when it can be helped */
  function fold(t, n){ if(t.length <= n) return [t]; var i = t.lastIndexOf(" ", n); if(i < n * .4) i = n; var b = t.slice(i).trim(); return [t.slice(0, i).trim(), b.length > n ? b.slice(0, n - 1).trim() + "…" : b]; }
  function names(){
    if(mute || ghost && ghost.t && performance.now() - ghost.t < ghost.ms * .68){ labels = []; boxes = []; solids = []; return; }
    labels.sort(function(a, b){ return b.pr - a.pr; }); boxes = T < sayEnd ? [[cx - 170, cur.t + 26, cx + 170, cur.t + 92]] : []; var seen = Object.create(null);
    solids.forEach(function(q){ boxes.push(q); }); solids = [];
    labels.forEach(function(l){
      /* a name, and under it smaller lines that say what it is about; the last lines go first when there is no room */
      var all = [{t:l.txt, s:l.s, w:l.w, c:l.c}].concat(l.sub ? [{t:l.sub, s:12, w:500, c:SOFT}] : [], l.rows || []), ok = null, n, i, w, h; all.forEach(function(q){ q.x = width(q.t, q.s, q.w); });
      for(n = all.length; n >= (l.least || all.length) && !ok; n--){
        w = h = 0; for(i = 0; i < n; i++){ w = Math.max(w, all[i].x); h += i ? all[i].s + 3.5 : all[i].s * 1.15; }
        var D1 = l.disc, tries = D1 ? D1.to.map(function(k){ return k === "r" ? [D1.x + D1.r, D1.y] : k === "l" ? [D1.x - D1.r - w, D1.y] : k === "b" ? [D1.x - w / 2, D1.y + D1.r + h / 2] : [D1.x - w / 2, D1.y - D1.r - h / 2]; }) : l.at || [[l.x, l.y]];
        for(i = 0; i < tries.length && !ok; i++){
          var x = l.al === "center" ? tries[i][0] - w / 2 : tries[i][0], y = tries[i][1]; if(l.keep) x = clamp(x, cur.l + 6, Math.max(cur.l + 6, cur.r - w - 6));
          var b = [x - 4, y - h / 2 - 1, x + w + 4, y + h / 2 + 1]; if(b[0] < cur.l || b[2] > cur.r || b[1] < cur.t || b[3] > cur.b) continue;
          if(!boxes.some(function(q){ return b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]; })) ok = {x:x, y:y - h / 2, b:b, n:n, w:w};
        }
      }
      if(!ok) return; ok.b.of = l.of; ok.b.key = l.key; ok.b.txt = l.txt; boxes.push(ok.b); seen[l.key] = 1;
      var f = Math.min(1, (fades.get(l.key) || 0) + (skyStill.matches ? 1 : .1)), y1 = ok.y; fades.set(l.key, f); if(f < 1) dirty = Math.max(dirty, 1);
      g.globalAlpha = l.a * f; var mid = l.disc && ok.x + ok.w / 2 - l.disc.x; mid = l.disc && Math.abs(mid) < 3;
      for(i = 0; i < ok.n; i++){ var q = all[i], qx = mid ? ok.x + (ok.w - q.x) / 2 : ok.x; y1 += i ? q.s / 2 + 3.5 : q.s * .575; var sp = stamp(q.t, q.s, q.w, q.c); g.drawImage(sp.c, Math.round((qx - 5) * R) / R, Math.round((y1 - sp.m) * R) / R, sp.w, sp.h); y1 += i ? q.s / 2 : q.s * .575; }
    });
    fades.forEach(function(v, k){ if(!seen[k]) fades.delete(k); }); labels = [];
  }

  /* ---------- time in words ---------- */
  function midnight(){ var m = new Date(now); m.setHours(0, 0, 0, 0); return m; }
  function days(t){ var a = new Date(t); a.setHours(0, 0, 0, 0); return Math.round((a - midnight()) / DAY); }
  function dayAt(d, h){ var m = midnight(); m.setDate(m.getDate() + d); m.setHours(h || 0); return +m; }
  var said = new Map();
  function fmt(t, o){ var d = new Date(t), k = d.toDateString() + (o.weekday || "") + (o.day || "") + (o.month || "") + (o.year || ""), v = said.get(k); if(v == null){ if(said.size > 900) said.clear(); v = d.toLocaleDateString("en-GB", o); said.set(k, v); } return v; }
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
    var u = s.done ? Math.min(BEHIND, uOf(s.done)) : s.sent ? BEHIND / 2 : s.press && (s.t < now || s.act.indexOf("data-d=") === 0) ? .03 + s.i % 4 * .03 : s.t < now ? .05 : uOf(s.t);
    if(s.mv){ var e = smooth(0, 1, (T - s.mv.t) / 900); if(e >= 1) s.mv = 0; else u = mix(s.mv.u, u, e); } return u;
  }
  /* ---------- the thread of time ----------
     What is finished stands clearly behind the line of today and is tied to what was done before it. sent: he did it, the PC has yet to record
     it, so it stands half way. The same line goes on, faint, to the step that comes next. */
  var BEHIND = -.5;
  function before(l, s){      // the thing of this line that was done last before s: a step, or for a routine the day it was last kept
    var u = s ? uAt(s) : 0, b = null; l.s.forEach(function(q){ if(q !== s && q.done && !(s && uAt(q) > u) && (!b || uAt(q) > uAt(b))) b = q; }); if(b) return {v:l.v + b.w, u:uAt(b), n:b.n, s:b};
    D.dust.forEach(function(d){ if(d.k === l.k && d.id.slice(0, -10) === l.id && (!b || d.t > b.t)) b = d; }); return b && {v:b.v, u:uOf(b.t), n:l.n, dust:true};
  }
  function after(l, s){ var b = null; l.s.forEach(function(q){ if(q !== s && !q.done && !q.sent && (!b || q.t < b.t)) b = q; }); return b && {v:l.v + b.w, u:uAt(b), n:b.n, s:b}; }
  function along(a, b, t){ var p = spot(mix(a.v, b.v, t), mix(a.u, b.u, t)); return [X(p[0]), Y(p[1])]; }
  /* in the planets of a star: the thread runs out of the picture on both sides, with the name of what lies there */
  var ends = null;
  function thread(a, words){
    ends = null; var l = D.lines.filter(function(q){ return HOME && q.id === HOME.id && (!HOME.k || q.k === HOME.k); })[0]; if(!l || !l.s.length) return; var s = hubStar(l), me = {v:l.v + s.w, u:uAt(s)}, b = before(l, s.done ? null : s), f = after(l, s.done || s.sent ? s : null), o = {c:l.c}; g.globalCompositeOperation = "lighter"; g.lineCap = "round";
    [[b, 1], [f, 0]].forEach(function(z){
      var q = z[0], i, p0 = along(me, me, 0), p, e, last = p0; if(!q) return; if(Math.abs(q.u - me.u) < .02) q = {v:me.v, u:z[1] ? me.u - 2 : C0, n:q.n};
      var R1 = Math.hypot(W, H) * 1.3, pts = [p0]; for(i = 1; i <= 60; i++){ p = along(me, q, Math.pow(i / 60, 3)); if(Math.hypot(p[0] - last[0], p[1] - last[1]) < 5) continue; pts.push(p); last = p; if(!e && (p[0] < cur.l + 12 || p[0] > cur.r - 12 || p[1] < cur.t + 14 || p[1] > cur.b - 12)) e = p; if(Math.hypot(p[0] - p0[0], p[1] - p0[1]) > R1) break; }
      e = e ? [clamp(e[0], cur.l + 12, cur.r - 12), clamp(e[1], cur.t + 14, cur.b - 12)] : last; o[z[1] ? "past" : "next"] = e; o[z[1] ? "pastPts" : "nextPts"] = pts;
      g.strokeStyle = z[1] ? l.c : "#fff"; g.setLineDash(z[1] ? [] : [2, 7]); (z[1] ? [[6, .1], [1.6, .6]] : [[1.2, .34]]).forEach(function(w){ g.globalAlpha = w[1] * a; g.lineWidth = w[0]; g.beginPath(); pts.forEach(function(p){ g.lineTo(p[0], p[1]); }); g.stroke(); }); g.setLineDash([]);
      if(words > .05){ var n = q.n.length > 26 ? q.n.slice(0, 25).trim() + "…" : q.n; ask(z[1] ? "was" : "then", z[1] ? "Done before" : "Next", e[0], e[1], {s:12, w:600, c:z[1] ? l.c : "#fff", a:words * .9, pr:z[1] ? 845 : 850, keep:1, sub:z[1] && q.dust ? 0 : n, at:spots(e, Math.max(width(n, 12, 500), 66))}); }
    });
    g.lineCap = "butt"; g.globalCompositeOperation = "source-over"; ends = o;
    function spots(e, w){ var x = e[0] > W / 2 ? e[0] - w - 4 : e[0] + 4, out = []; [22, -22, 44, -44, 70, -70, 100, -100].forEach(function(d){ out.push([x, clamp(e[1] + d, cur.t + 20, cur.b - 20)]); }); return out; }
  }
  /* A light that runs along a row of places. k: how much of the way is done, 0 to 1 */
  function comet(pts, k, c, size){
    var len = [0], i, q; for(i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); var all = len[len.length - 1]; if(!all) return;
    function at(d){ d = clamp(d, 0, all); for(i = 1; i < len.length - 1 && len[i] < d; i++); var t = (d - len[i - 1]) / Math.max(1e-6, len[i] - len[i - 1]); return [mix(pts[i - 1][0], pts[i][0], t), mix(pts[i - 1][1], pts[i][1], t)]; }
    g.globalCompositeOperation = "lighter"; for(q = 15; q >= 0; q--){ var p = at(k * all - q * Math.min(7, all / 40)), f = 1 - q / 16; puff(c, p[0], p[1], size * 3.2 * f, .5 * f); g.globalAlpha = f * f; g.fillStyle = "#fff8e6"; dot(p[0], p[1], size * .42 * f); }
  }
  function own(l){ return !place.item || place.item === l.id && place.area === l.k; }
  function picked(s){ if(D.inside) return place.step === s.id; return place.step === s.id && (place.item ? own(s.l) : place.next && s.l.id === "todos"); }
  function draw(){
    g.setTransform(R, 0, 0, R, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.setLineDash([]);
    var lit = !!prog[shape]; g.clearRect(0, 0, W, H); if(!lanes.length) return; measureNear(); var inn = near.inn, mine = !D.system;
    if(inn < 1){
      if(mine) scene(lit, true); else if(big) within(big, function(){ scene(lit, false); });
      if(inn > 0){ g.globalCompositeOperation = "destination-in"; g.globalAlpha = 1 - inn; g.fillStyle = "#000"; g.fillRect(0, 0, W, H); labels.forEach(function(l){ l.a *= 1 - inn; if(!mine) l.of = null; }); labels = inn > .6 ? [] : labels; }
    }
    if(mine) far(); else if(big) within(big, far); if(!lit){ g.globalCompositeOperation = "destination-over"; g.globalAlpha = 1; g.fillStyle = NIGHT; g.fillRect(0, 0, W, H); }
    if(ghost && ghost.t && ghost.inn) haunt();
    if(!mine && big && !place.planet){ var say0 = smooth(.75, .98, cam.zx) * (1 - smooth(1.15, 1.6, cam.zx)); within(big, function(){ thread(near.inn, say0); }); } else ends = null;
    if(near.sa > 0){ if(mine){ var w0 = inner; within(w0, function(){ planets(lit); }); } else planets(lit); } g.globalCompositeOperation = "source-over"; if(!mine) sparks();
    g.globalCompositeOperation = "source-over"; if(calm){ labels = []; boxes = []; fades.clear(); return; } if(ghost && ghost.t && !ghost.inn && !mute) haunt(); names();
  }
  /* the star he is in or has just left; while it opens it is drawn apart, so that it comes up as one thing */
  var veil2 = null;
  function planets(lit){
    var n = labels.length, a = near.sa, still = skyStill.matches, small = cur.r - cur.l < 700, main = g, talk = smooth(.5, .85, cam.zx);
    if(a < 1){ if(!veil2) veil2 = document.createElement("canvas"); if(veil2.width !== sky.width || veil2.height !== sky.height){ veil2.width = sky.width; veil2.height = sky.height; } g = veil2.getContext("2d"); g.setTransform(R, 0, 0, R, 0, 0); g.clearRect(0, 0, W, H); }
    system(cam.zx, still, small, lit);
    if(a < 1){ g = main; g.globalCompositeOperation = "source-over"; g.globalAlpha = a; g.drawImage(veil2, 0, 0, W, H); g.globalAlpha = 1; }
    if(talk < 1){ labels = labels.filter(function(l, i){ if(i < n) return true; l.a *= talk; return talk > .05; }); if(talk < .3) solids = []; }
  }
  /* The far sky: two plates at two depths. They move less than the near stars when he moves and grow less when he zooms, round the same point,
     so the whole sky opens as he comes near. As one size of a plate grows out, the next comes up. */
  var depth = null, STEP = Math.log(1.5);
  function drift(){
    var key = D.inside ? "in" + D.inside : shape, c = {x:iX(W / 2), y:iY(H / 2), zx:bx * cam.zx, zy:by * cam.zy, k:key};
    if(!depth) depth = {l:[{e:.26, s:0, x:0, y:0}, {e:.4, s:0, x:0, y:0}]}; var o = depth.c; depth.c = c; if(!o || o.k !== key || morph) return;
    var k = Math.sqrt(c.zx * c.zy / (o.zx * o.zy)), ax = W / 2 + (o.x - c.x) * c.zx - W / 2 * k, ay = H / 2 + (o.y - c.y) * c.zy - H / 2 * k; if(!(k > .2 && k < 5) || Math.abs(ax) + Math.abs(ay) > 4 * (W + H)) return;
    depth.l.forEach(function(l){ var q = Math.pow(k, l.e), m = Math.abs(1 - k) < 1e-5 ? l.e : (1 - q) / (1 - k); l.x = l.x * q + ax * m; l.y = l.y * q + ay * m; l.s += Math.log(q); });
  }
  function far(){
    if(!plates || plates.k !== W + "x" + H + "x" + R) plates = {k:W + "x" + H + "x" + R, l:[COSMOS.plate(W, H, Math.min(2, R), 0), COSMOS.plate(W, H, Math.min(2, R), 1)]}; drift(); var still = skyStill.matches;
    g.globalCompositeOperation = "destination-over";
    plates.l.forEach(function(p, i){
      var l = depth.l[i], n = Math.floor(l.s / STEP), f = l.s / STEP - n;
      [[n, 1 - f], [n + 1, f]].forEach(function(o){
        var k = Math.exp(l.s - o[0] * STEP) * .86, w = p.w * k, h = p.h * k, x0 = mod(l.x + hash("x" + o[0] + i) * w, w), y0 = mod(l.y + hash("y" + o[0] + i) * h, h), a = smooth(0, 1, o[1]), x, y; if(a < .02) return;
        function at(u, v){ return [mod(x0 + u * w, w), mod(y0 + v * h, h)]; }
        if(i && !calm) back.forEach(function(b, j){ var q = at(b.x, b.y), e = (still ? .6 : .45 + .35 * Math.sin(T / (500 + j * 23) + b.p) * Math.sin(T / 1300 + j)) * a, c = COSMOS.heat[j % 8]; if(q[0] > W || q[1] > H) return; g.globalAlpha = e; g.fillStyle = "#fff"; dot(q[0], q[1], .5 + b.r * .5); puff(c, q[0], q[1], 5 + b.r * 5, e * .8); if(j % 9 === 0) spikes(q[0], q[1], 9 + 5 * b.r, e * .5, c); });
        if(!i && !calm && !still){ var q = at(.44, .12), pb = Math.pow(Math.max(0, Math.cos(T / 420)), 10); g.save(); g.translate(q[0], q[1]); g.rotate(T / 840); puff("#9fd0ff", 0, 0, 7, (.4 + .5 * pb) * a); var bg = g.createRadialGradient(0, 0, 0, 0, 0, 22); bg.addColorStop(0, "#d6ebff"); bg.addColorStop(1, "#8fc4ff00"); g.fillStyle = bg; [1, -1].forEach(function(e){ g.globalAlpha = (.2 + .5 * pb) * a; g.beginPath(); g.moveTo(0, 0); g.lineTo(22 * e, -1.2); g.lineTo(22 * e, 1.2); g.fill(); }); g.restore(); }
        g.globalAlpha = (calm ? .7 : 1) * a; for(x = x0 - w; x < W; x += w) for(y = y0 - h; y < H; y += h) if(x + w > 0 && y + h > 0) g.drawImage(p.c, x, y, w, h);
      }); });
    if(!calm && !still){ var me = T % 23000, sh1 = Math.floor(T / 23000); if(me < 900){ var m1 = me / 900, sx = W * (.15 + .6 * hash("s" + sh1)) + m1 * 190, sy = H * (.08 + .4 * hash("t" + sh1)) + m1 * 84, sg = g.createLinearGradient(sx, sy, sx - 82, sy - 36); sg.addColorStop(0, "#ffffff"); sg.addColorStop(1, "#9fbcff00"); g.globalAlpha = Math.sin(m1 * PI) * .9; g.strokeStyle = sg; g.lineWidth = 1.5; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx - 82, sy - 36); g.stroke(); } }
  }
  function mod(a, b){ return (a % b + b) % b; }
  /* the big sky in front of the far stars. main: it is the one he is in, not the one round his star */
  function scene(lit, main){
    var still = skyStill.matches, z = Math.sqrt(cam.zx * cam.zy), small = cur.r - cur.l < 700, big = Math.pow(z, river() ? .3 : .4) * (small ? .86 : 1.05), base = by * Math.sqrt(ar), pu = river() ? bx * cam.zx : z * base * (cam.N - IN) / cam.C, p, k;
    var mo = morph ? smooth(0, 1, (T - morph) / 1300) : 1; if(mo >= 1) morph = 0; else dirty = 2;
    function lanePx(w, r, u){ return river() ? w * by * cam.zy * spread(u || 0) : base * r * SEC * z * w; }
    g.globalCompositeOperation = "lighter";
    if(!lit) lanes.forEach(function(L, k){ [-P0 * .8, -P0 * .5, -P0 * .2].forEach(function(u){ var p = spot(L.c, u), r = Math.max(30, lanePx(L.w, p[2]) * 1.5); puff(D.areas[k].c, X(p[0]), Y(p[1]), r, .22); }); });
    /* today in the light: the rest of the time goes dark and the line of today glows */
    var want = !calm && !place.area && (place.next || view === "today") ? 1 : 0; tv = still ? want : Math.abs(want - tv) < .01 ? want : mix(tv, want, .09); if(tv !== want) dirty = Math.max(dirty, 1);
    if(tv > 0){
      g.globalCompositeOperation = "source-over"; g.globalAlpha = tv; var sh0, bw = Math.max(40, Math.min(90, W * .1)), pr0 = cam.N * by * z, col = "rgba(8,7,13,";
      if(river()){ var x0 = X(0), k1 = clamp(x0 / W, .01, .99), kb = bw / W; sh0 = g.createLinearGradient(0, 0, W, 0); [[0, .52], [Math.max(0, k1 - kb * 2), .46], [k1, 0], [Math.min(1, k1 + kb * 2), .46], [1, .52]].forEach(function(q){ sh0.addColorStop(q[0], col + q[1] + ")"); }); g.fillStyle = sh0; g.fillRect(0, 0, W, H); }
      else { var rm = Math.hypot(W, H) * 1.4 / Math.min(1, ar), kr = clamp(pr0 / rm, .002, .9), kw = 60 / rm; sh0 = g.createRadialGradient(0, 0, 0, 0, 0, rm); [[0, .5], [Math.max(0, kr - kw), .5], [kr, 0], [kr + kw, .6], [1, .7]].forEach(function(q){ sh0.addColorStop(clamp(q[0], 0, 1), col + q[1] + ")"); }); g.save(); g.translate(X(0), Y(0)); g.scale(ar, 1); g.fillStyle = sh0; g.fillRect(-rm, -rm, 2 * rm, 2 * rm); g.restore(); }
      g.globalCompositeOperation = "lighter"; var pl = still ? 1 : .86 + .14 * Math.sin(T / 900);
      gold(tv * pl * .5, 2.2);
    }
    /* today is a band of golden light with no edge, never a line */
    function gold(a, wide){
      var hw = (small ? 24 : 34) * wide, st0 = [0, .06, .22, .5, .8, 1, .8, .5, .22, .06, 0], pr = cam.N * by * z, q, n;
      if(river()){ q = g.createLinearGradient(X(0) - hw, 0, X(0) + hw, 0); st0.forEach(function(v, i){ q.addColorStop(i / 10, "rgba(255,205,118," + v * .5 + ")"); }); g.globalAlpha = clamp(a, 0, 1); g.fillStyle = q; g.fillRect(X(0) - hw, 0, 2 * hw, H); }
      else if(pr > hw){ q = g.createRadialGradient(0, 0, pr - hw, 0, 0, pr + hw); st0.forEach(function(v, i){ q.addColorStop(i / 10, "rgba(255,205,118," + v * .5 + ")"); }); g.save(); g.translate(X(0), Y(0)); g.scale(ar, 1); g.globalAlpha = clamp(a, 0, 1); g.fillStyle = q; g.beginPath(); g.arc(0, 0, pr + hw, 0, TAU); g.arc(0, 0, pr - hw, 0, TAU, true); g.fill(); g.restore(); }
    }
    /* fine dust: the habits kept, day by day */
    D.dust.forEach(function(d){ var p = spot(d.v, uOf(d.t)), x = X(p[0]), y = Y(p[1]); if(x < -5 || x > W + 5 || y < 0 || y > H) return; g.globalAlpha = .75 * mo; g.fillStyle = d.c; dot(x, y, 1.1 * Math.min(2.2, big)); });
    D.lines.forEach(function(l){ l.s.forEach(function(s){
      s.u = uAt(s); var p = spot(l.v + s.w, s.u); s.x = X(p[0]); s.y = Y(p[1]); s.r = p[2]; s.see = river() ? 1 : smooth(.05, .1, s.r) * (1 - smooth(1.12, 1.4, s.r));
      if(mo < 1 && s.from){ s.x = mix(s.from[0], s.x, mo); s.y = mix(s.from[1], s.y, mo); } }); });
    /* the marks of time and today itself */
    g.globalCompositeOperation = "source-over"; g.lineWidth = 1; var seen = [], ticks = calm ? [] : axis(pu);
    ticks.forEach(function(k){
      if(k[2]) return; var v = river() ? k[1] : k[0], gap = river() ? 34 : 19 / (Math.min(1, ar) * by * z); if(!river() && v < .07 || seen.some(function(q){ return Math.abs(q - v) < gap; })) return; seen.push(v); g.globalAlpha = .1 * mo; g.strokeStyle = "#fff";
      if(river()){ g.beginPath(); g.moveTo(v, cur.t + 24); g.lineTo(v, H); g.stroke(); } else ring(v); });
    function ring(r){ g.beginPath(); g.ellipse(X(0), Y(0), ar * r * by * z, r * by * z, 0, 0, TAU); g.stroke(); }
    g.globalCompositeOperation = "lighter"; if(!lit) gold(.5 * mo, 1.3); g.globalCompositeOperation = "source-over";
    /* the lines between the steps of a project; the last star of an open one looks on to the goal */
    function run(u1, v1, u2, v2, e){ var p1 = spot(v1, u1), p2 = spot(v2, u2), n = Math.ceil(clamp(Math.hypot(X(p1[0]) - X(p2[0]), Y(p1[1]) - Y(p2[1])) / 14, 1, 48)), q, p; g.beginPath(); for(q = 0; q <= n; q++){ p = spot(mix(v1, v2, q / n * e), mix(u1, u2, q / n * e)); g.lineTo(X(p[0]), Y(p[1])); } g.stroke(); }
    D.lines.forEach(function(l){
      var hot = place.item && own(l), dim = (own(l) ? 1 : .3) * (mo < 1 ? mo : 1) * (1 - .6 * tv) * (calm ? .3 : 1), a, b, k, lit2, e; l.s.sort(function(p, q){ return p.u - q.u; }); g.strokeStyle = l.c;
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
    /* a routine kept today is tied to the day it was kept before */
    D.lines.forEach(function(l){ var s = l.s[0]; if(!s || !s.done || !s.tod || l.s.some(function(q){ return q !== s && q.done; })) return; var b = before(l, s), d = (own(l) ? .55 : .15) * mo * (calm ? .3 : 1); if(!b) return; g.globalAlpha = d; g.strokeStyle = l.c; g.lineWidth = 1.2; run(s.u, l.v + s.w, b.u, b.v, 1); });
    /* the stars themselves */
    var first = D.first;
    D.lines.forEach(function(l){
      var row = 0, vis = null, dim0 = own(l) ? 1 : .35;
      l.s.forEach(function(s){
        var x = s.x, y = s.y, d = dim0 * s.see * (s.tod ? 1 : 1 - .72 * tv) * (calm ? .42 : 1), r, t; if(d <= 0 || x < -60 || x > W + 60 || y < -60 || y > H + 60) return;
        row = lanePx(l.gap, s.r, s.u); l.thin = row; var k = big * (D.inside ? 1.35 : own(l) && place.item ? 1 : clamp(row / 11, .5, 1)), last = s.last && l.full, sel = picked(s); if(s.tod){ k *= 1 + .5 * tv; g.globalCompositeOperation = "lighter"; puff(l.c, x, y, 13 * k + 14 * tv, (.3 + .6 * tv) * d); }
        if(x > cur.l + 8 && x < cur.r - 8 && y > cur.t && y < cur.b && (s.done || !vis)) vis = s;
        if(s.done){
          t = still ? 1 : .88 + .12 * Math.sin(T / 700 + s.ph * 3); r = (last ? 3 : 2.1) * k; g.globalCompositeOperation = "lighter"; puff(l.c, x, y, r * 7.5 * t, .8 * d); if(last || z > 4 && row > 30) spikes(x, y, r * (last ? 7 : 4.5) * t, .55 * d);
          g.globalCompositeOperation = "source-over"; g.globalAlpha = d; g.fillStyle = "#fffdf6"; dot(x, y, r);
        } else if(s.sent){ r = 2.4 * k; g.globalCompositeOperation = "lighter"; puff(l.c, x, y, r * 5, .6 * d); g.globalCompositeOperation = "source-over"; g.globalAlpha = d; g.fillStyle = l.c; dot(x, y, r); g.strokeStyle = "#fffdf6"; g.lineWidth = 1.2; hoop(x, y, r + 1);
        } else if(s.press){
          t = still ? .4 : (T / 1700 + s.ph / TAU) % 1; r = 3.3 * Math.max(k, .8); g.globalCompositeOperation = "lighter"; puff(l.c, x, y, r * 5, .6 * d); g.globalCompositeOperation = "source-over"; g.globalAlpha = (1 - t) * .9 * d; g.strokeStyle = "#fff"; g.lineWidth = 1.5; hoop(x, y, r + t * 12);
          g.globalAlpha = d; g.fillStyle = "#0b0911"; dot(x, y, r); g.strokeStyle = "#fff"; g.lineWidth = 2; hoop(x, y, r); g.fillStyle = l.c; dot(x, y, r * .45);
        } else { r = 2.4 * k; g.globalAlpha = .92 * d; if(r < 1.7){ g.globalAlpha = .6 * d; g.fillStyle = l.c; dot(x, y, r * .8); } else { g.fillStyle = "#0b0911"; dot(x, y, r); g.strokeStyle = l.c; g.lineWidth = 1.4; hoop(x, y, r); } }
        if(sel){ g.globalAlpha = 1; g.strokeStyle = "#fff"; g.lineWidth = 2; hoop(x, y, 10 + 1.5 * big); }
        var mine = place.item && own(l), roomy = pu > 60 && row > 40, soon = l.next === s && !l.quiet && pu > 44 && row > 26, alone = !place.item && !l.solo || D.inside, lit3 = s.tod && tv > .5, call = s.press && (view === "today" || place.area === l.k || !small || s === first);
        if(sel || lit3 || D.inside || mine && row > 24 || call && dim0 === 1 || alone && (roomy || soon)){
          var q = 8 + 4 * k + (sel ? 7 : 0), at = [], sides = !river() && x < X(0) ? [-1, 1] : [1, -1]; var w = width(s.n.length > 34 ? s.n.slice(0, 34) : s.n, s.press ? 14 : 13, s.press ? 700 : 500);
          sides.forEach(function(e){ at.push([e > 0 ? x + q : x - q - w, y]); }); sides.forEach(function(e){ at.push([e > 0 ? x + q : x - q - w, y - 14], [e > 0 ? x + q : x - q - w, y + 15]); }); at.push([x - w / 2, y + q + 11], [x - w / 2, y - q - 11]);
          ask("s" + l.k + l.id + s.id, s.n, x, y, {of:s, s:s.press ? 14 : 13, w:s.press ? 700 : 500, a:d, c:s.press ? "#fff" : "#e4dfd8", at:at, sub:sel || mine && row > 60 || roomy && row > 70 || s.press && view === "today" && !small ? when(s) : 0, pr:sel ? 980 : lit3 && !s.press ? 560 - Math.abs(s.u) - (s.done ? 40 : 0) : s.press ? 600 + (s === first ? 200 : 0) + (mine ? 40 : 0) - s.i * .01 : mine ? 420 - Math.abs(s.u) : 200 + (s.done ? 0 : 20) - Math.abs(s.u)});
        }
      });
      if(!vis || D.inside || tv > .5 && l.solo && l.s.some(function(s){ return s.tod; }) || (l.id === "todos" || l.solo && l.s.some(function(s){ return s.press && !s.done; })) && !(place.item && own(l))) return; var isSel = place.item && own(l), inGroup = place.area === l.k && (!place.group || place.group === l.g);
      if(isSel && small || isSel || row > 15 || row > 9 && !small && !l.quiet || inGroup && row > 12) ask("p" + l.k + l.id, l.n, vis.x, 0, {of:l, c:l.c, a:dim0 < 1 ? .65 : 1, s:row > 200 ? 16 : 13, w:700, al:"center", keep:1, pr:isSel ? 950 : inGroup ? 430 : 380 - (l.quiet ? 60 : 0), at:[[vis.x, vis.y - 17], [vis.x, vis.y + 17], [vis.x - 34, vis.y - 27], [vis.x + 34, vis.y + 27]]});
    });
    /* every star shows its planets small, each at its place on the clock; they grow as he comes near */
    if(!D.inside && !calm) D.lines.forEach(function(l){
      l.hub = l.at = null; if(!l.s.length) return; var s = l.at = hubStar(l); if(!l.orb || !l.orb.length || l.thin < 13 || place.item && !own(l)) return; var d = .85 * (own(l) ? 1 : .35) * (mo < 1 ? mo : 1) * s.see * (1 - .35 * tv) * (HOME && HOME.id === l.id ? 1 - near.sa : 1), m = l.orb.length, sz = small1(l.thin, m), r0 = sz.r0, gap = sz.gap; l.hub = s; l.mini = sz.r; if(s.x < -60 || s.x > W + 60 || d < .03) return;
      l.orb.forEach(function(q, i){ var r = r0 + (i + 1) * gap, a = turn(q.f), x = s.x + r * Math.cos(a), y = s.y + r * Math.sin(a), pr = clamp(gap * .3, q.f >= 1 ? 2.1 : 1.8, 7); g.globalAlpha = .22 * d; g.strokeStyle = "#fff"; g.lineWidth = .7; hoop(s.x, s.y, r); if(q.f > 0){ g.globalAlpha = .7 * d; g.strokeStyle = q.c; g.lineWidth = 1.1; g.beginPath(); g.arc(s.x, s.y, r, turn(0), a); g.stroke(); }
        if(pr > 3.4){ g.globalAlpha = d; ball(x, y, pr, q.c, hash(l.id + i), s.x, s.y, d, still, "m" + l.id + i); } else { g.globalAlpha = d; g.fillStyle = q.c; dot(x, y, pr); } }); });
    /* the kinds inside the area he is in */
    if(place.area && !place.item) D.groups.forEach(function(q){ if(q.k !== place.area || q.n < 2) return; var at = [-P0 * .86, -P0 * .7, -P0 * .55, -2, C0 * .5].map(function(u){ var p = spot(q.v, u); return [X(p[0]), Y(p[1])]; }); ask("k" + q.g, q.g + " · " + q.n, 0, 0, {of:{group:q.g, k:q.k}, c:"#fff", s:13, w:700, al:"center", keep:1, pr:900, at:at}); });
    /* the areas */
    D.areas.forEach(function(a, k){
      if(!a.n) return; var L = lanes[k], at = [], u, p, x, y; if(lanePx(L.w, cam.N) > (cur.b - cur.t) * .9 && place.area === a.k) return;
      if(river()){ y = Y(spot(L.c, iX(cur.l + (small ? 26 : 60)))[1]); var tall = lanePx(L.w); at = [[cur.l + 10, y - Math.min(tall * .3, 60)], [cur.l + 10, y], [cur.l + 10, y + Math.min(tall * .3, 60)]]; }
      else for(var r = 1.04; r > cam.N * .5; r -= .04){ u = -PI / 2 + L.c * SEC + TW * (.6 - r); x = X(ar * r * Math.cos(u)); y = Y(r * Math.sin(u)); if(x > cur.l - 20 && x < cur.r + 20) at.push([x, y]); }
      ask("a" + k, a.n, 0, 0, {of:a, c:a.c, a:!place.area || place.area === a.k ? 1 : .55, s:small ? 14 : 17, w:800, al:river() ? "left" : "center", keep:!river(), pr:970, sub:a.sub && !small ? a.sub : 0, at:at}); });
    /* the goal */
    p = river() ? [C0, 4] : [0, 0]; var gx = X(p[0]), gy = Y(p[1]), gs = (4.5 + 2.2 * Math.pow(z, .4)) * (small ? .85 : 1.1), sh = D.share / 100;
    if(gx > -200 && gx < W + 200 && gy > -200 && gy < H + 200){ g.globalCompositeOperation = "lighter"; puff("#ffe9b8", gx, gy, gs * 7, .9); spikes(gx, gy, gs * (5 + 3 * sh) * (still ? 1 : .95 + .05 * Math.sin(T / 800)), .85, "#fff3d6"); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.fillStyle = "#fff"; dot(gx, gy, gs); ask("goal", D.goal || "My goal", gx, gy, {of:"goal", s:14, w:800, al:"center", keep:1, c:"#fff3d6", pr:1090, at:[[gx, gy + gs + 15], [gx, gy - gs - 15]]}); }
    if(main) sparks();
  }

  function sparks(){
    /* a star that was just lit: a burst, and its light runs to the goal */
    for(var k = fx.length; k--;){
      var f = fx[k], t = (T - f.t) / f.ms; if(t >= 1){ fx.splice(k, 1); continue; } if(t < 0) continue; if(f.tie){ tie(f, t); continue; } var s = f.s, x, y; if(f.v != null){ var fp = spot(f.v, 0); x = X(fp[0]); y = Y(fp[1]); } else { x = s.x; y = s.y; } var e = 1 - Math.pow(1 - t, 3), q, an, len, b, pp;
      g.globalCompositeOperation = "lighter"; puff(f.c, x, y, 40 + f.r * 1.5 * e, 1 - t); spikes(x, y, f.r * 1.3 * Math.sin(t * PI), 1 - t); g.globalAlpha = 1 - t; g.strokeStyle = f.c; g.lineWidth = 3 * (1 - t); hoop(x, y, f.r * e); g.fillStyle = "#fff";
      for(q = 0; q < 22; q++){ an = q * 2.4; len = f.r * (.5 + .7 * ((q * 37 % 11) / 11)) * e; g.globalAlpha = (1 - t) * .9; dot(x + Math.cos(an) * len, y + Math.sin(an) * len + 30 * t * t, 1.6 * (1 - t) + .3); }
      if(f.goal && s) for(q = 0; q < 14; q++){ b = clamp(t * 1.25 - q * .018, 0, 1); pp = spot(mix(s.l.v, river() ? 4 : s.l.v, b), mix(0, river() ? C0 : cam.C, b * b)); g.globalAlpha = (1 - q / 14) * (1 - Math.max(0, t - .8) * 5) * .9; g.fillStyle = "#fff3d6"; dot(X(pp[0]), Y(pp[1]), 3.4 * (1 - q / 14)); }
    }
  }

  /* A step that was just finished: its light runs to what was done before it, then a faint one shows the way to the next. */
  function tie(f, t){
    var a = smooth(0, .58, t), h = smooth(.55, .95, t), i, l = f.s && f.s.l, b, n, me, pts = [], p;
    if(D.system){ if(!ends) return; var c0 = [X(0), Y(0)]; if(ends.pastPts && t < .66) comet([[f.x, f.y]].concat(ends.pastPts), a, f.c, 7); if(ends.nextPts && h > 0) comet(ends.nextPts, h, "#ffffff", 4 * (1 - h * .5)); if(!ends.pastPts && t < .5) comet([[f.x, f.y], c0], a, f.c, 7); return; }
    if(!l || D.inside && !l.s.length) return; me = {v:l.v + f.s.w, u:uAt(f.s)}; b = before(l, f.s); n = after(l, f.s);
    if(b && t < .7){ for(i = 0; i <= 24; i++) pts.push(along(me, b, i / 24)); comet(pts, a, l.c, 6); if(a > .9){ p = pts[24]; puff(l.c, p[0], p[1], 26 * (1 - Math.abs(t - .62) * 8), .9); } }
    if(n && h > 0){ pts = []; for(i = 0; i <= 24; i++) pts.push(along(me, n, i / 24)); comet(pts, h, "#ffffff", 3.4); if(h > .8){ p = pts[24]; g.globalCompositeOperation = "source-over"; g.globalAlpha = (1 - h) * 4; g.strokeStyle = "#fff"; g.lineWidth = 1.5; hoop(p[0], p[1], 4 + 40 * (h - .8)); } }
  }

  /* ---------- a star and its planets ---------- */
  /* The orbit is a clock: nothing done stands at 1 o'clock, half way is near 7, and at 12 it is finished. The place is the truth, so a
     planet never runs round its orbit; it turns on itself, and its moons go round it. */
  function turn(f){ return -PI / 2 + TAU * (1 + 11 * clamp(f, 0, 1)) / 12; }
  var KIND = ["gas", "sea", "rock", "ice", "gas", "sea"];
  function ball(x, y, r, c, ph, lx, ly, dim, still, key, kind1){
    var d = Math.hypot(lx - x, ly - y) || 1, im = COSMOS.world(key + c + (kind1 || ""), {r:r, R:Math.min(2, R), c:c, seed:ph, kind:kind1 || KIND[Math.floor(ph * 6)], lx:(lx - x) / d, ly:(ly - y) / d, T:T, still:still, fast:moving}), k = r * im.width / (im.width - 2); g.globalAlpha = dim; g.drawImage(im, x - k, y - k, 2 * k, 2 * k);
  }
  /* The planet of his to-dos has rings. They pass behind it and in front of it, and its shadow falls on them away from the star. */
  function ring(x, y, r, c, sx, sy, dim, back){
    g.save(); g.translate(x, y); g.rotate(-.32); g.scale(1, .3); var w = Math.atan2(-(sx * Math.sin(.32) + sy * Math.cos(.32)) / .3, -(sx * Math.cos(.32) - sy * Math.sin(.32)));
    [[1.3, .1, .3], [1.42, .11, .75], [1.55, .05, .25], [1.63, .07, .55]].forEach(function(q){ g.strokeStyle = COSMOS.pale(c); g.lineWidth = Math.max(.5, q[1] * r);
      for(var i = 0; i < 24; i++){ var a = (back ? PI : 0) + i / 24 * PI, d = Math.abs(Math.atan2(Math.sin(a + .065 - w), Math.cos(a + .065 - w))); g.globalAlpha = dim * q[2] * (d < .5 ? .12 : d < .75 ? .55 : 1); g.beginPath(); g.arc(0, 0, r * q[0], a - .004, a + PI / 24 + .004); g.stroke(); } });
    g.restore();
  }
  function system(z, still, small, lit){
    var S = D.system, cx0 = X(0), cy0 = Y(0), base = by * z, rs = Math.min(64, .085 * base), dt = clamp(T - (system.at || T), 0, 100), foc = D.planets.filter(function(p){ return p.k === place.planet; })[0];
    system.at = T; if(!lit) puff(S.c, cx0, cy0, base, .25);
    /* the finish line at 12 and the hours */
    g.globalCompositeOperation = "source-over"; g.globalAlpha = .5; var lg = g.createLinearGradient(0, cy0, 0, cy0 - base); lg.addColorStop(0, "#fff6dc00"); lg.addColorStop(.25, "#fff6dcb0"); lg.addColorStop(1, "#fff6dc30"); g.fillStyle = lg; g.fillRect(cx0 - .7, cy0 - base * 1.02, 1.4, base);
    for(var h = 1; h < 12; h++){ var t = -PI / 2 + h * TAU / 12; g.globalAlpha = .22; g.fillStyle = "#fff"; dot(cx0 + ar * base * 1.03 * Math.cos(t), cy0 + base * 1.03 * Math.sin(t), h % 3 ? 1 : 1.8); }
    if(!foc) ask("h12", "Done", cx0, cy0 - base * 1.03 - 8, {al:"center", s:12, w:600, c:"#fff3d6", pr:860, a:.9});
    /* the star */
    g.globalCompositeOperation = "lighter"; var bt = still ? 1 : .96 + .04 * Math.sin(T / 900); puff(S.c, cx0, cy0, rs * 7 * bt, .75); puff("#fff3d6", cx0, cy0, rs * 2.6 * bt, .9); [[1, .00003, 3.1], [2, -.00002, 4.2]].forEach(function(v){ g.save(); g.translate(cx0, cy0); g.rotate(still ? v[0] : T * v[1]); g.globalAlpha = .75; g.drawImage(COSMOS.veil(S.c, v[0]), -rs * v[2], -rs * v[2], rs * v[2] * 2, rs * v[2] * 2); g.restore(); }); spikes(cx0, cy0, Math.min(120, rs * 3) * bt, foc ? .15 : .4, "#fff"); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; var sd = g.createRadialGradient(cx0, cy0, 0, cx0, cy0, rs * .66), sc = S.c; sd.addColorStop(0, "#ffffff"); sd.addColorStop(.62, "#fffaf0"); sd.addColorStop(.9, "#ffeccb"); sd.addColorStop(1, sc + "00"); g.fillStyle = sd; dot(cx0, cy0, rs * .68); if(rs > 9){ g.save(); g.translate(cx0, cy0); g.rotate(still ? 0 : T / 90000); g.drawImage(COSMOS.sun(S.c), -rs * .67, -rs * .67, rs * 1.34, rs * 1.34); g.restore(); }      // a star is a little darker and warmer at its edge
    if(!foc) ask("star", S.pct == null ? S.n : S.pct + "%", cx0, cy0 + rs * 1.35 + 10, {of:"star", al:"center", s:small ? 15 : 18, w:800, c:"#fff", pr:1000});
    D.planets.forEach(function(p){
      var to = p.v != null ? p.v : p.n ? p.done / p.n : 0; p.f = still ? to : p.f == null ? 0 : Math.abs(p.f - to) < .002 ? to : mix(p.f, to, 1 - Math.exp(-dt / 380)); if(p.f !== to) dirty = Math.max(dirty, 1);
      var on2 = foc === p, dim = foc && !on2 ? .4 : 1, a0 = turn(0), a1 = turn(p.f), ox = ar * p.or * base, oy = p.or * base, full = p.v != null ? p.v >= 1 : p.n && p.done === p.n, x = p.x = cx0 + ox * Math.cos(a1), y = p.y = cy0 + oy * Math.sin(a1), r = p.r = p.rw * base;
      g.globalAlpha = .2 * dim; g.strokeStyle = "#fff"; g.lineWidth = 1; g.beginPath(); g.ellipse(cx0, cy0, ox, oy, 0, 0, TAU); g.stroke();
      if(p.f > 0){ g.globalCompositeOperation = "lighter"; g.strokeStyle = p.c; [[7, .16], [2.6, .95]].forEach(function(q){ g.globalAlpha = q[1] * dim; g.lineWidth = q[0]; g.lineCap = "round"; g.beginPath(); g.ellipse(cx0, cy0, ox, oy, 0, a0, a1); g.stroke(); }); g.lineCap = "butt"; g.globalCompositeOperation = "source-over"; }
      if(x < -r * 5 || x > W + r * 5 || y < -r * 5 || y > H + r * 5) return;
      g.globalCompositeOperation = "lighter"; var sx = (cx0 - x) / (Math.hypot(cx0 - x, cy0 - y) || 1), sy = (cy0 - y) / (Math.hypot(cx0 - x, cy0 - y) || 1); puff(p.c, x + sx * r * .6, y + sy * r * .6, r * (full ? 2.6 : 1.9), (full ? .6 : .32) * dim);      // the air glows on the day side
      if(p.press){ t = still ? .4 : (T / 1900 + p.ph) % 1; g.globalCompositeOperation = "source-over"; g.globalAlpha = (1 - t) * .9 * dim; g.strokeStyle = "#fff"; g.lineWidth = 1.5; hoop(x, y, r + 3 + t * 12); }
      g.globalCompositeOperation = "source-over"; if(p.type === "todo") ring(x, y, r, p.c, sx, sy, dim, 1); ball(x, y, r, p.c, p.ph, cx0, cy0, dim, still, S.id + p.k, p.type === "wait" ? "rock" : p.type === "todo" ? "gas" : null); if(p.type === "todo") ring(x, y, r, p.c, sx, sy, dim, 0);
      if(full){ g.globalAlpha = .9 * dim; g.strokeStyle = "#fff6dc"; g.lineWidth = 1.5; hoop(x, y, r + 2.5); }
      /* the moons are its steps: lit when done, a ring when open, larger when other steps wait on them. Near by they stand still, in order from 12 */
      var ms = p.moons, n = ms.length, sp = p.spin || 0, goal = Math.round(sp / TAU) * TAU; p.spin = on2 || still ? (Math.abs(goal - sp) < .01 || still ? goal : mix(sp, goal, 1 - Math.exp(-dt / 180))) : sp + dt / 1000 * .22 * (p.ph > .5 ? 1 : .8);
      var mr = r * (on2 ? 2.35 : 1.75), one = clamp(mr * 2.4 / Math.max(6, n), 1.1, on2 ? 9 : 3.2); if(n){ g.globalAlpha = (on2 ? .25 : .12) * dim; g.strokeStyle = "#fff"; g.lineWidth = 1; hoop(x, y, mr); }
      ms.forEach(function(s, i){
        var a = -PI / 2 + p.spin + i / n * TAU, mx = s.x = x + mr * Math.cos(a), my = s.y = y + mr * Math.sin(a), q = one * (s.blocks ? 1.45 : 1), sel = place.step === s.id; g.globalAlpha = dim;
        if(q > 2.6){ if(s.done){ g.globalCompositeOperation = "lighter"; puff("#fff3d6", mx, my, q * 3, .5 * dim); g.globalCompositeOperation = "source-over"; } ball(mx, my, q, s.done ? "#e9e2d2" : "#6c6a80", hash(s.id), cx0, cy0, dim * (s.done ? 1 : .8), still, "o" + S.id + s.id + !!s.done, "rock"); if(!s.done){ g.globalAlpha = dim * .95; g.strokeStyle = s.press ? "#fff" : p.c; g.lineWidth = 1.4; hoop(mx, my, q + 2); } }
        else if(s.done){ g.globalCompositeOperation = "lighter"; puff(p.c, mx, my, q * 4, .8 * dim); g.globalCompositeOperation = "source-over"; g.globalAlpha = dim; g.fillStyle = "#fffdf6"; dot(mx, my, q * .8); } else { g.fillStyle = "#0b0911"; dot(mx, my, q); g.strokeStyle = s.press ? "#fff" : p.c; g.lineWidth = Math.min(2, q * .5); hoop(mx, my, q); }
        if(sel){ g.globalAlpha = 1; g.strokeStyle = "#fff"; g.lineWidth = 2; hoop(mx, my, q + 6); }
        if(on2){ var e = Math.cos(a) >= -.01 ? 1 : -1, tx = s.n.length > 24 ? s.n.slice(0, 23).trim() + "…" : s.n; var w = width(tx, 13, 600), bx0 = e > 0 ? mx + q + 8 : mx - q - 8 - w; ask("m" + s.id, tx, mx, my, {of:{moon:s, k:p.k}, c:s.done ? "#d7d3cc" : "#fff", s:13, w:600, keep:1, pr:700 - i + (sel ? 200 : 0), at:[[bx0, my], [bx0, my - 13], [bx0, my + 13], [mx - w / 2, my + (Math.sin(a) > 0 ? 1 : -1) * (q + 13)]]}); } });
      solids.push(Object.assign([x - r - 2, y - r - 2, x + r + 2, y + r + 2], {own:"pl" + p.k}));
      if(!foc || on2){
        var nm = fold(p.t, small ? 20 : 30), ss = small ? 13 : 15, far1 = (on2 ? r : n ? mr : p.type === "todo" ? r * 1.8 : r) + 8, rows = nm.slice(1).map(function(q){ return {t:q, s:ss, w:700, c:full ? "#fff3d6" : "#fff"}; }), cut = small ? 28 : 40;
        (p.say || []).forEach(function(q, i){ rows.push({t:q.length > cut ? q.slice(0, cut - 1).trim() + "…" : q, s:12, w:i || p.press && p.say.length < 2 ? 600 : 500, c:i ? "#e9e4d6" : SOFT}); });
        ask("pl" + p.k, nm[0], x, y, {of:{planet:p}, c:full ? "#fff3d6" : "#fff", s:ss, w:700, keep:1, rows:rows, least:nm.length, pr:on2 ? 990 : 880 - p.or, disc:{x:x, y:y, r:far1, to:on2 ? ["b", "a"] : full || Math.cos(a1) < 0 ? ["l", "b", "r", "a"] : ["r", "b", "l", "a"]}});
      }
    });
  }

  /* ---------- frames: it rests when nobody looks at it ---------- */
  function step(dt){
    var ks = ["l", "t", "r", "b"], off; if(reg && ks.some(function(k){ return cur[k] !== reg[k]; })){ off = 1 - Math.exp(-dt / 90); ks.forEach(function(k){ cur[k] = Math.abs(reg[k] - cur[k]) < .6 ? reg[k] : mix(cur[k], reg[k], off); }); frame(); }
    if(fly){
      pace = mix(pace, dt, .2); fly.p += fly.p ? Math.min(dt, Math.max(40, pace * 1.2)) : 12; var t = clamp(fly.p / fly.ms, 0, 1), e = t * t * t * (t * (6 * t - 15) + 10), a = fly.a, b = fly.b;      // its own clock: one slow picture makes the flight a little longer and never makes it jump; a device that is slow all the time still arrives on time
      cam.zx = Math.exp(mix(Math.log(a.zx), Math.log(b.zx), e)); cam.zy = Math.exp(mix(Math.log(a.zy), Math.log(b.zy), e)); ["N", "S", "C"].forEach(function(k){ cam[k] = mix(a[k], b[k], e); });
      var f = function(p, q, za, zb, z){ return Math.abs(za - zb) < 1e-3 ? mix(p, q, e) : mix(p, q, (1 / za - 1 / z) / (1 / za - 1 / zb)); }; cam.x = f(a.x, b.x, a.zx, b.zx, cam.zx); cam.y = f(a.y, b.y, a.zy, b.zy, cam.zy);
      if(t >= 1){ cam = b; fly = null; } dirty = 2;
    } else if(!ptr.size && Math.abs(vel.x) + Math.abs(vel.y) > .1){ cam.x -= vel.x / (bx * cam.zx); cam.y -= vel.y / (by * cam.zy); vel.x *= .93; vel.y *= .93; SHAPES[kind()].hold(cam); dirty = 2; }
  }
  /* The wheel, the keys and the last push of two fingers do not jump: what is left of the zoom runs out softly. */
  function slide(z, x, y){ glide = clamp(glide + z, -1.6, 1.6); glideAt = [x, y]; wheelAt = performance.now(); wake(); }
  function gliding(dt){
    if(!glide) return; if(skyStill.matches || Math.abs(glide) < .004){ var l = glide; glide = 0; zoomAt(glideAt[0], glideAt[1], Math.exp(l)); return settle(); }
    var q = glide * (1 - Math.exp(-dt / 85)); glide -= q; wheelAt = performance.now(); zoomAt(glideAt[0], glideAt[1], Math.exp(q));
  }
  /* A device that cannot keep up gives up what is seen least, one thing at a time, and it is remembered: the blur of the glass, then the sharpness
     of the gas, then the last third of the sharpness of the stars. */
  function easier(n){ lean = clamp(n, 0, 3); document.body.classList.toggle("s-lean", lean > 0); if(on.lean) on.lean(lean); }
  function loop(t){
    raf = 0; if(!st || !st.isConnected) return; if(document.hidden || st.hidden || !st.clientWidth || !st.clientHeight) return;
    var idle = calm || t - touched > 20000, busy = fly || glide || ptr.size || fx.length || dirty || morph || Math.abs(vel.x) + Math.abs(vel.y) > .1 || tv > 0 && tv < 1 || reg && (cur.t !== reg.t || cur.b !== reg.b || cur.r !== reg.r); if(idle && !busy) return; raf = requestAnimationFrame(loop);
    if($("sheet").classList.contains("on") && !busy || !busy && t - lastF < (skyStill.matches ? 1000 : 40)) return;
    var go = !!(fly || ptr.size || pinch || morph || glide || t - wheelAt < 200 || Math.abs(vel.x) + Math.abs(vel.y) > .1), dt = t - lastF;
    if(go && moving && dt < 400){ slow = dt > 45 ? slow + 1 : Math.max(0, slow - .5); if(slow > 16 && lean < 3){ slow = 0; easier(lean + 1); } } moving = go; q0 = Math.min(R, [1.5, 1.5, 1, .75][lean]);      // the same sharpness at rest and on the way, so nothing changes when he stops
    lastF = t; T = t; now = Date.now(); measureSoft(); gliding(Math.min(dt, 50)); step(Math.min(dt, 100)); bend(); if(go || dirty || t - gasAt > 700){ gas(); gasAt = t; } if(dirty) dirty--; draw(); if(on.drawn && lanes.length){ on.drawn(); on.drawn = null; }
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
  /* From one world to the other the camera stays where it is: what he sees does not jump, only what he can do there changes. */
  function set(m, host){
    var z, h, c; T = T || performance.now(); passed = false;
    if(m.system){
      if(D.system || D.inside){ carried = null; if(big && host) within(big, function(){ hushed = true; load(host); hushed = false; }); if(D.inside) cam = {x:0, y:0, zx:1, zy:1, N:.6, S:.42, C:9.9}; if(D.system && HOME && HOME.id !== m.system.id){ HOME = {id:m.system.id, k:m.system.k, an:1}; cam = {x:0, y:0, zx:1, zy:1, N:.6, S:.42, C:9.9}; fly = null; glide = 0; } return load(m); }
      if(host) load(host); big = grab(); big.place = {}; c = big.cam; big.cam = Object.assign({}, c); HOME = {id:m.system.id, k:m.system.k, an:c.zx / c.zy}; crossing = byHand(m.system.id); if(!crossing) glide = 0; fly = null; vel.x = vel.y = 0;
      var old = inner && inner.D.system.id === m.system.id ? inner.D : {areas:[], lines:[], dust:[]}; inner = null; D = old; place = {}; cam = {x:0, y:0, zx:1, zy:1, N:.6, S:.42, C:9.9}; load(m); frame();
      var w = grab(); give(big); frame(); trail(w); big = grab(); give(w); frame(); turned = true; return true;
    }
    if(m.inside){ near.t = 0; return load(m); }
    if(D.system && big){ crossing = byHand(""); if(!crossing) glide = 0; link(); inner = grab(); inner.cam = Object.assign({}, cam); fly = null; vel.x = vel.y = 0; give(big); big = null; place = {}; frame(); turned = true; }
    else if(D.inside && big){ give(big); big = null; place = {}; cam = SHAPES[kind()].views("all"); frame(); }
    return load(m);
  }
  /* True only when the zoom itself carried him over the edge of this star: then the camera stays in his hand. A tap or a link flies, however
     soon after a zoom it comes. */
  var hushed = false, carried = null; function byHand(to){ var c = carried; carried = null; return !!c && c.to === to && performance.now() - c.t < 1500; }
  function load(m){
    COSMOS.warm(m.areas.filter(function(a){ return a.n; }).map(function(a){ return a.c; }));
    var old = byKey, had = D.lines.length, pls = D.system && m.system && D.system.id === m.system.id ? D.planets : null, i, lit = [], done = [], ts = []; now = Date.now(); byKey = Object.create(null); D = m; D.groups = []; D.first = null;
    m.lines.forEach(function(l){ l.s.forEach(function(s){ ts.push(s.done || s.t); }); if(l.end) ts.push(l.end); });
    var re = m.reach || trReach(ts, now); WD = m.inside ? Math.max(.5, Math.min(re.back, re.ahead) / 3) : .5; WK = m.inside ? 7 / Math.asinh(Math.max(re.back, re.ahead) / WD) : 1; P0 = Math.ceil(warp(re.back) * 2) / 2; C0 = Math.ceil(warp(re.ahead) * 2) / 2 + .4;
    lanes = trLanes(m.areas.filter(function(a){ return a.n; }).map(function(a){ return m.lines.filter(function(l){ return l.k === a.k; }).length; })); if(m.system) lanes = m.areas.map(function(a, k){ return {c:k + .5, w:1}; }); while(lanes.length < m.areas.length) lanes.push({c:8, w:.01});      // the gas always has eight lanes; one without a name is dark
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
    if(had && !hushed && !calm && lit.length && lit.length < 6) lit.forEach(function(s, k){ light(s, k, done.indexOf(s.l) >= 0); });
    if(m.system){
      var top = Math.max.apply(null, m.planets.map(function(p){ return p.n; }).concat(1)), nn = m.planets.length, gap = .8 / nn;
      m.planets.forEach(function(p, k){
        p.or = .2 + gap * (k + 1) - gap * .12; p.rw = Math.min(.085, gap * (.24 + .3 * Math.sqrt(p.n / top))); p.ph = hash(m.system.id + p.k); var o = pls && pls.filter(function(q){ return q.k === p.k; })[0]; if(!o) return; p.f = o.f; p.spin = o.spin; p.x = o.x; p.y = o.y;
        p.moons.forEach(function(s){ var w = o.moons.filter(function(q){ return q.id === s.id; })[0]; if(w && (s.done && !w.done || s.sent && !w.sent)) won(p, s.n, w.x == null ? p : w, s.sent && !s.done); });
        if(!p.moons.length && p.x != null && (p.done > o.done || p.sent && !o.sent)) won(p, p.t, p, p.sent && p.done === o.done); });
    }
    frame(); if(pls && place.planet && m.planets.some(function(p){ return pls.some(function(q){ return q.k === p.k && (q.done !== p.done || q.n !== p.n); }); })) aim(1500); wake(); return !had;
  }
  /* something inside the star he is in was finished */
  function won(p, name, at, sent){
    var t = performance.now(), nx = null; fx.push({s:{x:at.x, y:at.y}, c:p.c, t:t, ms:1400, r:60}); if(!skyStill.matches) fx.push({tie:1, x:at.x, y:at.y, c:p.c, t:t + 250, ms:2800}); if(big) within(big, function(){ var l = D.lines.filter(function(q){ return q.id === HOME.id && (!HOME.k || q.k === HOME.k); })[0]; nx = l && !l.solo && after(l, null); });
    if(!D.system.quiet) chime(p.n > 1 && p.done === p.n ? [523.3, 659.3, 784, 1046.5] : [659.3, 784]); say(name, sent ? "Done by you. It joins the past when the PC has recorded it." : nx ? "Done. Next: " + nx.n : "Done", 3600);
  }
  function mean3(l){ return l.reduce(function(a, b){ return a + b.v; }, 0) / l.length; }
  function light(s, k, end){
    var N = [523.3, 587.3, 659.3, 784, 880, 1046.5], n = s.l.s.filter(function(z){ return z.done; }).length, now2 = performance.now(); fx.push({s:s, c:s.l.c, t:now2 + k * 200, ms:1500, r:end ? 130 : 80, goal:end}); if(!skyStill.matches) fx.push({tie:1, s:s, t:now2 + 350 + k * 200, ms:2600}); var nx = after(s.l, s);
    if(end){ if(!s.l.quiet) chime(N.concat(1318.5)); s.l.join = now2 + 900; s.l.s.forEach(function(q, i){ fx.push({s:q, c:s.l.c, t:now2 + 900 + i * Math.min(220, 3000 / s.l.s.length), ms:900, r:36}); }); say(s.l.n, "Finished. It stays in your sky.", 5200); }
    else { if(!s.l.quiet) chime([N[n % 5], N[n % 5 + 1]]); say(s.n, s.sent && !s.done ? "Done by you. It joins the past when the PC has recorded it." : nx && !s.l.solo ? "Done. Next: " + nx.n : D.left ? D.left + " left today" : "Today is clear", 3400); }
    wake();
  }
  function cheer(k){ var i = D.areas.map(function(a){ return a.k; }).indexOf(k); if(i < 0 || skyStill.matches) return; fx.push({v:lanes[i].c, c:D.areas[i].c, t:performance.now(), ms:1600, r:140}); wake(); }

  /* ---------- hands ---------- */
  var ptr = new Map(), down = null, pin = null;
  function free(){ if(cam.zx < 1.03 && cam.zy < 1.03 && cam.zx > .97 || !view) return; view = ""; if(on.view) on.view(""); }
  function zoomAt(x, y, k, ky){ var k0 = k; if(ghost || D.inside && passed && (pinch || performance.now() - passAt < 500)) return; fly = null; gone *= k;
    var P = D.system && place.planet && D.planets.filter(function(q){ return q.k === place.planet; })[0]; if(P && P.r){ x = P.x; y = P.y; if(k > 1){ var most = Math.min(cur.r - cur.l, cur.b - cur.t) * .36 / P.r; if(k > most) k = Math.max(1, most); } }      // near a planet the zoom holds on to it, and stops when it fills the view
    var u = iX(x), v = iY(y); if(P){ x += ((cur.l + cur.r) / 2 - x) * .22; y += ((cur.t + cur.b) / 2 - y) * .22; } cam.zx *= k; cam.zy *= river() ? (ky || k) : k; SHAPES[kind()].hold(cam); cam.x = u - (x - cx) / (bx * cam.zx); cam.y = v - (y - yc) / (by * cam.zy); SHAPES[kind()].hold(cam); free(); wake(); through(x, y, k0); }
  /* Coming near a star goes into it, going far from it leaves it. One pass for each gesture, so it never flickers between the two. */
  var passed = false, passAt = -1e9;
  function through(x, y, k){
    var t = performance.now(), best = null, bd = 1e9, p; if(calm || passed && (pinch || t - passAt < 500)) return; passed = false; if(Math.abs(k - 1) < 1e-4) return;
    function go(f, a, b){ passed = true; passAt = t; carried = {to:f === "into" ? a.id : "", t:t}; if(on[f]) on[f](a, b, x, y); }
    if(D.system || D.inside){
      if(k < 1 && cam.zx < (D.inside ? .5 : .12)) return go("out");
      if(D.inside) return; p = D.planets.filter(function(q){ return q.r > 30 && Math.hypot(q.x - x, q.y - y) < Math.max(90, q.r * 2); }).sort(function(a, b){ return b.r - a.r; })[0];
      if(k > 1 && p && p.k !== place.planet) on.planet(p.k); else if(k < 1 && place.planet){ p = D.planets.filter(function(q){ return q.k === place.planet; })[0]; if(!p || p.r < 24) on.planet(null); }
      return;
    }
    if(k < 1 || cam.zy < 2.4) return;
    D.lines.forEach(function(l){ if(!l.hub || !l.orb || l.thin < 95) return; var d = Math.hypot(l.hub.x - x, l.hub.y - y); if(d < bd){ bd = d; best = l; } });
    if(best && bd < Math.max(110, Math.min(W, H) * .3)) go("into", best, Object.assign({}, cam, {zx:cam.zx / 1.5, zy:cam.zy / 1.5}));
  }
  /* When the fingers lift (or the wheel rests): a clear move away from a star leaves it, a small one springs back. In an area it leads up. */
  function settle(){
    var net = gone; gone = 1; passed = false; if(ghost || calm || !on.out) return; var z = Math.sqrt(cam.zx * cam.zy);
    if(D.system || D.inside){ if(place.planet) return; if(z < (net < 1 || D.inside ? .86 : .12)) on.out(); else if(z < 1 || net < .97 && z < 2.4) goTo({x:0, y:0, zx:1, zy:1}, 420); }
    else if(rest && place.area && z < rest * .74) on.out();
  }
  /* One sky: on the way into a star the picture he leaves stays, grows with the camera and melts away while the planets open out of that very
     star. On the way out the planets shrink back into it. */
  var ghost = null, rest = 0, gone = 1, mute = false;
  function sizeOf(){ return D.system ? by * cam.zx * Math.max.apply(null, D.planets.map(function(p){ return p.or; }).concat(.3)) : Math.min(cur.r - cur.l, cur.b - cur.t) * .4 * cam.zx; }
  function leave(id){
    ghost = null; if(skyStill.matches || !W || calm) return; mute = true; bend(); gas(); draw(); mute = false;
    var q = Math.min(R, 1.25), c = document.createElement("canvas"), x, l = D.lines.filter(function(z){ return z.id === id; })[0], deep = D.system || D.inside, a = deep ? [X(0), Y(0)] : l && l.at && l.at.x != null ? [clamp(l.at.x, 0, W), clamp(l.at.y, 0, H)] : [cx, yc], m = deep ? sizeOf() : l && l.hub ? l.mini : 16;
    if(D.inside) a = [cx, yc]; c.width = W * q; c.height = H * q; x = c.getContext("2d"); x.drawImage(neb, 0, 0, c.width, c.height); x.drawImage(sky, 0, 0, c.width, c.height); ghost = {c:c, a:a, m:m, deep:!!deep};
    if(deep){ var k = document.createElement("canvas"), y = k.getContext("2d"), e; k.width = c.width; k.height = c.height; y.drawImage(c, 0, 0); y.globalCompositeOperation = "destination-in"; e = y.createRadialGradient(a[0] * q, a[1] * q, m * q * .5, a[0] * q, a[1] * q, m * q * 1.3); e.addColorStop(0, "#000"); e.addColorStop(1, "#0000"); y.fillStyle = e; y.fillRect(0, 0, k.width, k.height); ghost.k = k; }
  }
  function arrive(id){
    var G = ghost; if(!G) return; var b = fly ? fly.b : Object.assign({}, cam), a = Object.assign({}, b), u = 0, v = 0, l; cam = b; fly = null; G.inn = !!(D.system || D.inside);
    if(G.inn){ G.s0 = D.system ? clamp(G.deep ? 1.6 : G.m / sizeOf(), .03, 1.6) : .5; if(!D.system){ u = b.x; v = b.y; } }
    else { mute = true; bend(); draw(); mute = false; l = D.lines.filter(function(z){ return z.id === id; })[0]; if(l && l.at && l.at.x != null){ u = iX(l.at.x); v = iY(l.at.y); G.s0 = clamp(100 / Math.max(8, l.thin), 1.15, 9); } else { u = b.x; v = b.y; G.s0 = 1.6; } G.k1 = clamp(22 / G.m, .03, 1); }
    a.zx *= G.s0; a.zy *= G.s0; a.x = u - (G.a[0] - cx) / (bx * a.zx); a.y = v - (G.a[1] - yc) / (by * a.zy); cam = a; if(l && l.at && l.at.x != null){ mute = true; bend(); draw(); mute = false; a.y += (l.at.y - G.a[1]) / (by * a.zy); a.x += (l.at.x - G.a[0]) / (bx * a.zx); G.l = id; } G.u = u; G.v = v; G.z0 = a.zx; G.t = performance.now(); G.ms = 1050; fly = {a:Object.assign({}, a), b:b, p:0, ms:G.ms}; passed = false; fades = new Map(); wake();
  }
  function haunt(){
    var G = ghost, t = (performance.now() - G.t) / G.ms, x = X(G.u), y = Y(G.v), k, l = G.l && D.lines.filter(function(z){ return z.id === G.l; })[0]; if(l && l.at && l.at.x != null && t > .02){ x = l.at.x; y = l.at.y; } if(t >= 1){ ghost = null; dirty = 3; return; } dirty = 2; g.globalCompositeOperation = "source-over";
    function put(c, k, a){ if(a <= 0) return; g.globalAlpha = a; g.drawImage(c, x - G.a[0] * k, y - G.a[1] * k, W * k, H * k); }
    if(G.inn) put(G.c, Math.min(14, Math.max(1, cam.zx / G.z0)), 1 - smooth(.08, .62, t)); else { put(G.c, 1, 1 - smooth(0, .3, t)); if(G.k) put(G.k, mix(1, G.k1, smooth(0, .8, t)), 1 - smooth(.35, .85, t)); }
    g.globalAlpha = 1;
  }
  function pan(dx, dy){ if(ghost) return; fly = null; cam.x -= dx / (bx * cam.zx); cam.y -= dy / (by * cam.zy); SHAPES[kind()].hold(cam); wake(); }
  function hands(){
    sky.addEventListener("pointerdown", function(e){ if(e.button) return; if(e.isPrimary && pinch){ pinch = null; drop2(); } try{ sky.setPointerCapture(e.pointerId); }catch(x){} ptr.set(e.pointerId, {x:e.clientX, y:e.clientY}); if(e.isPrimary && ptr.size > 1){ ptr.clear(); ptr.set(e.pointerId, {x:e.clientX, y:e.clientY}); } if(!ghost) fly = null; glide = 0; vel.x = vel.y = 0; if(ptr.size === 1) down = {x:e.clientX, y:e.clientY, moved:false}; else { if(down) down.moved = true; pin = null; } wake(); });
    sky.addEventListener("pointermove", function(e){
      var p = ptr.get(e.pointerId); if(!p){ if(e.pointerType === "mouse"){ sky.style.cursor = hit(e.clientX, e.clientY) ? "pointer" : ""; wakeSoft(); } return; } var dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if(pinch){ if(down) down.moved = true; return; } if(ptr.size === 1){ if(!down.moved && Math.hypot(p.x - down.x, p.y - down.y) < 7) return; if(!down.moved){ down.moved = true; dx = p.x - down.x; dy = p.y - down.y; } pan(dx, dy); vel.x = mix(vel.x, dx, .5); vel.y = mix(vel.y, dy, .5); }
      else if(!fingers){ var a = Array.from(ptr.values()), d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), mx = (a[0].x + a[1].x) / 2, my = (a[0].y + a[1].y) / 2; if(pin){ pan(mx - pin.x, my - pin.y); zoomAt(mx, my, d / Math.max(1, pin.d)); } pin = {d:d, x:mx, y:my}; } });
    function up(e){ if(!ptr.delete(e.pointerId)) return; pin = null; if(skyStill.matches) vel.x = vel.y = 0; if(e.type === "pointerup" && !ptr.size && down && !down.moved) tap(e.clientX, e.clientY, e.timeStamp); if(ptr.size) down = {x:0, y:0, moved:true}; }
    sky.addEventListener("pointerup", up); sky.addEventListener("pointercancel", up);
    sky.addEventListener("wheel", function(e){ e.preventDefault(); slide(-clamp(e.deltaY * (e.deltaMode ? 20 : 1), -120, 120) * (e.ctrlKey ? .01 : .0028), e.clientX, e.clientY); }, {passive:false});
  }
  /* Two fingers mean the sky wherever they land: on it, on the glass, or one on each. */
  var pinch = null, fingers = typeof window !== "undefined" && "ontouchstart" in window;
  function grip2(e){ var a = e.touches[0], b = e.touches[1]; return {d:Math.max(24, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)), x:(a.clientX + b.clientX) / 2, y:(a.clientY + b.clientY) / 2}; }
  function free2(){ return !calm && st && !st.hidden && !$("sheet").classList.contains("on") && document.body.classList.contains("starry"); }
  document.addEventListener("touchstart", function(e){ if(e.touches.length !== 2 || !free2()) return; if(e.cancelable) e.preventDefault(); pinch = grip2(e); follow(e); glide = 0; passed = false; vel.x = vel.y = 0; if(down) down.moved = true; }, {passive:false});
  /* The fingers are followed on the things they landed on: the glass is drawn anew on the way, and what has left the page tells only its own listeners. */
  var HANDS = [], grabbed = [];
  function follow(e){ drop2(); for(var i = 0; i < e.touches.length; i++) if(grabbed.indexOf(e.touches[i].target) < 0) grabbed.push(e.touches[i].target); grabbed.forEach(function(q){ HANDS.forEach(function(h){ q.addEventListener(h[0], h[1], {passive:false}); }); }); }
  function drop2(){ grabbed.forEach(function(q){ HANDS.forEach(function(h){ q.removeEventListener(h[0], h[1], {passive:false}); }); }); grabbed = []; }
  HANDS.push(["touchmove", function(e){ if(!pinch || e.touches.length < 2) return; if(e.cancelable) e.preventDefault(); var n = grip2(e), y = Math.min(n.y, cur.b - 10); pan(n.x - pinch.x, n.y - pinch.y); zoomAt(n.x, y, n.d / pinch.d); n.at = performance.now(); n.y = y; n.v = mix(pinch.v || 0, Math.log(n.d / pinch.d) / Math.max(8, n.at - (pinch.at || n.at - 16)), .4); pinch = n; }]);
  ["touchend", "touchcancel"].forEach(function(k){ HANDS.push([k, function(e){ if(!pinch || e.touches.length > 1) return; var p = pinch; pinch = null; drop2(); if(!skyStill.matches && Math.abs(p.v || 0) > .0006 && performance.now() - p.at < 60) slide(clamp(p.v * 110, -.35, .35), p.x, p.y); else settle(); }]); });
  function wakeSoft(){ touched = performance.now(); if(!raf) raf = requestAnimationFrame(loop); }
  /* What lies under a finger: a name first, then the goal, then the nearest star. */
  function hit(x, y){
    var b = boxes.filter(function(q){ return q.of && x > q[0] - 4 && x < q[2] + 4 && y > q[1] - 8 && y < q[3] + 8; })[0], p = river() ? [C0, 4] : [0, 0], near = []; if(b) return b.of;
    if(D.system){ var best = null, bd = 1e9; D.planets.forEach(function(q){ if(q.k === place.planet) q.moons.forEach(function(s){ var d = Math.hypot(s.x - x, s.y - y); if(d < 24 && d < bd){ bd = d; best = {moon:s, k:q.k}; } }); var e = Math.max(0, Math.hypot(q.x - x, q.y - y) - q.r); if(e < 20 && e < bd){ bd = e; best = {planet:q}; } }); return best || (Math.hypot(x - X(0), y - Y(0)) < Math.max(24, .1 * by * cam.zy) ? "star" : null); }
    if(Math.hypot(x - X(p[0]), y - Y(p[1])) < 26) return "goal";
    D.lines.forEach(function(l){ l.s.forEach(function(s){ var d = Math.hypot(s.x - x, s.y - y); if(d < 24 && s.see > .3) near.push([d, s]); }); }); near.sort(function(a, c){ return a[0] - c[0]; }); if(!near.length) return null; if(tv > .5){ var nt = near.filter(function(q){ return q[1].tod; }); if(nt.length) return nt[0][1]; }      // with today lit, the finger means what is lit
    /* in a crowd the finger means the project he is in, then the area under it, not one star of many */
    if(near.length < 4 || place.item || near[0][0] < 5 && near[0][1].l.thin > 14) { var m = near.filter(function(q){ return own(q[1].l); }); return (place.item && m.length ? m : near)[0][1]; }
    return near[0][1].l.thin > 12 ? near[0][1].l : D.areas.filter(function(a){ return a.k === near[0][1].l.k; })[0];
  }
  function tap(x, y, at){ if(on.pick) on.pick(hit(x, y), at, x, y); }

  return {
    mount:function(stage, o){
      if(gl){ var ex = gl.getExtension("WEBGL_lose_context"); if(ex) ex.loseContext(); } on = o || {}; st = stage; sky = stage.querySelector("#sSky"); neb = stage.querySelector("#sGas"); g = sky.getContext("2d"); W = H = 0; reg = null; q0 = 1; fades = new Map(); fx = []; ptr = new Map(); down = pin = null; start(); hands();
      neb.addEventListener("webglcontextlost", function(e){ if(e.target !== neb) return; e.preventDefault(); prog = {}; wake(); }); neb.addEventListener("webglcontextrestored", function(){ prog = {}; wake(); }); cam = SHAPES[kind()].views("all"); view = "all"; place = {}; measure();
    },
    set:set, region:region,
    /* the background of the other pages: the same sky, whole, without a word on it, drawn once and then at rest */
    calm:function(v){ if(v == null || v === calm) return calm; calm = v; fx = []; inner = null; if(v){ if((D.system || D.inside) && big){ give(big); big = null; } place = {}; view = "all"; region({l:0, t:0, r:W || st.clientWidth, b:H || st.clientHeight}, true); cam = SHAPES[kind()].views("all"); fly = null; tv = 0; } dirty = 3; wake(); return calm; },
    /* where a thing stands on the screen: a line by its next star, an area by its name, or today */
    where:function(o){
      if(D.system) return [X(0), Y(0)];
      if(o.item){ var l = D.lines.filter(function(q){ return q.id === o.item; })[0], s = l && (l.next || l.s[l.s.length - 1]); return s && s.x != null ? [s.x, s.y] : null; }
      if(o.area){ var i = D.areas.map(function(a){ return a.k; }).indexOf(o.area), b = boxes.filter(function(q){ return q.key === "a" + i; })[0]; return b ? [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2] : null; }
      var p = river() ? [0, 5.5] : spot(4, 0); return [X(p[0]), Y(p[1])]; }, wake:wake, cheer:cheer, zoom:function(k){ slide(Math.log(k), cx, yc); }, lean:function(v){ if(v != null) easier(v); return lean; }, pan:pan,
    look:function(p, ms){ var was = JSON.stringify([place.area, place.group, place.item, place.next, place.planet]), nw = JSON.stringify([p.area, p.group, p.item, p.next, p.planet]); place = p; if(was !== nw || ms === 0 || turned) { turned = false; if(!p.area && !D.system) view = p.next ? "today" : view || "all"; if(crossing){ crossing = false; rest = 0; if(!p.area && !D.system) view = ""; if(on.view) on.view(view); wake(); return; } if(!p.keep || ms === 0) aim(ms === 0 ? 1 : 0); if(!p.keep){ var z9 = fly ? fly.b : cam; rest = p.area ? Math.sqrt(z9.zx * z9.zy) : 0; } if(on.view) on.view(view); } wake(); },
    view:function(v){ if(v) setView(v); return view; },
    leave:leave, arrive:arrive,
    to:function(c, v){ if(!fly && !skyStill.matches) return; goTo(c, 900); view = v || ""; if(on.view) on.view(view); wake(); },
    shape:function(k){
      if(!k || k === shape || !Object.prototype.hasOwnProperty.call(SHAPES, k)) return shape; if(D.system){ shape = k; if(big) big.cam = SHAPES[k].views("all"); if(HOME) HOME.an = 1; frame(); wake(); return shape; } D.lines.forEach(function(l){ l.s.forEach(function(s){ s.from = [s.x, s.y]; }); }); shape = k; fly = null; frame(); cam = SHAPES[k].views(view || "all"); var v = view; aim(1); if(fly){ cam = fly.b; fly = null; } view = v;
      if(!skyStill.matches && W) morph = performance.now(); wake(); return shape; },
    sound:function(v){ if(v != null) sound = v; return sound; },
    ok:function(){ return !!prog[shape]; }, when:when, hit:hit,
    /* for the tests: where things stand now */
    peek:function(){ return {shape:shape, view:view, cam:cam, flying:!!fly, morphing:!!morph, resting:!raf, region:cur, boxes:boxes, fx:fx.length, near:near, host:big && big.cam, lines:D.lines, areas:D.areas, planets:D.planets || null, at:function(l, s){ var z = D.lines.filter(function(q){ return q.id === l; })[0]; z = z && z.s.filter(function(q){ return q.id === s; })[0]; return z ? [z.x, z.y] : null; }}; }
  };
})();
document.addEventListener("visibilitychange", function(){ if(!document.hidden) SKY.wake(); });
