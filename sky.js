"use strict";
/* The scene behind the star page: one full-page 3D drawing on the graphics chip (WebGL, no library).
   The ten rings of the star run past the edges of the screen, so the whole page is the star; the years in view are
   bright and the later ones fade into the ground. star.js says what to show (skySet) and reads back where a tile is on
   the screen (skyAt) and what is under a finger (skyHit). Without WebGL the page still works: names, goal and cards
   are ordinary page elements placed by the same sums. */

var SKY = {cv:null, gl:null, on:false, t:0, last:0, busy:0, raf:0, each:null, px:0, py:0, tx:0, ty:0, rip:-9, ripC:[0, 0], sparks:[], flare:null, intro:0,
  now:{cx:0, cy:0, s:1, spin:0, tilt:20, zoom:1, open:0, tint:[0, 0, 0], lift:[0, 0, 0, 0, 0, 0, 0, 0]},
  to:{cx:0, cy:0, s:1, spin:0, tilt:20, zoom:1, open:0, tint:[0, 0, 0], lift:[0, 0, 0, 0, 0, 0, 0, 0]},
  kt:null, fold:0, foldTo:0, grow:0,
  st:[0, 0, 0, 0, 0, 0, 0, 0], gold:[0, 0, 0, 0, 0, 0, 0, 0], year:1,
  col:null, lvl:null, lv:0, lk:"", lkv:null};      // the game: a colour for each crystal, and the rank that colours the space (null: as before)
var SKY_P = 1700;                                                        // how far the eye is, in screen pixels
var SKY_LOOK = {
  dark:{b0:"#1a4a5a", b1:"#040d16", edge:"#0d2838", slab:"#133c50", line:"#b8923f", gold:"#f2c14e", eye:"#0a141e", amb:.50, top:1.12, off:.13, glow:.42, tint:.20},
  light:{b0:"#f7f1e2", b1:"#cdbf9d", edge:"#f3ebd9", slab:"#c3dad5", line:"#b18a34", gold:"#e3a92c", eye:"#fbf5e6", amb:.66, top:1.0, off:.34, glow:.30, tint:.12},
  mid:{b0:"#e6d6a8", b1:"#b59a5c", edge:"#ead9a9", slab:"#dcc78d", line:"#6b4d1a", gold:"#d99a1c", eye:"#f5e9c8", amb:.64, top:1.0, off:.34, glow:.28, tint:.12}};
var skyStill = window.matchMedia ? matchMedia("(prefers-reduced-motion:reduce)") : {matches:false};
function skyRgb(h){ var n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
/* The game paints from copies: SKY_LOOK and the area colours are never changed. A crystal goes from grey to its own colour
   with its rank; the space goes from a quiet, greyed look (Stone) through the plain one (Crystal) to a golden one (Crown). */
var SKY_GREY = {dark:"#56636d", light:"#a2abb0", mid:"#a69f8a"}, SKY_RANKMIX = [0, .30, .62, .92, 1];
var SKY_SPACE = {      // Stone and Crown for the dark scene, as approved; the other themes are worked out from their own look below
  s0:{b0:"#1b2a33", b1:"#05090d", gold:"#8f7a48", line:"#5d5a4c", slab:"#1b2a33", glow:.12},
  s4:{b0:"#6a5a2c", b1:"#0c2a35", edge:"#1c4a58", gold:"#ffd566", line:"#ffd778", slab:"#1b6a80", glow:1, off:.3}};
function skyHex2(v){ return ("0" + Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16)).slice(-2); }
function skyMixHex(a, b, t){ return "#" + skyMix(skyRgb(a), skyRgb(b), t).map(skyHex2).join(""); }
function skyGrey(h, t){ var c = skyRgb(h), y = .3 * c[0] + .59 * c[1] + .11 * c[2]; return skyMixHex(h, "#" + [y, y, y].map(skyHex2).join(""), t); }
function skyCrystal(hex, rank){ return skyMix(skyRgb(SKY_GREY[document.documentElement.dataset.theme] || SKY_GREY.dark), skyRgb(hex), SKY_RANKMIX[Math.max(0, Math.min(4, rank))]); }
function skyEnds(th, B){
  if(th === "dark" || !SKY_LOOK[th]) return [Object.assign({}, B, SKY_SPACE.s0), Object.assign({}, B, SKY_SPACE.s4)];
  var s0 = Object.assign({}, B), s4 = Object.assign({}, B);
  ["b0", "b1", "edge", "slab", "line", "gold"].forEach(function(k){ s0[k] = skyGrey(B[k], .6); });
  s0.glow = B.glow * .35;
  s4.b0 = skyMixHex(B.b0, "#ffe08a", .26); s4.line = skyMixHex(B.line, "#f2b834", .5); s4.gold = skyMixHex(B.gold, "#f5b82e", .5); s4.glow = Math.min(1, B.glow * 2.2);
  return [s0, s4];
}
/* The look for this theme at the level the star has reached, 0 (Stone) to 4 (Crown); 2 is the plain look. */
function skyLookNow(){
  var th = document.documentElement.dataset.theme, B = SKY_LOOK[th] || SKY_LOOK.dark;
  if(SKY.lvl == null) return B;
  var key = th + "|" + SKY.lv.toFixed(3); if(SKY.lk === key) return SKY.lkv;
  var E = skyEnds(th, B), lo = SKY.lv < 2, a = lo ? E[0] : B, b = lo ? B : E[1], t = lo ? SKY.lv / 2 : (SKY.lv - 2) / 2, o = Object.assign({}, B);
  Object.keys(b).forEach(function(k){ if(typeof b[k] === "string" && /^#/.test(b[k]) && /^#/.test(a[k])) o[k] = skyMixHex(a[k], b[k], t); else if(typeof b[k] === "number") o[k] = a[k] + (b[k] - a[k]) * t; });
  SKY.lk = key; SKY.lkv = o; return o;
}
/* The game's colours for the crystals and its rank for the space; null for both puts the plain look back. */
function skyGame(col, lvl){
  SKY.col = col;
  if(lvl == null) SKY.lvl = null; else { if(SKY.lvl == null || !skyOk()) SKY.lv = lvl; SKY.lvl = lvl; }
  skyWake();
}
function skyColAt(i){ return SKY.col && SKY.col[i] ? SKY.col[i] : skyRgb(LIFE_AREAS[i].c); }

/* ---------- the shapes ---------- */
function skyMid(R, q){ var h = R[q + 1] - R[q], a = Math.min(.40, .854 - .146 * R[q] / h - .06); return (R[q] + a * h) / Math.cos(Math.PI / 8); }
function skyKite(R, k, i){ var a = -90 + 45 * i, m = skyMid(R, k); return [pol(0, 0, R[k], a), pol(0, 0, m, a + 22.5), pol(0, 0, R[k + 1], a), pol(0, 0, m, a - 22.5)]; }
/* Each corner carries: place (3), which way it faces (3), its tile's middle (2), area, ring, part.
   Parts: 0 ground slab, 1 gem, 2 small star, 3 gold wheel, 4 gold inlay, 5 the eye. */
function skyMesh(){
  var R = sRadii(), V = [];
  function tri(a, b, c, mid, area, ring, part){
    var u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    var n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]) || 1;
    var out = n[0] * ((a[0] + b[0] + c[0]) / 3 - mid[0]) + n[1] * ((a[1] + b[1] + c[1]) / 3 - mid[1]) + n[2] * 30 < 0 ? -1 : 1;
    [a, b, c].forEach(function(p){ V.push(p[0], p[1], p[2], out * n[0] / l, out * n[1] / l, out * n[2] / l, mid[0], mid[1], area, ring, part); });
  }
  function at(p, z){ return p.map(function(q){ return [q[0], q[1], z]; }); }
  function band(lo, hi, mid, area, ring, part){ lo.forEach(function(p, j){ var j2 = (j + 1) % lo.length; tri(p, lo[j2], hi[j2], mid, area, ring, part); tri(p, hi[j2], hi[j], mid, area, ring, part); }); }
  function lid(p, z, mid, area, ring, part){ var c = [mid[0], mid[1], z]; p.forEach(function(q, j){ tri(c, q, p[(j + 1) % p.length], mid, area, ring, part); }); }
  function burst(mid, n, r, ri, rot){ var a = []; for(var j = 0; j < n * 2; j++) a.push(pol(mid[0], mid[1], j % 2 ? ri : r, rot + j * 180 / n)); return a; }
  for(var k = 0; k < 10; k++) for(var i = 0; i < 8; i++){
    var a = -90 + 45 * i, z = -k * 13, h = R[k + 1] - R[k], u = h / 45, c = pol(0, 0, (R[k] + R[k + 1]) / 2, a), K = skyKite(R, k, i);
    var f1 = k ? [pol(0, 0, R[k], a), pol(0, 0, skyMid(R, k - 1), a + 22.5), pol(0, 0, R[k], a + 45), pol(0, 0, skyMid(R, k), a + 22.5)] : [pol(0, 0, R[0], a), pol(0, 0, R[0], a + 45), pol(0, 0, skyMid(R, 0), a + 22.5)];
    var c1 = pol(0, 0, k ? (skyMid(R, k - 1) + skyMid(R, k)) / 2 : R[0] * 1.02, a + 22.5), s1 = shrinkTo(f1, c1, .93);
    band(at(f1, z - 9), at(s1, z - 1), c1, i, k, 0); lid(at(s1, z - 1), z + 1.5, c1, i, k, 0);
    var f2 = [pol(0, 0, R[k + 1], a), pol(0, 0, skyMid(R, k), a + 22.5), pol(0, 0, R[k + 1], a + 45)], c2 = [(f2[0][0] + f2[1][0] + f2[2][0]) / 3, (f2[0][1] + f2[1][1] + f2[2][1]) / 3], s2 = shrinkTo(f2, c2, .93);
    band(at(f2, z - 9), at(s2, z - 2), c2, i, k, 0); lid(at(s2, z - 2), z - 1, c2, i, k, 0);
    var k1 = shrinkTo(K, c, .98), k2 = shrinkTo(K, c, .90), k3 = shrinkTo(K, c, .56);
    band(at(k1, z - 9), at(k1, z + 3), c, i, k, 4); band(at(k1, z + 3), at(k2, z + 3.6), c, i, k, 4);
    band(at(k2, z + 3), at(k3, z + 5 + 9 * Math.min(u, 2.2)), c, i, k, 1); lid(at(k3, z + 5 + 9 * Math.min(u, 2.2)), z + 5 + 9.6 * Math.min(u, 2.2), c, i, k, 1);
    var b = burst(c, 8, h * .185, h * .1, a), top = z + 6 + 10 * Math.min(u, 2.2);
    band(at(b, top - 3), at(b, top + 1), c, i, k, 2); lid(at(b, top + 1), top + 5 * Math.min(u, 2.2), c, i, k, 2);
  }
  var O = [0, 0], w1 = burst(O, 16, 96, 84, 0), w2 = shrinkTo(w1, O, .95), e1 = burst(O, 24, 80, 80, 0), e2 = burst(O, 24, 75, 75, 0);
  band(at(w1, -8), at(w1, 12), O, 8, 0, 3); band(at(w1, 12), at(w2, 17), O, 8, 0, 3); band(at(w2, 17), at(shrinkTo(w1, O, .86), 19), O, 8, 0, 3);
  band(at(e1, 12), at(e1, 23), O, 8, 0, 3); band(at(e1, 23), at(e2, 21), O, 8, 0, 3); lid(at(e2, 20), 20, O, 8, 0, 5);
  return new Float32Array(V);
}

/* ---------- the drawing programs ---------- */
var SKY_BG = "uniform vec2 uRes,uC;uniform vec3 uB0,uB1,uGold,uTint;uniform float uGlow,uGR,uTintA;" +
  "vec3 ground(vec2 p){float d=distance(p,uC)/length(uRes);vec3 c=mix(uB0,uB1,smoothstep(0.,.62,d));c=mix(c,uTint,uTintA*(1.-smoothstep(.05,.6,d)));" +
  "float g=distance(p,uC)/uGR;return mix(c,uGold,uGlow*exp(-g*g));}";
var SKY_VS = "attribute vec3 aP,aN;attribute vec2 aM;attribute vec3 aK;" +
  "uniform vec2 uView,uAt;uniform vec2 uRipC;uniform float uS,uSpin,uTilt,uYaw,uT,uIntro,uZoom,uOpen,uYear,uRip,uP;uniform vec3 uCol[8];uniform float uSt[8],uAu[8],uLift[8];uniform vec3 uEdge,uSlab,uLine,uGoldV,uEye;" +
  "varying vec3 vC,vN;varying float vF,vG,vShine,vM;varying vec2 vL,vR;" +
  "vec3 turn(vec3 p,vec3 x,float a){float c=cos(a),s=sin(a);return p*c+cross(x,p)*s+x*dot(x,p)*(1.-c);}" +
  "void main(){vec3 p=aP,n=aN;vec2 o=aP.xy-aM;float i=aK.x,k=aK.y,part=aK.z,r=length(aM);int ix=int(min(i,7.)+.5);vec3 a=uCol[ix];" +
  "bool tile=part==1.||part==2.||part==4.;float mine=1.-step(.5,abs(k+1.-uYear)),st=uSt[ix],lit=0.;" +
  "vec3 ax=r>1.?vec3(aM/r,0.):vec3(1.,0.,0.);vec3 m=vec3(aM,-k*13.);vG=0.;float puff=0.;" +
  "vL=r>1.?vec2(dot(o,aM/r),dot(o,vec2(-aM.y,aM.x)/r))/(r*.17):o/85.;vM=part==0.||part==5.?0.:part==1.?2.:1.;if(part==2.)vM=uAu[ix]*mine;" +
  /* tiles come in ring by ring and settle flat */
  "float q=clamp(uIntro*2.4-k*.13-mod(i*3.,8.)*.05,0.,1.);q=1.-pow(1.-q,3.);if(part!=3.&&part!=5.){p.xy+=ax.xy*(1.-q)*(60.+r*.25);p.z-=(1.-q)*60.;}" +
  /* a touch sends a ring of light outward; nothing turns over */
  "if(tile){float w=(uT-uRip)*620.-distance(aM,uRipC),e=clamp(w/230.,0.,1.);puff=sin(e*3.1416)*.34;" +
  "p.z+=uLift[ix]*(mine>.5?30.:9.)*(1.-uOpen);p.xy=m.xy+(p.xy-m.xy)*(1.+uLift[ix]*(mine>.5?.10:.0));}" +
  "p.z+=sin(uT*.9-r*.012+i*.785)*2.4*(1.-uOpen);" +
  "float sp=part==3.?0.:uSpin;float c=cos(sp),s=sin(sp);p.xy=mat2(c,s,-s,c)*p.xy;n.xy=mat2(c,s,-s,c)*n.xy;vR=part==3.||part==5.?vec2(999.):p.xy;p*=uS;" +
  "c=cos(uTilt);s=sin(uTilt);p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);n=vec3(n.x,n.y*c-n.z*s,n.y*s+n.z*c);" +
  "c=cos(uYaw);s=sin(uYaw);p=vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s);n=vec3(n.x*c+n.z*s,n.y,n.z*c-n.x*s);" +
  "float w=(uP-p.z)/uP;vec2 xy=uAt*w+p.xy;gl_Position=vec4(xy.x/uView.x*2.-w,w-xy.y/uView.y*2.,-p.z/6000.*w,w);if(w<.12)gl_Position=vec4(2.,2.,2.,1.);" +
  "vec3 off=mix(uEdge,a,.24);vShine=.35;" +
  "if(part==0.)vC=uSlab;else if(part==1.){lit=mine*step(.5,st);vC=mix(off,mix(mix(uEdge,a,.6),a,step(1.5,st)),lit);vC=mix(vC,mix(uEdge,a,.6),(1.-step(uYear-1.5,k))*.8);vShine=.4+.6*lit;vG=lit*uLift[ix]*.25;}" +
  "else if(part==2.){lit=mine*step(.5,st);vC=mix(mix(off,uLine,.5),mix(vec3(1.,.98,.92),uGoldV,uAu[ix]),lit);vG=lit*(.10+.22*uAu[ix]*(.5+.5*sin(uT*2.4+i)));}" +
  "else if(part==4.){lit=mine*step(.5,st);vC=mix(mix(uEdge,uLine,.55),uGoldV,lit*.9);vG=lit*uLift[ix]*.3;}else if(part==3.){vC=uGoldV;vShine=.9;}else{vC=uEye;vShine=.1;}" +
  /* light runs out from the goal */
  "float wave=mod(uT*70.,560.),d=(r-wave)/34.;vG+=puff;if(part!=3.&&part!=5.)vG+=.13*exp(-d*d)*(1.-wave/640.)*(1.-uOpen);" +
  "float out1=max(0.,k-uZoom+1.);vF=k<uZoom-1.?1.:mix(1.,.56*pow(.76,out1-1.),clamp(out1,0.,1.));if(part==3.||part==5.)vF=1.;vF*=mix(1.,k<.5?1.:.34,uOpen)*clamp(q*1.6,0.,1.);vN=n;}";
/* An open area: a plate that unfolds from its tile, with columns of gems on it. Each corner carries its colour, and
   when it appears, how far it is from the hub and what it is (0 plain, 1 filled, 2 being worked on, 3 rewarded). */
var SKY_KV = "attribute vec3 aP,aN,aC,aX,aL;uniform vec2 uView,uAt,uAxis;uniform float uS,uTilt,uYaw,uT,uP,uFold,uGrow;varying vec3 vC,vN;varying float vF,vG,vShine,vM;varying vec2 vL,vR;" +
  "vec3 turn(vec3 p,vec3 x,float a){float c=cos(a),s=sin(a);return p*c+cross(x,p)*s+x*dot(x,p)*(1.-c);}" +
  "void main(){vec3 p=aP,n=aN;vL=aL.xy;vM=aL.z;vR=vec2(999.);float q=clamp(uGrow*2.6-aX.x,0.,1.);q=1.-pow(1.-q,3.);if(aX.x>0.)p.z-=(1.-q)*46.;p.z+=26.;" +
  "float a=(1.-uFold)*.5;p=turn(p,vec3(uAxis,0.),a)*(.12+.88*uFold);n=turn(n,vec3(uAxis,0.),a);p*=uS;" +
  "float c=cos(uTilt),s=sin(uTilt);p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);n=vec3(n.x,n.y*c-n.z*s,n.y*s+n.z*c);c=cos(uYaw);s=sin(uYaw);p=vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s);n=vec3(n.x*c+n.z*s,n.y,n.z*c-n.x*s);" +
  "float w=(uP-p.z)/uP;vec2 xy=uAt*w+p.xy;gl_Position=vec4(xy.x/uView.x*2.-w,w-xy.y/uView.y*2.,-p.z/6000.*w,w);vC=aC;vN=n;vF=smoothstep(0.,.35,uFold);" +
  "float d=(aX.y-mod(uT*210.,1100.))/46.;vG=aX.z>.5?.34*exp(-d*d):0.;if(aX.z>1.5&&aX.z<2.5)vG+=.22+.22*sin(uT*3.2);if(aX.z>2.5)vG+=.16+.16*sin(uT*2.1+aX.y);vShine=aX.x>0.?(aX.z>.5?1.:.3):.18;}";
var SKY_FS = "precision highp float;" + SKY_BG + "varying vec3 vC,vN;varying float vF,vG,vShine,vM;varying vec2 vL,vR;uniform float uAmb,uTop;uniform vec3 uSun;" +
  "uniform vec2 uShade;uniform float uT;" +
  /* a lattice of eight-pointed stars joined by lines, engraved on the open plate */
  "float khatim(vec2 p){vec2 c=abs(fract(p)-.5);float s=min(max(c.x,c.y),(c.x+c.y)*.7071)-.29,l=1.-smoothstep(.006,.03,abs(s));" +
  "l=max(l,step(.41,c.x)*(1.-smoothstep(.004,.024,c.y)));return max(l,step(.41,c.y)*(1.-smoothstep(.004,.024,c.x)));}" +
  "void main(){vec3 n=normalize(normalize(vN)+vec3(vL,0.)*(vM==3.?0.:.16));float d=max(dot(n,uSun),0.);vec3 r=2.*n.z*n-vec3(0.,0.,1.);float s=max(dot(r,uSun),0.),lum=uAmb+(uTop-uAmb)*d;vec3 c;" +
  /* what the metal and the gems see: a bright sky above, a dark floor, a window to one side */
  "float env=.12+.62*smoothstep(-.55,.85,-r.y)+.95*pow(s,7.)+.3*smoothstep(.42,.5,r.x)*(1.-smoothstep(.62,.72,r.x));" +
  "if(vM>.5&&vM<1.5){c=mix(vC*vec3(.46,.34,.24),vC*1.02,clamp(env,0.,1.05))+vec3(1.,.93,.78)*pow(s,48.)*.5*vShine;}" +
  "else if(vM>1.5&&vM<2.5){float a=atan(vL.y,vL.x),q=length(vL),f1=abs(fract(a*1.2732+q*.8+n.x*1.9)-.5)*2.,f2=abs(fract(a*.6366-q*1.3+n.y*2.3)-.5)*2.;" +
  "float cut=smoothstep(.15,.95,f1)*.6+smoothstep(.45,.9,f2)*.5;c=vC*(lum*.72+cut*.34*vShine);c+=vC*vC*(1.-smoothstep(.0,.9,q))*.45*vShine;" +
  "c=mix(c,vec3(1.),clamp((env-.55)*.55,0.,.5)*vShine);c+=vec3(1.,.97,.9)*pow(s,38.)*.8*vShine;vec2 g=floor(vL*9.);float h=fract(sin(dot(g,vec2(12.98,78.23)))*43758.5);c+=vec3(1.)*step(.955,h)*(1.-smoothstep(.05,.3,length(fract(vL*9.)-.5)))*pow(max(0.,sin(uT*1.7+h*170.+n.x*9.)),18.)*.6*step(.8,vShine);}" +
  "else{c=vC*lum+vec3(1.,.93,.78)*pow(s,30.)*vShine*.35;if(vM>2.5){float sweep=(vL.x+vL.y*.6-mod(uT*.16,2.6)+1.3)*4.5;c*=1.12-.5*length(vL);c=mix(c,uGold,khatim(vL*9.+.5)*(.11+.42*exp(-sweep*sweep)));}}" +
  /* the wheel throws a soft shadow on the ring around it */
  "c*=mix(.42,1.,smoothstep(86.,126.,length(vR-uShade)));" +
  "c+=uGold*vG;gl_FragColor=vec4(mix(ground(gl_FragCoord.xy),c,vF),1.);}";
/* Soft light around what is lit, and the sparks when something is done. Placed by the page, in screen pixels. */
var SKY_HV = "attribute vec4 aD,aE;uniform vec2 uView;uniform float uDpr;varying vec4 vE;void main(){gl_Position=vec4(aD.x/uView.x*2.-1.,1.-aD.y/uView.y*2.,0.,1.);gl_PointSize=min(aD.z*uDpr,900.);vE=vec4(aE.rgb,aD.w);}";
var SKY_HF = "precision mediump float;varying vec4 vE;void main(){float d=length(gl_PointCoord-.5)*2.,a=max(0.,1.-d);a=a*a*vE.a;gl_FragColor=vec4(vE.rgb*a,0.);}";
var SKY_DV = "attribute vec4 aD;uniform vec2 uView,uLook,uAt;uniform float uT,uDpr,uCR;varying float vA;void main(){float z=.35+aD.z*.65;" +
  "vec2 p=fract(vec2(aD.x+sin(uT*.05+aD.w*6.)*.02,aD.y-uT*.006*z)+uLook*z*.05);gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,.99,1.);gl_PointSize=(3.+9.*z*z)*uDpr;vA=(.25+.75*pow(.5+.5*sin(uT*(.6+aD.w)+aD.w*40.),3.))*z*smoothstep(.9,1.15,distance(p*uView,uAt)/uCR);}";
var SKY_DF = "precision mediump float;uniform vec3 uDust;varying float vA;void main(){vec2 p=abs(gl_PointCoord-.5)*2.;float s=max(0.,1.-(p.x+p.y)-6.*p.x*p.y);float a=s*vA*.8;gl_FragColor=vec4(uDust*a,a);}";
var SKY_GV = "attribute vec2 aQ;void main(){gl_Position=vec4(aQ,.999,1.);}";
var SKY_GF = "precision highp float;" + SKY_BG + "void main(){gl_FragColor=vec4(ground(gl_FragCoord.xy),1.);}";

function skyProg(gl, v, f, at){
  var p = gl.createProgram();
  [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function(x){ var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); gl.attachShader(p, s); if(!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error("shader: " + gl.getShaderInfoLog(s)); });
  at.forEach(function(n, i){ gl.bindAttribLocation(p, i, n); });
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error("program: " + gl.getProgramInfoLog(p));
  var u = Object.create(null), n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
  for(var i = 0; i < n; i++){ var nm = gl.getActiveUniform(p, i).name; u[nm.replace(/\[0\]$/, "")] = gl.getUniformLocation(p, nm); }
  return {p:p, u:u};
}
function skyBuild(){
  var gl = SKY.gl, buf = function(d){ var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; };
  SKY.tile = skyProg(gl, SKY_VS, SKY_FS, ["aP", "aN", "aM", "aK"]); SKY.dust = skyProg(gl, SKY_DV, SKY_DF, ["aD"]); SKY.kite = skyProg(gl, SKY_KV, SKY_FS, ["aP", "aN", "aC", "aX", "aL"]); SKY.halo = skyProg(gl, SKY_HV, SKY_HF, ["aD", "aE"]); SKY.bH = gl.createBuffer(); SKY.back = skyProg(gl, SKY_GV, SKY_GF, ["aQ"]);
  var m = skyMesh(), d = [], x = 7; for(var i = 0; i < 90 * 4; i++){ x = (x * 16807) % 2147483647; d.push(x / 2147483647); }
  SKY.n = m.length / 11; SKY.bT = buf(m); SKY.bK = gl.createBuffer(); if(SKY.kt) skyKiteLoad(); SKY.bD = buf(new Float32Array(d)); SKY.bQ = buf(new Float32Array([-1, -1, 3, -1, -1, 3]));
}
function skyOk(){ return !!SKY.gl && !SKY.lost; }
/* One canvas for the life of the page: it is put back each time the star opens, so graphics contexts never pile up. */
function skyMount(host){
  if(!SKY.cv){
    var c = SKY.cv = document.createElement("canvas"); c.className = "s-sky"; c.setAttribute("aria-hidden", "true");
    try{ SKY.gl = c.getContext("webgl", {antialias:true, alpha:false, powerPreference:"low-power"}); if(SKY.gl) skyBuild(); }
    catch(e){ SKY.gl = null; if(window.console) console.warn("The 3D scene is off: " + e.message); }
    c.addEventListener("webglcontextlost", function(e){ e.preventDefault(); SKY.lost = true; sRedraw(); });
    c.addEventListener("webglcontextrestored", function(){ SKY.lost = false; try{ skyBuild(); }catch(e){ SKY.gl = null; } sRedraw(); skyWake(); });
    document.addEventListener("visibilitychange", function(){ if(!document.hidden) skyWake(); });
    window.addEventListener("deviceorientation", function(e){ if(e.gamma == null || e.beta == null || !SKY.cv.isConnected) return; SKY.tx = Math.max(-1, Math.min(1, e.gamma / 28)); SKY.ty = Math.max(-1, Math.min(1, (e.beta - 45) / 32)); });
  }
  host.insertBefore(SKY.cv, host.firstChild);
  SKY.kt = null; SKY.fold = SKY.foldTo = 0; SKY.held = false;
  SKY.fresh = true; SKY.intro = skyStill.matches ? 1 : 0;
}
/* The plate and its columns. k: {base, axis, at, s, shape (the plate's corners), c, cols:[{segs, cap, star, c, on, part, gold, dim}],
   hub:{x, y, pct, c}}, in the 900 by 900 units that star.js draws the names in. */
function skyMix(a, b, t){ return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function skyKiteLoad(){
  var gl = SKY.gl, k = SKY.kt, L = skyLookNow(), V = [], bx = k.base[0], by = k.base[1], hx = k.hub.x, hy = k.hub.y;
  var gold = skyRgb(L.gold), edge = skyRgb(L.edge), line = skyRgb(L.line), eye = skyRgb(L.eye), plate = skyMix(edge, skyRgb(k.c), .12), X = [0, 0, 0], col = plate, mat = 1, loc = [450, 450, 900];
  function tri(a, b, c, m){
    var u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]) || 1;
    var o = n[0] * ((a[0] + b[0] + c[0]) / 3 - m[0]) + n[1] * ((a[1] + b[1] + c[1]) / 3 - m[1]) + n[2] * 60 < 0 ? -1 : 1;
    [a, b, c].forEach(function(p){ V.push(p[0] - bx, p[1] - by, p[2], o * n[0] / l, o * n[1] / l, o * n[2] / l, col[0], col[1], col[2], X[0], X[1], X[2], (p[0] - loc[0]) / loc[2], (p[1] - loc[1]) / loc[2], mat); });
  }
  function mid(p){ var m = [0, 0]; p.forEach(function(q){ m[0] += q[0] / p.length; m[1] += q[1] / p.length; }); return m; }
  function band(p, z, q, y, m){ p.forEach(function(a, i){ var j = (i + 1) % p.length, A = [a[0], a[1], z], B = [p[j][0], p[j][1], z], C = [q[j][0], q[j][1], y], D = [q[i][0], q[i][1], y]; tri(A, B, C, m); tri(A, C, D, m); }); }
  function lid(p, z, top, m){ p.forEach(function(a, i){ var b = p[(i + 1) % p.length]; tri([m[0], m[1], top], [a[0], a[1], z], [b[0], b[1], z], m); }); }
  function gem(p, h, c, rim, stuff){ var m = mid(p), a = shrinkTo(p, m, .88), b = shrinkTo(p, m, .5), far = 1; p.forEach(function(q){ far = Math.max(far, Math.hypot(q[0] - m[0], q[1] - m[1])); }); loc = [m[0], m[1], far]; mat = 1; if(rim){ col = rim; band(p, 0, p, h * .35, m); band(p, h * .35, a, h * .4, m); } else { col = c; band(p, 0, a, h * .4, m); } col = c; mat = stuff == null ? 2 : stuff; band(a, h * .4, b, h, m); lid(b, h, h * 1.04, m); }
  var m0 = mid(k.shape), s1 = shrinkTo(k.shape, m0, .975);
  col = gold; band(k.shape, -16, k.shape, 0, m0); band(k.shape, 0, s1, 1, m0); col = plate; band(s1, 1, shrinkTo(k.shape, m0, .945), -5, m0); mat = 3; lid(shrinkTo(k.shape, m0, .945), -5, -5, m0);
  k.cols.forEach(function(q, i){
    var c = skyRgb(q.c), soft = function(x){ return q.dim ? skyMix(plate, x, .28) : x; };
    q.segs.forEach(function(g, j){ var m = mid(g), on = j < q.on, now = j === q.on && q.part; X = [.25 + i * .05 + j * .16, Math.hypot(m[0] - hx, m[1] - hy), q.dim ? 0 : on ? 1 : now ? 2 : 0];
      gem(g, on ? 24 : now ? 17 : 7, soft(on ? c : now ? skyMix(edge, c, .62) : skyMix(edge, c, L.off)), soft(on || now ? gold : skyMix(edge, c, .5))); });
    var d = mid(q.cap); X = [.95 + i * .05, Math.hypot(d[0] - hx, d[1] - hy), q.gold && !q.dim ? 3 : 0];
    gem(q.cap, q.gold ? 22 : 9, soft(q.gold ? gold : skyMix(edge, line, .25)), soft(skyMix(edge, line, .9)), 1); mat = q.gold ? 0 : 1;
    col = soft(q.gold ? [1, .97, .86] : skyMix(edge, line, .8)); band(q.star, q.gold ? 20 : 8, q.star, q.gold ? 25 : 11, d); lid(q.star, q.gold ? 25 : 11, q.gold ? 31 : 14, d);
  });
  var H = [hx, hy], ring = function(r, a, b){ return [[hx + r * Math.cos(a), hy + r * Math.sin(a)], [hx + r * Math.cos(b), hy + r * Math.sin(b)]]; }, N = 60;
  X = [.05, 0, 0]; loc = [hx, hy, 80];
  for(var i = 0; i < N; i++){
    var a = (i / N - .25) * 2 * Math.PI, b = ((i + 1) / N - .25) * 2 * Math.PI, on = i < N * (k.hub.pct || 0) / 100, o = ring(80, a, b), q = ring(68, a, b), r = ring(56, a, b), z = on ? 26 : 13; mat = 1; X[2] = on ? 1 : 0; X[1] = i * 18;
    col = on ? skyRgb(k.hub.c) : skyMix(edge, line, .35); var P = function(e, h){ return [e[0], e[1], h]; };
    [[o, -5, o, z * .5], [o, z * .5, q, z], [q, z, r, z * .5], [r, z * .5, r, 0]].forEach(function(f){ tri(P(f[0][0], f[1]), P(f[0][1], f[1]), P(f[2][1], f[3]), H); tri(P(f[0][0], f[1]), P(f[2][1], f[3]), P(f[2][0], f[3]), H); });
    col = eye; mat = 0; X[2] = 0; tri([hx, hy, 4], P(r[0], 4), P(r[1], 4), H);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, SKY.bK); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.DYNAMIC_DRAW); SKY.nK = V.length / 15;
}
function skyKiteShow(k, fresh, still){
  if(!k){ SKY.foldTo = 0; skyWake(); return; }
  SKY.kt = k; SKY.foldTo = 1; if(fresh) SKY.fold = 0; if(!still) SKY.grow = 0; if(skyStill.matches){ SKY.fold = SKY.grow = 1; }
  if(skyOk()) skyKiteLoad();
  skyWake();
}
/* Where a place on the open plate is on the screen. */
function skyKiteAt(x, y, z){
  var k = SKY.kt, X = (x - k.base[0]) * k.s, Y = (y - k.base[1]) * k.s, Z = ((z || 0) + 26) * k.s, t = skyLean(), w = skyYaw(), y1 = Y * Math.cos(t) - Z * Math.sin(t), z1 = Y * Math.sin(t) + Z * Math.cos(t), x2 = X * Math.cos(w) + z1 * Math.sin(w), f = SKY_P / (SKY_P - (z1 * Math.cos(w) - X * Math.sin(w)));
  return [k.at[0] + x2 * f, k.at[1] + y1 * f];
}
function skyLean(){ return (9 - SKY.py * 7) * Math.PI / 180; }
/* What to show. Everything glides there; the first call after the page opens is placed at once. */
function skySet(o){
  Object.keys(o).forEach(function(k){ if(k in SKY.to) SKY.to[k] = o[k]; else SKY[k] = o[k]; });
  if("spin" in o){ var d = (o.spin - SKY.now.spin) % 360; SKY.to.spin = SKY.now.spin + (d > 180 ? d - 360 : d < -180 ? d + 360 : d); }
  if(SKY.fresh || skyStill.matches){ SKY.fresh = false; ["cx", "cy", "s", "spin", "tilt", "zoom", "open"].forEach(function(k){ SKY.now[k] = SKY.to[k]; }); SKY.now.tint = SKY.to.tint.slice(); SKY.now.lift = SKY.to.lift.slice(); }
  skyWake();
}
function skyWake(){ SKY.busy = Date.now() + 2500; if(!SKY.raf) SKY.raf = requestAnimationFrame(skyFrame); }
/* A ring of light runs out from the goal, or from one area's gem. */
function skyRipple(i){ if(!skyStill.matches){ SKY.rip = SKY.t; SKY.ripC = i == null ? [0, 0] : skyGem(i); skyWake(); } }
function skyGem(i){ var R = sRadii(), k = Math.min(SKY.year, 10) - 1; return pol(0, 0, (R[k] + R[k + 1]) / 2, -90 + 45 * i); }
/* Something is done: its gem flares and throws sparks. */
function skyCheer(i){
  if(i < 0 || skyStill.matches) return;
  skyRipple(i); var g = skyGem(i), c = skyAt(g[0], g[1], 20), col = skyColAt(i); SKY.flare = {i:i, t:SKY.t};
  if(SKY.sparks.length > 120) SKY.sparks = [];
  for(var k = 0; k < 34; k++){ var a = Math.random() * 6.283, v = 60 + Math.random() * 210; SKY.sparks.push({x:c[0], y:c[1], vx:Math.cos(a) * v, vy:Math.sin(a) * v - 60, t:SKY.t, life:.7 + Math.random() * .7, c:k % 3 ? col : [1, .82, .4]}); }
}
/* Sparks from any place on the screen. */
function skyBurst(x, y, col){
  if(skyStill.matches) return; if(SKY.sparks.length > 120) SKY.sparks = [];
  for(var k = 0; k < 30; k++){ var a = Math.random() * 6.283, v = 60 + Math.random() * 230; SKY.sparks.push({x:x, y:y, vx:Math.cos(a) * v, vy:Math.sin(a) * v - 70, t:SKY.t, life:.7 + Math.random() * .7, c:k % 3 ? col : [1, .82, .4]}); }
  skyWake();
}
function skyHalos(gain){
  var out = [], n = SKY.now, k = Math.min(SKY.year, 10) - 1, p, f;
  for(var i = 0; i < 8; i++) if(SKY.st[i] && SKY.intro > .6){
    f = SKY.flare && SKY.flare.i === i ? Math.exp(-(SKY.t - SKY.flare.t) * 1.5) : 0; var g = skyGem(i), c = skyColAt(i); p = skyAt(g[0], g[1], 14 - k * 13);
    out.push(p[0], p[1], (118 + 60 * n.lift[i] + 190 * f) * n.s, gain * ((.13 + .20 * n.lift[i]) * (1 - n.open * .5) + f * .8), c[0], c[1], c[2], 0);
  }
  if(SKY.kt && SKY.fold > .5) SKY.kt.cols.forEach(function(q){ if(q.gold && !q.dim){ p = skyKiteAt((q.cap[0][0] + q.cap[2][0]) / 2, (q.cap[0][1] + q.cap[2][1]) / 2, 24); out.push(p[0], p[1], 150 * SKY.kt.s, gain * SKY.grow * (.42 + .14 * Math.sin(SKY.t * 2.1)), 1, .8, .36, 0); } });
  SKY.sparks = SKY.sparks.filter(function(s){ return SKY.t - s.t < s.life; });
  SKY.sparks.forEach(function(s){ var t = SKY.t - s.t, e = 1 - t / s.life; out.push(s.x + s.vx * t, s.y + s.vy * t + 150 * t * t, 5 + 13 * e, Math.min(1, gain * 2) * e * 1.6, s.c[0], s.c[1], s.c[2], 0); });
  return out;
}
/* From the star's own plane to the screen: the same sums as the vertex program. */
function skyAt(x, y, z){
  var n = SKY.now, a = n.spin * Math.PI / 180, X = (x * Math.cos(a) - y * Math.sin(a)) * n.s, Y = (x * Math.sin(a) + y * Math.cos(a)) * n.s, Z = (z || 0) * n.s;
  var t = skyTilt(), w = skyYaw(), y1 = Y * Math.cos(t) - Z * Math.sin(t), z1 = Y * Math.sin(t) + Z * Math.cos(t), x2 = X * Math.cos(w) + z1 * Math.sin(w), z2 = z1 * Math.cos(w) - X * Math.sin(w), f = SKY_P / Math.max(200, SKY_P - z2);
  return [n.cx + x2 * f, n.cy + y1 * f];
}
function skyTilt(){ return (SKY.now.tilt - SKY.py * 7) * Math.PI / 180; }
function skyYaw(){ return SKY.px * 9 * Math.PI / 180; }
/* "goal", an area's number, or null */
function skyHit(x, y){
  var R = sRadii(), c = skyAt(0, 0, 20); if(Math.hypot(x - c[0], (y - c[1]) / Math.cos(skyTilt())) < 92 * SKY.now.s) return "goal";
  for(var k = 0; k < (SKY.to.open ? 1 : 10); k++) for(var i = 0; i < 8; i++){
    var p = skyKite(R, k, i).map(function(q){ return skyAt(q[0], q[1], -k * 13 + 4); }), inside = false;
    for(var a = 0, b = 3; a < 4; b = a++) if((p[a][1] > y) !== (p[b][1] > y) && x < (p[b][0] - p[a][0]) * (y - p[a][1]) / (p[b][1] - p[a][1]) + p[a][0]) inside = !inside;
    if(inside) return i;
  }
  return null;
}
function skyFrame(ms){
  SKY.raf = 0;
  if(!SKY.cv.isConnected || document.hidden) return;                      // another page is open: nothing is drawn
  if(Date.now() > SKY.busy + 45000) return;                               // left alone for a while: it rests until the next touch
  var calm = Date.now() > SKY.busy, gap = ms - SKY.last;
  if(!skyStill.matches || !calm) SKY.raf = requestAnimationFrame(skyFrame);
  if($("sheet").classList.contains("on")){ SKY.busy = Date.now(); return; }   // a form covers it; it moves again when the form closes
  if(calm && gap < 31) return;                                            // at rest: 30 pictures a second is enough
  var dt = Math.min(.05, Math.max(.001, gap / 1000)), n = SKY.now, to = SKY.to, e = 1 - Math.exp(-dt * 6.5), slow = 1 - Math.exp(-dt * 3);
  SKY.last = ms; if(!skyStill.matches) SKY.t += dt;
  SKY.intro = Math.min(1, SKY.intro + dt / 1.7);
  ["cx", "cy", "s", "tilt", "zoom", "open"].forEach(function(k){ n[k] += (to[k] - n[k]) * e; });
  if(!SKY.held) n.spin += (to.spin - n.spin) * e;
  for(var i = 0; i < 8; i++) n.lift[i] += (to.lift[i] - n.lift[i]) * e;
  for(i = 0; i < 3; i++) n.tint[i] += (to.tint[i] - n.tint[i]) * slow;
  if(SKY.lvl != null) SKY.lv = skyStill.matches || Math.abs(SKY.lvl - SKY.lv) < .003 ? SKY.lvl : SKY.lv + (SKY.lvl - SKY.lv) * slow * .5;      // the space changes colour over a second or two
  SKY.px += ((skyStill.matches ? 0 : SKY.tx + Math.sin(SKY.t * .31) * .22) - SKY.px) * slow; SKY.py += ((skyStill.matches ? 0 : SKY.ty + Math.cos(SKY.t * .24) * .2) - SKY.py) * slow;
  SKY.fold += (SKY.foldTo - SKY.fold) * (1 - Math.exp(-dt * (SKY.foldTo ? 5.5 : 9))); if(!SKY.foldTo && SKY.fold < .02) SKY.fold = 0;
  SKY.grow = Math.min(1, SKY.grow + dt / 1.5);
  if(skyOk()) skyPaint();
  if(SKY.each) SKY.each();
}
function skyPaint(){
  var gl = SKY.gl, c = SKY.cv, W = c.clientWidth, H = c.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1), n = SKY.now;
  if(!W || !H) return;
  if(c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)){ c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
  var L = skyLookNow(), dk = (SKY_LOOK[document.documentElement.dataset.theme] || SKY_LOOK.dark) === SKY_LOOK.dark, gold = skyRgb(L.gold);
  gl.viewport(0, 0, c.width, c.height); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  function ground(P){
    gl.useProgram(P.p); gl.uniform2f(P.u.uRes, c.width, c.height); gl.uniform2f(P.u.uC, n.cx * dpr, (H - n.cy) * dpr);
    gl.uniform3fv(P.u.uB0, skyRgb(L.b0)); gl.uniform3fv(P.u.uB1, skyRgb(L.b1)); gl.uniform3fv(P.u.uGold, gold); gl.uniform3fv(P.u.uTint, n.tint);
    gl.uniform1f(P.u.uGlow, L.glow); gl.uniform1f(P.u.uGR, 185 * n.s * dpr); gl.uniform1f(P.u.uTintA, L.tint * (1 + n.open));
  }
  function bind(b, l, stride){ gl.bindBuffer(gl.ARRAY_BUFFER, b); var o = 0; for(var i = 0; i < 5; i++) if(l[i]){ gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, l[i], gl.FLOAT, false, stride * 4, o * 4); o += l[i]; } else gl.disableVertexAttribArray(i); }
  var T = SKY.tile, u = T.u; ground(T);
  gl.uniform2f(u.uView, W, H); gl.uniform2f(u.uAt, n.cx, n.cy); gl.uniform1f(u.uS, n.s); gl.uniform1f(u.uSpin, n.spin * Math.PI / 180); gl.uniform1f(u.uTilt, skyTilt()); gl.uniform1f(u.uYaw, skyYaw());
  gl.uniform1f(u.uT, SKY.t); gl.uniform1f(u.uRip, SKY.rip); gl.uniform1f(u.uIntro, SKY.intro); gl.uniform1f(u.uZoom, n.zoom); gl.uniform1f(u.uOpen, n.open); gl.uniform1f(u.uYear, SKY.year); gl.uniform1f(u.uP, SKY_P); gl.uniform2f(u.uRipC, SKY.ripC[0], SKY.ripC[1]);
  gl.uniform3fv(u.uCol, [].concat.apply([], LIFE_AREAS.map(function(a, i){ return skyColAt(i); }))); gl.uniform1fv(u.uSt, SKY.st); gl.uniform1fv(u.uAu, SKY.gold); gl.uniform1fv(u.uLift, n.lift);
  gl.uniform3fv(u.uEdge, skyRgb(L.edge)); gl.uniform3fv(u.uSlab, skyRgb(L.slab)); gl.uniform3fv(u.uLine, skyRgb(L.line)); gl.uniform3fv(u.uGoldV, gold); gl.uniform3fv(u.uEye, skyRgb(L.eye)); gl.uniform1f(u.uAmb, L.amb); gl.uniform1f(u.uTop, L.top);
  var sx = -.45 + Math.sin(SKY.t * .23) * .3 + SKY.px * .4, sy = -.55 + SKY.py * .3, sz = .78, sl = Math.hypot(sx, sy, sz); gl.uniform3f(u.uSun, sx / sl, sy / sl, sz / sl); gl.uniform2f(u.uShade, -sx * 16, -sy * 16);
  bind(SKY.bT, [3, 3, 2, 3], 11); gl.drawArrays(gl.TRIANGLES, 0, SKY.n);
  if(SKY.kt && SKY.fold > 0){
    var q = SKY.kt, K = SKY.kite, v = K.u; ground(K); gl.uniform2f(v.uView, W, H); gl.uniform2f(v.uAt, q.at[0], q.at[1]); gl.uniform2f(v.uAxis, q.axis[0], q.axis[1]); gl.uniform1f(v.uS, q.s); gl.uniform1f(v.uTilt, skyLean()); gl.uniform1f(v.uYaw, skyYaw());
    gl.uniform1f(v.uT, SKY.t); gl.uniform1f(v.uP, SKY_P); gl.uniform1f(v.uFold, SKY.fold); gl.uniform1f(v.uGrow, SKY.grow); gl.uniform1f(v.uAmb, L.amb); gl.uniform1f(v.uTop, L.top); gl.uniform3f(v.uSun, sx / sl, sy / sl, sz / sl);
    bind(SKY.bK, [3, 3, 3, 3, 3], 15); gl.drawArrays(gl.TRIANGLES, 0, SKY.nK);
  }
  ground(SKY.back); bind(SKY.bQ, [2], 2); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
  var D = SKY.dust; gl.useProgram(D.p); gl.uniform2f(D.u.uView, W, H); gl.uniform2f(D.u.uLook, -SKY.px, -SKY.py); gl.uniform2f(D.u.uAt, n.cx, n.cy); gl.uniform1f(D.u.uCR, 96 * n.s); gl.uniform1f(D.u.uT, SKY.t); gl.uniform1f(D.u.uDpr, dpr); gl.uniform3fv(D.u.uDust, dk ? [1, .9, .66] : skyRgb(L.gold));
  bind(SKY.bD, [4], 4); gl.drawArrays(gl.POINTS, 0, 90);
  var h = skyHalos(dk ? 1 : .3); if(!h.length) return;
  gl.useProgram(SKY.halo.p); gl.uniform2f(SKY.halo.u.uView, W, H); gl.uniform1f(SKY.halo.u.uDpr, dpr);
  gl.bindBuffer(gl.ARRAY_BUFFER, SKY.bH); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(h), gl.DYNAMIC_DRAW); bind(SKY.bH, [4, 4], 8); gl.drawArrays(gl.POINTS, 0, h.length / 8);
}
