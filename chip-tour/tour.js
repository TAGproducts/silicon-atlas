// Look-around pictures wrapped on their own depth, so moving between stops has real perspective. Electrons are drawn live. Plain WebGL, no libraries.
(function () {
"use strict";
var $ = function (i) { return document.getElementById(i); }, cv = $("view"), HALF = 70, RAD = Math.PI / 180;
var gl = null, opt = { antialias: true, alpha: false, stencil: true, preserveDrawingBuffer: /shot/.test(location.search) };
try { gl = cv.getContext("webgl", opt) || cv.getContext("experimental-webgl", opt); } catch (e) {}
if (!$("play")) { var pb = document.createElement("button"); pb.type = "button"; pb.id = "play"; pb.innerHTML = "<i></i>Play tour"; $("go").insertBefore(pb, $("go").firstChild); }   // a browser may still hold an older copy of the page
if (!gl) { $("wait").textContent = "This browser can't show 3D. Try the page on your phone."; return; }
var CH = DESIGNS, STOPS = [], calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
CH.forEach(function (c, i) { c.stops.forEach(function (st, j) { st.ch = i; st.n = j; st.world = st.world || c.id; STOPS.push(st); }); });
var bigOk = gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4096, aniso = gl.getExtension("EXT_texture_filter_anisotropic");

function prog(v, f) {
  var p = gl.createProgram();
  [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (q) {
    var s = gl.createShader(q[0]); gl.shaderSource(s, q[1]); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s);
  });
  gl.linkProgram(p); p.a = {}; p.u = {};
  var i, n; for (i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) { n = gl.getActiveAttrib(p, i).name; p.a[n] = gl.getAttribLocation(p, n); }
  for (i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { n = gl.getActiveUniform(p, i).name; p.u[n] = gl.getUniformLocation(p, n); }
  return p;
}
var BEND = "vec4 bend(vec4 q){return q;}";
var SCENE0 = prog(
 BEND + "attribute vec3 p;attribute vec2 t;uniform mat4 m;uniform vec3 home;varying vec2 v;varying float d;void main(){v=t;d=length(p-home);gl_Position=bend(m*vec4(p,1.));}",
 "precision mediump float;varying vec2 v;varying float d;uniform sampler2D a,b;uniform float k,al;void main(){float w=clamp(k*1.7-min(d,70.)/100.,0.,1.);w=w*w*(3.-2.*w);gl_FragColor=vec4(mix(texture2D(a,v).rgb,texture2D(b,v).rgb,w),al);}");
var BEAD = prog(
 BEND + "attribute vec3 h,q;attribute vec2 c;attribute vec2 s;uniform mat4 m;uniform vec2 px;uniform float foc;varying vec2 v;varying vec3 z;void main(){vec4 H=bend(m*vec4(h,1.)),Q=bend(m*vec4(q,1.));float w=max(H.w,.05);float r=s.x*foc/w;float rr=max(r,1.1);vec2 a=H.xy/w,b=Q.xy/max(Q.w,.05);vec2 e=(b-a)*vec2(px.x,px.y);float L=length(e);vec2 u=L>.001?e/L:vec2(0.,1.);vec2 n=vec2(-u.y,u.x);float ex=rr+1.5;float fw=max(L,rr)+1.5;vec2 o=c.x<0.?-u*ex:u*fw;o+=n*c.y*ex;v=vec2(c.x<0.?-ex:fw,c.y*ex)/rr;z=vec3(rr,L/rr,s.y*min(1.,.35+r/1.1*.65));gl_Position=vec4((a+o/px)*H.w,H.z-.004*H.w,H.w);if(H.w<.4||Q.w<.2)gl_Position=vec4(2.,2.,2.,1.);}",
 "precision mediump float;varying vec2 v;varying vec3 z;uniform float fire;void main(){float r=length(v),aa=1./z.x;float head=1.-smoothstep(1.-aa,1.+aa*.6,r);float u=clamp(v.x/max(z.y,.01),0.,1.);float w=.40*pow(1.-u,.85);float tail=(v.x>0.?1.:0.)*(1.-smoothstep(w-aa*.5,w+aa,abs(v.y)))*(1.-u*u)*.85;vec3 core=mix(vec3(.86,.94,1.),vec3(.30,.60,1.),smoothstep(.12,.72,r));core=mix(core,vec3(.05,.17,.42),smoothstep(.74,.90,r)*step(4.,z.x));vec2 g=v-vec2(-.38,.36);core+=vec3(.55)*(1.-smoothstep(.05,.16,length(g)))*step(7.,z.x);vec3 col=mix(vec3(.38,.66,1.),core,head);col=mix(col,vec3(1.,col.g*.72+.05,col.r*.55),fire);float al=max(head,tail)*z.z;gl_FragColor=vec4(col*al,al);}");

var ARC = prog(
 BEND + "attribute vec3 p;attribute vec2 w;uniform mat4 m;varying vec2 v;void main(){v=w;gl_Position=bend(m*vec4(p,1.));}",
 "precision mediump float;varying vec2 v;void main(){float d=abs(v.x),c=1.-smoothstep(.13,.24,d),h=1.-smoothstep(.20,.40,d),g=(1.-d)*(1.-d)*(1.-d)*.5;vec3 k=vec3(1.,.36,.06)*g;k=mix(k,vec3(1.,.55,.12),h);k=mix(k,vec3(1.,.95,.82),c);gl_FragColor=vec4(k,max(h,c))*v.y;}");

// ---------- files
var cache = {};
function get(url, size, cb) {
  var c = cache[url] || (cache[url] = { cbs: [], img: null, got: 0, all: size });
  if (c.img) { cb(c.img); return c; }
  c.cbs.push(cb); if (c.x) return c;
  var x = c.x = new XMLHttpRequest(); x.open("GET", url); x.responseType = "blob";
  x.onprogress = function (e) { c.got = e.loaded; if (e.lengthComputable) c.all = e.total; showWait(); };
  x.onerror = function () { c.x = null; c.bad = 1; showWait(); };
  x.onload = function () {
    if (x.status && x.status >= 400) return x.onerror();
    var i = new Image(), u = URL.createObjectURL(x.response);
    i.onload = function () { c.img = i; c.got = c.all; var q = c.cbs; c.cbs = []; q.forEach(function (f) { f(i); }); };
    i.onerror = x.onerror; i.src = u;
  };
  x.send(); return c;
}
function texture(img, old) {
  var t = old || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  return t;
}
function shell(st, img) {                                   // the picture's shape in space, from its distance map
  var W = img.naturalWidth, H = img.naturalHeight, c = document.createElement("canvas"); c.width = W; c.height = H;
  var g = c.getContext("2d"); g.drawImage(img, 0, 0); var a = g.getImageData(0, 0, W, H).data, parts = [], ROW = 120, j0, i, j;
  for (j0 = 0; j0 < H - 1; j0 += ROW) {
    var n = Math.min(ROW, H - 1 - j0), P = new Float32Array((n + 1) * W * 5), I = new Uint16Array(n * (W - 1) * 6), k = 0;
    for (j = 0; j <= n; j++) for (i = 0; i < W; i++) {
      var o = ((j0 + j) * W + i) * 4, d = Math.exp((a[o] * 256 + a[o + 1]) / 65535 * 7), la = (st.lat[1] + (st.lat[0] - st.lat[1]) * (j0 + j) / (H - 1)) * RAD, lg = (-HALF + 2 * HALF * i / (W - 1) - st.yaw) * RAD;
      P[k++] = st.cam[0] + d * Math.sin(lg) * Math.cos(la); P[k++] = st.cam[1] + d * Math.cos(lg) * Math.cos(la); P[k++] = st.cam[2] + d * Math.sin(la);
      P[k++] = i / (W - 1); P[k++] = (j0 + j) / (H - 1);
    }
    for (k = 0, j = 0; j < n; j++) for (i = 0; i < W - 1; i++) { var q = j * W + i; I[k++] = q; I[k++] = q + 1; I[k++] = q + W; I[k++] = q + W; I[k++] = q + 1; I[k++] = q + W + 1; }
    var vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, P, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); parts.push([vb, ib, I.length]);
  }
  var DD = new Float32Array(W * H); for (i = 0; i < W * H; i++) DD[i] = Math.exp((a[i * 4] * 256 + a[i * 4 + 1]) / 65535 * 7); st.dd = { a: DD, w: W, h: H }; return parts;
}
function parts(st) { return st.b ? [st, st.b] : [st]; }          // a side-by-side stop holds two designs seen from one camera
function load(st, cb) {                                      // small pictures first, sharp ones swapped in after
  if (st.ready) { if (cb) cb(); return; }
  if (cb) (st.cbs = st.cbs || []).push(cb); if (st.busy) return; st.busy = 1; st.want = [];
  var P = parts(st), left = P.length * 3;
  P.forEach(function (p) {
    p.cam = st.cam; p.lat = st.lat; p.yaw = st.yaw; p.im = {};
    var got = function (k) { return function (i) {
      p.im[k] = i; if (--left) return;
      P.forEach(function (p) { p.mesh = p.mesh || shell(p, p.im.dep); p.ton = texture(p.im.on); p.toff = texture(p.im.off); }); st.ready = 1; st.busy = 0;
      var q = st.cbs || []; st.cbs = []; q.forEach(function (f) { f(); });
    }; };
    st.want.push(get("img/" + (p.shape || p.key) + "-depth.png", 1e5, got("dep")), get("img/" + (p.kon || p.key + "-on") + "-small.jpg", 4e5, got("on")), get("img/" + (p.koff || p.key + "-off") + "-small.jpg", 4e5, got("off")));
  });
  showWait();
}
function sharp(st) {                                         // full-size picture for the state on screen, then the other one
  if (!bigOk || !st || !st.ready) return; var k = isOff ? "off" : "on", o = isOff ? "on" : "off", P = parts(st);
  P.forEach(function (p) {
    if (p["big" + k]) return;
    get("img/" + (p["k" + k] || p.key + "-" + k) + ".jpg", 1.6e6, function (i) {
      if (!st.ready || st !== cur && st !== nxt) return; texture(i, p["t" + k]); p["big" + k] = 1;
      if (st.b) { if (p["big" + o] && isOff === (k === "off")) { texture(p.im[o], p["t" + o]); p["big" + o] = 0; } }
      else if (!p["big" + o]) get("img/" + (p["k" + o] || p.key + "-" + o) + ".jpg", 1.6e6, function (i) { if (st.ready && st === cur) { texture(i, p["t" + o]); p["big" + o] = 1; } });
    });
  });
}
function drop(st) { if (!st || !st.ready) return; parts(st).forEach(function (p) { gl.deleteTexture(p.ton); gl.deleteTexture(p.toff); p.ton = p.toff = null; p.bigon = p.bigoff = 0; }); st.ready = 0; }

// ---------- electrons
var quad, qbuf = gl.createBuffer(), ibuf = gl.createBuffer(), F = 10, MAXB = 3400;
function rnd(a, b) { return a + Math.random() * (b - a); }
function route(pts) { var L = [0], i; for (i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.sqrt(Math.pow(pts[i][0] - pts[i - 1][0], 2) + Math.pow(pts[i][1] - pts[i - 1][1], 2))); return { p: pts, L: L, len: L[L.length - 1] }; }
var WALL = route([[2.8, -6.45], [7.3, -6.45], [8.2, -6.9], [8.5, -8], [8.5, -25.8], [8.75, -27.4], [9.3, -28.8], [10, -30.2]]);
var FAN = []; (function () {
  for (var q = 0; q < 24; q++) {
    var sp = -10 + 14.2 * q / 23, x0 = 10.2 + sp * .25, base = [[8.53, -26], [9.4, -28.3], [x0, -31.6]], i, f;
    for (i = 1; i <= 10; i++) { f = i / 10; base.push([x0 + sp * (1 - (1 - f) * (1 - f)) * .75, -31.6 - f * 44]); }
    FAN.push([route(base), route([[3.1, -3], [6.5, -3.3], [8.1, -4.2], [8.53, -6], [8.53, -24]].concat(base))]);
  }
})();
function deep(sj, bw, end) {                                      // planar and superjunction: along the surface, through the neck, down the drift layer
  var o = [], q, i; for (q = 0; q < 24; q++) {
    var u = q / 23, xe = bw + .5 + u * (18 - bw - .6), se = 10.5 + bw - 12.7, lo = sj ? 10 : 1, xt = lo + u * (17.8 - lo), n = sj ? 7 : 16, k = sj ? 2 : 4, p = [[4.6, -.7], [se - .6, -.6], [bw - .2, -.55], [xe - Math.min(.7, (18 - bw) * .3), -.8], [xe, -1.9], [xe, -8]];
    for (i = 1; i < n; i++) p.push([xe + (xt - xe) * (1 - Math.exp(-i / k)), -9 - i * 2.6]); p = p.filter(function (v) { return v[1] > end + 3; }); p.push([xt, end]); o.push(route(p));
  } return o;
}
// kinds of flow: n beads, r size, v speed, y how far in front of the cut they run, cells across
var FLOW = {
  trench: { n: 1900, r: [.17, .26], v: [4, 7.5], make: function (b, i) {
    if (i < 1050) { var u = Math.random(); b.y = u < .8 ? .4 + 120 * Math.pow(u / .8, 1.5) : rnd(100, 420); b.r = WALL; b.s = Math.random() < .5 ? -1 : 1; b.cx = 0; b.dx = rnd(0, .22); b.wall = 1; b.wait = i % 9 === 0; }
    else { b.y = rnd(-.95, -.55); var k = Math.random() < .55 ? Math.floor(rnd(0, 2)) : Math.floor(rnd(-2, 3)); b.cx = k * 28; b.s = Math.random() < .5 ? -1 : 1; b.r = FAN[Math.floor(Math.random() * 24)][k ? 1 : 0]; b.dx = rnd(-.15, .15); } } },
  planar: { n: 330, bw: 12.7 }, sj: { n: 1220, bw: 12.7, sj: 1 }, planarNear: { n: 230, bw: 12.7, near: 1 }, sjNear: { n: 720, bw: 12.7, sj: 1, near: 1 }, neckNear: { n: 60, bw: 16.2, near: 1, slow: .5 },
  corner: { n: 70, fire: 1, at: [[17.6, -2.9, -29.1]], reach: 5 }, balance: { n: 190, fire: 1, at: [-108, -72, -36, 0, 36, 72, 108].map(function (x) { return [x, -4.5, -120]; }), reach: 15 }
};
["planar", "sj", "planarNear", "sjNear", "neckNear"].forEach(function (k) {
  var f = FLOW[k], R = deep(f.sj, f.bw, f.near ? -46 : -134); f.r = f.near ? [.22, .34] : [.5, .75]; f.v = f.near ? [5, 9] : [14, 25];
  f.make = function (b) { var c = f.near ? 1 : 5; b.cx = Math.floor(rnd(-c, c + 2 - (f.near ? 0 : 1))) * 36; b.s = Math.random() < .5 ? -1 : 1; b.r = R[Math.floor(Math.random() * 24)]; b.y = f.near ? rnd(-1.6, -1) : rnd(-3.4, -2.4); b.dx = rnd(-.3, .3); };
});
function seed(f, b, i, fresh) {
  if (f.fire) { var p = f.at[i % f.at.length], a = rnd(-Math.PI, .25 * Math.PI); b.o = p; b.vx = Math.cos(a); b.vz = Math.sin(a); b.vy = -rnd(0, .8); b.v = rnd(.5, 1) * f.reach; b.d = -rnd(0, 2.2); b.q = rnd(.06, .13) * f.reach / 5 * (f.reach > 9 ? 1.5 : 1); b.live = 1; b.g = 1; return; }
  f.make(b, i); b.d = b.wait && fresh ? rnd(.3, 4.4) : fresh ? rnd(0, b.r.len) : -rnd(0, b.r.len / f.v[1] * .35) * f.v[0]; b.v = rnd(f.v[0], f.v[1]) * (f.slow || 1); b.q = rnd(f.r[0], f.r[1]) * (b.y > 90 ? 1.25 : 1); b.w = rnd(0, 6.28); b.live = 1; b.g = b.g || 0;
}
function beads(f) { if (!f.B) { f.B = []; for (var i = 0; i < f.n; i++) { var b = {}; seed(f, b, i, 1); f.B.push(b); } } return f.B; }
(function () {
  quad = new Float32Array(MAXB * 4 * F); var I = new Uint16Array(MAXB * 6), i;
  for (i = 0; i < MAXB; i++) I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, qbuf); gl.bufferData(gl.ARRAY_BUFFER, quad.byteLength, gl.DYNAMIC_DRAW);
})();
var CX = [-1, -1, 1, 1], CY = [-1, 1, -1, 1];
function put(n, x, y, z, tx, ty, tz, r, a) {
  var k = n * 4 * F, c; for (c = 0; c < 4; c++) { quad[k++] = x; quad[k++] = y; quad[k++] = z; quad[k++] = tx; quad[k++] = ty; quad[k++] = tz; quad[k++] = CX[c]; quad[k++] = CY[c]; quad[k++] = r; quad[k++] = a; }
}
function electrons(f, open, dt, t, fade) {
  var n = 0, i, B = beads(f), inside = f === FLOW.trench && eye[1] > -.5, tail = f.r ? f.r[1] * 4.6 : 1;
  for (i = 0; i < B.length; i++) {
    var b = B[i], r = b.r, j = 1, k, x, z, dx, dz, l;
    if (f.fire) {
      if (!b.live) { if (open) seed(f, b, i); else continue; }
      b.d += dt * (calm ? .4 : 1); if (b.d > 1) { b.live = 0; continue; } if (b.d < 0) { if (!open) b.live = 0; continue; }
      l = b.v * (1 - Math.exp(-2.6 * b.d)); k = b.v * .16 * (1 - b.d); x = b.o[0] + b.vx * l; z = b.o[2] + b.vz * l; put(n++, x, b.o[1] + b.vy * l * .4, z, x - b.vx * k, b.o[1] + b.vy * l * .4, z - b.vz * k, b.q * (1 - b.d * .6), (1 - b.d * b.d) * off01); continue;
    }
    if (b.wait) { b.g += (1 - b.g) * Math.min(1, dt * 3); if (open) b.d += b.v * .5 * dt; else b.d += Math.cos(t * 1.7 + b.w) * .35 * dt; if (b.d > 5) b.d = .2; }
    else {
      if (!b.live) { if (open) seed(f, b, i); else continue; }
      if (!open && (b.wall || f.near)) { if (b.d < 0) { b.live = 0; continue; } b.g -= dt * 1.6; if (b.g <= 0) { b.g = 0; b.live = 0; continue; } } else b.g = Math.min(1, b.g + dt * 1.4);
      b.d += b.v * dt * (1 + .45 * Math.sin(t * 2.3 + b.w)) * (calm ? .35 : 1) * (!open ? 2 : 1);
      if (b.d >= r.len) { if (open) { seed(f, b, i); b.g = 0; b.d = -rnd(0, 1.5); } else { b.live = 0; b.g = 0; } continue; }
    }
    if (b.d < 0) continue;
    while (r.L[j] < b.d && j < r.L.length - 1) j++;
    l = r.L[j] - r.L[j - 1]; k = (b.d - r.L[j - 1]) / l; dx = (r.p[j][0] - r.p[j - 1][0]) / l; dz = (r.p[j][1] - r.p[j - 1][1]) / l;
    x = r.p[j - 1][0] + dx * l * k; z = r.p[j - 1][1] + dz * l * k;
    x = b.cx + b.s * (x - b.dx + .3 * b.q * Math.sin(t * 3.1 + b.w * 3)); dx *= b.s; if (b.wait) z -= .04 + .05 * Math.sin(t * 2 + b.w);
    var tl = b.wait && !open ? 0 : tail, a = b.g * fade * Math.min(1, (r.len - b.d) / 1.2);
    put(n++, x, b.y, z, x - dx * tl, b.y, z - dz * tl, b.q, a);
    if (inside && b.wall && b.y < 90 && z < -8) put(n++, x, b.y, -60 - z, x - dx * tl, b.y, -60 - z + dz * tl, b.q, a * .13);
  }
  return n;
}

// ---------- step 1 of the new effects: each electron is an orb of light, and its tail is the path it has just drifted along
var ORB = prog(
 "attribute vec4 p;attribute vec2 c;attribute vec4 s;uniform vec3 R,U,F;uniform vec4 pano;varying vec2 v,uv;varying vec4 z;void main(){v=c;z=s;gl_Position=p;vec3 d=F+R*p.x/p.w+U*p.y/p.w;float h=length(d.xy);uv=vec2((atan(d.x,d.y)*57.29578+pano.x+70.)/140.,(pano.z-atan(d.z,h)*57.29578)/(pano.z-pano.y));}",
 "precision mediump float;uniform sampler2D pic;uniform float on;varying vec2 v,uv;varying vec4 z;void main(){vec3 T=texture2D(pic,uv).rgb;float l=dot(T,vec3(.34,.44,.22));T=mix(vec3(1.),vec3(.16)+T*2.3+l*vec3(1.5,1.7,1.9),on);vec3 A=mix(vec3(.42,.86,1.),vec3(.50,.66,1.),z.z),B=mix(vec3(.05,.30,1.),vec3(.28,.16,1.),z.z);"
 + "if(z.x<0.){float u=v.x,y=v.y*v.y,f=1.-u;f*=sqrt(f);float sh=.80+.20*sin(u*15.+z.w);float soft=(1.-y)*(1.-y)*.46,fil=max(0.,1.-y*9.);fil*=fil*.95*f;gl_FragColor=vec4((mix(A,B,min(1.,u*1.5))*soft*T*1.25+mix(vec3(.90,.98,1.),A,min(1.,u*2.6))*fil*mix(vec3(1.),T,.35))*f*sh*z.y,0.);return;}"
 + "float d=length(v),e=max(0.,1.-d/7.);float halo=e*e*(.16+.62/(1.+d*d*1.5));float aa=max(.16,1.4/z.x);float ball=1.-smoothstep(1.-aa,1.+aa*.35,d);vec3 k=mix(vec3(1.),mix(A,vec3(.85,.97,1.),.35),smoothstep(.15,.95,d));"
 + "if(z.x>4.5){float q=min(1.,(z.x-4.5)/5.);float n=sin(v.x*3.3+z.w+1.7*sin(v.y*2.6-z.w*.7))*sin(v.y*3.9-z.w*1.3+1.3*sin(v.x*3.1+z.w*.5));float rim=smoothstep(.45,.98,d);vec3 body=mix(mix(vec3(.96,1.,1.),A,smoothstep(.05,.72,d)),B*1.1+A*.25,rim*.55)+A*max(0.,n)*.42*(1.-d*d*.5);body+=A*smoothstep(.80,.97,d)*.5;k=mix(k,body,q);}"
 + "vec3 col=(A*.6+B*.4)*halo*T*1.5*(1.-ball*.6)+k*ball;gl_FragColor=vec4(col*z.y,ball*.92*z.y);}");
var OV = 60000, obuf = gl.createBuffer(), ov = new Float32Array(OV * 10), on_ = 0, NEWFX = !/old/.test(location.hash);
gl.bindBuffer(gl.ARRAY_BUFFER, obuf); gl.bufferData(gl.ARRAY_BUFFER, ov.byteLength, gl.DYNAMIC_DRAW);
var RS = 220, SN = new Float32Array(2048); (function () { for (var i = 0; i < 2048; i++) SN[i] = Math.sin(i / 2048 * 6.283185); })();
function sn(x) { return SN[(x * 325.949) & 2047]; }      // quick sine, thousands a frame
function smooth(r) {                                          // the same route, evenly spaced and with its corners rounded, so tails bend instead of snapping
  var X = new Float32Array(RS + 1), Z = new Float32Array(RS + 1), i, j = 1, k, q, w = Math.max(1, Math.round(.55 / r.len * RS)), a, b, n;
  for (i = 0; i <= RS; i++) { q = r.len * i / RS; while (r.L[j] < q && j < r.L.length - 1) j++; k = (q - r.L[j - 1]) / (r.L[j] - r.L[j - 1]); X[i] = r.p[j - 1][0] + (r.p[j][0] - r.p[j - 1][0]) * k; Z[i] = r.p[j - 1][1] + (r.p[j][1] - r.p[j - 1][1]) * k; }
  for (q = 0; q < 2; q++) { var x = X.slice(), z = Z.slice(); for (i = 1; i < RS; i++) { n = Math.min(w, i, RS - i); a = b = 0; for (k = -n; k <= n; k++) { a += x[i + k]; b += z[i + k]; } X[i] = a / (2 * n + 1); Z[i] = b / (2 * n + 1); } }
  r.X = X; r.Z = Z;
}
function vert(x, y, z, w, u, c, a, b, d, e) { var k = on_++ * 10; ov[k] = x; ov[k + 1] = y; ov[k + 2] = z; ov[k + 3] = w; ov[k + 4] = u; ov[k + 5] = c; ov[k + 6] = a; ov[k + 7] = b; ov[k + 8] = d; ov[k + 9] = e; }
var TP = new Float32Array(20 * 4), TE = new Float32Array(40), PIC = null;
// the pointer draws an electron as it comes near, as a planet draws a comet; once past, it swings back to its own path
var HN = 14, HT = .09;                                        // a short memory of where the pull had it, so the tail follows the same curve
function pulled(b, dt) {
  var as = cv.width / cv.height, x = b.x0 * as, y = b.y0, mx = (b.x0 - b.x1) * as, my = b.y0 - b.y1, l = Math.sqrt(mx * mx + my * my), g = 0, tx = 0, ty = 0, k; b.x1 = b.x0; b.y1 = b.y0;
  if (l > 1e-5 && l < .2) { k = Math.min(1, dt * 9); b.ux += (mx / l - b.ux) * k; b.uy += (my / l - b.uy) * k; }
  if (MG.z > .01) { var dx = MG.x * as - x, dy = MG.y - y, r2 = dx * dx + dy * dy; if (r2 < .55 * (1 + .9 * (MG.zz || 0))) { k = dx * b.ux + dy * b.uy; k = Math.max(0, Math.min(1, (k + .13) / .18)); k = k * k * (3 - 2 * k); g = MG.z * Math.exp(-r2 * 7 / (1 + .9 * (MG.zz || 0))) * (b.wait ? .7 : k); tx = dx * g * .92; ty = dy * g * .92; } }
  for (k = 0; k < WELL.length; k++) { var W_ = WELL[k], ex = W_.x * as - x, ey = W_.y - y, e2 = ex * ex + ey * ey, R2 = W_.r * W_.r * 3.2; if (e2 > R2 * 2.5) continue; var g2 = W_.k * Math.exp(-e2 / R2 * 1.6) * .8; tx += ex * g2; ty += ey * g2; if (g2 > g) g = g2; }   // what is broken draws them too
  if (!g && !b.hot) return; b.g1 = g;
  if (!b.hx) { b.hx = new Float32Array(HN); b.hy = new Float32Array(HN); b.sx = b.sy = b.vx = b.vy = b.ht = 0; b.hi = 0; }
  // a damped spring: quick to follow the pull, lazy on the way home
  var w = g > .02 ? 7.5 : 3.6, n = dt > .03 ? 2 : 1, h = dt / n; while (n--) { b.vx += ((tx - b.sx) * w * w - b.vx * 1.75 * w) * h; b.vy += ((ty - b.sy) * w * w - b.vy * 1.75 * w) * h; b.sx += b.vx * h; b.sy += b.vy * h; }
  b.ht += dt; while (b.ht >= HT) { b.ht -= HT; b.hi = (b.hi + 1) % HN; b.hx[b.hi] = b.sx; b.hy[b.hi] = b.sy; }
  b.hot = g > .004 || Math.abs(b.sx) + Math.abs(b.sy) > .0008 ? 20 : b.hot - 1; if (!b.hot) { for (k = 0; k < HN; k++) b.hx[k] = b.hy[k] = 0; b.sx = b.sy = b.vx = b.vy = 0; }
}
var PX = 0, PY = 0;
function was(b, lag) { var f = (lag - b.ht) / HT, i, j; if (f <= 0) { f = lag / Math.max(.001, b.ht); i = b.hi; PX = b.sx + (b.hx[i] - b.sx) * f; PY = b.sy + (b.hy[i] - b.sy) * f; } else { f = Math.min(HN - 1.01, f); i = Math.floor(f); f -= i; j = (b.hi - i - 1 + HN * 2) % HN; i = (b.hi - i + HN) % HN; PX = b.hx[i] + (b.hx[j] - b.hx[i]) * f; PY = b.hy[i] + (b.hy[j] - b.hy[i]) * f; } }
// one orb: b bead, r route, mir: 0 or the height of a mirror floor
function orb(b, r, t, al, tl, mir, foc) {
  var pw = cv.width / 2, ph = cv.height / 2, K, k, u, i, f, x, y, z, w, d, sw, X, Z, ta, nx, ny, L, rr, wd, still = b.wait ? 1 : 0;
  x = b.cx; i = b.y; w = M[3] * x + M[7] * i + M[11] * (mir ? mir + 20 : -20) + M[15]; if (!b.wait && w < -60) return;
  for (K = 1, k = 0; k <= K; k++) {
    u = k / K; d = Math.max(0, b.d - u * tl); f = d / r.len * RS; i = Math.min(RS - 1, Math.floor(f)); f -= i; X = r.X[i] + (r.X[i + 1] - r.X[i]) * f; Z = r.Z[i] + (r.Z[i + 1] - r.Z[i]) * f;
    ta = t - u * tl / Math.max(1, b.v) * 1.6;                 // the tail repeats what the orb did a moment ago, only wider and softer
    sw = b.q * (.5 + 3.7 * u * (1 - .25 * u)); nx = sw * ((1 + sn(ta * 1.9 + b.w)) * .6 + .35 * sn(ta * 3.7 + b.w * 2.3)); if (b.wall) nx -= sw * .6;
    if (b.wall) { x = b.cx + b.s * (X - b.dx); y = b.y + nx * 1.3; } else { x = b.cx + b.s * (X - b.dx - nx); y = b.y; }   // the tail lies in the surface it runs along
    z = Z + (still ? -.05 + sw * .5 * Math.sin(ta * 2.2 + b.w) : 0); if (mir) z = mir - z;
    w = M[3] * x + M[7] * y + M[11] * z + M[15]; if (w < .4) { if (!k) return; K = k - 1; break; }
    i = k * 4; TP[i] = (M[0] * x + M[4] * y + M[8] * z + M[12]) / w; TP[i + 1] = (M[1] * x + M[5] * y + M[9] * z + M[13]) / w; TP[i + 2] = (M[2] * x + M[6] * y + M[10] * z + M[14]) / w; TP[i + 3] = w; if (b.wall) { f = b.q * 1.9; wd = w + M[7] * f; TE[k * 2] = (TP[i] * w + M[4] * f) / wd - TP[i]; TE[k * 2 + 1] = (TP[i + 1] * w + M[5] * f) / wd - TP[i + 1]; }
    if (!mir) { if (!k) { b.x0 = TP[0]; b.y0 = TP[1]; if (b.x1 === undefined) { b.x1 = b.x0; b.y1 = b.y0; b.ux = 0; b.uy = -1; } pulled(b, orbs.dt); } if (b.hot) { was(b, u * tl / Math.max(1, b.v * .72)); TP[i] += PX * ph / pw; TP[i + 1] += PY; } }
    if (!k) { rr = b.q * foc / w; if (Math.abs(TP[0]) > 1.25 || Math.abs(TP[1]) > 1.35) { if (rr * 14 < pw * .25) return; } K = tl < .05 ? 0 : rr < 1.3 ? 2 : rr < 2.6 ? 4 : rr < 6 ? 8 : 14; }
  }
  if (on_ + 2 * K + 12 > OV) return;
  var mn = Math.max(rr, 1.05), dim = al * Math.min(1, .30 + .70 * rr / 1.05), tw = .86 + .14 * Math.sin(t * 5.3 + b.w * 5), ph2 = (t * 2.2 + b.w * 3) % 6.2832, ph3 = 8 * Math.sin(t * .25 + b.w * 3), x0, y0, zz;
  if (K > 0) {
    for (k = 0; k <= K; k++) {
      i = k * 4; var a = Math.max(0, k - 1) * 4, c = Math.min(K, k + 1) * 4; nx = (TP[c] - TP[a]) * pw; ny = (TP[c + 1] - TP[a + 1]) * ph; L = Math.sqrt(nx * nx + ny * ny) || 1;
      u = k / K; wd = Math.max(1.3, mn * 1.3 * Math.min(1, TP[3] / TP[i + 3]) * (1 - .72 * u)); x0 = -ny / L * wd / pw; y0 = nx / L * wd / ph; if (b.wall && !mir) { var ex = TE[k * 2] * pw * (1 - .72 * u), ey = TE[k * 2 + 1] * ph * (1 - .72 * u), cr = (nx * ey - ny * ex) / L; if (cr < 0) { ex = -ex; ey = -ey; cr = -cr; } if (cr < 1.3) { ex += -ny / L * (1.3 - cr); ey += nx / L * (1.3 - cr); } x0 = ex / pw; y0 = ey / ph; } w = TP[i + 3]; zz = TP[i + 2] - .004; 
      if (!k) { vert((TP[0] + x0) * w, (TP[1] + y0) * w, zz * w, w, 0, 1, 0, 0, 0, 0); }
      vert((TP[i] + x0) * w, (TP[i + 1] + y0) * w, zz * w, w, u, 1, -1, dim, b.h, ph2); vert((TP[i] - x0) * w, (TP[i + 1] - y0) * w, zz * w, w, u, -1, -1, dim, b.h, ph2);
    }
    k = on_ - 1; for (i = 0; i < 10; i++) ov[on_ * 10 + i] = ov[k * 10 + i]; on_++;
  }
  w = TP[3]; zz = (TP[2] - .004) * w; x0 = mn * 7 / pw; y0 = mn * 7 / ph; d = dim * tw;
  vert((TP[0] - x0) * w, (TP[1] - y0) * w, zz, w, -7, -7, mn, d, b.h, ph3); vert((TP[0] - x0) * w, (TP[1] - y0) * w, zz, w, -7, -7, mn, d, b.h, ph3); vert((TP[0] - x0) * w, (TP[1] + y0) * w, zz, w, -7, 7, mn, d, b.h, ph3);
  vert((TP[0] + x0) * w, (TP[1] - y0) * w, zz, w, 7, -7, mn, d, b.h, ph3); vert((TP[0] + x0) * w, (TP[1] + y0) * w, zz, w, 7, 7, mn, d, b.h, ph3); vert((TP[0] + x0) * w, (TP[1] + y0) * w, zz, w, 7, 7, mn, d, b.h, ph3);
}
function orbs(f, open, dt, t, fade) {
  var i, O = f.O, inside = f === FLOW.trench && eye[1] > -.5, foc = cv.height / 2 / Math.tan(fv / 2 * RAD);
  if (!O) { O = f.O = []; var N = Math.round(f.n * (f.thin || .58)); for (i = 0; i < N; i++) { var n = {}; seed(f, n, Math.floor(i / N * f.n), 1); O.push(n); } }
  on_ = 0; orbs.dt = dt; var J0 = window.performance ? performance.now() : 0;
  for (i = 0; i < O.length; i++) {
    var b = O[i], r; if (b.h === undefined) { b.h = Math.pow(Math.random(), 1.5); b.big = Math.random() < .12 ? rnd(1.2, 1.6) : rnd(.62, 1.0); b.tl = rnd(17, 32); }
    if (b.wait) { r = b.r; b.g += (1 - b.g) * Math.min(1, dt * 3); if (open) b.d += b.v * .4 * dt; else b.d += Math.cos(t * 1.1 + b.w) * .25 * dt; if (b.d > 5) b.d = .2; }
    else {
      if (!b.live) { if (open) seed(f, b, i); else continue; } r = b.r;
      if (!open && (b.wall || f.near)) { if (b.d < 0) { b.live = 0; continue; } b.g -= dt * 1.1; if (b.g <= 0) { b.g = 0; b.live = 0; continue; } } else b.g = Math.min(1, b.g + dt * 1.1);
      b.d += b.v * .72 * dt * (1 + .35 * Math.sin(t * 1.3 + b.w) + (b.hot ? .5 * b.g1 : 0)) * (calm ? .35 : 1) * (!open ? 2 : 1);
      if (b.d >= r.len) { if (open) { seed(f, b, i); b.g = 0; b.d = -rnd(0, 1.5); } else { b.live = 0; b.g = 0; } continue; }
    }
    if (b.d < 0) continue; if (!r.X) smooth(r);
    var q = b.q, a = b.g * fade * Math.min(1, (r.len - b.d) / 1.6) * Math.min(1, b.d * 2 + .15), tl = b.wait && !open ? q * 3 : q * b.tl; b.q = q * b.big;
    orb(b, r, t, a, tl, 0, foc); if (inside && b.wall && b.y < 90 && b.d > 3) orb(b, r, t, a * .16, tl, -60, foc); b.q = q;
  }
  if (J0) orbs.ms = (orbs.ms || 0) * .95 + .05 * (performance.now() - J0);
  if (!on_) return;
  gl.useProgram(ORB); if (PIC) { var w3 = function (n, i, k) { gl.uniform3f(ORB.u[n], AX[i] * k, AX[i + 1] * k, AX[i + 2] * k); }; w3('R', 0, AX[9]); w3('U', 3, AX[10]); w3('F', 6, 1); gl.uniform4f(ORB.u.pano, PIC.yaw, PIC.lat[0], PIC.lat[1], 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, isOff ? PIC.toff : PIC.ton); gl.uniform1i(ORB.u.pic, 0); gl.uniform1f(ORB.u.on, nxt ? 0 : 1); } gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  gl.bindBuffer(gl.ARRAY_BUFFER, obuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, ov.subarray(0, on_ * 10));
  [["p", 4, 0], ["c", 2, 16], ["s", 4, 24]].forEach(function (q) { gl.enableVertexAttribArray(ORB.a[q[0]]); gl.vertexAttribPointer(ORB.a[q[0]], q[1], gl.FLOAT, false, 40, q[2]); });
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, on_); ["p", "c", "s"].forEach(function (q) { gl.disableVertexAttribArray(ORB.a[q]); }); gl.depthMask(true);
}
function drawBeads(p, dt, t, fade) {
  if (!p.flow) return; var w = p.flow;
  [0, 1].forEach(function (i) {
    if (!w[i]) return; var f = FLOW[w[i]]; if (NEWFX && f.storm) { if (st_ === f) drawStorm(f.storm, dt, fade); return; } if (f.arc) arcs(f, dt); if (NEWFX && !f.fire) { orbs(f, isOff === (i === 1), dt, t, fade); return; } var n = electrons(f, isOff === (i === 1), dt, t, fade); if (!n) return;
    gl.useProgram(BEAD); magnet(BEAD); gl.uniformMatrix4fv(BEAD.u.m, false, M); gl.uniform2f(BEAD.u.px, cv.width / 2, cv.height / 2); gl.uniform1f(BEAD.u.foc, cv.height / 2 / Math.tan(fv / 2 * RAD)); gl.uniform1f(BEAD.u.fire, f.fire ? 1 : 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.bindBuffer(gl.ARRAY_BUFFER, qbuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, quad.subarray(0, n * 4 * F)); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf);
    [["h", 3, 0], ["q", 3, 12], ["c", 2, 24], ["s", 2, 32]].forEach(function (q) { gl.enableVertexAttribArray(BEAD.a[q[0]]); gl.vertexAttribPointer(BEAD.a[q[0]], q[1], gl.FLOAT, false, 40, q[2]); });
    gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, 0); ["h", "q", "c", "s"].forEach(function (q) { gl.disableVertexAttribArray(BEAD.a[q]); }); gl.depthMask(true);
  });
}

// ---------- live arcs where a design gives way
var abuf = gl.createBuffer(), AV = new Float32Array(1200 * 6 * 5), an = 0;
function jag(a, b, am, d) {
  if (!d) return [a, b]; var L = Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[2] - b[2]) * (a[2] - b[2])), m = [(a[0] + b[0]) / 2 + rnd(-am, am) * L, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + rnd(-am, am) * L];
  return jag(a, m, am * .85, d - 1).slice(0, -1).concat(jag(m, b, am * .85, d - 1));
}
function strike(f, k) {                                      // one arc: a trunk that thins out, with side branches
  var s = f.arc(k), run = [], i, tr = [s.path[0]];
  for (i = 1; i < s.path.length; i++) tr = tr.concat(jag(s.path[i - 1], s.path[i], .17, i === s.path.length - 1 ? f.fine : 2).slice(1));
  run.push([tr, s.r, .22]);
  for (i = 0; i < 3; i++) { var n = Math.floor(rnd(.25, .8) * tr.length), a = tr[n], e = tr[tr.length - 1], g = Math.atan2(e[2] - a[2], e[0] - a[0]) + (Math.random() < .5 ? -1 : 1) * rnd(.45, 1.1), l = s.len * rnd(.2, .45); run.push([jag(a, [a[0] + Math.cos(g) * l, a[1], a[2] + Math.sin(g) * l], .17, f.fine - 1), s.r * .5, .1]); }
  return { run: run, t: 0, life: rnd(.28, .7) * (calm ? 8 : 1), wait: rnd(0, .25) };
}
function arcs(f, dt) {
  an = 0; if (off01 < .5) { f.live = null; return; } if (!f.live) { f.live = []; for (var j = 0; j < f.arcs; j++) f.live.push(strike(f, j)); }
  f.live.forEach(function (b, k) {
    if (b.wait > 0) { b.wait -= dt; return; } b.t += dt; if (b.t > b.life) { b = f.live[k] = strike(f, k); return; }
    var u = b.t / b.life, al = Math.min(1, u * 8) * (1 - u * u) * (off01 * 2 - 1), grow = Math.min(1, u * 5 + .25);
    b.run.forEach(function (q) {
      var p = q[0], N = p.length, i, last = Math.max(1, Math.ceil((N - 1) * grow)), P = [];
      for (i = 0; i <= last; i++) { var a = p[Math.max(0, i - 1)], c = p[Math.min(N - 1, i + 1)], dx = c[0] - a[0], dz = c[2] - a[2], L = Math.sqrt(dx * dx + dz * dz) || 1, w = q[1] * 4.4 * (1 - (1 - q[2]) * i / last); P.push([p[i][0] - dz / L * w, p[i][1], p[i][2] + dx / L * w, p[i][0] + dz / L * w, p[i][2] - dx / L * w]); }
      for (i = 0; i < last && an < 1200; i++) { var A = P[i], B = P[i + 1], o = an++ * 30; AV.set([A[0], A[1], A[2], 1, al, A[3], A[1], A[4], -1, al, B[0], B[1], B[2], 1, al, B[0], B[1], B[2], 1, al, A[3], A[1], A[4], -1, al, B[3], B[1], B[4], -1, al], o); }
    });
  });
  if (!an) return; gl.useProgram(ARC); magnet(ARC); gl.uniformMatrix4fv(ARC.u.m, false, M); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindBuffer(gl.ARRAY_BUFFER, abuf); gl.bufferData(gl.ARRAY_BUFFER, AV.subarray(0, an * 30), gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(ARC.a.p); gl.enableVertexAttribArray(ARC.a.w); gl.vertexAttribPointer(ARC.a.p, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(ARC.a.w, 2, gl.FLOAT, false, 20, 12);
  gl.drawArrays(gl.TRIANGLES, 0, an * 6); gl.disableVertexAttribArray(ARC.a.p); gl.disableVertexAttribArray(ARC.a.w); gl.enable(gl.DEPTH_TEST);
}
FLOW.corner.arcs = 6; FLOW.corner.fine = 4; FLOW.corner.arc = function (k) { var t = -(.15 + k * .42 + rnd(-.15, .15)), l = rnd(3.5, 8), x = rnd(16.9, 17.5), z = rnd(-29.8, -29.3); return { path: [[rnd(15.7, 16.6), -2.9, rnd(-27.9, -27.3)], [x, -2.9, z], [x + l * Math.cos(t), -2.9, z + l * Math.sin(t)]], r: .065, len: l }; };
FLOW.balance.arcs = 21; FLOW.balance.fine = 3; FLOW.balance.arc = function (k) { var c = FLOW.balance.at[k % 7][0], up = k > 13, t = up ? rnd(1.1, 2) : -rnd(.15, 2.95), l = up ? rnd(9, 20) : rnd(8, 17), x = c + rnd(-4, 4); return { path: [[x, -3.4, -119], [x + l * Math.cos(t), -3.4, -119 + l * Math.sin(t)]], r: .42, len: l }; };


// ---------- step 2 of the new effects: where a design gives way, lightning climbs along the crystal's own lines, lights the crystal around it, and burns where it lingers
var LIT = prog(
 BEND + "attribute vec3 p;attribute vec2 t;uniform mat4 m;uniform vec3 home;varying vec2 v;varying float d;varying vec3 P;void main(){v=t;P=p;d=length(p-home);gl_Position=bend(m*vec4(p,1.));}",
 "\n#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nvarying vec2 v;varying float d;varying vec3 P;uniform vec3 eyeo;uniform sampler2D a,b,hm;uniform float k,al,sc,tm,py;uniform vec2 px;uniform vec4 L[8],W[4],H[8],G;uniform vec4 J[2];float hy(int i){return i<4?(i==0?J[0].x:i==1?J[0].y:i==2?J[0].z:J[0].w):(i==4?J[1].x:i==5?J[1].y:i==6?J[1].z:J[1].w);}"
 + "float h1(vec2 q){q=fract(q*vec2(.1031,.1030));q+=dot(q,q.yx+33.33);return fract((q.x+q.y)*q.x);}float ns(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+1.),f.x),f.y);}"
 + "float lu(vec3 c){return dot(c,vec3(.34,.44,.22));}"
 + "void main(){float w=clamp(k*1.7-min(d,70.)/100.,0.,1.);w=w*w*(3.-2.*w);vec3 pq=P/sc;float hq=h1(vec2(floor(dot(pq,vec3(.8165,.21,.5774))*.9),floor(dot(pq,vec3(-.8165,.26,.5774))*.9)))*.6,hl=smoothstep(hq,hq+.4,texture2D(hm,v).r);w*=1.-hl;vec3 B=texture2D(b,v).rgb,c=mix(texture2D(a,v).rgb,B,w);vec3 o=c;"
 + "float ex=lu(texture2D(b,v+vec2(px.x,0.)).rgb)-lu(texture2D(b,v-vec2(px.x,0.)).rgb),ey=lu(texture2D(b,v+vec2(0.,px.y)).rgb)-lu(texture2D(b,v-vec2(0.,px.y)).rgb);float edge=clamp(sqrt(ex*ex+ey*ey)*3.2-.10,0.,1.);"
 + "vec3 t=texture2D(b,v,3.5).rgb;float tw=.5+.5*sin(dot(t,vec3(11.,16.,13.))+tm*1.9);tw*=tw;tw*=tw;"
 + "float face=1.-smoothstep(1.5*sc,6.*sc,abs(P.y-py));vec2 Z=eyeo.xz+(P.xz-eyeo.xz)*((py-eyeo.y)/max(.5,P.y-eyeo.y));if(P.y-eyeo.y<.5)Z=P.xz;vec3 D=P-eyeo,F=vec3(Z.x,py,Z.y);vec2 X=Z/sc;if(G.x<.5){if(Z.y<G.y&&D.z<-.001){F=eyeo+D*((G.y-eyeo.z)/D.z);X=F.xy/sc;face=1.-smoothstep(10.*sc,20.*sc,abs(F.y-py));}}"
 + "else if(abs(Z.x)<G.z&&Z.y>G.y&&Z.y<G.w){float a=D.z<-.001?(G.y-eyeo.z)/D.z:1e5,b=abs(D.x)>.001?((D.x>0.?G.z:-G.z)-eyeo.x)/D.x:1e5;F=eyeo+D*min(a,b);X=a<b?F.xy:F.yz;X/=sc;face=1.-smoothstep(9.*sc,26.*sc,F.y-py);}"
 // light from every bolt: the crystal near it brightens, its edges catch the shine, and single facets glint
 + "float S=0.,R=0.;for(int i=0;i<8;i++){vec3 q=vec3(F.x,F.y+(P.y-py)*step(abs(F.y-py),.01),F.z)-(G.x<.5&&L[i].y<G.y?vec3(L[i].x,py-G.y+L[i].y,G.y+sc*.8):vec3(L[i].x,py-sc*.8,L[i].y));float r=dot(q,q)/(L[i].w*L[i].w);S+=L[i].z/(1.+5.*r)*max(0.,1.-r*.12);}"
 + "for(int i=0;i<4;i++){float r=distance(Z,W[i].xy)-W[i].z;float g=r/(r<0.?sc*3.2:sc*.9);R+=W[i].w/(1.+g*g*g*g+g*g);}"
 + "S*=1.-hl;R*=1.-hl*.7;vec3 cool=vec3(.50,.70,1.);S=S*1.7/(1.+S*.75);float rm=1.-.82*smoothstep(.12,.75,lu(c));o+=((c*1.9+lu(c)*.25+.016)*cool*S+edge*cool*(S*.55)+tw*face*(lu(c)+.05)*vec3(.75,.85,1.)*S*.95)*rm;"
 + "o+=(edge*vec3(.55,.72,1.)*1.1+c*cool*1.3+tw*vec3(.3,.4,.6)*.35)*R*face*rm;"
 // wear: heat glows, then the crystal chars and splits along its own planes
 + "float Q=0.,T=0.;if(face>.01){float n=0.;float hn=0.;for(int i=0;i<8;i++)if(H[i].z+H[i].w>.01)hn=1.;if(hn>.5){n=ns(X*1.3)*.6+ns(X*3.7)*.4;"
 + "for(int i=0;i<8;i++){float r=distance(F,vec3(H[i].x,hy(i),H[i].y))/sc*(.62+.85*n);float R0=.25+2.5*sqrt(min(H[i].w,1.6));Q=max(Q,(1.-smoothstep(R0*.45,R0,r))*min(1.,H[i].w*2.4));float rim=(r-R0*.8)/(.28+.2*R0);T+=H[i].z*(.95/(1.+r*r*2.2)+.55*min(1.,H[i].w*2.)/(1.+rim*rim*4.));}"
 + "vec2 c1=vec2(dot(X,vec2(.8165,.5774)),dot(X,vec2(-.8165,.5774)))*.95;vec2 ce=floor(c1),cf=abs(fract(c1)-.5);float ln=max(smoothstep(.45,.495,cf.x)*step(.45,h1(vec2(ce.x+step(.5,fract(c1.x)),ce.y*1.7+3.))),smoothstep(.45,.495,cf.y)*step(.45,h1(vec2(ce.y+step(.5,fract(c1.y))+9.,ce.x*1.3))));"
 + "Q*=1.-hl;T*=1.-hl;ln*=smoothstep(.12,.7,Q);Q*=face;T*=face;o=mix(o,o*.15+vec3(.010,.008,.008)+edge*.10,Q*.94*(.75+.25*n));o*=1.-ln*.75*face;T*=.55+.9*n;T+=(edge*.35+ln*1.5)*min(T,1.2);T=min(T,1.9);o+=vec3(T*1.25,T*T*.50,T*T*T*.13);}}"
 + "float hb=hl*(1.-hl)*4.;o+=(vec3(1.,.86,.55)*(.10+edge*1.6)+c*vec3(1.1,.95,.7))*hb*hb*.34;gl_FragColor=vec4(o,al);}");
var BOLT = prog(
 BEND + "attribute vec4 p;attribute vec2 c;attribute vec4 s;varying vec2 v;varying vec4 z;void main(){v=c;z=s;gl_Position=bend(p);}",
 "precision mediump float;varying vec2 v;varying vec4 z;void main(){vec3 h=mix(vec3(.24,.36,1.),vec3(1.,.28,.04),z.y),m=mix(vec3(.50,.76,1.),vec3(1.,.66,.22),z.y),w=mix(vec3(.94,.98,1.),vec3(1.,.95,.80),z.y);"
 + "if(z.z>1.5){float r=length(v);float e=max(0.,1.-r);float k=1.-smoothstep(.16,.34,r);gl_FragColor=vec4((h*e*e*.8+m*e*e*e*.6+w*k)*z.x,k*.6*z.x);return;}"
 + "float y=abs(v.y);if(z.z>.5){float e=1.-y*y;gl_FragColor=vec4(mix(h,m,.2)*e*e*e*.21*min(1.3,z.x),0.);return;}"
 + "float k=1.-smoothstep(.16,.42,y),g=(1.-y)*(1.-y);float q=min(1.35,z.x);gl_FragColor=vec4((h*g*.75+m*(1.-smoothstep(.2,.75,y))*.5+w*k*min(1.,q*q+.1))*q,k*.5*min(1.,q));}");
var DIA = .9554, DC = Math.cos(DIA), DS = Math.sin(DIA), DIR = [[DC, DS], [-DC, DS], [-DC, -DS], [DC, -DS], [1, 0], [-1, 0]];      // silicon's easy planes: 54.7 degrees in this cut
var STORM = {
  corner: { y: -2.95, sc: 1, g: [1, -30, 9, -12.5], sites: [[16.9, -28.5]], far: 30, up: [[7, 17], [9, 20]] },
  balance: { y: -3.5, sc: 5.2, g: [0, -135, 0, 0], sites: [-108, -72, -36, 0, 36, 72, 108].map(function (x) { return [x, -118]; }), far: 200, up: [[32, 84], [40, 110]] }
};
function bin(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
function turn(h, l, flat) {                                  // next step: one of the crystal's own directions, the closer to where it is heading the likelier
  var w = [], s = 0, i, q; for (i = 0; i < 6; i++) { q = Math.cos(Math.atan2(DIR[i][1], DIR[i][0]) - h); q = q > 0 ? Math.pow(q, 1.6) + .02 : .004; if (i > 3) q *= flat + .8 * Math.pow(Math.cos(h), 6); if (l >= 0 && i === (l < 4 ? (l + 2) % 4 : 9 - l)) q = 0; if (i === l) q *= .42; w.push(q); s += q; }
  s *= Math.random(); for (i = 0; i < 5; i++) { s -= w[i]; if (s <= 0) break; } return i;
}
function grit(p, j) { var o = [p[0]], i, a, b, k; for (i = 1; i < p.length; i++) { a = p[i - 1]; b = p[i]; k = rnd(-j, j); o.push([(a[0] + b[0]) / 2 - (b[1] - a[1]) * k, (a[1] + b[1]) / 2 + (b[0] - a[0]) * k], b); } return o; }
function grow(o, h, len, sc) { var p = [o], x = o[0], z = o[1], d = 0, l = -1, s; while (d < len && p.length < 64) { l = turn(h, l, .12); s = sc * (.14 + 1.25 * Math.pow(Math.random(), 2.1)); x += DIR[l][0] * s; z += DIR[l][1] * s; d += s * .72; p.push([x, z]); } return p; }
function reachTo(o, e, sc) { var p = [o], x = o[0], z = o[1], l = -1, s, D, n = 0; while (n++ < 60) { D = Math.sqrt((e[0] - x) * (e[0] - x) + (e[1] - z) * (e[1] - z)); if (D < sc * .7) break; l = turn(Math.atan2(e[1] - z, e[0] - x), l, .2); s = Math.min(D * .8, Math.max(sc, D * .07) * (.3 + 1.05 * Math.random())); x += DIR[l][0] * s; z += DIR[l][1] * s; p.push([x, z]); } p.push(e); return p; }
function addRun(b, p, d0, w, e) { var d = [d0], i; for (i = 1; i < p.length; i++) d.push(d[i - 1] + Math.sqrt(Math.pow(p[i][0] - p[i - 1][0], 2) + Math.pow(p[i][1] - p[i - 1][1], 2))); b.runs.push({ p: p, d: d, w: w, e: e, n: p.length }); b.L = Math.max(b.L, d[d.length - 1]); return d; }
function fork(b, p, d, h, len, sc, w, e, g) {                // side branches, each thinner than what it grew from
  var n = g ? Math.floor(rnd(.6, 3.2)) : Math.floor(rnd(5, 9.5)), i; for (i = 0; i < n; i++) { var k = Math.floor(rnd(.12, .86) * (p.length - 1)), a = h + (Math.random() < .5 ? -1 : 1) * rnd(.5, 1.25), l = len * rnd(.2, .5) * (1 - .4 * k / p.length), q = grit(grow(p[k], a, l, sc * .8), .10), r = addRun(b, q, d[k], w * .6, e * .70); if (g < 2) fork(b, q, r, a, l, sc * .8, w * .6, e * .70, g + 1); }
}
function bolt(S, o, h, len, w, to) {
  var b = { runs: [], L: 0, t: 0, life: to ? rnd(.42, .7) : rnd(.9, 1.5), lead: to ? .05 : rnd(.08, .15), o: o, re: rnd(.14, .34), hot: to ? .25 : .12 }, p = grit(to ? reachTo(o, to, S.sc) : grow(o, h, len, S.sc), .10), d = addRun(b, p, 0, w, 1);
  if (to) { b.to = to; b.len = d[d.length - 1]; h = Math.atan2(to[1] - o[1], to[0] - o[0]); len = Math.min(b.len, S.far * .5) * .55; } b.mid = p[Math.floor(p.length * .45)]; b.end = p[p.length - 1]; b.top = d[d.length - 1];
  fork(b, p, d, h, len, S.sc, w, 1, to ? 1 : 0); if (to) fork(b, p, d, h, len, S.sc, w, .8, 1); if (calm) { b.life *= 5; b.lead *= 4; } return b;
}
function spark(S, o, h, n, hot, big) { for (var i = 0; i < n && S.sp.length < 170; i++) { var a = h === null ? rnd(-3.14, 3.14) : h + rnd(-1, 1), l = S.sc * rnd(.8, 3.4) * big, s = { runs: [], L: 0 }; addRun(s, grow([o[0] + rnd(-.2, .2) * S.sc, o[1] + rnd(-.2, .2) * S.sc], a, l, S.sc * .55), 0, .030 * S.sc, 1); S.sp.push({ r: s.runs[0], L: s.L, h: a, d: -rnd(0, .25) * S.sc, v: S.sc * rnd(6, 15), hot: hot, g: 0, tl: S.sc * rnd(.5, 1.3) }); } }
function ember(S, o, n, hot) { for (var i = 0; i < n && S.em.length < 130; i++) { var a = rnd(-3.14, 3.14), v = S.sc * rnd(.8, 5.5); S.em.push({ x: o[0], y: S.y - .1 * S.sc, z: o[1], a: Math.cos(a) * v, c: -S.sc * rnd(0, 2), b: Math.sin(a) * v + S.sc * rnd(0, 3), t: 0, life: rnd(.4, 1.5), r: S.sc * rnd(.035, .085), hot: hot }); } }
function ring(S, o, amp) { var w = S.ri[S.rk++ % 4]; w.x = o[0]; w.z = o[1]; w.r = 0; w.a = amp; }
function pointAt(S) { // where the pointer is on the cut
  if (!MG.on || last - MG.at > 15 && !drag) return null; var x = MG.tx, y = MG.ty, a = M[0] - x * M[3], b = M[8] - x * M[11], c = M[1] - y * M[3], d = M[9] - y * M[11], e = -(M[12] - x * M[15]) - (M[4] - x * M[7]) * S.y, f = -(M[13] - y * M[15]) - (M[5] - y * M[7]) * S.y, D = a * d - b * c; if (Math.abs(D) < 1e-7) return null;
  var X = (e * d - b * f) / D, Z = (a * f - e * c) / D, Y = S.y, hx = X, hz = Z, g = S.g, k, k2, dx = X - eye[0], dy = S.y - eye[1], dz = Z - eye[2]; if (M[3] * X + M[7] * S.y + M[11] * Z + M[15] < .5 || Math.abs(dx) > S.far) return null;
  if (!g[0]) { if (Z < g[1]) { k = (g[1] - eye[2]) / dz; hx = X = eye[0] + dx * k; Y = eye[1] + dy * k; hz = g[1]; Z = g[1] - (S.y - Y); } }        // on the floor in front: the bolt runs down the wall, round the edge and out over the floor
  else if (Math.abs(X) < g[2] && Z > g[1] && Z < g[3]) { k = dz < -.001 ? (g[1] - eye[2]) / dz : 1e5; k2 = Math.abs(dx) > .001 ? ((dx > 0 ? g[2] : -g[2]) - eye[0]) / dx : 1e5; k = Math.min(k, k2); hx = eye[0] + dx * k; Y = eye[1] + dy * k; hz = eye[2] + dz * k; }
  return [X, Z, hx, Y, hz];
}
function env(b) { var t = b.t - b.lead, u = b.t / b.life; if (t < 0) return .28; var e = .85 / (1 + 22 * t * t) + .42 / (1 + 3 * t), r = t - b.re; if (r > 0) e += .5 * Math.min(1, r * 14) / (1 + 30 * r * r); return e * Math.min(1, (1 - u) * 3); }
var EAR = null;                                            // whoever listens (the sound) hears each bolt: where it starts and the way it runs, across the picture
function heard(S, b) { var r = b.runs[0], o = [], i, k; for (i = 0; i < 7; i++) { k = Math.round(i / 6 * (r.n - 1)); if (onScreen(198, r.p[k][0], S.y, r.p[k][1])) o.push([SX[198], SY[198]]); } if (o.length > 1) EAR("bolt", { p: o, lead: b.lead, re: b.re, small: !!b.small, to: !!b.to, w: b.runs[0].w / (S.sc > 2 ? 4 : 1), big: b.big || 0 }); }
var EF = { x: 0, y: 0, on: 0, hold: 0, storm: 0, charge: 0, near: 0, heat: 0, wear: 0, sp: 0, mat: 0, cross: 0, note: 0, swipe: 0, cell: 0, press: 0, ph: 0, snap: 0, last_: 0, seen: 0 };
function listen(dt) { // once a frame: where the mouse is, how charged the weak spots are, how close it is to one
  var S = st_ && st_.storm, e = EF, d = 1e9; e.on = MG.on && last - MG.at < 5 || MG.on && drag ? 1 : 0; e.hold = drag ? 1 : 0; e.storm = S ? S.K || 0 : 0; e.charge = e.near = e.heat = e.wear = 0; e.heat = e.ph || 0; var dw_ = (cur && cur.world === 'trench') || (nxt && nxt.world === 'trench' && fly > .5) ? Math.max(0, Math.min(1, (eye[1] + 22) / 23)) * (.35 + .65 * Math.max(0, Math.min(1, (-eye[2] - 8) / 20))) : 0; if (MEND && MEND.s) dw_ = 0; e.dive = 0; if (nxt && e.to_ !== nxt) { e.to_ = nxt; var go1 = nxt.world === 'trench' ? Math.max(0, Math.min(1, (nxt.cam[1] + 22) / 23)) * (.35 + .65 * Math.max(0, Math.min(1, (-nxt.cam[2] - 8) / 20))) : 0; if (Math.abs(go1 - dw_) > .25) e.dive = go1 > dw_ ? 1 : -1; } if (!nxt) e.to_ = null; e.deep = dw_;
  if (S && S.K > .1) { var per = S.sites.length > 1 ? 2.7 : 2.3; e.charge = Math.max(0, S.beat / per); if (S.m) { S.sites.forEach(function (q) { d = Math.min(d, Math.sqrt(Math.pow(q[0] - S.m[0], 2) + Math.pow(q[1] - S.m[1], 2)) / S.sc); }); e.near = Math.max(0, 1 - d / 12); S.ho.forEach(function (h) { if (Math.abs(h.a - S.m[0]) + Math.abs(h.b - S.m[1]) < 3 * S.sc) { e.heat = Math.max(e.heat, h.h); e.wear = Math.max(e.wear, h.w); } }); } }
  fieldAt(); e.pos = null; if (EAR) { WELL.forEach(function (w) { if (w.dead && (!e.pos || w.k > e.pos.k)) { var g = Math.max(0, 1 - Math.sqrt(w.x * w.x + w.y * w.y) * .5); e.pos = { x: w.x * 1.5, y: w.y * .9, z: -.9, k: .35 + .65 * g }; } }); if (e.av) e.avq = inHead(e.avp); if (e.jet || e.zip) e.avj_ = inHead(e.avj); EAR("frame", e); } else e.av = null; e.snap = 0; e.cure = 0; e.pluck = 0;
}
function inHead(p) { if (!p || !AX) return [0, 0, -1]; var x = p[0] - eye[0], y = p[1] - eye[1], z = p[2] - eye[2], a = x * AX[0] + y * AX[1] + z * AX[2], b = x * AX[3] + y * AX[4] + z * AX[5], c = x * AX[6] + y * AX[7] + z * AX[8], l = Math.sqrt(a * a + b * b + c * c) || 1, d = Math.min(3, .8 + Math.log(1 + l / 6) * .6) / l; return [a * d * 1.35, b * d, -c * d]; }      // a place in the picture, as heard from where you stand
var JV = new Float32Array(8), FOLD = null, LV = new Float32Array(32), WV = new Float32Array(16), HV = new Float32Array(32);
function calmStorm(S) { S.b = []; S.sp = []; S.em = []; S.ri = [0, 1, 2, 3].map(function () { return { x: 0, z: 0, r: 0, a: 0 }; }); S.rk = 0; S.next = S.sites.map(function (q, i) { return .12 * i; }); S.beat = 0; S.ho = []; S.m = null; S.tb = S.ts = 0; S.stay = 0; S.gl = S.sites.map(function () { return 0; }); }
function storm(f, dt) {
  var S = f.storm, K = Math.max(0, off01 * 2 - 1), i, j, q, b, m, L = [], sl = calm ? .25 : 1; if (!S.b || K <= 0) { calmStorm(S); S.K = 0; if (K <= 0) return S; } S.K = K; dt = Math.min(dt, .05);
  // the strikes come in waves: one weak spot after the other, then a breath
  S.beat += dt * sl; var per = S.sites.length > 1 ? 2.7 : 2.3;
  if (S.beat > per) { S.beat -= per; for (i = 0; i < S.sites.length; i++) S.next[i] = Math.min(S.next[i], .13 * i + rnd(0, .1)); S.big = 1; }
  for (i = 0; i < S.sites.length; i++) { q = S.sites[i]; if (HL.on && S.well && S.well[i]) { S.gl[i] *= .9; S.next[i] = .6; continue; } S.next[i] -= dt * sl; if (S.next[i] > 0) continue;
    var one = S.sites.length === 1, big = one ? S.big : S.beat < 1.3, r = S.up[big ? 1 : 0], o = [q[0] + rnd(-.5, .5) * (one ? .5 : 6), q[1] + rnd(-.3, .5) * S.sc];
    if (one) { j = S.fl = ((S.fl || 0) + 1) % 4; b = bolt(S, o, [-.55, -1.25, -.15, -2][j] + rnd(-.25, .25), rnd(r[0], r[1]), big ? .11 : .075); if (big || Math.random() < .5) { var q2 = bolt(S, [16.0 + rnd(-.3, .3), -27.4], 0, 0, .09, o); q2.lead = .03; S.b.push(q2); } S.big = 0; S.next[i] = rnd(.24, .52); }
    else { b = bolt(S, o, Math.random() < .72 ? 1.57 + rnd(-.5, .5) : -1.57 + rnd(-1.2, 1.2), Math.random() < .2 ? r[0] * .5 : rnd(r[0], r[1]), big ? .42 : .30); S.next[i] = rnd(.5, 1.5); }
    b.site = i; b.big = big ? 1 : 0; S.b.push(b); spark(S, o, null, big ? 7 : 4, .75, 1.3); ember(S, o, big ? 7 : 3, .9); if (big || Math.random() < .35) ring(S, o, big ? .85 : .5);
  }
  // the pointer draws the lightning, and wears the crystal where it lingers
  m = K > .5 && !HL.on ? pointAt(S) : null; if (!m) S.m = null;
  if (m) {
    var mv = S.m ? Math.sqrt(Math.pow(m[0] - S.m[0], 2) + Math.pow(m[1] - S.m[1], 2)) / S.sc / Math.max(dt, .008) : 0, hot = null, be = 1e9; S.m = m; S.stay += ((mv < 2.5 ? 1 : 0) - S.stay) * Math.min(1, dt * 2.5);
    S.ho.forEach(function (h) { var D = Math.pow(h.x - m[2], 2) + Math.pow(h.y - m[3], 2) + Math.pow(h.z - m[4], 2); if (D < be) { be = D; hot = h; } }); be = Math.sqrt(be) / S.sc;
    if (!hot || be > 1.5) { S.dw = (S.dw || 0) + dt; if (S.dw > .07) { S.dw = 0; if (S.ho.length > 7) { S.ho.sort(function (a, b) { return a.w + a.h - b.w - b.h; }); S.ho.shift(); } hot = { x: m[2], y: m[3], z: m[4], a: m[0], b: m[1], h: .12, w: .01 }; S.ho.push(hot); } else hot = null; } else S.dw = 0;
    if (hot) { var hc = drag ? 1.35 : .42; if (hot.h < hc) hot.h = Math.min(hc, hot.h + dt * (mv < 8 ? 1.0 : .35)); else hot.h += (hc - hot.h) * Math.min(1, dt * .5); if (drag) hot.w = Math.min(1.6, hot.w + dt * .26 * hot.h * (mv < 8 ? 1 : .4)); hot.on = 1; if (be < .8) { hot.x += (m[2] - hot.x) * dt * .5; hot.y += (m[3] - hot.y) * dt * .5; hot.z += (m[4] - hot.z) * dt * .5; hot.a += (m[0] - hot.a) * dt * .5; hot.b += (m[1] - hot.b) * dt * .5; } }
    S.tb -= dt * sl; S.ts -= dt * sl; var he = hot ? hot.h : 0;
    if (S.tb <= 0) { var c = S.sites.slice().sort(function (a, b) { return Math.pow(a[0] - m[0], 2) + Math.pow(a[1] - m[1], 2) - Math.pow(b[0] - m[0], 2) - Math.pow(b[1] - m[1], 2); }); q = c[Math.min(c.length - 1, Math.floor(Math.random() * Math.random() * 3))]; b = bolt(S, [q[0] + rnd(-.4, .4) * S.sc, q[1]], 0, 0, .085 * (S.sc > 2 ? 4 : 1), m.slice()); b.from = q; S.b.push(b); S.tb = rnd(.16, .42) / (1 + he * .6); spark(S, m, null, 4, .5, 1); ember(S, m, 2 + Math.round(he * 4), 1); if (Math.random() < .3) ring(S, m, .45); }
    if (S.ts <= 0) { var A = rnd(-3.14, 3.14), R = S.sc * rnd(1.4, 4.6); b = bolt(S, [m[0] + Math.cos(A) * R, m[1] + Math.sin(A) * R * .9], 0, 0, .034 * S.sc, m.slice()); b.life = rnd(.14, .3) * (calm ? 4 : 1); b.lead = .02; b.small = 1; S.b.push(b); S.ts = rnd(.05, .13) / (1 + he * .7); }
  }
  S.ho.forEach(function (h) { if (!h.on) h.h *= Math.exp(-dt / 1.9); h.on = 0; if (h.h > .35 && Math.random() < dt * 5 * h.h) ember(S, [h.a + rnd(-1, 1) * S.sc, h.b + rnd(-1, 1) * S.sc], 1, 1); if (h.w > .5 && h.h > .6 && Math.random() < dt * 3) spark(S, [h.a, h.b], null, 2, 1, .8 + h.w); });
  // light: every bolt shines from its root and its middle
  for (i = 0; i < S.b.length; i++) { b = S.b[i]; if (EAR && !b.hd) { b.hd = 1; heard(S, b); } b.t += dt; if (b.t > b.life) { S.b.splice(i--, 1); continue; } if (b.to && S.m && !b.cut) b.sh = [S.m[0] - b.to[0], S.m[1] - b.to[1]]; if (!S.m) b.cut = 1; b.E = env(b); b.s = (b.s || 0) + (b.E - (b.s || 0)) * Math.min(1, dt * (b.E > (b.s || 0) ? 16 : 5)); if (b.small) continue; var g = b.sh || [0, 0]; if (b.site !== undefined || b.to) { j = b.site === undefined ? S.sites.indexOf(b.from) : b.site; if (j >= 0) S.gl[j] = Math.max(S.gl[j], b.s * (b.to ? .6 : 1)); } L.push([b.mid[0] + g[0] * .45, b.mid[1] + g[1] * .45, b.s * .62 * K, Math.max(S.sc * 2.6, Math.min(b.top, S.far * .4) * .33)]); }
  S.gl.forEach(function (g, i) { S.gl[i] = g * Math.exp(-dt * 4); if (g > .02) L.push([S.sites[i][0], S.sites[i][1], g * (S.sites.length > 1 ? .5 : .55) * K, S.sc * 3.4]); }); if (S.m) { S.ml = (S.ml || 0) + ((.42 + .25 * Math.random()) - (S.ml || 0)) * Math.min(1, dt * 9); L.push([S.m[0], S.m[1], S.ml * K * 1.35, S.sc * 3.1]); } else S.ml = 0;
  L.sort(function (a, b) { return b[2] - a[2]; }); for (i = 0; i < 8; i++) { q = L[i] || [0, 0, 0, 1]; for (j = 0; j < 4; j++) LV[i * 4 + j] = q[j]; q = S.ho[i]; HV[i * 4] = q ? q.x : 0; HV[i * 4 + 1] = q ? q.z : 0; HV[i * 4 + 2] = q ? q.h * K : 0; HV[i * 4 + 3] = q ? q.w * K : 0; JV[i] = q ? q.y : 0; }
  S.ri.forEach(function (w, i) { w.r += dt * S.sc * 17 * (calm ? .3 : 1); w.a *= Math.exp(-dt * 2.1); WV[i * 4] = w.x; WV[i * 4 + 1] = w.z; WV[i * 4 + 2] = w.r; WV[i * 4 + 3] = w.a > .02 ? w.a * K : 0; });
  return S;
}
var SX = new Float32Array(200), SY = new Float32Array(200), SW = new Float32Array(200), SZ = new Float32Array(200), SB = new Float32Array(200);
function strip(n, wd, kind, hot) {                           // one ribbon of light through n points on the screen
  if (n < 2 || on_ + 2 * n + 2 > OV) return; var pw = cv.width / 2, ph = cv.height / 2, i, j, a, c, nx, ny, L, x, y, w, k; 
  for (i = 0; i < n; i++) { a = Math.max(0, i - 1); c = Math.min(n - 1, i + 1); nx = (SX[c] - SX[a]) * pw; ny = (SY[c] - SY[a]) * ph; L = Math.sqrt(nx * nx + ny * ny) || 1; k = wd * (kind ? 1 : .55 + .45 * Math.min(1.3, SB[i])); x = -ny / L * k / pw; y = nx / L * k / ph; w = SW[i]; if (!i) vert((SX[0] + x) * w, (SY[0] + y) * w, 0, w, 0, 1, 0, 0, kind, 0); vert((SX[i] + x) * w, (SY[i] + y) * w, 0, w, 0, 1, SB[i], hot, kind, 0); vert((SX[i] - x) * w, (SY[i] - y) * w, 0, w, 0, -1, SB[i], hot, kind, 0); }
  k = on_ - 1; for (j = 0; j < 10; j++) ov[on_ * 10 + j] = ov[k * 10 + j]; on_++;
}
function soften(n) { var k = 3, m = 0, i, j, a, x, y, z; for (i = 0; i < n; i += i + 2 < n || i === n - 1 ? 2 : 1) { x = y = z = a = 0; var h = Math.min(k, i, n - 1 - i); for (j = -h; j <= h; j++) { x += SX[i + j]; y += SY[i + j]; z += SB[i + j]; a++; } TX[m] = x / a; TY[m] = y / a; TB[m] = z / a; TW[m++] = SW[i]; } for (i = 0; i < m; i++) { SX[i] = TX[i]; SY[i] = TY[i]; SB[i] = TB[i]; SW[i] = TW[i]; } return m; }
var TX = new Float32Array(200), TY = new Float32Array(200), TB = new Float32Array(200), TW = new Float32Array(200);
function onScreen(k, x, y, z) { if (FOLD !== null && z < FOLD) { y -= FOLD - z; z = FOLD + .25; } var w = M[3] * x + M[7] * y + M[11] * z + M[15]; if (w < .4) return false; SX[k] = (M[0] * x + M[4] * y + M[8] * z + M[12]) / w; SY[k] = (M[1] * x + M[5] * y + M[9] * z + M[13]) / w; SW[k] = w; return true; }
function dot(x, y, z, r, b, hot) { if (!onScreen(199, x, y, z) || Math.abs(SX[199]) > 1.1 || Math.abs(SY[199]) > 1.1 || on_ + 6 > OV) return; var w = SW[199], R = Math.max(2.6, r * foc_ / w * 3), a = R / (cv.width / 2), c = R / (cv.height / 2), X = SX[199], Y = SY[199], q = [[-1, -1], [-1, -1], [-1, 1], [1, -1], [1, 1], [1, 1]]; for (var i = 0; i < 6; i++) vert((X + q[i][0] * a) * w, (Y + q[i][1] * c) * w, 0, w, q[i][0], q[i][1], b, hot, 2, 0); }
var foc_ = 1;
function drawStorm(S, dt, fade) {
  on_ = 0; if (!S.K) return; var K = S.K * fade, i, j, n, u, x; foc_ = cv.height / 2 / Math.tan(fv / 2 * RAD);
  S.b.forEach(function (b) {
    var t = b.t - b.lead, front = b.L * Math.min(1, b.t / b.lead + .04), g = b.sh, E = b.E * K, v = b.L / .42, pu = t > 0 ? v * (t % .38) : -9, wi = b.L * .09, tip = t < 0;
    b.runs.forEach(function (r) {
      for (n = 0, i = 0; i < r.n && n < 199; i++) { u = r.d[i]; if (u > front && n > 1) break; var qx = r.p[i][0], qz = r.p[i][1]; if (g) { x = Math.min(1, u / b.len); x *= x; qx += g[0] * x; qz += g[1] * x; } if (!onScreen(n, qx, S.y, qz)) return; x = (u - pu) / wi; SB[n] = r.e * (E * (1.18 - .62 * u / b.L) + (t > 0 ? .8 * b.E * K / (1 + x * x) : 0) + (tip && front - u < wi ? .9 * K : 0)); n++; }
      if (n < 2) return; x = Math.abs(SX[0]) > 1.4 && Math.abs(SX[n - 1]) > 1.4 && SX[0] * SX[n - 1] > 0; if (x) return; u = r.w * foc_ / SW[0];
      var wd = Math.max(1.15, Math.min(3.9 * cv.height / 900 + .6, u * 1.35)) * (b.small ? .8 : 1); strip(n, wd * 1.9, 0, b.hot); if (r.e > .5) { n = soften(n); x = Math.max(8, wd * (b.small ? 5 : 11)); strip(n, x, 1, b.hot); }
    });
  });
  for (i = 0; i < S.sp.length; i++) { var s = S.sp[i], r = s.r; s.d += s.v * dt * (calm ? .3 : 1) * (1.15 - .8 * Math.max(0, s.d) / s.L); if (s.d > s.L * .97) { S.sp.splice(i--, 1); if (s.g < 2 && Math.random() < .4) { var e = r.p[r.n - 1]; j = S.sp.length; spark(S, e, s.h, 2, s.hot, .45); for (; j < S.sp.length; j++) S.sp[j].g = s.g + 1; } continue; } if (s.d < 0) continue;
    for (n = 0, j = 1; j < r.n && n < 60; j++) { if (r.d[j] < s.d - s.tl) continue; var a = Math.max(r.d[j - 1], s.d - s.tl), c = Math.min(r.d[j], s.d), l = r.d[j] - r.d[j - 1], f = (a - r.d[j - 1]) / l, h = (c - r.d[j - 1]) / l, A = r.p[j - 1], B = r.p[j]; x = Math.pow(1 - s.d / s.L, .6) * K * 1.15; if (!n) { if (!onScreen(0, A[0] + (B[0] - A[0]) * f, S.y, A[1] + (B[1] - A[1]) * f)) break; SB[0] = 0; n = 1; } if (!onScreen(n, A[0] + (B[0] - A[0]) * h, S.y, A[1] + (B[1] - A[1]) * h)) break; SB[n] = x * (1 - (s.d - c) / s.tl); n++; if (c >= s.d) break; }
    if (n > 1) { strip(n, Math.max(1.5, Math.min(3, r.w * foc_ / SW[0] * 1.6)), 0, s.hot); dot(r.p[0][0] * 0 + unX(r, s.d), S.y, unZ, r.w * .9, x * .9, s.hot); } }
  for (i = 0; i < S.em.length; i++) { var m = S.em[i]; m.t += dt; if (m.t > m.life) { S.em.splice(i--, 1); continue; } m.x += m.a * dt; m.y += m.c * dt; m.z += m.b * dt; m.b -= S.sc * 5 * dt; m.a *= 1 - dt * .8; x = 1 - m.t / m.life; dot(m.x, Math.min(m.y, S.y), m.z, m.r * (.5 + .5 * x), x * (.75 + .25 * Math.sin(m.t * 40 + i)) * K, Math.min(1, m.hot + m.t)); }
  if (on_) flash();
}
function flash() {                                           // the ribbons gathered so far, as light
  gl.useProgram(BOLT); magnet(BOLT); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindBuffer(gl.ARRAY_BUFFER, obuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, ov.subarray(0, on_ * 10));
  [["p", 4, 0], ["c", 2, 16], ["s", 4, 24]].forEach(function (q) { gl.enableVertexAttribArray(BOLT.a[q[0]]); gl.vertexAttribPointer(BOLT.a[q[0]], q[1], gl.FLOAT, false, 40, q[2]); }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, on_); ["p", "c", "s"].forEach(function (q) { gl.disableVertexAttribArray(BOLT.a[q]); }); gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
}
var unZ = 0; function unX(r, d) { var j = 1; while (j < r.n - 1 && r.d[j] < d) j++; var f = Math.min(1, (d - r.d[j - 1]) / (r.d[j] - r.d[j - 1] || 1)); unZ = r.p[j - 1][1] + (r.p[j][1] - r.p[j - 1][1]) * f; return r.p[j - 1][0] + (r.p[j][0] - r.p[j - 1][0]) * f; }
FLOW.corner.storm = STORM.corner; FLOW.balance.storm = STORM.balance;
function stormOf(st) { var f = NEWFX && st && st.flow && st.flow[1] && FLOW[st.flow[1]]; return f && f.storm && off01 > .5 ? f : null; }

// ---------- when the trench goes dark: a faint charge lives on in its walls, breathing slowly into the distance
var DIM = prog(
 "attribute vec3 p;attribute vec2 t;uniform mat4 m;uniform vec3 home;varying vec2 v;varying float d;varying vec3 P;void main(){v=t;P=p;d=length(p-home);gl_Position=m*vec4(p,1.);}",
 "\n#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nvarying vec2 v;varying float d;varying vec3 P;uniform sampler2D a,b;uniform float k,al,tm,px;"
 + "float h1(vec2 q){q=fract(q*vec2(.1031,.1030));q+=dot(q,q.yx+33.33);return fract((q.x+q.y)*q.x);}float ns(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+1.),f.x),f.y);}"
 + "void main(){float w=clamp(k*1.7-min(d,70.)/100.,0.,1.);w=w*w*(3.-2.*w);vec3 A=texture2D(a,v).rgb,B=texture2D(b,v).rgb,o=mix(A,B,w);"
 + "float in_=(1.-step(9.75,abs(P.x)))*smoothstep(-.4,.6,P.y)*step(-31.5,P.z)*w*smoothstep(.9,1.5,length(vec3(P.x+2.6,P.y-9.,(P.z+29.)*.75)));in_*=1.-smoothstep(.10,.42,dot(B,vec3(.34,.44,.22)));if(in_>.01){"
 + "float s=P.x>0.?5.3:0.,fl=smoothstep(-28.8,-29.6,P.z);vec2 q=vec2(P.y*.055+s,P.z*.13+(P.z>-7.2?P.x*.16:0.));"
 + "float n=ns(q*1.5+vec2(-tm*.16,tm*.07))*.62+ns(q*3.9+vec2(tm*.11,-tm*.13)+7.)*.38;"
 + "float br=.5+.5*sin(tm*.85-P.y*.10+s);float m=smoothstep(.40,.74,n)*(.45+.55*br);"
 + "vec3 x=texture2D(a,v+vec2(px,0.)).rgb-texture2D(a,v-vec2(px,0.)).rgb,y=texture2D(a,v+vec2(0.,px*1.6)).rgb-texture2D(a,v-vec2(0.,px*1.6)).rgb;float e=clamp((length(x)+length(y))*1.5-.05,0.,1.);"
 + "float c=ns(q*2.6+vec2(tm*.05,3.))*2.4+ns(q*6.)*.5-tm*.22;c=abs(fract(c)-.5);float ve=1.-smoothstep(.0,.13,c);ve*=ve;"      // thin currents that wander across the facets
 + "vec2 gc=v*vec2(620.,310.);float g=h1(floor(gc));g=step(.965,g)*(1.-smoothstep(.05,.34,distance(fract(gc),vec2(.5))))*1.8*pow(.5+.5*sin(tm*(1.1+g*9.)+g*900.),18.);"
 + "vec3 C=vec3(.30,.62,1.),L=A*vec3(.50,.85,1.35)+dot(A,vec3(.34,.44,.22))*C*.8;"
 + "o+=in_*(1.-.55*fl)*(L*(.07+m*.62)+(e*1.1+dot(A,vec3(.5))*.9+.03)*C*ve*(.35+m)*1.05+C*e*m*.30+g*(.25+m)*vec3(.5,.8,1.)*.38*(1.-fl));}"
 + "gl_FragColor=vec4(o,al);}");
var LINES = {"trench":{"y":-0.3,"P":28,"n":3,"sc":1,"l":[[14.0,-29.12,13.14,-29.08,12.92,-29.06,12.53,-28.99,12.16,-28.88,11.97,-28.81,11.6,-28.66,11.26,-28.49,11.09,-28.39,10.78,-28.18,10.35,-27.81,10.11,-27.56,9.89,-27.31,9.16,-26.41,9.03,-26.29,8.89,-26.17,8.72,-26.06,8.16,-25.78,7.78,-25.62,7.22,-25.41,6.66,-25.25,5.91,-25.08,5.33,-24.98,4.38,-24.86,3.39,-24.77,2.58,-24.72,1.38,-24.68,0.12,-24.66,-1.12,-24.67,-2.12,-24.7,-3.17,-24.75,-4.12,-24.83,-5.11,-24.95,-5.72,-25.05,-6.47,-25.2,-7.22,-25.41,-7.78,-25.62,-8.16,-25.78,-8.72,-26.06,-8.89,-26.17,-9.03,-26.29,-9.16,-26.41,-9.89,-27.31,-10.11,-27.56,-10.35,-27.81,-10.78,-28.18,-11.09,-28.39,-11.26,-28.49,-11.6,-28.66,-11.97,-28.81,-12.16,-28.88,-12.53,-28.99,-12.72,-29.03,-13.14,-29.08,-14.0,-29.12],[14.0,-29.78,13.0,-29.73,12.57,-29.69,12.16,-29.62,11.97,-29.57,10.84,-29.22,10.43,-29.12,9.12,-28.83,8.04,-28.58,6.96,-28.32,6.09,-28.14,5.28,-28.0,3.91,-27.82,2.84,-27.72,1.38,-27.65,0.12,-27.62,-1.38,-27.65,-2.83,-27.72,-4.12,-27.85,-5.2,-27.99,-6.12,-28.15,-6.91,-28.31,-8.06,-28.58,-9.22,-28.85,-10.54,-29.14,-11.11,-29.29,-11.89,-29.53,-12.38,-29.64,-12.83,-29.72,-13.5,-29.77],[14.0,-31.71,13.12,-31.69,12.38,-31.66,11.62,-31.61,10.72,-31.53,9.15,-31.35,7.59,-31.15,6.03,-30.95,4.08,-30.75,3.12,-30.68,2.12,-30.63,1.12,-30.59,0.12,-30.58,-0.88,-30.59,-1.88,-30.62,-2.88,-30.67,-3.86,-30.73,-4.67,-30.81,-5.83,-30.93,-7.49,-31.14,-9.15,-31.35,-10.72,-31.53,-11.62,-31.61,-12.38,-31.66,-13.12,-31.69,-14.0,-31.71],[14.0,-34.21,12.38,-34.18,10.62,-34.11,8.92,-34.0,7.23,-33.88,5.54,-33.76,3.62,-33.65,1.88,-33.58,0.12,-33.56,-1.62,-33.57,-3.38,-33.63,-4.46,-33.7,-5.54,-33.76,-7.23,-33.88,-8.92,-34.0,-10.62,-34.11,-12.38,-34.18,-14.0,-34.21],[14.0,-36.98,12.38,-36.96,10.62,-36.92,8.81,-36.86,7.0,-36.79,5.19,-36.73,3.38,-36.66,1.62,-36.62,0.12,-36.61,-1.62,-36.62,-3.38,-36.66,-5.12,-36.72,-6.88,-36.78,-8.62,-36.85,-10.38,-36.92,-11.88,-36.95,-13.5,-36.98],[14.0,-40.02,12.19,-40.0,10.38,-39.99,8.62,-39.95,6.88,-39.92,5.12,-39.88,3.38,-39.85,1.75,-39.84,0.12,-39.82,-1.62,-39.84,-3.38,-39.85,-5.06,-39.88,-6.75,-39.92,-8.44,-39.95,-10.12,-39.98,-11.81,-40.0,-13.5,-40.02],[14.0,-43.36,12.44,-43.36,10.88,-43.35,9.06,-43.33,7.25,-43.32,5.44,-43.3,3.62,-43.28,1.88,-43.27,0.12,-43.26,-1.5,-43.27,-3.12,-43.28,-4.94,-43.29,-6.75,-43.31,-8.56,-43.33,-10.38,-43.35,-12.19,-43.36,-14.0,-43.36],[14.0,-47.08,12.02,-47.08,10.04,-47.07,8.05,-47.06,6.07,-47.05,4.09,-47.05,2.11,-47.04,0.12,-47.03,-1.64,-47.04,-3.41,-47.05,-5.17,-47.05,-6.94,-47.06,-8.7,-47.06,-10.47,-47.07,-12.23,-47.08,-14.0,-47.08],[14.0,-51.3,12.09,-51.3,10.18,-51.3,8.27,-51.29,6.36,-51.29,4.45,-51.29,2.54,-51.28,0.62,-51.28,-1.2,-51.28,-3.03,-51.29,-4.86,-51.29,-6.69,-51.29,-8.52,-51.29,-10.34,-51.3,-12.17,-51.3,-14.0,-51.3],[14.0,-56.28,12.23,-56.28,10.46,-56.28,8.7,-56.28,6.93,-56.27,5.16,-56.27,3.39,-56.27,1.62,-56.27,-0.33,-56.27,-2.28,-56.27,-4.23,-56.27,-6.19,-56.28,-8.14,-56.28,-10.09,-56.28,-12.05,-56.28,-14.0,-56.28],[14.0,-62.66,12.0,-62.66,10.0,-62.66,8.0,-62.66,6.0,-62.66,4.0,-62.66,2.0,-62.66,0.0,-62.66,-2.0,-62.66,-4.0,-62.66,-6.0,-62.66,-8.0,-62.66,-10.0,-62.66,-12.0,-62.66,-14.0,-62.66]],"street":[]},"planar":{"y":-1.5,"P":36,"n":7,"sc":4,"l":[[18.0,-13.12,15.0,-13.29,12.25,-13.64,9.5,-14.0,7.5,-14.18,4.0,-14.36,0.5,-14.42,-1.75,-14.39,-4.0,-14.36,-7.5,-14.18,-9.5,-14.0,-12.25,-13.64,-15.0,-13.29,-18.0,-13.12],[18.0,-20.4,14.7,-20.48,11.4,-20.56,8.1,-20.64,4.8,-20.72,1.5,-20.8,-1.75,-20.77,-5.0,-20.75,-8.25,-20.66,-11.5,-20.57,-14.75,-20.49,-18.0,-20.4],[18.0,-27.56,14.25,-27.59,10.5,-27.62,6.75,-27.65,3.0,-27.68,-0.5,-27.66,-4.0,-27.64,-7.5,-27.62,-11.0,-27.6,-14.5,-27.58,-18.0,-27.56],[18.0,-34.99,14.0,-34.99,10.0,-34.99,6.0,-34.99,2.0,-34.99,-2.0,-34.99,-6.0,-34.99,-10.0,-34.99,-14.0,-34.99,-18.0,-34.99],[18.0,-42.85,14.0,-42.85,10.0,-42.85,6.0,-42.85,2.0,-42.85,-2.0,-42.85,-6.0,-42.85,-10.0,-42.85,-14.0,-42.85,-18.0,-42.85],[18.0,-51.25,14.0,-51.25,10.0,-51.25,6.0,-51.25,2.0,-51.25,-2.0,-51.25,-6.0,-51.25,-10.0,-51.25,-14.0,-51.25,-18.0,-51.25],[18.0,-60.33,14.0,-60.33,10.0,-60.33,6.0,-60.33,2.0,-60.33,-2.0,-60.33,-6.0,-60.33,-10.0,-60.33,-14.0,-60.33,-18.0,-60.33],[18.0,-70.3,14.0,-70.3,10.0,-70.3,6.0,-70.3,2.0,-70.3,-2.0,-70.3,-6.0,-70.3,-10.0,-70.3,-14.0,-70.3,-18.0,-70.3],[18.0,-81.48,14.0,-81.48,10.0,-81.48,6.0,-81.48,2.0,-81.48,-2.0,-81.48,-6.0,-81.48,-10.0,-81.48,-14.0,-81.48,-18.0,-81.48],[18.0,-94.48,14.0,-94.48,10.0,-94.48,6.0,-94.48,2.0,-94.48,-2.0,-94.48,-6.0,-94.48,-10.0,-94.48,-14.0,-94.48,-18.0,-94.48],[18.0,-110.63,14.0,-110.63,10.0,-110.63,6.0,-110.63,2.0,-110.63,-2.0,-110.63,-6.0,-110.63,-10.0,-110.63,-14.0,-110.63,-18.0,-110.63]]},"sj":{"y":-3.1,"P":36,"n":7,"sc":4,"l":[[18.0,-13.88,17.0,-13.92,15.5,-14.13,13.0,-14.8,10.5,-15.79,6.5,-17.77,4.5,-18.46,2.5,-18.91,-0.0,-19.11,-2.5,-18.91,-4.5,-18.46,-6.5,-17.77,-10.5,-15.79,-13.0,-14.8,-15.5,-14.13,-17.0,-13.92,-18.0,-13.88],[18.0,-23.48,15.5,-23.68,13.0,-24.28,10.5,-25.28,7.5,-26.92,5.5,-27.81,3.0,-28.54,0.5,-28.84,-0.5,-28.84,-2.0,-28.71,-4.0,-28.3,-6.5,-27.4,-10.5,-25.28,-12.5,-24.45,-13.98,-24.0,-15.5,-23.68,-18.0,-23.48],[18.0,-33.2,15.5,-33.4,13.5,-33.86,12.0,-34.38,10.59,-35.0,7.0,-36.98,5.0,-37.81,4.0,-38.13,2.5,-38.47,1.5,-38.61,-0.0,-38.69,-1.5,-38.61,-2.5,-38.47,-4.0,-38.13,-5.0,-37.81,-7.0,-36.98,-10.59,-35.0,-12.0,-34.38,-13.5,-33.86,-15.5,-33.4,-18.0,-33.2],[18.0,-43.11,15.5,-43.32,13.5,-43.79,12.5,-44.12,11.0,-44.75,7.0,-46.97,5.0,-47.82,3.5,-48.28,2.5,-48.49,1.0,-48.68,-0.0,-48.71,-1.0,-48.68,-2.5,-48.49,-3.5,-48.28,-5.0,-47.82,-7.0,-46.97,-11.0,-44.75,-12.5,-44.12,-13.5,-43.79,-15.5,-43.32,-18.0,-43.11],[18.0,-53.22,17.0,-53.25,15.5,-53.43,13.5,-53.91,11.0,-54.89,9.83,-55.5,7.5,-56.89,6.5,-57.4,5.06,-58.0,3.5,-58.49,2.5,-58.71,1.0,-58.9,-0.0,-58.93,-1.0,-58.9,-2.5,-58.71,-3.5,-58.49,-5.06,-58.0,-6.5,-57.4,-7.5,-56.89,-9.83,-55.5,-11.0,-54.89,-13.5,-53.91,-15.5,-53.43,-17.0,-53.25,-18.0,-53.22],[18.0,-63.53,17.0,-63.56,15.5,-63.75,14.33,-64.0,13.0,-64.4,12.0,-64.78,10.48,-65.5,7.5,-67.27,5.5,-68.24,4.0,-68.77,3.0,-69.03,1.5,-69.28,-0.0,-69.36,-1.5,-69.28,-3.0,-69.03,-4.0,-68.77,-5.5,-68.24,-7.5,-67.27,-10.48,-65.5,-12.0,-64.78,-13.0,-64.4,-14.33,-64.0,-15.5,-63.75,-17.0,-63.56,-18.0,-63.53],[18.0,-74.06,17.0,-74.09,15.5,-74.28,13.5,-74.78,12.5,-75.13,11.0,-75.8,7.0,-78.16,5.5,-78.87,4.5,-79.25,3.0,-79.67,1.5,-79.93,0.5,-80.01,-0.5,-80.01,-2.0,-79.86,-3.5,-79.55,-4.5,-79.25,-5.5,-78.87,-7.0,-78.16,-10.5,-76.06,-12.5,-75.13,-14.0,-74.63,-15.5,-74.28,-17.0,-74.09,-18.0,-74.06],[18.0,-84.82,17.0,-84.85,15.5,-85.04,13.5,-85.55,11.0,-86.6,7.0,-89.0,5.0,-89.93,4.0,-90.28,2.5,-90.66,1.0,-90.86,-0.0,-90.9,-1.0,-90.86,-2.5,-90.66,-4.0,-90.28,-5.0,-89.93,-7.0,-89.0,-11.0,-86.6,-13.5,-85.55,-15.5,-85.04,-17.0,-84.85,-18.0,-84.82],[18.0,-95.84,16.5,-95.92,15.5,-96.07,13.5,-96.59,12.0,-97.17,11.0,-97.65,9.52,-98.5,7.5,-99.81,6.5,-100.35,5.0,-101.02,4.0,-101.37,2.5,-101.74,1.5,-101.9,-0.0,-101.98,-1.5,-101.9,-2.5,-101.74,-4.0,-101.37,-5.0,-101.02,-6.5,-100.35,-7.5,-99.81,-9.52,-98.5,-11.0,-97.65,-12.0,-97.17,-13.5,-96.59,-15.5,-96.07,-16.5,-95.92,-18.0,-95.84],[18.0,-107.27,16.5,-107.35,15.49,-107.5,14.0,-107.85,13.0,-108.18,10.5,-109.3,7.0,-111.35,5.5,-112.0,4.5,-112.33,2.5,-112.77,-0.0,-112.97,-2.5,-112.77,-4.5,-112.33,-5.5,-112.0,-7.0,-111.35,-10.5,-109.3,-13.0,-108.18,-14.0,-107.85,-15.49,-107.5,-16.5,-107.35,-18.0,-107.27],[18.0,-120.43,16.35,-120.5,14.5,-120.71,12.0,-121.19,8.46,-122.0,5.59,-122.5,2.5,-122.81,0.5,-122.88,-2.5,-122.81,-5.0,-122.58,-7.5,-122.19,-11.0,-121.45,-14.5,-120.71,-16.35,-120.5,-18.0,-120.43]]},"sjbad":{"y":-3.1,"P":36,"n":7,"sc":4,"l":[[18.0,-18.87,17.0,-18.92,15.5,-19.21,14.6,-19.5,13.45,-20.0,12.0,-20.84,10.5,-21.97,7.5,-24.85,6.5,-25.68,5.33,-26.5,4.0,-27.23,2.5,-27.8,1.5,-28.04,-0.0,-28.17,-1.5,-28.04,-2.5,-27.8,-4.0,-27.23,-5.33,-26.5,-6.5,-25.68,-7.5,-24.85,-10.5,-21.97,-12.0,-20.84,-13.45,-20.0,-14.6,-19.5,-15.5,-19.21,-17.0,-18.92,-18.0,-18.87],[18.0,-33.66,16.5,-33.78,15.5,-33.99,14.0,-34.5,12.5,-35.24,10.5,-36.58,7.0,-39.56,6.0,-40.25,4.65,-41.0,3.48,-41.5,2.5,-41.8,1.0,-42.08,-0.0,-42.13,-1.0,-42.08,-2.5,-41.8,-3.48,-41.5,-4.65,-41.0,-6.0,-40.25,-7.0,-39.56,-10.5,-36.58,-12.5,-35.24,-14.0,-34.5,-15.5,-33.99,-16.5,-33.78,-18.0,-33.66],[18.0,-46.93,16.5,-47.03,15.5,-47.22,13.5,-47.88,12.22,-48.5,11.0,-49.22,10.0,-49.91,7.0,-52.24,5.0,-53.38,3.5,-53.99,2.5,-54.27,1.0,-54.52,-0.0,-54.56,-1.0,-54.52,-2.5,-54.27,-4.5,-53.61,-6.0,-52.86,-7.0,-52.24,-10.58,-49.5,-12.0,-48.62,-13.0,-48.1,-14.0,-47.68,-15.5,-47.22,-16.5,-47.03,-18.0,-46.93],[18.0,-58.92,16.5,-59.01,15.5,-59.18,13.5,-59.78,12.5,-60.21,11.0,-61.01,10.0,-61.64,7.43,-63.5,5.5,-64.6,4.0,-65.22,2.5,-65.64,1.0,-65.87,-0.0,-65.91,-1.0,-65.87,-2.5,-65.64,-4.0,-65.22,-5.5,-64.6,-7.43,-63.5,-10.0,-61.64,-11.0,-61.01,-12.5,-60.21,-13.5,-59.78,-15.5,-59.18,-16.5,-59.01,-18.0,-58.92],[18.0,-69.93,16.0,-70.09,15.0,-70.28,13.5,-70.73,12.0,-71.35,10.76,-72.0,7.0,-74.43,5.0,-75.41,4.0,-75.77,2.5,-76.17,1.5,-76.33,-0.0,-76.42,-1.5,-76.33,-2.5,-76.17,-4.0,-75.77,-5.0,-75.41,-7.0,-74.43,-10.76,-72.0,-12.0,-71.35,-13.5,-70.73,-15.0,-70.28,-16.0,-70.09,-18.0,-69.93],[18.0,-80.17,17.0,-80.2,15.5,-80.4,13.5,-80.92,12.0,-81.5,10.96,-82.0,7.0,-84.38,5.0,-85.3,4.0,-85.64,2.5,-86.01,1.0,-86.21,-0.0,-86.25,-1.0,-86.21,-2.5,-86.01,-4.0,-85.64,-5.0,-85.3,-7.0,-84.38,-10.96,-82.0,-12.0,-81.5,-13.5,-80.92,-15.5,-80.4,-17.0,-80.2,-18.0,-80.17],[18.0,-89.78,16.0,-89.92,14.5,-90.21,13.5,-90.49,11.0,-91.49,7.5,-93.49,5.3,-94.5,3.5,-95.07,2.5,-95.28,1.5,-95.42,-0.0,-95.5,-1.5,-95.42,-2.5,-95.28,-3.5,-95.07,-5.3,-94.5,-7.5,-93.49,-11.0,-91.49,-13.5,-90.49,-14.5,-90.21,-16.0,-89.92,-18.0,-89.78],[18.0,-98.9,15.5,-99.1,13.5,-99.56,11.0,-100.5,7.5,-102.37,5.5,-103.24,4.5,-103.57,3.0,-103.93,0.5,-104.22,-0.5,-104.22,-2.0,-104.09,-3.5,-103.83,-4.5,-103.57,-6.5,-102.84,-8.0,-102.11,-10.5,-100.73,-12.5,-99.89,-14.0,-99.42,-15.5,-99.1,-18.0,-98.9],[18.0,-107.66,16.5,-107.73,15.0,-107.93,12.5,-108.56,10.0,-109.55,7.0,-111.0,5.0,-111.68,2.5,-112.18,-0.0,-112.34,-2.5,-112.18,-5.0,-111.68,-7.0,-111.0,-10.0,-109.55,-12.5,-108.56,-15.0,-107.93,-16.5,-107.73,-18.0,-107.66],[18.0,-116.47,15.5,-116.61,13.0,-117.03,11.0,-117.55,7.5,-118.68,5.5,-119.1,3.0,-119.41,-0.0,-119.53,-3.0,-119.41,-5.5,-119.1,-7.5,-118.68,-11.0,-117.55,-13.0,-117.03,-15.5,-116.61,-18.0,-116.47],[18.0,-125.88,14.5,-125.96,11.5,-126.16,8.5,-126.35,5.5,-126.55,3.25,-126.62,1.0,-126.7,-1.75,-126.65,-4.5,-126.6,-7.5,-126.4,-10.5,-126.21,-13.5,-126.01,-15.75,-125.94,-18.0,-125.88]]},"sjNear":{"y":-1.5,"P":36,"n":3,"sc":1.6,"l":"sj"},"planarNear":{"y":-1.5,"P":36,"n":3,"sc":1.6,"l":"planar"}};
// ---------- the violet lines: the true equal-voltage lines of each design, drawn live. They stay where the physics puts them; only light plays along them.
var VL = prog("attribute vec3 p,n;attribute vec3 k;uniform mat4 m;uniform vec2 rs;uniform vec3 mo;uniform vec4 Z[5];uniform float ds,fo,wd,t;varying vec2 v;varying float i_,nr,px,pm,bk;float ns_(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(fract(sin(i*12.9898)*437.58),fract(sin((i+1.)*12.9898)*437.58),f)*2.-1.;}"
 + "vec2 b(vec2 c,out float f){vec2 d=(mo.xy-c)*vec2(rs.x/rs.y,1.);f=exp(-dot(d,d)*11.)*mo.z;vec2 o=c+(mo.xy-c)*f*.17;for(int i=0;i<5;i++){float s=abs(Z[i].z);if(s<.01)continue;vec2 as=vec2(rs.x/rs.y,1.),e=(c-Z[i].xy)*as;float l=length(e),R=Z[i].w,g=exp(-l*l/(R*R)*1.5)*s,dd=step(0.,-Z[i].z);if(g<.004)continue;float w_=g*(1.1+1.5*dd)*(.7+.5*ns_(t*.9+float(i)*7.))+.55*g*ns_(t*2.3+l*9.+k.y);float ca=cos(w_),sa=sin(w_);vec2 h=vec2(e.x*ca-e.y*sa,e.x*sa+e.y*ca)*(1.-g*(.42+.20*ns_(t*3.1+k.y*3.+float(i))));h+=R*g*g*(.16+.20*dd)*vec2(ns_(t*5.+e.x*13.+k.y*5.),ns_(t*5.7+e.y*13.-e.x*9.+k.y*9.));o+=(h-e)/as;f=max(f,g*.8);bk=max(bk,g*dd);}return o;}"
 + "void main(){vec4 a=m*vec4(p,1.),c=m*vec4(n,1.);bk=0.;float f,g;vec2 A=b(a.xy/a.w,f),C=b(c.xy/c.w,g);vec2 d=(C-A)*rs;float L=length(d);d=L>.0001?d/L:vec2(1.,0.);float s=sign(k.x),W=clamp(fo*ds/a.w*.55,7.,30.)*rs.y/900.+4.;W*=wd;A+=vec2(-d.y,d.x)*s*W/rs*2.;gl_Position=vec4(A*a.w,0.,a.w);v=vec2(s,abs(k.x)-1.);i_=k.y;nr=f;px=W/(rs.y/900.);pm=fo/a.w*900./rs.y;}",
 "precision highp float;varying vec2 v;varying float i_,nr,px,pm,bk;float I;uniform float t,al,sc,live,md;"
 + "float sn(float x){return clamp(.5+.5*sin(x),0.,1.);}float h(float x){return fract(sin(x*91.7+I*37.3)*4375.85);}"
 + "void main(){I=floor(i_+.5);float s=v.y/sc,q=abs(v.x)*px,c=1.-smoothstep(.5,1.9,q),g=exp(-q*q/(px*px)*5.),w=exp(-q*q/(px*px)*26.),d=mod(I,2.)<.5?1.:-1.,o=I*2.1+1.6*sin(s*.11+I);"
 + "float br=.84+.16*sin(t*.8+I*.9)+.05*sin(t*.33+s*.21),a1=pow(sn(s*.42-t*1.3*d+o),12.),a2=pow(sn(s*.27+t*.9*d-o*1.7),16.),a3=pow(sn(s*1.15-t*6.*d+o),8.)*nr;"
 + "float gl=0.;for(int k=0;k<3;k++){float K=float(k),dn=k==0?1.15:k==1?2.1:3.3,ve=(k==0?.55:k==1?-.38:.95)*d,u=s*dn-t*ve+K*17.3,e=floor(u),H=h(e+K*53.),tw=.18+.82*pow(sn(t*(2.2+4.2*H)+H*60.),5.);tw*=step(k==2?.62:.46,H);float x=abs(fract(u)-.5-.34*(h(e+9.)-.5))/dn*sc*pm,sz=(1.15+2.1*h(e+4.)*h(e+4.))*(1.+.6*nr);"
 + "gl+=tw*(exp(-(x*x+q*q)/(1.7*sz*sz))*1.5+exp(-x/(4.6*sz))*exp(-q*q*1.1)*1.1+exp(-q/(3.4*sz))*exp(-x*x*1.1)*1.15+exp(-(x*x+q*q)/(26.*sz*sz))*.20)*(k==2?.6+1.2*nr:1.+.8*nr);}"
 + "float E=live>.5?br*(.50+1.25*a1+.95*a2+1.9*a3+.5*pow(sn(s*.9-t*4.2*d+o*2.3),10.)+.35*nr):.62;if(md>.5){float z=max(0.,1.-v.x*v.x);z*=z;gl_FragColor=vec4(vec3(.42,.21,.85)*z*al*(.35+.75*E),0.);return;}vec3 C=vec3(.74,.50,1.)*c*(.55+.75*E)+vec3(.46,.16,1.)*g*(.16+.42*E)+vec3(.72,.42,1.)*w*.55*E;if(live>.5)C+=vec3(.90,.84,1.)*gl*(1.-v.x*v.x);if(bk>.02){float q0=h(floor(s*2.6+t*11.)+floor(t*9.)),cut=smoothstep(.30,.85,bk);C*=mix(1.,step(.42,q0)*(.5+1.6*h(floor(t*23.)+I)),cut)*(1.-.9*smoothstep(.80,1.,bk));C+=vec3(.25,.45,1.)*c*bk*q0*.9;}C*=al;gl_FragColor=vec4(C,clamp(max(C.r,C.b)*.55,0.,1.));}");
var ZB = new Float32Array(20), STL = { t1: [null, "trench"], t4: [null, "trench"], f1: ["trench", "trench"], h1: [null, "planar"], h1sj: [null, "sj"], h2: [null, "planarNear"], h2sj: [null, "sjNear"], f3: ["sj", "sjbad"] };
function lineBuf(f) {                                        // one ribbon per line and cell, joined into a single strip
  if (f.buf) return f; var L = typeof f.l === "string" ? LINES[f.l].l : f.l, o = [], id = 0, last_ = null;
  function run(P, id) { var i, s = 0, a, b; if (P.length < 2) return; for (i = 0; i < P.length; i++) { a = P[i]; b = i + 1 < P.length ? P[i + 1] : [2 * a[0] - P[i - 1][0], 2 * a[1] - P[i - 1][1], 2 * a[2] - P[i - 1][2]]; if (i) s += Math.sqrt(Math.pow(a[0] - P[i - 1][0], 2) + Math.pow(a[1] - P[i - 1][1], 2) + Math.pow(a[2] - P[i - 1][2], 2)); [1, -1].forEach(function (d, j) { var r = [a[0], a[1], a[2], b[0], b[1], b[2], d * (1 + s), id, 0]; if (!i && !j && last_) o.push.apply(o, last_.concat(r)); o.push.apply(o, r); last_ = r; }); } }
  L.forEach(function (q) { var P = [], c, i, x, z; for (c = f.n; c >= -f.n; c--) for (i = c < f.n ? 2 : 0; i < q.length; i += 2) { x = q[i] + c * f.P; z = q[i + 1]; if (f.street && !c && z > -30.02 && Math.abs(x) < 9.02) { run(P, id); P = []; } else P.push([x, f.y, z]); } run(P, id); id++; });
  f.cut = o.length / 9; if (f.street) f.street.forEach(function (x) { var P = []; for (var y = -.1; y < 300; y += 1 + y * .18) P.push([x, y, -29.97]); run(P, id++); });
  f.cnt = o.length / 9; f.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, f.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(o), gl.STATIC_DRAW); return f;
}
function violet(st, fade) {                                  // after the picture, under the electrons
  var w = STL[st.key], i, f, a, on = Math.max(0, Math.min(1, off01 * 1.25 - .15)); if (!w) return;
  for (i = 0; i < 2; i++) { if (!w[i]) continue; a = w[0] === w[1] ? (i ? 1 : 0) : i ? on : 1 - on; a *= fade; if (a < .01) continue; f = lineBuf(LINES[w[i]]);
    gl.useProgram(VL); gl.uniformMatrix4fv(VL.u.m, false, M); gl.uniform2f(VL.u.rs, cv.width, cv.height); gl.uniform3f(VL.u.mo, MG.x, MG.y, NEWFX ? MG.z : 0); for (var z = 0; z < 5; z++) { var W_ = NEWFX && WELL[z], o_ = z * 4; if (W_ && W_.p === st) { ZB[o_] = W_.x; ZB[o_ + 1] = W_.y; ZB[o_ + 2] = W_.dead ? -W_.k : W_.k; ZB[o_ + 3] = W_.r; } else ZB[o_ + 2] = 0; } gl.uniform4fv(VL.u.Z || VL.u['Z[0]'], ZB); gl.uniform1f(VL.u.fo, cv.height / 2 / Math.tan(fv / 2 * RAD)); gl.uniform1f(VL.u.ds, .5 * f.sc); gl.uniform1f(VL.u.t, calm ? 2 : last % 3600); gl.uniform1f(VL.u.al, a); gl.uniform1f(VL.u.sc, f.sc * 1.6); gl.uniform1f(VL.u.live, NEWFX ? 1 : 0); gl.uniform1f(VL.u.md, 1); gl.uniform1f(VL.u.wd, f.sc > 2 ? 3.6 : 3);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ONE); gl.depthMask(false); gl.bindBuffer(gl.ARRAY_BUFFER, f.buf); [["p", 0], ["n", 12], ["k", 24]].forEach(function (q) { gl.enableVertexAttribArray(VL.a[q[0]]); gl.vertexAttribPointer(VL.a[q[0]], 3, gl.FLOAT, false, 36, q[1]); });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, f.cut); gl.uniform1f(VL.u.md, 0); gl.uniform1f(VL.u.wd, 1); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);   // first the light they throw on the crystal, then the lines
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, f.street && st.key !== "t1" ? f.cut : f.cnt); ["p", "n", "k"].forEach(function (q) { gl.disableVertexAttribArray(VL.a[q]); }); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); }
}
var FA = { n: -1, k: null, f: null };
function fieldAt() {                                         // how close the pointer is to one of the violet lines, and when it crosses one
  EF.field = 0; EF.pluck = 0; if (!cur || nxt || !MG.on || !NEWFX) return; var st = halfNow(), w = STL[st.key], on = off01, f, i, j, x, z, q, a, b, n = 0, near = 9; if (!w) return; f = LINES[w[on > .5 ? 1 : 0] || w[1]]; var pw = w[0] && on < .5 ? 1 : Math.max(0, on * 2 - 1); if (!f || pw < .05) return; var L = typeof f.l === "string" ? LINES[f.l].l : f.l, y = f.y;
  var X = MG.tx * AX[9], Y = MG.ty * AX[10], dx = AX[6] + AX[0] * X + AX[3] * Y, dy = AX[7] + AX[1] * X + AX[4] * Y, dz = AX[8] + AX[2] * X + AX[5] * Y; if (dy < .01) return; a = (y - eye[1]) / dy; if (a < 0) return; x = eye[0] + dx * a; z = eye[2] + dz * a; var d = Math.sqrt(dx * dx + dy * dy + dz * dz) * a, P = f.P, lo = Math.min(L[0][0], L[0][L[0].length - 2]); x = x - P * Math.floor((x - lo) / P);
  for (i = 0; i < L.length; i++) { q = L[i]; for (j = 2; j < q.length; j += 2) { a = q[j - 2]; b = q[j]; if (x >= Math.min(a, b) && x <= Math.max(a, b)) { var zz = q[j - 1] + (q[j + 1] - q[j - 1]) * (b === a ? 0 : (x - a) / (b - a)); if (zz > z) n++; near = Math.min(near, Math.abs(zz - z) / (d * RAD)); break; } } }
  EF.field = pw * (.45 + .55 * Math.exp(-near * near / 3)); if (FA.f === f && FA.k === st && n !== FA.n && EF.sp > .12) EF.pluck = pw * Math.min(1, .25 + EF.sp * .4); FA.n = n; FA.k = st; FA.f = f;
}
// ---------- the visitor's skeleton: poses in metres (front -y, up z, feet at 0), two-bone arms and legs, and short clips that run into each other
var AR = (function () {
  var D = Math.PI / 180, B = { hip: [.095, 0, 0], th: .415, sh: .412, waist: [0, 0, .17], sho: [.198, .005, .305], ua: .272, fa: .252, neck: [0, .004, .385] };
  function add(a, b, k) { k = k === undefined ? 1 : k; return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; } function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; } function len(a) { return Math.sqrt(dot(a, a)); } function nrm(a) { var l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; } function crs(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function qe(e) { var x = qx(e[0], 0), y = qx(e[1], 1), z = qx(e[2], 2); return qm(z, qm(y, x)); } function qx(a, i) { var q = [0, 0, 0, Math.cos(a * D / 2)]; q[i] = Math.sin(a * D / 2); return q; }
  function qm(a, b) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; }
  function qr(q, v) { var t = crs(q, v); t = [2 * t[0], 2 * t[1], 2 * t[2]]; var u = crs(q, t); return [v[0] + q[3] * t[0] + u[0], v[1] + q[3] * t[1] + u[1], v[2] + q[3] * t[2] + u[2]]; }
  function sl(a, b, k) { var d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = d < 0 ? -1 : 1, q = [0, 1, 2, 3].map(function (i) { return a[i] * (1 - k) + b[i] * s * k; }), l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]); return q.map(function (x) { return x / l; }); }
  function mix(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  function qf(f, th) { f = nrm(f); th = nrm(add(th, f, -dot(th, f))); var n = crs(th, f), m = [th[0], -n[0], f[0], th[1], -n[1], f[1], th[2], -n[2], f[2]]; return mq(m); } // hand frame: thumb +x, palm -y, fingers +z
  function mq(m) { var t = m[0] + m[4] + m[8], s; if (t > 0) { s = Math.sqrt(t + 1) * 2; return [(m[7] - m[5]) / s, (m[2] - m[6]) / s, (m[3] - m[1]) / s, s / 4]; } if (m[0] > m[4] && m[0] > m[8]) { s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; return [s / 4, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s]; } if (m[4] > m[8]) { s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; return [(m[1] + m[3]) / s, s / 4, (m[5] + m[7]) / s, (m[2] - m[6]) / s]; } s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2; return [(m[2] + m[6]) / s, (m[5] + m[7]) / s, s / 4, (m[3] - m[1]) / s]; }
  // ---- a key pose, all its targets worked out in the figure's own space. R = right (-x), L = left (+x)
  var K0 = { p: [.012, 0, .926], pr: [0, 0, 0], c: [3, 0, 0], h: [-2, 0, 0], fr: [-.125, .03, .118], fl: [.15, -.05, .118], frr: [0, 0, -9], flr: [0, 0, 12], hr: [-.285, -.06, -.155], hrf: [-.06, -.16, -1], hrt: [.25, -1, .1], hl: [.285, -.06, -.155], hlf: [.06, -.16, -1], hlt: [-.25, -1, .1], er: [-.45, 1, -.1], el: [.45, 1, -.1], kr: [-.14, -1, 0], kl: [.14, -1, 0], w: 0, sr: 1, sl: 1 };
  function key(o, b) { var k = {}, i; b = b || K0; for (i in b) k[i] = b[i]; for (i in o) k[i] = o[i]; return k; }
  function solve(k) { var P = qe(k.pr), T = qm(P, qe(k.c)), H = qm(T, qe(k.h)), c = add(k.p, qr(P, B.waist)), o = { p: k.p, P: P, c: c, T: T, H: H, sr: k.sr, sl: k.sl };
    ['r', 'l'].forEach(function (s) { var W = k.w || k['w' + s], f = k['h' + s + 'f'], t = k['h' + s + 't'], e = k['e' + s]; o['h' + s] = W ? k['h' + s] : add(c, qr(T, k['h' + s])); o['hq' + s] = handq(W ? f : qr(T, f), W ? t : qr(T, t), s); o['e' + s] = nrm(W === 2 ? e : qr(T, e)); o['f' + s] = k['f' + s]; o['fq' + s] = qe(k['f' + s + 'r']); o['k' + s] = nrm(k.kw ? k['k' + s] : qr(P, k['k' + s])); }); return o; }
  function handq(f, t, s) { return qf(f, s === 'r' ? t : [-t[0], -t[1], -t[2]]); }          // the left glove is the right one mirrored in its own x
  function blend(a, b, k) { var o = {}, i; for (i in a) o[i] = i === 'sr' || i === 'sl' ? (k < .5 ? a[i] : b[i]) : a[i].length === 4 ? sl(a[i], b[i], k) : mix(a[i], b[i], k); return o; }
  function bone(a, b, l1, l2, hint) { var d = add(b, a, -1), L = len(d), m = Math.min(l1 + l2 - .002, L), u = nrm(d), x, h; if (L > m) b = add(a, u, m); L = Math.max(.05, m); x = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); var n = nrm(add(hint, u, -dot(hint, u))); return [add(add(a, u, x), n, h), b]; }
  function body(o) {                                          // solved targets -> joints and frames
    var J = { c: o.c, T: o.T, P: o.P, p: o.p, H: o.H, n: add(o.c, qr(o.T, B.neck)), sr: o.sr, sl: o.sl }; [['r', -1], ['l', 1]].forEach(function (q) { var s = q[0], x = q[1], a = add(o.p, qr(o.P, [B.hip[0] * x, 0, 0])), k = bone(a, o['f' + s], B.th, B.sh, o['k' + s]), b = add(o.c, qr(o.T, [B.sho[0] * x, B.sho[1], B.sho[2]])), e = bone(b, o['h' + s], B.ua, B.fa, o['e' + s]); J['hip' + s] = a; J['kn' + s] = k[0]; J['an' + s] = k[1]; J['fq' + s] = o['fq' + s]; J['sh' + s] = b; J['el' + s] = e[0]; J['wr' + s] = e[1]; J['hq' + s] = o['hq' + s]; }); return J; }
  function ss(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function run(C, t) { var n = C.length, i = 0; if (t <= C[0][0]) return solve(C[0][1]); while (i < n - 1 && C[i + 1][0] < t) i++; if (i >= n - 1) return solve(C[n - 1][1]); var a = C[i], b = C[i + 1], k = (t - a[0]) / (b[0] - a[0]); k = b[2] === 1 ? k : b[2] === 2 ? 1 - (1 - k) * (1 - k) : b[2] === 3 ? k * k : ss(k); return blend(solve(a[1]), solve(b[1]), k); }
  var sin = Math.sin, TAU = 6.28318;
  function stand(t, o) { var b = sin(t * 1.7), s = sin(t * .43); o = key(o || {}); o.p = [o.p[0] + .008 * s, o.p[1], o.p[2] - .003 + .0025 * b]; o.c = [o.c[0] + .8 * b, o.c[1] - 1.2 * s, o.c[2] + 2 * sin(t * .31)]; o.h = [o.h[0] + 2 * sin(t * .9), o.h[1], o.h[2] + 9 * sin(t * .37) * ss(Math.abs(sin(t * .19)) * 2)]; return o; }
  function wave(t, k, o) { o = stand(t, o); var w = sin(t * TAU * 1.15), w2 = sin(t * TAU * 1.15 - .75), a = (4 + 17 * w) * D, r = .252, E = [-.428, -.085, .335], u = [-sin(a) * .97, -.23, Math.cos(a) * .97], b = (3 + 15 * w2) * D, f = [-sin(a + b * .8), -.13, Math.cos(a + b * .8)], q = key({ hr: add(E, nrm(u), r), hrf: f, hrt: [Math.cos(a + b * .8), .10, sin(a + b * .8)], er: [-.9, .15, -.55], sr: 0, c: [o.c[0], o.c[1] + 3 + 1.2 * w, o.c[2]], h: [o.h[0] - 1, o.h[1] - 4 + 2 * w2, o.h[2] * .3] }, o); return k >= 1 ? solve(q) : blend(solve(o), solve(q), ss(k)); }
  // ---- hands and knees, moving toward -y; ph in turns
  function crawlK(ph, hi) { var a = sin(ph * TAU), b = Math.cos(ph * TAU), up = function (x) { return Math.max(0, x) * .07; }, st = .11; return key({ w: 1, kw: 1, p: [.02 * a, .02, .455 + .012 * Math.abs(b)], pr: [66, 2.5 * a, 4 * a], c: [10, -3 * a, -6 * a], h: [-52 + 3 * b, 0, 6 * sin(ph * TAU * .5)], fr: [-.13, .46 + st * b, .085 + up(-a) * .5], fl: [.13, .46 - st * b, .085 + up(a) * .5], frr: [62, 0, -6], flr: [62, 0, 6], kr: [-.05, -.25, -1], kl: [.05, -.25, -1], hr: [-.19, -.545 - st * b, .105 + up(a)], hl: [.19, -.545 + st * b, .105 + up(-a)], hrf: [-.10, -1, -.10 + up(a) * 2], hlf: [.10, -1, -.10 + up(-a) * 2], hrt: [1, -.15, 0], hlt: [-1, -.15, 0], er: [-.7, .5, .25], el: [.7, .5, .25], sr: 1, sl: 1 }); }
  var KN1 = key({ p: [.03, .06, .60], pr: [24, 0, 4], c: [18, 0, 0], h: [-14, 0, 0], kw: 1, fr: [-.13, .38, .10], frr: [55, 0, -4], kr: [-.1, -.5, -1], fl: [.17, -.20, .118], flr: [0, 0, 10], kl: [.2, -1, .3], w: 1, hr: [-.24, -.40, .12], hrf: [-.1, -1, -.15], hrt: [1, -.1, 0], hl: [.21, -.26, .56], hlf: [-.1, -.55, -.85], hlt: [-1, -.3, .1], el: [.9, .5, .1], er: [-.7, .6, .2] }),
    KN2 = key({ p: [.03, -.01, .70], pr: [20, 0, 2], c: [14, 0, 0], h: [-10, 0, 0], kw: 1, fr: [-.13, .22, .14], frr: [40, 0, -6], kr: [-.12, -1, -.5], fl: [.17, -.18, .118], flr: [0, 0, 10], w: 1, hr: [-.25, -.24, .60], hrf: [.05, -.5, -.9], hrt: [1, -.3, .1], hl: [.22, -.24, .60], hlf: [-.05, -.5, -.9], hlt: [-1, -.3, .1], el: [.9, .6, 0], er: [-.9, .6, 0] }),
    KN3 = key({ p: [.015, -.03, .855], pr: [14, 0, 0], c: [12, 0, 0], h: [-4, 0, 0], fl: [.16, -.13, .118], fr: [-.125, .02, .118], hr: [-.27, -.11, -.10], hl: [.27, -.11, -.10] });
  function getup(t) { return run([[0, crawlK(0)], [.55, KN1], [1.25, KN2], [1.8, KN3], [2.3, K0]], t); }
  // ---- up through a hole or over an edge: two gloves, then the helmet, then everything else
  function climb(t) { var e = { w: 1, hr: [-.24, -.22, .105], hl: [.24, -.22, .105], hrf: [.05, -1, -.12], hlf: [-.05, -1, -.12], hrt: [1, 0, 0], hlt: [-1, 0, 0], er: [-.6, .8, -.2], el: [.6, .8, -.2], kw: 1, kr: [-.2, -1, 0], kl: [.2, -1, 0], sr: 1, sl: 1, frr: [35, 0, 0], flr: [35, 0, 0] },
      f = function (o) { return key(o, key(e)); }, A = f({ p: [0, .12, -1.36], hr: [-.24, -.02, -.30], hl: [.24, -.02, -.34], pr: [4, 0, 0], c: [0, 0, 0], h: [-18, 0, 0], fr: [-.12, .26, -2.1], fl: [.12, .2, -2.05] }), b = f({ p: [0, .12, -1.18], hl: [.24, -.02, -.20], pr: [4, 0, 0], h: [-22, 0, 0], fr: [-.12, .26, -1.95], fl: [.12, .2, -1.9] }), c = f({ p: [0, .12, -1.10], pr: [4, 0, 0], h: [-24, 0, 0], fr: [-.12, .24, -1.84], fl: [.12, .18, -1.8] }), c2 = f({ p: [0, .12, -.96], pr: [4, 0, 0], h: [-16, 0, 24], fr: [-.12, .24, -1.7], fl: [.12, .18, -1.65] }), c3 = f({ p: [0, .12, -.97], pr: [4, 0, 0], h: [-16, 0, -28], fr: [-.12, .24, -1.7], fl: [.12, .18, -1.65] }), d = f({ p: [0, .07, -.50], pr: [16, 0, 0], c: [10, 0, 0], h: [-22, 0, 0], fr: [-.12, .24, -1.2], fl: [.12, .18, -1.15] }), g = f({ p: [.02, .04, .02], pr: [38, 0, 0], c: [14, 0, 0], h: [-30, 0, 0], hr: [-.24, -.34, .105], hl: [.24, -.34, .105], fr: [-.12, .24, -.68], fl: [.14, .20, -.55] }), h = f({ p: [-.03, .02, .34], pr: [56, 0, 0], c: [12, 0, 0], h: [-42, 0, 0], hr: [-.22, -.48, .105], hl: [.22, -.48, .105], fr: [-.14, .36, -.20], fl: [.18, .30, .10], flr: [62, 0, 8], kl: [.5, -.5, -.5] });
    return run([[0, A], [.35, b], [.5, b], [.8, c], [1.25, c2], [1.6, c2], [2.05, c3], [2.3, c3], [2.9, d, 2], [3.4, g], [3.95, h], [4.4, crawlK(0)]], t); }
  // ---- brushing himself down
  function dust(t) { var s = sin(t * TAU * 2.6), o = stand(t), a = key({ p: [.012, .03, .905], pr: [9, 0, 0], c: [20, 0, -8], h: [16, 0, -6], hr: [-.155, -.235 - .02 * s, -.20 + .075 * s], hrf: [.25, -.25, -1], hrt: [.9, -.5, .1], er: [-.9, .5, 0], sr: 1 }, o), b = key({ p: [.012, .03, .905], pr: [9, 0, 0], c: [20, 0, 8], h: [16, 0, 8], hl: [.155, -.235 + .02 * s, -.20 - .075 * s], hlf: [-.25, -.25, -1], hlt: [-.9, -.5, .1], el: [.9, .5, 0], sl: 1 }, o), c = key({ c: [4, 0, -6], h: [8, 0, 26], hr: [.095 + .05 * s, -.235, .285 - .035 * s], hrf: [.95, .05, .28], hrt: [-.2, -.35, .9], er: [-.55, -.35, -.75], sr: 1 }, o), d = key({ p: [.012, .01, .915], c: [-5, 0, 0], h: [-6, 0, 0], hr: [-.30, -.20, -.02], hl: [.30, -.20, -.02], hrf: [-.35, -.8, .25], hlf: [.35, -.8, .25], hrt: [-.8, .1, .7], hlt: [.8, .1, .7], er: [-.4, .9, -.5], el: [.4, .9, -.5], sr: 1, sl: 1 }, o); return run([[0, o], [.3, a], [1.05, a], [1.4, b], [2.1, b], [2.5, c], [3.2, c], [3.6, d], [4.0, d], [4.5, o]], t); }
  function tumble(t) { var a = t * 11, s = sin(a), c = Math.cos(a * .9); return solve(key({ w: 0, c: [-8 + 8 * s, 6 * c, 0], h: [-10, 8 * c, 12 * s], kw: 0, fr: [-.26 - .05 * s, -.10 + .24 * c, .22], fl: [.28, -.08 - .24 * c, .20], frr: [20 * s, 0, -12], flr: [-20 * s, 0, 12], hr: [-.50, -.06 + .16 * s, .34 + .14 * c], hl: [.50, -.04 - .16 * s, .32 - .14 * c], hrf: [-1, 0, .4 * c], hlf: [1, 0, -.4 * c], hrt: [0, -.3, 1], hlt: [0, -.3, 1], er: [0, .6, -1], el: [0, .6, -1], sr: 0, sl: 0 })); }
  function jet(t) { var s = sin(t * 5.1), c = sin(t * 3.7 + 1), j = sin(t * 23) * .5; return solve(key({ pr: [10 + 5 * s, 5 * c, 0], c: [4, -3 * c, 0], h: [8 + 3 * s, 0, 14 * sin(t * 1.9)], fr: [-.14 - .02 * c, .10 + .07 * s, .20], fl: [.15, .04 - .08 * s, .17], frr: [32, 0, -6], flr: [28 + 8 * s, 0, 8], hr: [-.37, -.10 + .03 * c, .03 + .05 * s + .01 * j], hl: [.37, -.10 - .03 * c, .03 - .05 * s], hrf: [-.6, -.7, -.4], hlf: [.6, -.7, -.4], hrt: [.3, -.5, .8], hlt: [-.3, -.5, .8], sr: 0, sl: 0 })); }
  var LAND = key({ p: [0, .06, .62], pr: [30, 0, 0], c: [16, 0, 0], h: [-16, 0, 0], fl: [.17, -.06, .118], fr: [-.15, .05, .118], hr: [-.42, -.16, .10], hl: [.42, -.16, .10], hrf: [-.9, -.5, -.1], hlf: [.9, -.5, -.1], hrt: [.1, -.6, .8], hlt: [-.1, -.6, .8], sr: 0, sl: 0 });
  function land(t, from) { var b = t < .22 ? blend(from, solve(LAND), ss(t / .22)) : run([[.22, LAND], [.5, LAND], [1.15, K0]], t); return b; }
  function surf(t) { var s = sin(t * 4.4), c = sin(t * 2.9 + .6); return solve(key({ p: [0, .02, .70 + .03 * s], pr: [14, 5 * c, 62], c: [12, 4 * s, -14], h: [-8, 0, -36], fr: [-.05, .27, .118], fl: [.06, -.27, .118], frr: [0, 0, 62], flr: [0, 0, 62], kr: [-.5, -1, 0], kl: [.5, -1, 0], hr: [-.47, -.10, .24 + .09 * s], hl: [.47, -.10, .20 - .09 * s], hrf: [-1, -.1, .1], hlf: [1, -.1, .1], hrt: [0, -1, .2], hlt: [0, -1, .2], er: [0, .5, -1], el: [0, .5, -1], sr: 0, sl: 0 })); }
  function pole(t) { var s = sin(t * 9) * .012; return solve(key({ w: 1, kw: 1, p: [0, .10, .96], pr: [-4, 0, 0], c: [6, 0, 0], h: [14, 0, -16 + 4 * sin(t * 3)], hr: [-.055, -.155, 1.66 + s], hl: [.055, -.155, 1.44 - s], hrf: [.35, -.9, .25], hlf: [-.35, -.9, .25], hrt: [.3, .1, 1], hlt: [-.3, .1, 1], er: [-1, .2, -.5], el: [1, .2, -.5], fr: [-.045, -.13, .30], fl: [.05, -.10, .22], frr: [18, 0, 24], flr: [18, 0, -24], kr: [-.75, -1, 0], kl: [.75, -1, 0], sr: 2, sl: 2 })); }
  return { B: B, add: add, qr: qr, qm: qm, qe: qe, mix: mix, nrm: nrm, crs: crs, dot: dot, sl: sl, solve: solve, key: key, K0: K0, body: body, blend: blend, ss: ss, stand: function (t) { return solve(stand(t)); }, wave: wave, crawl: function (p) { return solve(crawlK(p)); }, getup: getup, climb: climb, dust: dust, tumble: tumble, jet: jet, land: land, surf: surf, pole: pole, T: { getup: 2.3, climb: 4.4, dust: 4.5, land: 1.15 } };
})();
// ---------- sparks that know the crystal: every run walks over the real surface and keeps to the edges of the shapes it finds there
var RUNS = [], WELL = [];
function soon() { setTimeout(function () { if (cur && !nxt) parts(cur).forEach(edges); }, 450); }      // read the picture's edges once you have arrived, so the first spark doesn't wait for it
function wkey(p) { return p.world === "trench" || cur && cur.world === "trench" && p === cur || nxt && nxt.world === "trench" && p === nxt ? "trench" : /sj/.test(p.shape || p.key) ? "sj" : "planar"; }      // stops that look at the same piece of chip share one key
function edges(p) {                                          // where the shapes in this picture have their edges, and which way those run
  if (p.ed) return p.ed; if (!p.im || !p.im.on) return null; var V = p.lat[1] - p.lat[0], W = 560, H = Math.round(W * V / 140), c = document.createElement("canvas"); c.width = W; c.height = H; var g = c.getContext("2d"); g.drawImage(p.im.on, 0, 0, W, H); var d = g.getImageData(0, 0, W, H).data, L = new Float32Array(W * H), A = new Float32Array(W * H), S = new Float32Array(W * H), i, j, o, a, b;
  for (i = 0; i < W * H; i++) L[i] = Math.sqrt((d[i * 4] * .34 + d[i * 4 + 1] * .44 + d[i * 4 + 2] * .22) / 255);
  for (j = 1; j < H - 1; j++) for (i = 1; i < W - 1; i++) { o = j * W + i; a = L[o + 1] - L[o - 1] + .5 * (L[o + 1 - W] - L[o - 1 - W] + L[o + 1 + W] - L[o - 1 + W]); b = L[o - W] - L[o + W] + .5 * (L[o - W - 1] - L[o + W - 1] + L[o - W + 1] - L[o + W + 1]); A[o] = Math.atan2(a, -b); S[o] = Math.min(1, Math.sqrt(a * a + b * b) * 1.9); }
  return p.ed = { w: W, h: H, a: A, s: S, k: W / 140 };
}
function trace(p, u, v, head, len, loose) {                 // u, v on the picture; head in radians, up is positive; len in degrees
  var E = edges(p), V = p.lat[1] - p.lat[0], x = u * 140, y = (1 - v) * V, o = [], n = 0, l = 0, h = head, i, s, best, sc, hh, e, X, Y, t, C = p.cam, run = 0, d, la, lg, L = [0]; if (!E || !p.dd) return null;
  while (n < 60) {
    if (x < .4 || x > 139.6 || y < .4 || y > V - .4) break; d = deepAt(p, x / 140, 1 - y / V) * .996; la = (p.lat[0] + y) * RAD; lg = (x - 70 - p.yaw) * RAD; o.push(C[0] + d * Math.sin(lg) * Math.cos(la), C[1] + d * Math.cos(lg) * Math.cos(la), C[2] + d * Math.sin(la)); if (n) L.push(l); n++; if (l >= len) break;
    s = .42 + .75 * Math.random() * Math.random(); best = -9; hh = h;
    for (i = 0; i < 9; i++) { t = h + (i - 4) * .34 + rnd(-.1, .1); X = x + Math.cos(t) * s; Y = y + Math.sin(t) * s; if (X < 0 || X >= 140 || Y < 0 || Y >= V) continue; e = Math.floor((V - Y) * E.k) * E.w + Math.floor(X * E.k); var al = Math.abs(Math.cos(t - E.a[e])), st = E.s[e]; sc = .55 * Math.cos(t - h) + .42 * Math.cos(t - head) + 1.9 * st * al * al + rnd(0, loose || .22); if (sc > best) { best = sc; hh = st > .3 ? (Math.cos(E.a[e] - t) < 0 ? E.a[e] + Math.PI : E.a[e]) * .75 + t * .25 : t; if (Math.abs(bin(hh - t)) > .8) hh = t; } }
    h = hh + bin(0); x += Math.cos(h) * s; y += Math.sin(h) * s; l += s;
  }
  return n > 2 ? { q: o, n: n, L: L, len: l } : null;
}
function shoot(p, s, n, o) {                                 // n runs from one place. o: a head, sp spread, l length, w width, e light, hot, v speed (degrees a second), back (they run home instead), tl tail
  if (!p || !s || calm) return; for (var i = 0; i < n && RUNS.length < 90; i++) { var r = trace(p, s.u, s.v, (o.a === undefined ? Math.random() * 6.283 : o.a) + rnd(-1, 1) * (o.sp === undefined ? 3.14 : o.sp), o.l * rnd(.55, 1.25), o.loose); if (!r) continue; r.k = wkey(p); r.t = -rnd(0, o.lag || .12); r.v = o.v * rnd(.75, 1.3); r.w = (o.w || 1) * rnd(.75, 1.2); r.e = (o.e || 1) * rnd(.7, 1.1); r.hot = o.hot || 0; r.back = o.back; r.tl = o.tl || Math.max(2, r.len * .45); r.fl = o.fl || 0; RUNS.push(r); }
}
function proj(k, x, y, z) { var w = M[3] * x + M[7] * y + M[11] * z + M[15]; if (w < .3) return false; SX[k] = (M[0] * x + M[4] * y + M[8] * z + M[12]) / w; SY[k] = (M[1] * x + M[5] * y + M[9] * z + M[13]) / w; SW[k] = w; return true; }
function stepRuns(dt) { for (var i = 0; i < RUNS.length; i++) { var r = RUNS[i]; r.t += dt; if (r.t > 0 && (r.fl ? r.t > r.fl : r.t * r.v - r.tl > r.len)) RUNS.splice(i--, 1); } }
function drawRuns(p, fade) {
  if (!RUNS.length) return; var K = wkey(p), i, j, n, r, k = Math.max(1, cv.height / 760), a, b, f; on_ = 0;
  for (i = 0; i < RUNS.length; i++) {
    r = RUNS[i]; if (r.k !== K || r.t < 0) continue; var hd, tl, fl = 1; if (r.fl) { hd = r.len; tl = -1; fl = (1 - r.t / r.fl) * (.55 + .45 * Math.sin(r.t * 90 + i * 7)) * Math.min(1, r.t * 30); } else { hd = r.t * r.v; tl = hd - r.tl; } if (r.back) { a = r.len - hd; b = r.len - tl; } else { a = tl; b = hd; } a = Math.max(0, a); b = Math.min(r.len, b); if (b - a < .05) continue;
    for (n = 0, j = 1; j < r.n && n < 90; j++) { if (r.L[j] < a) continue; var l0 = r.L[j - 1], l1 = r.L[j], q = (j - 1) * 3, s0 = n ? 1 : Math.max(0, (a - l0) / (l1 - l0)), s1 = Math.min(1, (b - l0) / (l1 - l0)), Q = r.q; if (!n) { if (!proj(0, Q[q] + (Q[q + 3] - Q[q]) * s0, Q[q + 1] + (Q[q + 4] - Q[q + 1]) * s0, Q[q + 2] + (Q[q + 5] - Q[q + 2]) * s0)) break; SB[0] = br_(r, a, hd, fl); n = 1; } if (!proj(n, Q[q] + (Q[q + 3] - Q[q]) * s1, Q[q + 1] + (Q[q + 4] - Q[q + 1]) * s1, Q[q + 2] + (Q[q + 5] - Q[q + 2]) * s1)) break; SB[n] = br_(r, Math.min(b, l1), hd, fl); n++; if (l1 >= b) break; }
    if (n < 2) continue; for (j = 0; j < n; j++) SB[j] *= fade; f = k * r.w; strip(n, f * 2.5, 0, r.hot); strip(n, f * 15, 1, r.hot);
  }
  if (on_) flash();
}
function br_(r, l, hd, fl) { var x = r.back ? r.len - l : l, u = r.fl ? 1 - .5 * l / r.len : Math.max(0, Math.min(1, (x - (hd - r.tl)) / r.tl)), life = r.fl ? fl : 1 - .55 * Math.min(1, x / r.len) * (r.back ? -.4 : 1); return 1.45 * r.e * (r.fl ? 1 : u * u) * life; }
// ---------- what the mouse is over, and what a quick swipe sets off: a ring of light that runs out over the crystal, and a few sparks. The picture itself never bends.
var RIP = prog("attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}", "precision highp float;varying vec2 v;uniform vec4 w[3];uniform vec4 g[3];uniform vec3 c;uniform float as;"
 + "void main(){float s=0.;for(int i=0;i<3;i++){if(w[i].w<.004)continue;vec2 d=(v-w[i].xy)*vec2(as,1.);float r=length(d),q=w[i].z,k=.030+.045*q,a=(r-q)/k,b=(r-q*.62)/(k*.8),f=.55+.45*dot(d,g[i].xy)/(r+.02);s+=w[i].w*f*(exp(-a*a)+.38*exp(-b*b))*smoothstep(0.,.08,q);}s*=2.1;gl_FragColor=vec4(c*s/(1.+.35*s),0.);}");
var RW = [{ a: 0 }, { a: 0 }, { a: 0 }], RK = 0, rat = -9, SPK = [], rbuf = null, MATS = {}, MW = new Float32Array(12), MD = new Float32Array(12), TINT = [[1.2, 1.5, 2.1], [1.0, 1.7, 2.3], [2.3, 1.15, .8], [2.3, 1.7, 1.0], [2.2, 1.5, .8], [1.3, 1.3, 2.4], [1.0, 1.7, 2.3]];
function matMap(k) { var m = MATS[k]; if (m) return m; m = MATS[k] = { ok: 0 }; var i = new Image(); i.onload = function () { var c = document.createElement("canvas"); c.width = i.width; c.height = i.height; var x = c.getContext("2d"); x.drawImage(i, 0, 0); m.d = x.getImageData(0, 0, i.width, i.height).data; m.w = i.width; m.h = i.height; m.ok = 1; }; i.src = "img/" + k + "-mat.png"; return m; }
function under() {                                          // the material under the pointer: 1 N, 2 P, 3 metal, 4 gate, 5 oxide, 6 source
  if (!cur || nxt || !AX || !MG.on) return 0; var st = cur.b && (MG.tx + 1) / 2 > split ? cur.b : cur, m = matMap(st.shape || cur.shape || st.key); if (!m.ok) return 0;
  var x = MG.tx * AX[9], y = MG.ty * AX[10], a = AX[6] + AX[0] * x + AX[3] * y, b = AX[7] + AX[1] * x + AX[4] * y, c = AX[8] + AX[2] * x + AX[5] * y, lo = (Math.atan2(a, b) / RAD + (cur.yaw || 0) + 70) / 140, la = (cur.lat[1] - Math.atan2(c, Math.sqrt(a * a + b * b)) / RAD) / (cur.lat[1] - cur.lat[0]);
  if (lo < 0 || lo > 1 || la < 0 || la > 1) return 0; EF.cell = Math.floor(lo * 110) * 1000 + Math.floor(la * 64); return Math.round(m.d[(Math.min(m.h - 1, Math.floor(la * m.h)) * m.w + Math.min(m.w - 1, Math.floor(lo * m.w))) * 4] / 40);
}
function buzzPhone(p) { if (drag && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} }
function feel(dt) {
  var e = EF, vx = (MG.tx - e.x) / Math.max(dt, .008), vy = (MG.ty - e.y) / Math.max(dt, .008), sp = MG.on ? Math.sqrt(vx * vx + vy * vy) : 0, was = e.mat; if (!e.seen) { sp = 0; e.seen = MG.on; }
  e.sp += (Math.min(sp, 6) - e.sp) * Math.min(1, dt * 8); e.x = MG.tx; e.y = MG.ty; if (!MG.on) e.seen = 0; e.mat = NEWFX ? under() : 0; e.cross = e.mat && was && e.mat !== was ? was * 10 + e.mat : 0; e.note = e.mat === 3 && e.cell !== e.last_; e.last_ = e.cell;
  if (e.cross) buzzPhone(e.mat === 2 ? 14 : 6); else if (e.note) buzzPhone(4); else if (e.hold && e.heat > .5 && Math.random() < dt * 6) buzzPhone(9);
  e.swipe = 0; if (e.sp > (e.top || 0)) e.top = e.sp; var go_ = e.top > 2.1 && e.sp < e.top * .93; if (e.sp < 1.2 && !go_) e.top = 0; if (NEWFX && !calm && MG.on && go_ && last - rat > .30) { rat = last; var k = Math.min(1, (e.top - 1.6) / 2.6); e.top = 0; var z_ = 0, l = Math.sqrt(vx * vx + vy * vy) || 1, w = RW[RK++ % 3], i, n; w.x = MG.tx; w.y = MG.ty; w.r = .02; w.a = .55 + .9 * k; w.dx = vx / l; w.dy = vy / l; w.v = .9 + .7 * k; e.swipe = k;
    for (n = 4 + Math.round(4 * k), i = 0; i < n; i++) { var A = Math.atan2(vy, vx) + (Math.random() - .5) * 1.9, L = .10 + .16 * Math.random(), p = [[MG.tx, MG.ty]], as = cv.width / cv.height, x = MG.tx, y = MG.ty, j; for (j = 0; j < 7; j++) { var h = [DIA, Math.PI - DIA, -DIA, DIA - Math.PI, 0, Math.PI].sort(function (q, r) { return Math.abs(bin(q - A)) - Math.abs(bin(r - A)); })[Math.random() < .68 ? 0 : 1], s = L * (.25 + .5 * Math.random()); x += Math.cos(h) * s / as; y += Math.sin(h) * s; p.push([x, y]); } SPK.push({ p: p, t: -.03 * i, l: .34 + .26 * Math.random() }); } }
}
function swipe(dt) {                                        // light only, laid over the finished picture
  var any_ = 0, i, j, s, n; RW.forEach(function (w, i) { if (w.a > .004) { w.r += w.v * dt * (1 - .35 * Math.min(1, w.r)); w.a *= Math.exp(-dt * 2.7); any_ = 1; } MW[i * 4] = w.x || 0; MW[i * 4 + 1] = w.y || 0; MW[i * 4 + 2] = w.r || 0; MW[i * 4 + 3] = w.a; MD[i * 4] = w.dx || 0; MD[i * 4 + 1] = w.dy || 0; });
  if (any_) { if (!rbuf) { rbuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, rbuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); } gl.useProgram(RIP); gl.uniform4fv(RIP.u.w || RIP.u["w[0]"], MW); gl.uniform4fv(RIP.u.g || RIP.u["g[0]"], MD); var c = TINT[EF.mat || 0]; gl.uniform3f(RIP.u.c, c[0], c[1], c[2]); gl.uniform1f(RIP.u.as, cv.width / cv.height);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ONE); gl.depthMask(false); gl.bindBuffer(gl.ARRAY_BUFFER, rbuf); gl.enableVertexAttribArray(RIP.a.p); gl.vertexAttribPointer(RIP.a.p, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disableVertexAttribArray(RIP.a.p); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); }
  if (!SPK.length) return; on_ = 0; for (i = 0; i < SPK.length; i++) { s = SPK[i]; s.t += dt; if (s.t > s.l) { SPK.splice(i--, 1); continue; } if (s.t < 0) continue; var u = s.t / s.l, hd = Math.min(1, u * 2.2) * (s.p.length - 1), tl = Math.max(0, hd - 3.2); for (n = 0, j = Math.floor(tl); j <= Math.ceil(hd) && j < s.p.length; j++) { var f = Math.min(j, hd), k = Math.floor(f), q = s.p[k], r = s.p[Math.min(k + 1, s.p.length - 1)]; SX[n] = q[0] + (r[0] - q[0]) * (f - k); SY[n] = q[1] + (r[1] - q[1]) * (f - k); SW[n] = 1; SB[n] = 1.7 * (1 - u) * Math.min(1, .25 + (j - tl) / 2); n++; } if (n > 1) { var wd = Math.max(1.1, cv.height / 720); strip(n, wd * 2.3, 0, s.gold ? .8 : .15); strip(n, wd * 13, 1, s.gold ? .8 : .15); } }
  if (on_) flash();
}
var PALM = "<g  fill=\"#f6fafb\" stroke=\"#0a1c24\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><path d=\"M19 42 V16 a4.6 4.6 0 0 1 9.2 0 V10 a4.6 4.6 0 0 1 9.2 0 V12.5 a4.6 4.6 0 0 1 9.2 0 V20 a4.4 4.4 0 0 1 8.8 0 V46 C55.4 60 48 69 36.5 69 C27 69 22.500 64.500 18.500 57 L8.800 42.500 C5.600 37.200 11.600 32.600 15.800 37 L19 41\"/><path d=\"M28.2 16 V33 M37.400 12 V32 M46.600 14 V33\" fill=\"none\"/></g>", FIST = "<g  fill=\"#f6fafb\" stroke=\"#0a1c24\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><path d=\"M16.500 46 C12.500 42 12.500 35.500 17.500 34 V31.500 a5 5 0 0 1 9.600 -2 a5.200 5.200 0 0 1 9.800 -.8 a5.200 5.200 0 0 1 9.600 1.400 a4.800 4.800 0 0 1 8.900 2.600 V48 C55.400 61 48 69 36.500 69 C28 69 23.500 65.500 20.500 59 Z\"/><path d=\"M27.100 31 V39 M36.900 30 V39 M46.500 31.500 V39.500 M17.500 34 V45\" fill=\"none\"/></g>";
// ---------- break the chip: press and hold, and the spot under the hand takes more than it can bear. It glows, sags and melts where it is, and stays broken, on every stop that sees that piece, until the button puts it right.
var NOISE3 = "float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float n3(vec3 x){x+=60.;vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec2 e=vec2(1.,0.);return mix(mix(mix(h3(i),h3(i+e.xyy),f.x),mix(h3(i+e.yxy),h3(i+e.xxy),f.x),f.y),mix(mix(h3(i+e.yyx),h3(i+e.xyx),f.x),mix(h3(i+e.yxx),h3(i+1.),f.x),f.y),f.z);}"
 + "vec2 dv(vec3 d){return clamp(vec2((atan(d.x,d.y)*57.29578+pano.x+70.)/140.,(pano.z-atan(d.z,length(d.xy))*57.29578)/(pano.z-pano.y)),.03,.97);}vec3 glow(float T){return vec3(1.9*pow(smoothstep(.32,.95,T),1.6),.86*pow(smoothstep(.52,1.14,T),2.1),.42*pow(smoothstep(.80,1.3,T),2.2));}";
var HPREC = "\n#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n";
var HEAT = prog("attribute vec3 p;attribute vec2 t;uniform mat4 m;varying vec2 v;varying vec3 P;void main(){v=t;P=p;gl_Position=m*vec4(p,1.);gl_Position.z-=.0008*gl_Position.w;}",
 HPREC + "varying vec2 v;varying vec3 P;uniform sampler2D a,b,hm;uniform float k,tm,fade;uniform vec2 px;uniform vec4 H,Q,G,pano;uniform vec3 N,X1,X2,eye;" + NOISE3
 + "float lu(vec2 u){return dot(mix(texture2D(a,u).rgb,texture2D(b,u).rgb,k),vec3(.34,.44,.22));}float h1(vec2 q){q=fract(q*vec2(.1031,.1030));q+=dot(q,q.yx+33.33);return fract((q.x+q.y)*q.x);}"
 + "float crk(vec3 X,vec3 n,float s,float w){float c=dot(X,n)*s+(n3(X*1.1+G.w)-.5)*.20+(n3(X*4.1)-.5)*.05,i=floor(c),f=abs(fract(c)-.5);return smoothstep(.5-w,.5-w*.25,f)*step(.40,h1(vec2(i+step(.5,fract(c)),s+G.w)))*smoothstep(.30,.55,n3(X*.7+s*9.));}"
 + "float W;float rim(vec3 D){float dn=max(0.,-D.z)/max(.3,Q.y),q=length(D.xy)/max(.3,Q.y),f=smoothstep(.42,.74,n3(vec3(D.xy*(2.9/max(.8,sqrt(Q.y))),G.w)))*(1.-smoothstep(.62,1.02,q))*(.45+1.1*n3(vec3(D.xy*1.7,G.w+5.)));return Q.y*(.74+.52*n3(D*(1.5/max(.7,sqrt(Q.y)))+G.w*3.)+.12*n3(D*3.1))*(1.+f*1.25*W*smoothstep(.15,1.,dn));}"
 + "float hg(vec3 D,float hot){float R=max(.02,rim(D)),x=length(D)/R,i=1.-smoothstep(.84,1.,x);vec3 s=vec3(D.xy*1.5,D.z*mix(1.5,.55,W)+hot*tm*.30);float mt=step(1.5,Q.w),w=n3(s*mix(1.,.62,mt))*(1.+mt*.8)+(1.-mt)*(.55*n3(s*2.3+7.)+.28*n3(s*5.1+3.));float r=abs(n3(D*2.7+11.)-.5)*2.*(1.-mt);float l=(x-.93)/.085;return i*(-1.15*(1.-smoothstep(0.,.9,x))*min(1.,R*.5)+.85*w*sqrt(w*.6)+(1.-hot)*(.30*r+.16*n3(D*6.)*(1.-mt)))+(i*.55*(1.-pow(x,6.))*smoothstep(.5,.9,x))+.34*exp(-l*l)*min(1.,R);}"
 // H: place, size of one degree there. Q: heat (1 = melting silicon), melt radius, broken, kind (0 silicon, 1 glass and gate, 2 metal). G: how far the damage has crept, strain, repair, seed
 + "void main(){vec3 D=(P-H.xyz)/H.w;float r=length(D);float far=max(18.,G.x+4.);if(r>far)discard;W=1.-smoothstep(.45,.9,abs(N.z));float T=Q.x,met=step(1.5,Q.w),gls=step(.5,Q.w)*(1.-met);"
 + "vec3 b1=vec3(.8165,.21,.5774),b2=vec3(-.8165,.26,.5774),b3=vec3(.12,.95,.30);vec3 ce=floor(vec3(dot(D,b1),dot(D,b2),dot(D,b3)*.6)*.95+G.w*9.);float ti=h3(ce+3.);"
 // repair: cell after cell of the crystal snaps back, from the rim inward
 + "float R0=max(G.x,Q.y*1.9)+1.5,fx=max(0.,G.z-.24)/.76*1.36-(1.-min(1.,r/R0))*.95-ti*.34;float done=smoothstep(.0,.03,fx),fr_=(1.-smoothstep(0.,.30,abs(fx-.02)))*step(.001,G.z)*(1.-smoothstep(R0*.8,R0*1.15,r));float cool=1.-smoothstep(0.,.30,G.z);T*=cool;"
 + "vec3 B3=mix(texture2D(a,v,2.6).rgb,texture2D(b,v,2.6).rgb,k);float l0=lu(v),L=dot(B3,vec3(.34,.44,.22));float e=abs(lu(v+vec2(px.x,0.))-lu(v-vec2(px.x,0.)))+abs(lu(v+vec2(0.,px.y))-lu(v-vec2(0.,px.y)));e=clamp(e*3.-.07,0.,1.);float tw=.5+.5*sin(L*41.+tm*2.1);"
 + "float n=n3(D*.55+G.w),rr=r*(.72+.56*mix(n,ti,.55));"
 // the charge that gathers first: blue, along the edges
 + "float w=1.3+2.6*sqrt(min(T,1.2));float bl=(1.-Q.z)*G.y*(1.-smoothstep(0.,w*2.8,rr));vec3 o=(vec3(.14,.44,1.35)*(.10+e*1.35+.40*tw*tw+l0)+vec3(.5,.12,1.)*e*.5*smoothstep(.1,.4,T))*bl*1.25;"
 // the glow of hot crystal, brightest on its edges, and the light it throws around
 + "float g=T*(1.06/(1.+rr*rr/(w*w*.62)))*(1.-smoothstep(far*.5,far,r));float gg=g*(.80+.30*tw*tw*e+.34*e);gg*=1.+met*.5;o+=glow(gg)*(.30+1.25*l0*(1.-.5*l0)+1.1*e)*(1.-met*.5);o+=(glow(min(1.05,T*.98))*vec3(1.,.9,.8))*(l0*(1.5-l0*.9)+e*.5)*.85/(1.+r*r/(4.+Q.y*Q.y*1.8))*(1.-smoothstep(far*.45,far,r))*(1.-met*.5);"
 // the crystal around it scorches and splits along its own planes; the front creeps outward
 + "float gr=G.x,u=r+(1.2+gr*.26)*(ti-.5)+1.1*(n-.5);float zone=max(1.-smoothstep(gr-.3,gr+.2,u),0.)*step(.06,gr);float near=1.-smoothstep(Q.y*.9,Q.y*1.9+1.2,rr);float ch=max(zone*(.44+.38*ti)*(1.-.35*smoothstep(gr*.35,gr,r)),near*min(1.,Q.y*.6)*.9);"
 + "float wd=.012+.030*near*near;float ln=max(crk(D,b1,.55,wd),max(crk(D,b2,.50,wd),crk(D,b3,.40,wd)*.8));ln*=max(zone,near*min(1.,Q.y));if(gls>.5){float an=atan(dot(D,X1),dot(D,X2))*2.07+(n3(D*.45+G.w)-.5)*.55+(n3(D*2.3)-.5)*.10;float ra=(.5-abs(fract(an)-.5))*r;ra=min(ra,(.5-abs(fract(r*.42+n3(D*.6)*1.3)-.5))*2.4+step(.45,h1(vec2(floor(an)+3.,floor(r*.42))))*9.);ln=max(ln,(1.-smoothstep(.02,.075,ra))*step(Q.y*.6,r)*(1.-smoothstep(Q.y*1.5,Q.y*5.+.5,r*(.7+.8*h1(vec2(floor(an),G.w)))))*Q.z);}"
 + "float fl=(1.-smoothstep(0.,.55+gr*.05,abs(u-gr)))*step(.06,gr)*min(1.,T*2.4)*(.3+.7*h1(vec2(ti*91.,floor(tm*3.+ti*7.))));o+=fl*vec3(1.5,.46,.09)*(.25+e*1.5+l0);"
 + "vec3 irr=.5+.5*cos(6.283*(rr/(Q.y*.9+1.4)*vec3(1.,1.13,1.32)+vec3(.02,.36,.62)));o+=irr*irr*near*(1.-gls)*(1.-met)*(l0+.03)*.34*min(1.,Q.y)*(1.-min(1.,T*1.2));"
 + "float dark=(1.-ch*.88)*(1.-ln*.88);o*=mix(1.,.55,ch);"
 // leaking: light crawls along the splits for as long as it stays broken
 + "float pu=pow(.5+.5*sin(r*1.35-tm*5.2+ti*9.),10.)+.55*pow(.5+.5*sin(r*.6-tm*2.3+ti*23.),16.);float flk=.55+.45*step(.35,h1(vec2(floor(tm*17.),G.w)));o+=ln*Q.z*cool*(vec3(.30,.62,1.5)*pu*2.0*flk+vec3(1.3,.36,.06)*(.20+.9*near)*(.55+.45*sin(tm*1.7+ti*9.)+T))*(1.-smoothstep(Q.y*2.+1.,Q.y*3.5+gr*.8+2.,r));"
 // the melt itself: a real surface with its own shape, mirror-bright, skinning over as it cools
 + "float R=rim(D),x=r/max(R,.02),m=(1.-smoothstep(.955,1.,x))*smoothstep(.12,.5,Q.y);if(m>.003){float hot=smoothstep(.45,.95,T)*(1.-met)+met*smoothstep(.2,.42,T);float E=.10+.05*R,h0=hg(D,hot),g1=(hg(D+X1*E,hot)-h0)/E,g2=(hg(D+X2*E,hot)-h0)/E;vec3 nn=normalize(N-(X1*g1+X2*g2)*.92),V=normalize(P-eye),rf=reflect(V,nn);float fc=1.-max(0.,dot(-V,nn)),F=mix(.42,1.,fc*fc*fc);"
 + "vec3 en=mix(texture2D(a,dv(rf),3.2).rgb,texture2D(b,dv(rf),3.2).rgb,k*.75)*1.5+.018;float s1=max(0.,dot(rf,normalize(vec3(.42,-.62,.66)))),s2=max(0.,dot(rf,normalize(vec3(-.7,-.1,.45))));vec3 sp=vec3(1.,.95,.88)*(pow(s1,70.)*1.7+pow(s1,9.)*.13)+vec3(.45,.78,1.)*(pow(s2,46.)*.85+pow(s2,7.)*.10);"
 + "vec3 mc=B3/max(.05,max(B3.r,max(B3.g,B3.b)));vec3 al=met>.5?mix(vec3(.95,.93,.90),mc,.55)*1.15:gls>.5?vec3(.50,.58,.62):vec3(.50,.54,.60);float fa=max(0.,dot(nn,N)),pit=(1.-.62*(1.-smoothstep(.1,.85,x))*(1.-hot*.5))*(.35+.65*fa);float bd=sin(rf.x*6.+rf.z*5.+1.)*.5+.5;bd=smoothstep(.35,.80,bd)*.9+.25*smoothstep(.0,.3,rf.z);vec3 c=(met*al*(.05+1.05*bd*(.35+.65*fa))+en*al*F*(1.+1.3*(1.-hot)+met*.8)+sp*al*(.95-.2*hot))*pit+al*.016;"
 // its skin: thin seams of light between plates that thicken as it cools
 + "vec3 sq=D*(1.25/max(.8,sqrt(R*.5)))+vec3(0.,0.,tm*.07*hot);sq+=(vec3(n3(sq*1.3+3.),n3(sq*1.3+13.),n3(sq*1.3+23.))-.5)*1.1;float sa=abs(n3(sq)-.5),sb=abs(n3(sq*2.1+9.)-.5),se=min(sa*1.0,sb*1.35);float cl=clamp(1.12-T,0.,1.),skin=smoothstep(.015+.02*(1.-cl),.10+.10*(1.-cl),se)*smoothstep(.02,.45,cl);"
 + "float Tl=T*(1.+met*.62)*(1.03-.26*x*x*x+.16*(n3(D*.9+vec3(0.,0.,tm*.2*hot))-.5))+.05*min(h0,1.2);vec3 em=glow(Tl)*(.30+.70*fa*fa)*(.72+.42*clamp(h0,0.,1.3))*(1.-met*.45);em=em*mix(vec3(1.),vec3(.30,.16,.10),skin);c=mix(c,c*.30,hot*(1.-skin)*(1.-met))+em;c=mix(c,c*.62,skin*(1.-met)*.6);"
 + "float gl2=(1.-smoothstep(.0,.035,se))*(1.-met);c+=vec3(1.5,.36,.05)*gl2*(.05+.35*T)*Q.z*cool*(.65+.35*sin(tm*1.3+D.x*1.7+D.z));c=1.-exp(-c*1.25);o=mix(o,c,m);dark*=1.-m;}"
 + "float keep=1.-done;vec3 gold=(vec3(1.,.80,.46)*1.5+vec3(.15,.35,.7))*(1.-.62*min(1.,l0*1.2));o=o*keep+fr_*gold*(.16+e*2.2+l0*1.7)*1.1;dark=mix(dark,1.,done);float f=fade*(1.-texture2D(hm,v).r);gl_FragColor=vec4(o*f,mix(1.,dark,f));}");
// the bits that fly off: flakes cut from the picture itself, with real broken sides, and beads of melt
var CHIP = prog("attribute vec3 p,n;attribute vec3 t;uniform mat4 m;uniform vec3 c;uniform vec4 q;uniform vec3 X,Y,Z;varying vec3 P,O,Nn;varying vec3 T;vec3 R(vec3 v){vec3 u=2.*cross(q.xyz,v);return v+q.w*u+cross(q.xyz,u);}void main(){O=p;T=t;vec3 w=R(p),h=R(n);P=c+X*w.x+Y*w.y+Z*w.z;Nn=X*h.x+Y*h.y+Z*h.z;gl_Position=m*vec4(P,1.);}",
 HPREC + "varying vec3 P,O,Nn,T;uniform sampler2D a,b;uniform vec2 uv0;uniform vec3 eye;uniform vec4 pano;uniform float k,heat,kind,al,sz;" + NOISE3
 + "void main(){vec3 N=normalize(Nn),V=normalize(P-eye);if(dot(N,V)>0.)N=-N;vec3 q=O/sz;vec3 g=vec3(n3(q*3.1+3.),n3(q*3.1+17.),n3(q*3.1+31.))-.5;float ri=sin(length(q-vec3(.8,.5,.2))*19.+g.x*5.);vec3 c;if(T.z<.5){c=mix(texture2D(a,uv0+T.xy).rgb,texture2D(b,uv0+T.xy).rgb,k);float l=.55+.75*max(0.,dot(N,normalize(vec3(.42,-.62,.66))));c*=l;N=normalize(N+g*.25);}else{N=normalize(N+g*.55+ri*.10*vec3(.5,.3,-.6));c=(kind>.5&&kind<1.5?vec3(.14,.20,.22):vec3(.085,.095,.11))*(.5+max(0.,dot(N,normalize(vec3(.42,-.62,.66)))));}"
 + "vec3 r=reflect(V,N);float f=1.-max(0.,dot(-V,N));f*=f*f;vec3 en=mix(texture2D(a,dv(r),3.).rgb,texture2D(b,dv(r),3.).rgb,k);float s=max(0.,dot(r,normalize(vec3(.42,-.62,.66))));c+=en*(T.z<.5?.25:.75)*(.45+f)+vec3(1.,.96,.9)*(pow(s,38.)*1.1+pow(s,6.)*.08)*(T.z<.5?.5:1.);float ed=T.z<.5?smoothstep(.55,1.05,length(q.xy)):1.;c=c*(1.-.5*min(1.,heat))+glow(heat*(.62+.5*n3(q*2.)))*ed;gl_FragColor=vec4(c,al);}");
var DROP = prog("attribute vec4 p;attribute vec2 c;attribute vec3 s;varying vec2 v;varying vec3 z;void main(){v=c;z=s;gl_Position=p;}",
 HPREC + "varying vec2 v;varying vec3 z;uniform sampler2D a,b;uniform vec4 pano;uniform float k;uniform vec3 R,U,F;" + NOISE3 + "void main(){float r=dot(v,v);if(r>1.){discard;}vec3 n=vec3(v,sqrt(1.-r));vec3 N=R*n.x+U*n.y-F*n.z,V=F,q=reflect(V,N);vec3 en=mix(texture2D(a,dv(q),3.).rgb,texture2D(b,dv(q),3.).rgb,k);float s=max(0.,dot(q,normalize(vec3(.42,-.62,.66))));float T=z.x;vec3 al=z.y>1.5?vec3(.95):vec3(.58,.62,.68);vec3 c=(en*1.1+.02)*al+vec3(1.,.96,.9)*(pow(s,40.)*1.5+pow(s,6.)*.10)*al;float he=smoothstep(.42,.9,T);vec3 gg=glow(T*(.84+.26*n.z))*(.45+.65*n.z);gg+=vec3(.0,.10,.02)*he*n.z;c=c*(1.-.7*he)+gg*smoothstep(.34,.62,T)*(z.y>1.5?.6:1.);c=1.-exp(-c*1.3);gl_FragColor=vec4(c,1.)*z.z*smoothstep(1.,.86,r);}");
var MODE = [   // what each material does: [1 heats, 2 strains, 0 nothing], how fast, where it starts to run away, what it dies of, a few words, one plain sentence
 [null, [1, 200, 360, 1414, "melted", "Current crowds into the spot you press. Past roughly 360 °C, heat itself frees more electrons, which makes more heat. It runs away."],
  [1, 130, 280, 1414, "latched, then melted", "This layer hides an unwanted transistor. Heat wakes it, the gate loses control, and one spot takes all the current."],
  [1, 130, 9e9, 660, "contact melted", "Current crowds where metal meets silicon. Many chips use aluminum here, and it melts at 660 °C, long before the silicon."],
  [2, 1.5, 0, 10, "gate oxide punctured", "The gate carries almost no current, so it stays cool. Push its voltage too far and the thin glass around it gives way."],
  [2, 1.9, 0, 10, "oxide punctured", "Glass doesn't heat up first. Its field climbs until the bonds let go, and one pinhole ruins the gate."],
  [1, 200, 360, 1414, "melted", "The source is packed with electrons. Crowd enough of them into one corner and the heat runs away."]],
 [null, [1, 150, 360, 1414, "avalanche, then melted", "Switched off, this layer holds the voltage. Push past its limit and electrons knock others loose. That avalanche makes heat, and it runs away."],
  [1, 130, 280, 1414, "latched, then melted", "Avalanche current cuts through this layer and wakes the transistor hidden in it. One spot then takes all the current."],
  [0, 0, 0, 0, "", ""], [0, 0, 0, 0, "", ""],
  [2, .9, 0, 10, "oxide punctured", "Switched off, the field piles up in the glass where the trench bends. That corner is the weak spot."],
  [0, 0, 0, 0, "", ""]]
];
var WILD = [1, 190, 360, 1414, "ran away", "Hold one spot and it heats. Past a few hundred degrees, heat itself frees more electrons, which makes more heat, until the crystal melts."];
var HURT = {}, press = null, PILL = null, MEND = null, FIX = 0, FIXT = 0, EN = 0;
function hurtOf(p) { var k = wkey(p); return HURT[k] || (HURT[k] = { h: [], b: [] }); }
function halfNow() { return cur.b && (MG.tx + 1) / 2 > split ? cur.b : cur; }
function spotAt(p, x, y) {                                   // the real point under the pointer, from the picture's distance map
  var D = p.dd; if (!D || !AX) return null; x *= AX[9]; y *= AX[10]; var a = AX[6] + AX[0] * x + AX[3] * y, b = AX[7] + AX[1] * x + AX[4] * y, c = AX[8] + AX[2] * x + AX[5] * y, l = Math.sqrt(a * a + b * b + c * c), u = (Math.atan2(a, b) / RAD + (cur.yaw || 0) + HALF) / (2 * HALF), v = (cur.lat[1] - Math.asin(c / l) / RAD) / (cur.lat[1] - cur.lat[0]);
  if (u < 0 || u > 1 || v < 0 || v > 1) return null; var d = deepAt(p, u, v); return { x: cur.cam[0] + a / l * d, y: cur.cam[1] + b / l * d, z: cur.cam[2] + c / l * d, d: d, u: u, v: v };
}
function deepAt(p, u, v) { var D = p.dd, x = Math.max(0, Math.min(D.w - 1.001, u * (D.w - 1))), y = Math.max(0, Math.min(D.h - 1.001, v * (D.h - 1))), i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = D.a, q = j * D.w + i; return (a[q] * (1 - f) + a[q + 1] * f) * (1 - g) + (a[q + D.w] * (1 - f) + a[q + D.w + 1] * f) * g; }
function where(p, q) { var x = q.x - p.cam[0], y = q.y - p.cam[1], z = q.z - p.cam[2], d = Math.sqrt(x * x + y * y + z * z); return { u: (Math.atan2(x, y) / RAD + p.yaw + HALF) / (2 * HALF), v: (p.lat[1] - Math.asin(z / d) / RAD) / (p.lat[1] - p.lat[0]), d: d }; }
function at3(p, u, v) { var V = p.lat[1] - p.lat[0], la = (p.lat[1] - v * V) * RAD, lg = (u * 2 * HALF - HALF - p.yaw) * RAD, d = deepAt(p, u, v); return [p.cam[0] + d * Math.sin(lg) * Math.cos(la), p.cam[1] + d * Math.cos(lg) * Math.cos(la), p.cam[2] + d * Math.sin(la)]; }
function normalAt(p, u, v, r) { var V = p.lat[1] - p.lat[0], du = r / 140, dv = r / V, a = at3(p, u - du, v), b = at3(p, u + du, v), c = at3(p, u, v + dv), d = at3(p, u, v - dv), n = AR.nrm(AR.crs(AR.add(b, a, -1), AR.add(d, c, -1))), o = at3(p, u, v), e = AR.add(p.cam, o, -1); return AR.dot(n, e) < 0 ? [-n[0], -n[1], -n[2]] : n; }
function seen(p, h) { var k = p.key, w; h.sv = h.sv || {}; if (h.sv[k] !== undefined) return h.sv[k]; w = where(p, h); var ok = w.u > .004 && w.u < .996 && w.v > .004 && w.v < .996; if (ok) { var g = deepAt(p, w.u, w.v); ok = Math.abs(g - w.d) < Math.max(4.5 * h.s, .05 * w.d); } w.s = Math.max(.62 * w.d * RAD, Math.min(1.9 * w.d * RAD, h.s)); h.sv[k] = ok ? w : null; return h.sv[k]; }      // can this stop see that spot at all?
function patch(p, h) {                                       // just the piece of the picture around one spot
  var w = seen(p, h), far = h.g > 12 ? 34 : 20, k = p.key + far; if (!w) return null; h.pm = h.pm || {}; if (h.pm[k]) return h.pm[k]; var D = p.dd, V = p.lat[1] - p.lat[0], ra = Math.atan(far * w.s / w.d) / RAD, co = Math.max(.2, Math.cos(Math.min(85, Math.abs(p.lat[1] - w.v * V) + ra * .6) * RAD)), nx = D.w - 1, ny = D.h - 1; if (ra > 30) return h.pm[k] = { all: 1 };
  var i0 = Math.max(0, Math.floor((w.u - ra / co / 140) * nx)), i1 = Math.min(nx, Math.ceil((w.u + ra / co / 140) * nx)), j0 = Math.max(0, Math.floor((w.v - ra / V) * ny)), j1 = Math.min(ny, Math.ceil((w.v + ra / V) * ny)), W = i1 - i0 + 1, H = j1 - j0 + 1, A = new Float32Array(W * H * 5), I = new Uint16Array((W - 1) * (H - 1) * 6), n = 0, i, j, q; if (W * H > 65000) return h.pm[k] = { all: 1 };
  for (j = j0; j <= j1; j++) for (i = i0; i <= i1; i++) { q = D.a[j * D.w + i]; var la = (p.lat[1] - V * j / ny) * RAD, lg = (-HALF + 2 * HALF * i / nx - p.yaw) * RAD; A[n++] = p.cam[0] + q * Math.sin(lg) * Math.cos(la); A[n++] = p.cam[1] + q * Math.cos(lg) * Math.cos(la); A[n++] = p.cam[2] + q * Math.sin(la); A[n++] = i / nx; A[n++] = j / ny; }
  for (n = 0, j = 0; j < H - 1; j++) for (i = 0; i < W - 1; i++) { q = j * W + i; I[n++] = q; I[n++] = q + 1; I[n++] = q + W; I[n++] = q + W; I[n++] = q + 1; I[n++] = q + W + 1; }
  var vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, A, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); return h.pm[k] = { m: [[vb, ib, I.length]] };
}
function forget(h) { for (var k in h.pm || {}) if (h.pm[k].m) { gl.deleteBuffer(h.pm[k].m[0][0]); gl.deleteBuffer(h.pm[k].m[0][1]); } h.pm = null; }
function wound(p, s, mat) { var N = normalAt(p, s.u, s.v, 1.3), g = Math.abs(N[2]) < .93 ? [0, 0, -1] : AR.add(p.cam, [s.x, s.y, s.z], -1), T2 = AR.nrm(AR.add(g, N, -AR.dot(g, N))), T1 = AR.crs(N, T2); return { x: s.x, y: s.y, z: s.z, s: s.d * RAD, N: N, A: T1, B: T2, u: s.u, v: s.v, at: p.key, T: 25, E: 0, R: 0, g: 0, dead: 0, t: 0, m: mat, off: isOff, seed: Math.random() * 7, nx_: 0, q: rnd(.3, 1.2) }; }
function breaker(dt) {                                       // once a frame: the hand presses, the spot heats or strains, everything else cools
  var i, s, k, H, p, h = null; stepRuns(dt); stepBits(dt); repair(dt); WELL.length = 0;
  if (!cur || nxt) { press = null; EF.press = EF.ph = 0; MG.zz = 0; EN *= Math.exp(-dt * 3); shade(0, dt); coolAll(dt, null); if (cur) { leaks(dt); gauge(null, null); } return; }
  p = halfNow(); H = hurtOf(p); var still = drag && MG.on && NEWFX && !HL.on && !FIX && EF.sp < 1.1 && !ASTRO_HIT(), known = (matMap(p.shape || cur.shape || p.key) || {}).ok, mat = EF.mat || (known ? 0 : 1), mo = still && mat && (cur.sw ? WILD : MODE[isOff ? 1 : 0][mat]); s = (still || MG.on) ? spotAt(p, MG.tx, MG.ty) : null;
  if (still && mo && s) {
    H.h.forEach(function (q) { var r = Math.sqrt(Math.pow(q.x - s.x, 2) + Math.pow(q.y - s.y, 2) + Math.pow(q.z - s.z, 2)) / (s.d * RAD); if (r < Math.max(2.6, q.R * q.s / (s.d * RAD) * .9) && !h) h = q; });
    if (!h) { if (H.h.length > 13) { for (i = 0; i < H.h.length; i++) if (!H.h[i].dead) break; if (i === H.h.length) i = 0; forget(H.h[i]); H.h.splice(i, 1); } h = wound(p, s, mat); H.h.push(h); }
    if (!h.dead) { h.m = mat; h.off = isOff; h.kind = mo[0] === 2 ? 1 : mat === 3 ? 2 : 0; h.mo = mo; }
    h.on = 1; h.t += dt; if (mo[0] === 1 && !h.dead) { var up = Math.min(1, h.t / 1.2), run = 1 / (1 + Math.exp(-(h.T - mo[2]) / 28)); h.T += dt * (up * (mo[1] * .50 + 20 * h.t) / (1 + (h.T - 25) / 900) + 470 * run * run * up); var me = mo[3], so = ramp(h.T, me * .62, me); h.R = Math.max(h.R, so * so * 2.7); if (h.T >= me) { h.T = me; snap(p, h, s); } }
    else if (mo[0] === 2 && !h.dead) { var w = 1; if (isOff && cur.world === "trench") w = h.z < -25.5 ? 2.2 : .6; if (!h.E) h.E = isOff ? 2 : 2.5; h.E += dt * mo[1] * .8 * w * (1 + h.t * .28); if (h.E >= mo[3]) { h.E = mo[3]; snap(p, h, s); } }
    else if (h.dead) { h.T = Math.min(h.kind === 2 ? 660 : 1380, h.T + dt * 420); h.R += dt * .55 * Math.max(0, 1 - h.R / 6.2); h.again = (h.again || 0) + dt; if (h.again > 2.4) { h.again = 0; shoot(p, h, 7, { l: 11, v: 34, w: 1.1, hot: .5 }); bits(p, h, 0, 5); EF.snap = Math.max(EF.snap, .45); } }
    if (h.mo[0] === 1 && h.T > 130) { var gm = h.dead ? 27 : 9; if (h.g < gm) h.g = (h.g || .6) + dt * (.45 + 2.4 * Math.min(1, h.T / 800)) * Math.max(0, 1 - (h.g || 0) / gm); }
  }
  coolAll(dt, h); H.b.forEach(function () {}); press = h; var hk = h ? h.E ? h.E / 10 : Math.pow(Math.min(1, Math.max(0, h.T - 25) / ((h.mo ? h.mo[3] : 1414) - 25)), .62) : 0;
  EN += ((h ? Math.min(1, hk * .75 + h.t * .06) : 0) - EN) * Math.min(1, dt * (h ? 2.2 : 3)); EF.press = h ? 1 : 0; EF.ph = h ? Math.min(1.3, h.E ? h.E / 12 : (h.T - 25) / 800) : 0; EF.en = EN; if (drag && MG.on) MG.at = last;
  MG.zz = h ? Math.min(1, h.t / 1.2) : 0; if (h && s) gather(p, h, s, dt); else if (s && MG.on && !calm && !HL.on && cur && !drag) brush(p, s, dt); shade(h && !h.dead ? hk : h ? 1 : 0, dt); leaks(dt); gauge(h, mo);
}
function coolAll(dt, h) { for (var k in HURT) { var H = HURT[k]; for (var i = 0; i < H.h.length; i++) { var s = H.h[i]; if (s.dead && s.R < s.Rt) s.R += (s.Rt - s.R) * Math.min(1, dt * 1.7); if (s === h) continue; s.t = 0; var to = s.dead ? (s.kind === 2 ? 150 : s.kind === 1 ? 260 : 640) : 25; s.T += (to - s.T) * Math.min(1, dt * (s.dead ? .22 : .5)); if (!s.dead) { s.E = Math.max(0, s.E - dt * 5); if (s.R) s.R = Math.max(0, s.R - dt * .8); if (s.T < 34 && s.E < .1 && s.R < .05 && !(s.g > 2.2)) { forget(s); H.h.splice(i--, 1); } } } } }
function gather(p, h, s, dt) {                               // the longer you hold, the more the chip's own energy streams in along the crystal toward the hand
  if (calm) return; var e = EN, n = dt * (2 + 26 * e * e); while (n > 0) { if (Math.random() < n) shoot(p, s, 1, { l: 7 + 17 * e, v: 26 + 34 * e, w: .7 + .9 * e, e: .55 + .6 * e, hot: h.dead ? .55 : Math.max(0, e - .55) * 1.1, back: 1, tl: 5 + 6 * e, lag: .02 }); n--; }
  n = dt * 22 * Math.max(0, e - .22); if (Math.random() < n) shoot(p, s, 1, { l: 3 + 9 * e, v: 40, w: .7 + .7 * e, e: .5 + .8 * e, hot: Math.max(0, e - .5), fl: rnd(.07, .2), lag: .01 }); if (e > .5 && Math.random() < dt * 9 * e) shoot(p, s, 1, { l: 5, v: 30, w: .8, e: .9, hot: .4 });
}
var brushT = 0, brushX = 0, brushY = 0;
function brush(p, s, dt) { var v = EF.sp, dx = MG.tx - brushX, dy = MG.ty - brushY; brushX = MG.tx; brushY = MG.ty; if (v < .22) return; brushT -= dt * (.6 + 5.5 * Math.min(1, v / 2.2)); if (brushT > 0) return; brushT = rnd(.25, 1.1); shoot(p, s, 1, { a: Math.atan2(dy, dx * (cv.width / cv.height)), sp: 1.5, l: 5 + 6 * Math.min(1, v / 2), v: 24 + 14 * Math.min(1, v / 2), w: .72, e: .8, tl: 4.5 }); }      // moving along: a spark slips off now and then and follows an edge
function leaks(dt) {                                         // what is broken goes on leaking: sparks run out along the cracks, short arcs jump, and the field bends toward it
  var P = nxt && fly > .5 ? parts(nxt) : parts(cur), W = []; P.forEach(function (p, i) { var H = HURT[wkey(p)]; if (!H) return; H.h.forEach(function (h) { if (!(h.dead || h === press) || h.fix > .25) return; var w = seen(p, h); if (!w) return; if (!proj(150, h.x, h.y, h.z)) return; var x = SX[150], y = SY[150], sz = w.s * (h.dead ? 2.2 + h.R : 2) / SW[150] / AX[10], st = h.dead ? .62 : .75 * EN; if (Math.abs(x) > 1.35 || Math.abs(y) > 1.4 || P[1] && (i ? (x + 1) / 2 < split : (x + 1) / 2 > split)) return; W.push({ x: x, y: y, k: st, r: Math.max(.16, Math.min(.5, .12 + sz * 1.9)), dead: h.dead, h: h, p: p });
    if (!h.dead || nxt || calm) return; h.q -= dt; if (h.q < 0) { var big = Math.random() < .28; h.q = big ? rnd(.5, 1.3) : rnd(.12, .7); var r = Math.sqrt(Math.random()) * h.R * .8, a = Math.random() * 6.283, deg = w.s / w.d / RAD, o = { u: w.u + Math.cos(a) * r * deg / 140, v: w.v + Math.sin(a) * r * deg / (p.lat[1] - p.lat[0]) }, L = Math.max(3.5, Math.min(18, (big ? 8 : 4.5) * Math.max(.7, deg))); shoot(p, o, big ? 4 : 2, big ? { l: L, v: 36, w: 1, e: 1, lag: .05 } : { l: L * .7, v: 30, w: .75, e: .9, fl: Math.random() < .5 ? rnd(.08, .24) : 0 }); if (big && EAR) { EF.zap = { x: x, y: y, k: .5 + .5 * Math.random() }; } if (Math.random() < .25) shoot(p, o, 1, { l: L, v: 26, w: .8, e: .8, back: 1 }); } }); });
  W.sort(function (a, b) { return b.k - a.k; }); WELL = W.slice(0, 5);
}
function snap(p, h, s) {                                     // it lets go: the spot drops into a pool, a few real bits fly, the current finds its new way out
  h.dead = 1; var ox = h.kind === 1; h.R = Math.max(h.R, ox ? 1.15 : 2.9); h.Rt = ox ? 1.5 : h.kind === 2 ? 3.9 : 4.3; if (ox) { h.T = 900; h.g = Math.max(h.g || 0, 2.4); } h.E = 0; h.why = h.mo; h.q = .25; bits(p, h, ox ? 6 : 7, ox ? 4 : h.kind === 2 ? 15 : 11); shoot(p, h, 20, { l: 17, v: 46, w: 1.25, e: 1.25, hot: .25, lag: .10 }); shoot(p, h, 7, { l: 10, v: 46, w: 1.4, e: 1.4, fl: .3, lag: .02 });
  EF.snap = ox ? .6 : 1; EN = 1; RW[RK++ % 3] = { x: MG.tx, y: MG.ty, r: .01, a: 1.9, dx: 0, dy: 0, v: 1.5 }; buzzPhone([30, 40, 60]); if (!talk) say("Broken: " + h.mo[4], h.mo[5]);
}
// ---- flying and fallen bits
var CHIPB = {};
function flake(seed) {                                       // one splinter: an uneven outline, a broken edge that steps inward, a smaller torn back
  var n = 5 + Math.floor(Math.random() * 3), A = [], i, a, el = rnd(.45, .8), tw = Math.random() * 3.14, P = [[], [], []], th = rnd(.22, .5), cx = rnd(-.15, .15), cy = rnd(-.15, .15); for (i = 0; i < n; i++) { a = (i + rnd(-.3, .3)) / n * 6.283; var r = rnd(.72, 1.08), x = Math.cos(a) * r, y = Math.sin(a) * r * el, X = x * Math.cos(tw) - y * Math.sin(tw), Y = x * Math.sin(tw) + y * Math.cos(tw); P[0].push([X, Y, 0]); var q = rnd(.82, 1.12); P[1].push([X * q + cx * .5, Y * q + cy * .5, -th * rnd(.25, .6)]); q = rnd(.35, .75); P[2].push([X * q + cx, Y * q + cy, -th * rnd(.8, 1.2)]); }
  var tri = function (a, b, c, k) { var N = AR.nrm(AR.crs(AR.add(b, a, -1), AR.add(c, a, -1))); [a, b, c].forEach(function (v) { A.push(v[0], v[1], v[2], N[0], N[1], N[2], v[0], v[1], k); }); }; for (i = 0; i < n; i++) { var j = (i + 1) % n; tri([0, 0, .02], P[0][i], P[0][j], 0); tri(P[0][i], P[1][i], P[0][j], 1); tri(P[0][j], P[1][i], P[1][j], 1); tri(P[1][i], P[2][i], P[1][j], 1); tri(P[1][j], P[2][i], P[2][j], 1); tri([cx, cy, -th * .95], P[2][j], P[2][i], 1); } return new Float32Array(A);
}
function bits(p, h, nf, nb) {
  var H = hurtOf(p), i, N = h.N, w = where(p, h), deg = w.d * RAD, tooth = function (v, sp) { var a = Math.random() * 6.283, t = Math.sqrt(Math.random()) * sp; return [0, 1, 2].map(function (i) { return N[i] * v + h.A[i] * Math.cos(a) * t + h.B[i] * Math.sin(a) * t - (i === 2 ? -1 : 0) * v * .55; }); };
  for (i = 0; i < nf; i++) { var b = { f: 1, z: deg * rnd(.45, 1.25) * (i ? 1 : 1.35), vb: gl.createBuffer(), uv: [w.u + rnd(-1.5, 1.5) / 140, w.v + rnd(-1.5, 1.5) / (p.lat[1] - p.lat[0])], X: h.A, Y: [-h.B[0], -h.B[1], -h.B[2]], Z: N, q: [0, 0, 0, 1], w: AR.nrm([rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)]), sp: rnd(2.5, 9), T: h.kind === 1 ? .3 : rnd(.7, 1.05), t: 0, kind: h.kind, k: p.key }, A = flake(); b.n = A.length / 9; gl.bindBuffer(gl.ARRAY_BUFFER, b.vb); gl.bufferData(gl.ARRAY_BUFFER, A, gl.STATIC_DRAW); b.p = [h.x + N[0] * deg * .4 + h.A[0] * rnd(-1, 1) * deg, h.y + N[1] * deg * .4 + h.A[1] * rnd(-1, 1) * deg, h.z + N[2] * deg * .4 + h.B[2] * rnd(-1, 1) * deg]; b.v = tooth(deg * rnd(5, 15), deg * 13); H.b.push(b); }
  for (i = 0; i < nb; i++) { b = { z: deg * rnd(.09, .30) * (Math.random() < .2 ? 1.6 : 1), T: h.kind === 1 ? .5 : rnd(.95, 1.25), t: 0, kind: h.kind, k: p.key, p: [h.x + N[0] * deg * .3, h.y + N[1] * deg * .3, h.z + N[2] * deg * .3], v: tooth(deg * rnd(4, 19), deg * 15) }; H.b.push(b); }
  while (H.b.length > 70) { b = H.b.shift(); if (b.vb) gl.deleteBuffer(b.vb); }
}
function stepBits(dt) {
  for (var K in HURT) { var H = HURT[K], i, j, b; for (i = 0; i < H.b.length; i++) {
    b = H.b[i]; b.t += dt; b.T *= Math.exp(-dt * (b.rest ? .75 : .16)); if (b.out) { b.out += dt * 1.3; if (b.out > 2) { if (b.vb) gl.deleteBuffer(b.vb); H.b.splice(i--, 1); } continue; } if (b.rest) continue; var p = bitP(b); if (!p) { continue; } var d = Math.max(.02, where(p, { x: b.p[0], y: b.p[1], z: b.p[2] }).d), g = d * RAD * 30; if (!b.g) b.g = g; b.v[2] -= b.g * dt; for (j = 0; j < 3; j++) b.p[j] += b.v[j] * dt;
    if (b.f) { var a = b.sp * dt / 2, s = Math.sin(a); b.q = AR.qm([b.w[0] * s, b.w[1] * s, b.w[2] * s, Math.cos(a)], b.q); }
    var w = where(p, { x: b.p[0], y: b.p[1], z: b.p[2] }); if (w.u < .003 || w.u > .997 || w.v < .003 || w.v > .997 || b.t > 7) { if (b.vb) gl.deleteBuffer(b.vb); H.b.splice(i--, 1); continue; } var sd = deepAt(p, w.u, w.v); if (b.t < .12 || w.d < sd - b.z * .25) continue;
    if (w.d > sd + b.z * 6 && !b.hit) { b.v = b.v.map(function (x) { return x * .6; }); }
    var n = normalAt(p, w.u, w.v, .8), vn = AR.dot(b.v, n), at = at3(p, w.u, w.v); b.hit = (b.hit || 0) + 1; for (j = 0; j < 3; j++) { b.p[j] = at[j] + n[j] * b.z * (b.f ? .22 : .55); if (vn < 0) b.v[j] = (b.v[j] - n[j] * vn) * (b.f ? .55 : .35) - n[j] * vn * (b.f ? .34 : .18); } b.sp *= .45; if (EAR && !b.rang && b.f) { b.rang = 1; EF.tink = (EF.tink || 0) + 1; }
    if (n[2] > .45 && AR.len ? false : n[2] > .45 && Math.abs(vn) < b.g * .09 || b.hit > 9) { if (n[2] > .3) { b.rest = 1; b.n_ = n; if (b.f) { b.Z = n; var x = AR.nrm(AR.crs([0, 1, .01], n)); b.X = x; b.Y = AR.crs(n, x); var c = Math.random() * 3.14; b.q = [0, 0, Math.sin(c), Math.cos(c)]; } } else if (b.hit > 30) { b.t = 9; } }
  } }
}
function bitP(b) { var P = cur ? parts(nxt && fly > .5 ? nxt : cur) : [], i; for (i = 0; i < P.length; i++) if (P[i].key === b.k && P[i].dd) return P[i]; return null; }
function drawBits(p, al) {
  var H = HURT[wkey(p)], i, j, b, n = 0; if (!H || !H.b.length) return; gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); gl.useProgram(CHIP); gl.uniformMatrix4fv(CHIP.u.m, false, M); gl.uniform3fv(CHIP.u.eye, eye); gl.uniform4f(CHIP.u.pano, p.yaw, p.lat[0], p.lat[1], 0); gl.uniform1f(CHIP.u.k, off01); gl.uniform1f(CHIP.u.sz, 1); pics(p, CHIP); ["p", "n", "t"].forEach(function (q) { gl.enableVertexAttribArray(CHIP.a[q]); });
  for (i = 0; i < H.b.length; i++) { b = H.b[i]; if (!b.f) { n++; continue; } var o = b.out ? Math.max(0, 1 - b.out * .5) : 1, z = b.z * (b.out ? Math.max(.01, o) : 1); gl.bindBuffer(gl.ARRAY_BUFFER, b.vb); gl.vertexAttribPointer(CHIP.a.p, 3, gl.FLOAT, false, 36, 0); gl.vertexAttribPointer(CHIP.a.n, 3, gl.FLOAT, false, 36, 12); gl.vertexAttribPointer(CHIP.a.t, 3, gl.FLOAT, false, 36, 24); gl.uniform3fv(CHIP.u.c, b.p); gl.uniform4fv(CHIP.u.q, b.q); gl.uniform3f(CHIP.u.X, b.X[0] * z, b.X[1] * z, b.X[2] * z); gl.uniform3f(CHIP.u.Y, b.Y[0] * z, b.Y[1] * z, b.Y[2] * z); gl.uniform3f(CHIP.u.Z, b.Z[0] * z, b.Z[1] * z, b.Z[2] * z); if (b.k === p.key) gl.uniform2fv(CHIP.u.uv0, b.uv); else { var w = where(p, { x: b.p[0], y: b.p[1], z: b.p[2] }); gl.uniform2f(CHIP.u.uv0, Math.max(.05, Math.min(.95, w.u)), Math.max(.05, Math.min(.95, w.v))); } gl.uniform1f(CHIP.u.heat, b.out ? .55 * o + .5 : b.T); gl.uniform1f(CHIP.u.kind, b.kind); gl.uniform1f(CHIP.u.al, al * Math.min(1, o * 1.5)); gl.drawArrays(gl.TRIANGLES, 0, b.n); }
  ["p", "n", "t"].forEach(function (q) { gl.disableVertexAttribArray(CHIP.a[q]); }); if (!n) return; on_ = 0;
  H.b.forEach(function (b) { if (b.f || !proj(151, b.p[0], b.p[1], b.p[2])) return; var w = SW[151], r = b.z * (b.out ? Math.max(.01, 1 - b.out * .5) : 1), ry = Math.max(.0026, r / w / AX[10]), rx = ry * cv.height / cv.width, x = SX[151], y = SY[151], st = 1, ca = 1, sa = 0, z_ = (M[2] * b.p[0] + M[6] * b.p[1] + M[10] * b.p[2] + M[14]); if (Math.abs(x) > 1.1 || Math.abs(y) > 1.1) return; if (!b.rest && !b.out) { var q = [b.p[0] + b.v[0] * .02, b.p[1] + b.v[1] * .02, b.p[2] + b.v[2] * .02]; if (proj(152, q[0], q[1], q[2])) { var dx = (SX[152] - x) * cv.width / cv.height, dy = SY[152] - y, l = Math.sqrt(dx * dx + dy * dy); if (l > 1e-5) { ca = dx / l; sa = dy / l; st = 1 + Math.min(1.6, l / ry * .55); } } } else if (b.rest) { st = 1; } var C = [[-1, -1], [-1, -1], [-1, 1], [1, -1], [1, 1], [1, 1]]; for (j = 0; j < 6; j++) { var a = C[j][0] * st, c = C[j][1] / Math.sqrt(st) * (b.rest ? .72 : 1), X = a * ca - c * sa, Y = a * sa + c * ca; vert((x + X * rx) * w, (y + Y * ry) * w, z_ - .0008 * w, w, C[j][0] * ca - C[j][1] * sa, C[j][0] * sa + C[j][1] * ca, b.out ? .9 : b.T, b.kind, al * (b.out ? Math.max(0, 1 - b.out * .5) : 1), 0); } });
  if (!on_) return; gl.useProgram(DROP); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform4f(DROP.u.pano, p.yaw, p.lat[0], p.lat[1], 0); gl.uniform1f(DROP.u.k, off01); gl.uniform3f(DROP.u.R, AX[0], AX[1], AX[2]); gl.uniform3f(DROP.u.U, AX[3], AX[4], AX[5]); gl.uniform3f(DROP.u.F, AX[6], AX[7], AX[8]); pics(p, DROP); gl.bindBuffer(gl.ARRAY_BUFFER, obuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, ov.subarray(0, on_ * 10)); [["p", 4, 0], ["c", 2, 16], ["s", 3, 24]].forEach(function (q) { gl.enableVertexAttribArray(DROP.a[q[0]]); gl.vertexAttribPointer(DROP.a[q[0]], q[1], gl.FLOAT, false, 40, q[2]); }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, on_); ["p", "c", "s"].forEach(function (q) { gl.disableVertexAttribArray(DROP.a[q]); });
}
function pics(p, G) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.ton); gl.uniform1i(G.u.a, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, p.toff); gl.uniform1i(G.u.b, 1); gl.activeTexture(gl.TEXTURE0); }
function drawHurt(p, al) {                                   // over the finished crystal, one spot at a time and only where it is
  var H = HURT[wkey(p)], i, h, n = 0; if (!H || !NEWFX || !p.ton || !H.h.length) return; var W = cv.width, Hh = cv.height, bx = gl.isEnabled(gl.SCISSOR_TEST) ? gl.getParameter(gl.SCISSOR_BOX) : [0, 0, W, Hh], was = gl.isEnabled(gl.SCISSOR_TEST);
  gl.useProgram(HEAT); gl.uniformMatrix4fv(HEAT.u.m, false, M); gl.uniform1f(HEAT.u.k, off01); gl.uniform1f(HEAT.u.tm, calm ? 2 : last % 600); gl.uniform1f(HEAT.u.fade, al); gl.uniform3fv(HEAT.u.eye, eye); gl.uniform4f(HEAT.u.pano, p.yaw, p.lat[0], p.lat[1], 0); healTex(HEAT); var im = 1.3 / (p.bigon || p.bigoff ? 4096 : 2048); gl.uniform2f(HEAT.u.px, im, im * 2 * HALF / (p.lat[1] - p.lat[0])); pics(p, HEAT);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.SRC_ALPHA); gl.depthMask(false); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.SCISSOR_TEST); gl.enableVertexAttribArray(HEAT.a.p); gl.enableVertexAttribArray(HEAT.a.t);
  for (i = 0; i < H.h.length; i++) {
    h = H.h[i]; var q = patch(p, h); if (!q) continue; var hs = h.sv[p.key].s; if (!proj(153, h.x, h.y, h.z)) { if (!q.all) continue; SX[153] = SY[153] = 0; SW[153] = .01; } var far = (h.g > 12 ? 34 : 20) * hs, rr = far / Math.max(.2, SW[153] - far * .5) / AX[10] * Hh * .62, cx = (SX[153] + 1) / 2 * W, cy = (SY[153] + 1) / 2 * Hh, x0 = Math.max(bx[0], Math.floor(cx - rr)), y0 = Math.max(bx[1], Math.floor(cy - rr)), x1 = Math.min(bx[0] + bx[2], Math.ceil(cx + rr)), y1 = Math.min(bx[1] + bx[3], Math.ceil(cy + rr)); if (x1 <= x0 || y1 <= y0) continue; gl.scissor(x0, y0, x1 - x0, y1 - y0);
    gl.uniform4f(HEAT.u.H, h.x, h.y, h.z, hs); gl.uniform4f(HEAT.u.Q, h.E ? .10 + h.E * .020 : Math.max(0, h.T - 40) / 1374, h.R, h.dead ? 1 : 0, h.kind || 0); gl.uniform4f(HEAT.u.G, h.g || 0, Math.min(1, h.E ? h.E / 7 : (h.T - 25) / 260), h.fix || 0, h.seed); gl.uniform3fv(HEAT.u.N, h.N); gl.uniform3fv(HEAT.u.X1, h.A); gl.uniform3fv(HEAT.u.X2, h.B);
    (q.all ? p.mesh : q.m).forEach(function (q) { gl.bindBuffer(gl.ARRAY_BUFFER, q[0]); gl.vertexAttribPointer(HEAT.a.p, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(HEAT.a.t, 2, gl.FLOAT, false, 20, 12); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, q[1]); gl.drawElements(gl.TRIANGLES, q[2], gl.UNSIGNED_SHORT, 0); });
  }
  gl.disableVertexAttribArray(HEAT.a.p); gl.disableVertexAttribArray(HEAT.a.t); gl.depthFunc(gl.LESS); gl.depthMask(true); if (was) gl.scissor(bx[0], bx[1], bx[2], bx[3]); else gl.disable(gl.SCISSOR_TEST);
}
// ---- the hand: one shape from the first touch to the pop, only its colour moves, slowly
var HAND = { k: 0, s: "" }, HUES = [[246, 250, 251], [196, 222, 255], [120, 178, 255], [86, 128, 255], [120, 92, 255], [176, 74, 246], [226, 68, 176], [246, 66, 96], [255, 84, 44], [255, 138, 62]];
function shade(k, dt) {
  var to = k, s = to > HAND.k ? .30 : .55; HAND.k += Math.max(-s * (dt || 0), Math.min(s * (dt || 0), to - HAND.k)); if (cv.ontouchstart !== undefined && !window.matchMedia("(hover: hover)").matches) return; var q = Math.round(HAND.k * 45) / 45, x = q * 9, i = Math.min(8, Math.floor(x)), f = x - i, c = "rgb(" + [0, 1, 2].map(function (j) { return Math.round(HUES[i][j] + (HUES[i + 1][j] - HUES[i][j]) * f); }).join(",") + ")", key = (drag ? "g" : "o") + c; if (HAND.s === key) return; HAND.s = key;
  cv.style.cursor = 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="46" viewBox="-4 -4 72 82">' + (drag ? FIST : PALM).replace(/#f6fafb/g, c)) + encodeURIComponent("</svg>") + '") 20 24,' + (drag ? "grabbing" : "grab");
}
function anyHurt() { for (var k in HURT) for (var i = 0; i < HURT[k].h.length; i++) if (HURT[k].h[i].dead || HURT[k].h[i].g > 2.2) return 1; return 0; }
function gauge(h, mo) {                                      // one small reading, only while something is hot or broken
  if (!PILL) { PILL = document.createElement("div"); PILL.id = "heat"; PILL.innerHTML = '<b></b><button type="button" id="mend" aria-label="Repair the chip" title="Repair the chip"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.2-5.1M5 4v4h4"/></svg><span>Repair</span></button>'; cv.parentNode.appendChild(PILL); PILL.lastChild.onclick = mend; }
  var b = h, s = "", H = cur && HURT[wkey(halfNow())], any = anyHurt(); if (!b && H) H.h.forEach(function (q) { if (!q.dead && (!b || q.T > b.T)) b = q; }); if (FIX || FIXT > 0) s = FIX ? "Repairing" : "Fixed"; else if (mo && !mo[0]) s = isOff ? "No current here" : ""; else if (b && (h || b.T > 45 || b.E)) s = b.E ? b.E.toFixed(1) + " MV/cm" : Math.round(b.T).toLocaleString("en-US") + " °C"; if (!s && any) s = "Broken";
  var f = s ? (FIX || FIXT > 0 ? "good" : b && !b.E && b.T > 175 || b && b.E > 7 || b && b.dead || any ? "hot" : "warm") : ""; if (PILL.s !== s) { PILL.s = s; PILL.firstChild.textContent = s; } if (PILL.f !== f) PILL.className = PILL.f = f; var d = any && !FIX && !(FIXT > 0) ? "" : "none"; if (PILL.d !== d) PILL.d = PILL.lastChild.style.display = d;
}
// the repair: everything cools, then the crystal snaps back cell by cell, and the field runs straight again
function mend() { if (FIX || !anyHurt()) return; FIX = .001; press = null; var i = 0; for (var k in HURT) { HURT[k].h.forEach(function (h) { h.fix = -.10 * Math.min(6, i++); }); HURT[k].b.forEach(function (b) { b.out = .01 + Math.random() * .5; }); } EF.mend = 1; if (calm) FIX = 99; }
function repair(dt) {
  if (FIXT > 0) FIXT -= dt; if (!FIX) return; FIX += dt; var left = 0, k, e = 0; for (k in HURT) HURT[k].h.forEach(function (h) { h.fix = Math.min(1, h.fix + dt / 3.7); if (h.fix < .001) h.fix = Math.min(.001, h.fix); if (h.fix < 1) { left++; if (h.fix > .3) e = Math.max(e, Math.min(1, (h.fix - .3) * 3)); } }); EF.heal = e * .8; if (left && FIX < 9) return;
  for (k in HURT) { HURT[k].h.forEach(forget); HURT[k].b.forEach(function (b) { if (b.vb) gl.deleteBuffer(b.vb); }); } HURT = {}; FIX = 0; FIXT = 2.2; EF.heal = 0; EF.cure = 2; RW[RK++ % 3] = { x: 0, y: 0, r: .01, a: 1.5, dx: 0, dy: 0, v: 1.3 }; if (!talk) paint();
}
function stop_() { endDemo(); vel.a = vel.p = 0; want.a = look.a; want.p = look.p; }
// ---------- the visitor, alive: the same figure as in the film, drawn here so that he can wave, be blown off his feet, and find his way back
var AV = { s: "home", t: 0, n: 0, x: -2.6, y: 9, z: -29.97, h: .42, go: 0, ready: 0, wv: 2.5, wt: 0, puff: [], fire: [], hole: null, last: "", luck: 0, hot: 0, hy: 0, hp: 0, lamp: 1, clip: null, shown: 1 }, AHOME = [-2.6, 9, -29.97, .42], FLOORZ = -29.97;
var MAN = null, SHAFT = null, PUFF = null, GMAN = {}, SLV = null, SLB = null;
function manShaders() {
  MAN = prog("attribute vec3 p,n;attribute vec4 c,w;uniform mat4 m,o;uniform float s,mode,fz;uniform vec3 eye;uniform vec4 tint;varying vec3 P,N;varying vec4 C,W;varying float hh;"
   + "void main(){vec4 q=o*vec4(p*s,1.);P=q.xyz;N=mat3(o[0].xyz,o[1].xyz,o[2].xyz)*n;C=tint.w>0.?vec4(tint.rgb,1.):c;W=w;hh=P.z-fz;if(mode<.5){gl_Position=m*q;return;}vec3 R;if(mode<1.5){R=vec3(P.xy,2.*fz-P.z);}else{vec3 L=vec3(-.62,.40,-1.);R=P+L*(max(0.,P.z-fz)/1.);R.z=fz;}float k=(fz-eye.z)/min(-.01,R.z-eye.z);vec3 F=mode<1.5?eye+(R-eye)*k:R;vec4 a=m*vec4(mode<1.5?R:F,1.),b=m*vec4(F,1.);a.z=(b.z/b.w-.00035-(mode<1.5?.0011/(1.+.25*length(R-eye)):0.))*a.w;gl_Position=a;if(mode<1.5&&P.z<fz-.02)gl_Position=vec4(2.,2.,2.,1.);}",
   HPREC + "varying vec3 P,N;varying vec4 C,W;varying float hh;uniform sampler2D a,b;uniform vec4 pano;uniform vec3 eye,K;uniform float k,mode,al,hot,tm;" + NOISE3
   + "void main(){if(mode>1.5){gl_FragColor=vec4(0.,.004,.008,al*(1.-smoothstep(.2,2.1,hh)*.8));return;}vec3 n=normalize(N),V=normalize(P-eye);if(dot(n,V)>.15)n=-n;float id=floor(W.x*255.+.5),ao=W.y,ro=W.z;vec3 al_=C.rgb*C.rgb;if(id<.5&&W.w>.5){float q=n3(P*23.)*.6+n3(P*61.)*.4;n=normalize(n+(vec3(n3(P*33.),n3(P*33.+9.),n3(P*33.+19.))-.5)*.30);al_*=.80+.30*q;}"
   + "vec3 L1=normalize(vec3(4.6,-2.9,2.2)),L2=normalize(vec3(-2.6,2.4,1.3)),L3=normalize(vec3(2.6,2.6,.6));float d1=max(0.,(dot(n,L1)+.22)/1.22),d2=max(0.,(dot(n,L2)+.12)/1.12),d3=max(0.,dot(n,L3));d1*=d1;"
   + "vec3 e0=mix(texture2D(a,dv(n),4.5).rgb,texture2D(b,dv(n),4.5).rgb,k),am=e0*.42+vec3(.020,.045,.060)+vec3(.02,.05,.07)*max(0.,-n.z);vec3 lit=(am*(.35+.65*ao)+vec3(1.,.95,.88)*d1*1.15*mix(ao,1.,.5)+vec3(.28,.70,1.)*d2*1.5*mix(ao,1.,.4)+vec3(1.,.50,.18)*d3*.60*mix(ao,1.,.4));"
   + "vec3 r=reflect(V,n);float f=1.-max(0.,dot(-V,n));f*=f*f*f;float g=mix(140.,9.,sqrt(ro));vec3 sp=vec3(1.,.95,.88)*pow(max(0.,dot(r,L1)),g)*1.6+vec3(.28,.70,1.)*pow(max(0.,dot(r,L2)),g)*1.5+vec3(1.,.5,.18)*pow(max(0.,dot(r,L3)),g)*.8;vec3 en=mix(texture2D(a,dv(r),id>1.5?2.2:3.5).rgb,texture2D(b,dv(r),id>1.5?2.2:3.5).rgb,k);"
   + "vec3 c;if(id>2.5)c=al_*(1.6+.5*sin(tm*3.+C.g*9.))*K.x+al_*.1;else if(id>1.5)c=vec3(1.,.60,.22)*(en*1.25+.02+sp*1.2)+vec3(.35,.16,.03)*max(0.,.3-n.z)*.35;else if(id>.5)c=al_*(en*1.3+lit*.25+sp)*ao;else c=al_*lit+(sp*(1.-ro)*.22+en*f*.35)*ao;"
   + "c+=vec3(1.9,.85,.35)*hot*(.25+.9*pow(1.-max(0.,dot(-V,n)),2.))+vec3(.3,.6,1.6)*hot*hot*.4;c=c*1.06/(1.+c*.20);if(mode>.5)c*=vec3(.62,.86,.95);gl_FragColor=vec4(c,mode>.5?al*exp(-hh*1.15):al);}");
  SHAFT = prog("attribute vec3 p;uniform mat4 m;uniform vec3 c;uniform vec2 r;varying vec3 q;void main(){q=p;vec3 w=c+vec3(p.xy*r.x,p.z);gl_Position=m*vec4(w,1.);}", HPREC + "varying vec3 q;uniform float mode,o,li,tm,al;uniform vec4 pano;" + NOISE3
   + "void main(){float a=atan(q.y,q.x),l=length(q.xy);float e=.70+.30*n3(vec3(floor(a*2.6+.3)*1.7,3.,1.))+.10*n3(vec3(a*3.,1.,8.));e*=o;if(mode>2.5){gl_FragColor=vec4(0.);return;}if(mode<.5){if(l>e)discard;gl_FragColor=vec4(.0,.002,.004,1.);return;}"
   + "if(mode<1.5){float d=-q.z,n=n3(vec3(a*3.,d*4.,2.)),cr=smoothstep(.44,.5,abs(fract(a*1.91+floor(d*2.3)*.37)-.5))+smoothstep(.44,.5,abs(fract(d*2.3)-.5));vec3 c=vec3(.10,.19,.22)*(.35+.65*n)*(1.-.6*min(1.,cr))*exp(-d*.9)*(1.2+.6*sin(a*2.+1.));c+=li*mix(vec3(1.,.55,.20),vec3(.45,.75,1.),.25)*(.08+.9*exp(-(2.6-d)*1.1))*(.4+.6*n);gl_FragColor=vec4(c,1.);return;}"
   // the torn lip around it, and the light that comes up through it
   + "float x=l-e;if(x<-.02||x>.55)discard;float n=n3(vec3(q.xy*5.,1.)),h=(1.-smoothstep(0.,.22+.2*n,x));vec3 c=vec3(.16,.30,.34)*h*(.4+.9*n)+li*vec3(1.,.62,.28)*exp(-x*5.)*.8;gl_FragColor=vec4(c,(h*.85)*al);}");
  PUFF = prog("attribute vec4 p;attribute vec2 c;attribute vec4 s;varying vec2 v;varying vec4 z;void main(){v=c;z=s;gl_Position=p;}", HPREC + "varying vec2 v;varying vec4 z;uniform vec4 pano;" + NOISE3 + "void main(){float r=length(v);if(r>1.)discard;vec3 q=vec3(v*1.35,z.y*3.)+z.y*7.;float n=n3(q*1.3)*.55+n3(q*2.9)*.3+n3(q*6.1)*.15;float a=smoothstep(1.,.25,r+(.5-n)*1.3)*z.x;float l=.35+.65*clamp(n*1.3-v.x*-.25+v.y*.30,0.,1.);vec3 c=mix(vec3(.10,.15,.18),vec3(.50,.56,.60),l);c=mix(c,vec3(1.5,.55,.14),z.z*smoothstep(.35,.75,n));gl_FragColor=vec4(c*a,a*(1.-z.z*.6));}");
}
function loadMan() {
  if (AV.x_) return; AV.x_ = 1; var x = new XMLHttpRequest(); x.open("GET", "img/visitor.bin"); x.responseType = "arraybuffer"; x.onload = function () { try { built(x.response); } catch (e) { AV.bad = String(e); } }; x.send();
}
function built(B) {
  manShaders(); var V = new DataView(B), n = V.getUint32(0, true), H = JSON.parse(String.fromCharCode.apply(null, new Uint8Array(B, 4, n))), o = 4 + n; H.forEach(function (h) { var vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(B, o, h[1] * 20), gl.STATIC_DRAW); o += h[1] * 20; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(B, o, h[2] * 2), gl.STATIC_DRAW); o += h[2] * 2; o += (4 - o % 4) % 4; GMAN[h[0]] = { v: vb, i: ib, n: h[2] }; });
  // the soft parts: arms, legs and waist, bent and wrinkled afresh in every pose
  var PI2 = Math.PI * 2, S = [["leg", 46, 24, [.098, .116, .095, .095, .082], [[.50, .11, 15], [.93, .08, 15], [.10, .10, 13], [.74, .10, 9]], .007, [1, 1]], ["arm", 46, 22, [.080, .079, .067, .063, .051], [[.50, .14, 13], [.10, .09, 12], [.93, .07, 14], [.30, .10, 8]], .006, [1, 1]], ["trunk", 30, 32, [.085, .168, .176, .166, .160], [[.72, .16, 11], [.40, .12, 8]], .005, [1.06, .80]]], I = [], C = [], base = 0; SLV = [];
  [[0, "r", 4], [0, "l", 6], [1, "r", 11], [1, "l", 13], [2, "", 2]].forEach(function (q) { var d = S[q[0]], N = d[1], G = d[2], e = { k: d[0], s: q[1], N: N, G: G, sq: d[6], r0: new Float32Array(N * G), pf: new Float32Array(N * G), rr: [], at: base, ca: [], sa: [] }, ph = [0, 1, 2, 3, 4, 5].map(function (i) { return fr_(Math.sin(q[2] * 12.9 + i * 78.2) * 437.5) * PI2; }), i, j; for (j = 0; j < G; j++) { e.ca.push(Math.cos(j / G * PI2)); e.sa.push(Math.sin(j / G * PI2)); }
    for (i = 0; i < N; i++) { var u = i / (N - 1), x = u * 4, k = Math.min(3, Math.floor(x)), R = d[3][k] + (d[3][k + 1] - d[3][k]) * (x - k); e.rr.push(R); for (j = 0; j < G; j++) { var a = j / G * PI2, r = R + d[5] * (Math.sin(3 * a + ph[0] + u * 19) * .5 + Math.sin(5 * a + ph[1] - u * 31) * .35 + Math.sin(2 * a + ph[2] + u * 47) * .4), f = 0; d[4].forEach(function (w) { var g = Math.exp(-Math.pow((u - w[0]) / w[1], 2)); f += g * (.5 * Math.sin((u - w[0]) * 6.283 * w[2] + .9 * Math.sin(a + ph[4]) + .5 * Math.sin(2 * a + ph[5])) + .25 * g); r += R * .05 * g * Math.sin(2 * a + ph[3] + u * 55); }); e.r0[i * G + j] = r; e.pf[i * G + j] = f * R; var ao = Math.max(.35, Math.min(1, .86 + f * .55)) * (d[0] === "trunk" ? .8 : 1) * (u < .08 || u > .94 ? .6 : 1); C.push(228, 228, 225, 255, 0, Math.round(ao * 255), 200, 255); } }
    for (i = 0; i < N - 1; i++) for (j = 0; j < G; j++) { var p0 = base + i * G + j, p1 = base + i * G + (j + 1) % G; I.push(p0, p1, p0 + G, p0 + G, p1, p1 + G); } base += N * G; SLV.push(e); });
  SLB = { p: new Float32Array(base * 6), v: gl.createBuffer(), c: gl.createBuffer(), i: gl.createBuffer(), n: I.length }; gl.bindBuffer(gl.ARRAY_BUFFER, SLB.v); gl.bufferData(gl.ARRAY_BUFFER, SLB.p.byteLength, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, SLB.c); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(C), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, SLB.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
  // small shared shapes: a ring, a pad, a wire, the shaft of a hole
  var mk = function (P, I, col, m) { var A = new ArrayBuffer(P.length / 6 * 32), f = new Float32Array(A), b = new Uint8Array(A), i, j; for (i = 0; i < P.length / 6; i++) { for (j = 0; j < 6; j++) f[i * 8 + j] = P[i * 6 + j]; for (j = 0; j < 4; j++) { b[i * 32 + 24 + j] = col[j]; b[i * 32 + 28 + j] = m[j]; } } var v = gl.createBuffer(), q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, b, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, q); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW); return { v: v, i: q, n: I.length, f: 1 }; };
  var tor = function (fat) { var P = [], I = [], i, j; for (i = 0; i < 28; i++) for (j = 0; j < 8; j++) { var a = i / 28 * PI2, b = j / 8 * PI2, r = 1 + fat * Math.cos(b); P.push(Math.cos(a) * r, Math.sin(a) * r, Math.sin(b) * fat, Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)); var p = i * 8 + j, q = ((i + 1) % 28) * 8 + j, p1 = i * 8 + (j + 1) % 8, q1 = ((i + 1) % 28) * 8 + (j + 1) % 8; I.push(p, q, p1, p1, q, q1); } return [P, I]; }, T = tor(.14), P = [], J = [], i, j;
  GMAN.ring = mk(T[0], T[1], [236, 112, 42, 255], [0, 235, 190, 0]); GMAN.belt = mk(T[0], T[1], [99, 102, 108, 255], [0, 220, 190, 0]);
  for (i = 0; i <= 8; i++) for (j = 0; j <= 8; j++) { var x = i / 4 - 1, y = j / 4 - 1, e = Math.pow(Math.max(Math.abs(x), Math.abs(y)), 6); P.push(x * .059, x * x * .018 + .018 * e - .018, y * .075, x * .35 + (Math.abs(x) > .9 ? x * .6 : 0), -1, y * (Math.abs(y) > .9 ? .8 : .1)); } for (i = 0; i < 8; i++) for (j = 0; j < 8; j++) { p = i * 9 + j; J.push(p, p + 9, p + 1, p + 1, p + 9, p + 10); } var p; GMAN.pad = mk(P, J, [99, 102, 108, 255], [0, 230, 180, 1]);
  P = []; J = []; for (i = 0; i < 2; i++) for (j = 0; j < 14; j++) { a = j / 14 * PI2; P.push(Math.cos(a), Math.sin(a), i, Math.cos(a), Math.sin(a), 0); if (!i) { var k2 = (j + 1) % 14; J.push(j, k2, j + 14, j + 14, k2, k2 + 14); } } var a; GMAN.wire = mk(P, J, [255, 190, 140, 255], [1, 240, 60, 0]);
  var D = [], W_ = []; for (i = 0; i < 48; i++) { a = i / 48 * PI2; var b = (i + 1) / 48 * PI2, c = [Math.cos(a) * 1.7, Math.sin(a) * 1.7], e2 = [Math.cos(b) * 1.7, Math.sin(b) * 1.7]; D.push(0, 0, 0, c[0], c[1], 0, e2[0], e2[1], 0); var s1 = .80 + .28 * fr_(Math.sin(Math.floor((a > Math.PI ? a - PI2 : a) * 2.6 + .3) * 3.1) * 43.7); c = [Math.cos(a) * .95, Math.sin(a) * .95]; e2 = [Math.cos(b) * .95, Math.sin(b) * .95]; W_.push(c[0], c[1], 0, c[0], c[1], -2.6, e2[0], e2[1], 0, e2[0], e2[1], 0, c[0], c[1], -2.6, e2[0], e2[1], -2.6); } GMAN.disc = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, GMAN.disc); W_ = W_.concat([-9.3, 0, 0, 9.3, 0, 0, -9.3, 90, 0, -9.3, 90, 0, 9.3, 0, 0, 9.3, 90, 0]); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(D.concat(W_)), gl.STATIC_DRAW); GMAN.dn = [D.length / 3, W_.length / 3 - 6]; AV.ready = 1;
}
function fr_(x) { return x - Math.floor(x); }
function sleeve(e, P, side, fold) {                          // a wrinkled tube through five points
  var N = e.N, G = e.G, O = SLB.p, o = e.at * 6, i, j, k, c, t = [], C = [], K = P.length, U = null, V3 = AR; for (i = 0; i < N; i++) { var q = i / (N - 1) * (K - 1); k = Math.min(K - 2, Math.floor(q)); var f = q - k, a = k ? P[k - 1] : V3.add(V3.add(P[0], P[0]), P[1], -1), b = P[k], d = P[k + 1], g = k + 2 < K ? P[k + 2] : V3.add(V3.add(P[K - 1], P[K - 1]), P[K - 2], -1); c = [0, 0, 0]; for (j = 0; j < 3; j++) c[j] = .5 * (2 * b[j] + (d[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * d[j] - g[j]) * f * f + (3 * b[j] - a[j] - 3 * d[j] + g[j]) * f * f * f); C.push(c); }
  for (i = 0; i < N; i++) { var T = V3.nrm(V3.add(C[Math.min(N - 1, i + 1)], C[Math.max(0, i - 1)], -1)); t.push(T); U = U || side; U = V3.nrm(V3.add(U, T, -V3.dot(U, T))); var W = V3.crs(T, U); for (j = 0; j < G; j++) { k = i * G + j; var r = e.r0[k] + fold * e.pf[k], x = e.ca[j] * r * e.sq[0], y = e.sa[j] * r * e.sq[1], z = o + k * 6; O[z] = C[i][0] + U[0] * x + W[0] * y; O[z + 1] = C[i][1] + U[1] * x + W[1] * y; O[z + 2] = C[i][2] + U[2] * x + W[2] * y; } }
  for (i = 0; i < N; i++) for (j = 0; j < G; j++) { k = o + (i * G + j) * 6; var a0 = o + (Math.max(0, i - 1) * G + j) * 6, a1 = o + (Math.min(N - 1, i + 1) * G + j) * 6, b0 = o + (i * G + (j + G - 1) % G) * 6, b1 = o + (i * G + (j + 1) % G) * 6, ux = O[a1] - O[a0], uy = O[a1 + 1] - O[a0 + 1], uz = O[a1 + 2] - O[a0 + 2], vx = O[b1] - O[b0], vy = O[b1 + 1] - O[b0 + 1], vz = O[b1 + 2] - O[b0 + 2], nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; O[k + 3] = nx / l; O[k + 4] = ny / l; O[k + 5] = nz / l; }
  return { c: C, t: t };
}
function m4(X, Y, Z, c) { return [X[0], X[1], X[2], 0, Y[0], Y[1], Y[2], 0, Z[0], Z[1], Z[2], 0, c[0], c[1], c[2], 1]; }
function mmul(a, b) { var o = [], i, j; for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) o[i * 4 + j] = a[j] * b[i * 4] + a[4 + j] * b[i * 4 + 1] + a[8 + j] * b[i * 4 + 2] + a[12 + j] * b[i * 4 + 3]; return o; }
function qmat(q, c, sx) { var X = AR.qr(q, [sx || 1, 0, 0]), Y = AR.qr(q, [0, 1, 0]), Z = AR.qr(q, [0, 0, 1]); return m4(X, Y, Z, c); }
function dress(J) {                                          // from joints to a list of things to draw, in the figure's own space
  var L = [["chest", qmat(J.T, J.c)], ["head", qmat(J.H, J.n)], ["pel", qmat(J.P, J.p)]], A = AR, al = function (a, b) { return Math.acos(Math.max(-1, Math.min(1, A.dot(a, b)))); }, rq = function (q, v) { return A.qr(q, v); }, mid = function (a, b, k) { return A.mix(a, b, k); };
  ["r", "l"].forEach(function (s, i) {
    var x = i ? 1 : -1, h = J["hip" + s], k = J["kn" + s], an = J["an" + s], fq = J["fq" + s], top = A.add(an, rq(fq, [0, 0, .05])), a = A.nrm(A.add(k, h, -1)), b = A.nrm(A.add(top, k, -1)), bd = al(a, b), k2 = bd > .05 ? A.add(k, A.nrm(A.add(a, b, -1)), .018) : k, q; L.push(["f" + s, qmat(fq, an)], ["g" + J["s" + s], qmat(J["hq" + s], J["wr" + s], i ? -1 : 1)]);
    q = sleeve(SLV[i], [A.add(h, rq(J.P, [0, 0, .05])), A.add(mid(h, k, .52), rq(J.P, [x * .012, 0, 0])), k2, A.add(mid(k, top, .5), rq(fq, [0, .018, 0])), top], rq(J.P, [1, 0, 0]), .07 + .06 * Math.min(1, bd)); hoop(L, "ring", q, .29, .985, 1.5, SLV[i]);
    var n = Math.round(.505 * 45), fw = bd > .12 ? A.nrm(A.add(a, b, -1)) : rq(J.P, [0, -1, 0]), t = q.t[n]; fw = A.nrm(A.add(fw, t, -A.dot(fw, t))); var zz = [-t[0], -t[1], -t[2]], xx = A.crs([-fw[0], -fw[1], -fw[2]], zz); L.push(["pad", m4(xx, [-fw[0], -fw[1], -fw[2]], zz, A.add(q.c[n], fw, SLV[i].rr[n] * 1.10))]);
    var sh = J["sh" + s], el = J["el" + s], wr = J["wr" + s], ot = rq(J.T, [x, 0, 0]), up = rq(J.T, [0, 0, 1]); a = A.nrm(A.add(el, sh, -1)); b = A.nrm(A.add(wr, el, -1)); bd = al(a, b); q = sleeve(SLV[2 + i], [A.add(sh, ot, -.012), A.add(mid(sh, el, .45), rq(J.T, [x * .010, 0, .004])), bd > .05 ? A.add(el, A.nrm(A.add(a, b, -1)), .012) : el, mid(el, wr, .52), wr], Math.abs(A.dot(a, up)) < .8 ? up : rq(J.T, [0, -1, 0]), .08 + .07 * Math.min(1, bd)); hoop(L, "ring", q, .30, .985, 1.6, SLV[2 + i]);
  });
  var q = sleeve(SLV[4], [A.add(J.p, rq(J.P, [0, .004, -.085])), A.add(J.p, rq(J.P, [0, .004, -.035])), A.add(J.p, rq(J.P, [0, 0, .06])), A.add(J.c, rq(J.T, [0, 0, -.055])), A.add(J.c, rq(J.T, [0, 0, .008]))], rq(J.P, [1, 0, 0]), .055), n = Math.round(.47 * 29), r = SLV[4].rr[n], X = rq(J.P, [1, 0, 0]), Y = rq(J.P, [0, 1, 0]), Z = rq(J.P, [0, 0, 1]); L.push(["belt", m4([X[0] * r * 1.06, X[1] * r * 1.06, X[2] * r * 1.06], [Y[0] * r * .82, Y[1] * r * .82, Y[2] * r * .82], [Z[0] * .15, Z[1] * .15, Z[2] * .15], q.c[n])]); return L;
}
function hoop(L, g, q, at, k, fat, e) { var i = Math.round(at * (e.N - 1)), Z = q.t[i], X = AR.nrm(AR.crs(Math.abs(Z[2]) < .9 ? [0, 0, 1] : [1, 0, 0], Z)), Y = AR.crs(Z, X), r = e.rr[i] * k, f = r * fat; L.push([g, m4([X[0] * r, X[1] * r, X[2] * r], [Y[0] * r, Y[1] * r, Y[2] * r], [Z[0] * f, Z[1] * f, Z[2] * f], q.c[i])]); }
function drawMan(mode, al, W, L) {
  var G = MAN, i, q, b = null; gl.useProgram(G); gl.uniform1f(G.u.mode, mode); gl.uniform1f(G.u.al, al); ["p", "n", "c", "w"].forEach(function (k) { if (G.a[k] !== undefined) gl.enableVertexAttribArray(G.a[k]); });
  for (i = 0; i < L.length; i++) { q = L[i]; b = GMAN[q[0]]; gl.uniformMatrix4fv(G.u.o, false, mmul(W, q[1])); gl.bindBuffer(gl.ARRAY_BUFFER, b.v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.i); if (b.f) { gl.uniform1f(G.u.s, 1); atr(G, "p", 3, gl.FLOAT, false, 32, 0); atr(G, "n", 3, gl.FLOAT, false, 32, 12); atr(G, "c", 4, gl.UNSIGNED_BYTE, true, 32, 24); atr(G, "w", 4, gl.UNSIGNED_BYTE, true, 32, 28); } else { gl.uniform1f(G.u.s, 1 / 20000); atr(G, "p", 3, gl.SHORT, false, 20, 0); atr(G, "n", 3, gl.BYTE, true, 20, 8); atr(G, "c", 4, gl.UNSIGNED_BYTE, true, 20, 12); atr(G, "w", 4, gl.UNSIGNED_BYTE, true, 20, 16); } gl.drawElements(gl.TRIANGLES, b.n, gl.UNSIGNED_SHORT, 0); }
  gl.uniformMatrix4fv(G.u.o, false, W); gl.uniform1f(G.u.s, 1); gl.bindBuffer(gl.ARRAY_BUFFER, SLB.v); atr(G, "p", 3, gl.FLOAT, false, 24, 0); atr(G, "n", 3, gl.FLOAT, false, 24, 12); gl.bindBuffer(gl.ARRAY_BUFFER, SLB.c); atr(G, "c", 4, gl.UNSIGNED_BYTE, true, 8, 0); atr(G, "w", 4, gl.UNSIGNED_BYTE, true, 8, 4); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, SLB.i); gl.drawElements(gl.TRIANGLES, SLB.n, gl.UNSIGNED_SHORT, 0); ["p", "n", "c", "w"].forEach(function (k) { if (G.a[k] !== undefined) gl.disableVertexAttribArray(G.a[k]); });
}
function atr(G, k, n, t, nm, st, o) { if (G.a[k] !== undefined) gl.vertexAttribPointer(G.a[k], n, t, nm, st, o); }
function manHere(p) { return p && (p.key === "t1" || p.key === "t3"); }
function visitor(p, al) {                                    // in the picture: hole, reflection, shadow, the man, then smoke and flame
  if (!manHere(p) || !NEWFX) return; if (!AV.ready) { loadMan(); return; } var G = MAN, J = AV.J, W, L, i, sc = gl.isEnabled(gl.BLEND); if (AV.hole && AV.hole.o > .01) shaft(p, al); else ground(0);
  gl.enable(gl.DEPTH_TEST); gl.useProgram(G); gl.uniformMatrix4fv(G.u.m, false, M); gl.uniform3fv(G.u.eye, eye); gl.uniform4f(G.u.pano, p.yaw, p.lat[0], p.lat[1], 0); gl.uniform1f(G.u.k, off01); gl.uniform1f(G.u.fz, FLOORZ); gl.uniform1f(G.u.tm, AV.n); gl.uniform4f(G.u.tint, 0, 0, 0, 0); gl.uniform1f(G.u.hot, AV.hot); gl.uniform3f(G.u.K, AV.lamp, 0, 0); pics(p, G); gl.disable(gl.CULL_FACE);
  if (J && AV.shown) {
    L = AV.L; W = AV.W; gl.bindBuffer(gl.ARRAY_BUFFER, SLB.v); gl.bufferSubData(gl.ARRAY_BUFFER, 0, SLB.p); var near = AV.z < FLOORZ + 4 && !AV.noref;
    if (near && eye[2] > FLOORZ + .1) { gl.enable(gl.STENCIL_TEST); gl.clearStencil(0); gl.clear(gl.STENCIL_BUFFER_BIT); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); drawMan(2, .50 * al, W, L); gl.disable(gl.STENCIL_TEST); gl.depthMask(true); gl.colorMask(false, false, false, false); gl.disable(gl.BLEND); drawMan(1, 1, W, L); gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); gl.depthFunc(gl.LEQUAL); drawMan(1, .46 * al, W, L); gl.depthFunc(gl.LESS); }
    if (al < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND); gl.depthMask(true); drawMan(0, al, W, L);
  }
  if (AV.wire) { gl.useProgram(G); gl.uniform1f(G.u.mode, 0); gl.uniform1f(G.u.hot, 0); ["p", "n", "c", "w"].forEach(function (k) { if (G.a[k] !== undefined) gl.enableVertexAttribArray(G.a[k]); }); var b = GMAN.wire, w = AV.wire; gl.uniformMatrix4fv(G.u.o, false, [.045, 0, 0, 0, 0, .045, 0, 0, 0, 0, 24, 0, w[0], w[1], w[2], 1]); gl.uniform1f(G.u.s, 1); gl.bindBuffer(gl.ARRAY_BUFFER, b.v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.i); atr(G, "p", 3, gl.FLOAT, false, 32, 0); atr(G, "n", 3, gl.FLOAT, false, 32, 12); atr(G, "c", 4, gl.UNSIGNED_BYTE, true, 32, 24); atr(G, "w", 4, gl.UNSIGNED_BYTE, true, 32, 28); gl.drawElements(gl.TRIANGLES, b.n, gl.UNSIGNED_SHORT, 0); ["p", "n", "c", "w"].forEach(function (k) { if (G.a[k] !== undefined) gl.disableVertexAttribArray(G.a[k]); }); }
  if (AV.s === "surf") { on_ = 0; var n = 0, g0 = Math.max(0, AV.ring - .30), g1 = Math.min(1, AV.ring + .55), u_, P_; for (i = 0; i <= 60; i++) { u_ = g0 + (g1 - g0) * i / 60; P_ = SURFP(u_); if (!proj(n, P_[0], P_[1], P_[2])) { n = 0; continue; } var dd_ = u_ - AV.ring; SB[n] = (dd_ < 0 ? Math.pow(Math.max(0, 1 + dd_ / .30), 2) * 1.5 : .55 * Math.max(0, 1 - dd_ / .55) * (.7 + .3 * Math.sin(u_ * 90 - AV.n * 25))) + 1.1 * Math.exp(-dd_ * dd_ * 2500); n++; } if (n > 2) { var k_ = Math.max(1, cv.height / 760); strip(n, 3.4 * k_, 0, 0); strip(n, 26 * k_, 1, 0); flash(); } }
  smoke(p, al); gl.depthMask(true); if (!sc) gl.disable(gl.BLEND);
}
function shaft(p, al) { var h = AV.hole, G = SHAFT; if (h.o < .01) return; gl.useProgram(G); gl.uniformMatrix4fv(G.u.m, false, M); gl.uniform1f(G.u.tm, AV.n); gl.uniform1f(G.u.li, h.li || 0); gl.uniform1f(G.u.al, al); gl.uniform4f(G.u.pano, 0, 0, 1, 0); gl.uniform1f(G.u.o, h.o); gl.bindBuffer(gl.ARRAY_BUFFER, GMAN.disc); gl.enableVertexAttribArray(G.a.p); gl.vertexAttribPointer(G.a.p, 3, gl.FLOAT, false, 0, 0); gl.uniform2f(G.u.r, h.r, 0);
  gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.uniform3f(G.u.c, h.x, h.y, FLOORZ + .03); gl.uniform1f(G.u.mode, 0); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.enable(gl.STENCIL_TEST); gl.clearStencil(0); gl.clear(gl.STENCIL_BUFFER_BIT); gl.stencilFunc(gl.ALWAYS, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); gl.drawArrays(gl.TRIANGLES, 0, GMAN.dn[0]);
  gl.depthMask(true); gl.stencilFunc(gl.EQUAL, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); gl.depthFunc(gl.ALWAYS); gl.depthRange(1, 1); gl.drawArrays(gl.TRIANGLES, 0, GMAN.dn[0]); gl.depthRange(0, 1); gl.depthFunc(gl.LESS); gl.uniform2f(G.u.r, h.r * h.o * .97, 0); gl.uniform1f(G.u.mode, 1); gl.drawArrays(gl.TRIANGLES, GMAN.dn[0], GMAN.dn[1]); ground(1); gl.disable(gl.STENCIL_TEST); gl.useProgram(G); gl.enableVertexAttribArray(G.a.p); gl.uniform3f(G.u.c, h.x, h.y, FLOORZ + .03);
  gl.uniform2f(G.u.r, h.r, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.depthFunc(gl.LEQUAL); gl.uniform1f(G.u.mode, 2); gl.drawArrays(gl.TRIANGLES, 0, GMAN.dn[0]); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.disableVertexAttribArray(G.a.p); gl.disable(gl.BLEND);
}
function ground(st) {                                        // the clear surface he stands on isn't in the picture's distance map, so it is laid in here: what is below it stays hidden
  var G = SHAFT; gl.useProgram(G); gl.uniformMatrix4fv(G.u.m, false, M); gl.bindBuffer(gl.ARRAY_BUFFER, GMAN.disc); gl.enableVertexAttribArray(G.a.p); gl.vertexAttribPointer(G.a.p, 3, gl.FLOAT, false, 0, 0); gl.uniform1f(G.u.mode, 3); gl.uniform3f(G.u.c, 0, 0, FLOORZ + .015); gl.uniform2f(G.u.r, 1, 0); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); if (st) gl.stencilFunc(gl.NOTEQUAL, 1, 255); gl.colorMask(false, false, false, false); gl.drawArrays(gl.TRIANGLES, GMAN.dn[0] + GMAN.dn[1], 6); gl.colorMask(true, true, true, true); gl.disableVertexAttribArray(G.a.p);
}
function smoke(p, al) {
  var i, j, q, n, C = [[-1, -1], [-1, -1], [-1, 1], [1, -1], [1, 1], [1, 1]], put = function (x, y, z, r, a, b, c, d) { if (!proj(160, x, y, z)) return; var w = SW[160], ry = r / w / AX[10], rx = ry * cv.height / cv.width, zz = M[2] * x + M[6] * y + M[10] * z + M[14], k; if (Math.abs(SX[160]) > 1.4) return; for (k = 0; k < 6; k++) vert((SX[160] + C[k][0] * rx) * w, (SY[160] + C[k][1] * ry) * w, zz - .002 * w, w, C[k][0], C[k][1], a, b, c, d); };
  var go_ = function (G) { gl.bindBuffer(gl.ARRAY_BUFFER, obuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, ov.subarray(0, on_ * 10)); [["p", 4, 0], ["c", 2, 16], ["s", 4, 24]].forEach(function (q) { gl.enableVertexAttribArray(G.a[q[0]]); gl.vertexAttribPointer(G.a[q[0]], q[1], gl.FLOAT, false, 40, q[2]); }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, on_); ["p", "c", "s"].forEach(function (q) { gl.disableVertexAttribArray(G.a[q]); }); };
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.DEPTH_TEST);
  if (AV.puff.length) { on_ = 0; AV.puff.forEach(function (q) { var u = q.t / q.l; if (u < 0) return; put(q.p[0], q.p[1], q.p[2], q.r * (.45 + 1.5 * Math.sqrt(u)), q.a * al * Math.min(1, u * 9) * (1 - u) * (1 - u), q.s + u * .5, Math.max(0, (q.hot || 0) * (1 - u * 3.5)), 0); }); if (on_) { gl.useProgram(PUFF); gl.uniform4f(PUFF.u.pano, 0, 0, 1, 0); go_(PUFF); } }
  on_ = 0; AV.fire.forEach(function (q) { if (q.t < 0) return; var u = q.t / q.l; put(q.p[0], q.p[1], q.p[2], q.r * (1 - u * .5), (1 - u) * al * (q.b || 1), q.hot, 2, 0); }); if (AV.lamp > .1 && AV.J && AV.shown) { var H = AV.J.H, hc = AR.add(AV.J.n, AR.qr(H, [0, -.006, .128])); [-1, 1].forEach(function (s) { var q = w3_(AR.add(hc, AR.qr(H, [s * .160, -.066, .050]))), f = AR.qr(H, [0, -1, 0]), c = Math.cos(AV.h), d = [f[0] * c - f[1] * Math.sin(AV.h), f[0] * Math.sin(AV.h) + f[1] * c, f[2]], e = AR.nrm(AR.add(eye, q, -1)), k = Math.max(0, AR.dot(d, e)); if (k > .05) put(q[0], q[1], q[2], .028 + .10 * k * k * k * k, .8 * k * AV.lamp * al, 0, 2, 0); }); } if (on_) { gl.useProgram(BOLT); go_(BOLT); }
}
function w3_(v) { var W = AV.W; return [W[0] * v[0] + W[4] * v[1] + W[8] * v[2] + W[12], W[1] * v[0] + W[5] * v[1] + W[9] * v[2] + W[13], W[2] * v[0] + W[6] * v[1] + W[10] * v[2] + W[14]]; }
// ---- what he does
function SURFP(u) { var v = 1 - u, H = AHOME; return [v * v * 7 + 2 * v * u * -7 + u * u * H[0], v * v * 40 + 2 * v * u * 15 + u * u * (H[1] + .1), FLOORZ + v * v * 11 + 2 * v * u * 3 + u * u * .35 + Math.sin(u * 15) * .6 * v]; }
var RARE = ["low", "jet", "surf", "pole"];
function put_(x, y, r, n, o) { for (var i = 0; i < n; i++) AV.puff.push({ p: [x + rnd(-r, r), y + rnd(-r, r), (o.z || FLOORZ) + rnd(.05, .3)], v: [rnd(-1, 1) * (o.v || .8), rnd(-1, 1) * (o.v || .8), rnd(.3, 1.2) * (o.up || .8)], r: rnd(.18, .42) * (o.r || 1), a: o.a || .5, t: -rnd(0, o.lag || .1), l: rnd(.9, 2) * (o.l || 1), s: Math.random() * 20, hot: o.hot || 0 }); }
function fire_(x, y, z, n, o) { for (var i = 0; i < n; i++) { var a = Math.random() * 6.283, s = Math.random() * (o.s || 3); AV.fire.push({ p: [x, y, z], v: [Math.cos(a) * s + (o.vx || 0), Math.sin(a) * s + (o.vy || 0), rnd(.2, 1) * (o.up || 3)], t: -rnd(0, o.lag || .01), l: rnd(.25, 1) * (o.l || 1), r: rnd(.03, .08) * (o.r || 1), hot: o.hot === undefined ? 1 : o.hot, g: o.g === undefined ? 9 : o.g }); } }
function aimed() {                                           // is the pointer on him?
  if (!AV.ready || !cur || nxt || !manHere(cur) || !MG.on || !AV.shown || AV.s === "fly" || AV.s === "gone" || !AV.J) return false; var a = w3_(AV.J.n), b = w3_(AR.mix(AV.J.anr, AV.J.anl, .5)), as = cv.width / cv.height; a[2] += .2; if (!proj(161, a[0], a[1], a[2]) || !proj(162, b[0], b[1], b[2])) return false; var x = MG.tx * as, y = MG.ty, x0 = SX[161] * as, y0 = SY[161], dx = SX[162] * as - x0, dy = SY[162] - y0, l = dx * dx + dy * dy, k = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (l || 1))), d = Math.sqrt(Math.pow(x - x0 - dx * k, 2) + Math.pow(y - y0 - dy * k, 2)); return d < Math.max(.045, Math.sqrt(l) * .30);
}
var ASTRO_HIT = function () { return AV.on && drag; };
function poke(dt) {                                          // a press on him builds for a moment and then he is gone
  if (drag && !AV.was) { AV.on = aimed() && AV.s !== "low_" && !HL.on ? 1 : 0; AV.pt = 0; } if (drag && AV.on) { AV.pt += dt; if (EF.sp > 2.2) AV.on = 0; AV.hot = Math.min(1, AV.pt / .55); if (AV.pt > .62) { AV.on = 0; boom(); } } else { if (AV.was && !drag && AV.on && AV.pt < .62) boom(); AV.on = 0; AV.hot *= Math.exp(-dt * 5); } AV.was = !!drag;
}
function boom() {
  var x = AV.x, y = AV.y, i, a = Math.random() * 6.283; AV.v = [Math.cos(a) * 1.8 + (x > 0 ? -1 : 1) * .6, rnd(3, 8), rnd(11, 14)]; AV.s = "fly"; AV.t = 0; AV.hot = 1; AV.spin = [rnd(-4, 4), rnd(6, 11) * (Math.random() < .5 ? -1 : 1), rnd(-5, 5)]; AV.wire = 0; AV.ring = 0; put_(x, y, .25, 12, { v: 2.6, up: 2.2, a: .75, hot: 1, r: 1.25 }); put_(x, y, .15, 7, { v: .25, up: .9, a: .55, lag: 1.6, l: 1.6 }); fire_(x, y, AV.z + .8, 46, { s: 7, up: 8, l: 1.1 }); fire_(x, y, AV.z + .5, 20, { s: 5, up: 5, hot: 0, l: .8 });
  EF.av = "boom"; EF.avp = [x, y, AV.z + 1]; buzzPhone([20, 30, 50]); var p = halfNow(), w = where(p, { x: x, y: y, z: FLOORZ }); if (w.u > 0 && w.u < 1 && w.v > 0 && w.v < 1) shoot(p, w, 16, { l: 13, v: 40, w: 1, e: 1.1, hot: .15 }); if (proj(163, x, y, AV.z + .9)) RW[RK++ % 3] = { x: SX[163], y: SY[163], r: .01, a: 1.3, dx: 0, dy: 0, v: 1.2 }; AV.n_ = (AV.n_ || 0) + 1;
}
function pickWay() {                                         // mostly the long way round. About once in a hundred, something better, and then perhaps another soon after, never twice in a row
  var h = /rare/.test(location.hash), r; if (h) { AV.ri = ((AV.ri === undefined ? -1 : AV.ri) + 1) % 4; return RARE[AV.ri]; } var p = AV.rareLast ? 0 : AV.luck > 0 ? .10 : .01; AV.luck--; AV.rareLast = 0; if (Math.random() < p) { do r = RARE[Math.floor(Math.random() * 4)]; while (r === AV.lastRare); AV.lastRare = r; AV.rareLast = 1; AV.luck = 7; return r; }
  var l = cur && cur.key === "t1" ? ["left", "left", "right", "right", "edge", "edge", "hole"] : ["left", "left", "right", "near", "near", "hole", "hole"]; do r = l[Math.floor(Math.random() * l.length)]; while (r === AV.last && Math.random() < .7); AV.last = r; return r;
}
function way(a, b, c, d) { return { f: function (u) { var v = 1 - u; return [0, 1].map(function (i) { return v * v * v * a[i] + 3 * v * v * u * b[i] + 3 * v * u * u * c[i] + u * u * u * d[i]; }); }, L: 0 }; }
function back(k) {                                           // set up his way home
  var H = AHOME, e = [H[0] - Math.sin(H[3]) * 1.0, H[1] + Math.cos(H[3]) * 1.0]; AV.t = 0; AV.k = k; AV.shown = 1; AV.lamp = 1; AV.hole = null; AV.noref = 0; AV.z = FLOORZ; AV.q = [0, 0, 0, 1]; var go_ = function (a, b, v) { AV.s = "crawl"; AV.w = way(a, b, [e[0] - Math.sin(H[3]) * .6, e[1] + Math.cos(H[3]) * .6], [H[0], H[1]]); var i, l = 0, o = AV.w.f(0), q; for (i = 1; i < 21; i++) { q = AV.w.f(i / 20); l += Math.sqrt(Math.pow(q[0] - o[0], 2) + Math.pow(q[1] - o[1], 2)); o = q; } AV.w.L = l; AV.sv = v; };
  if (k === "left") go_([-9.9, rnd(8.5, 11.5)], [-6.5, rnd(9.5, 12.5)], .95); else if (k === "right") go_([9.9, rnd(9, 13)], [3, rnd(11.5, 14)], 1.35); else if (k === "near") go_([-3.4, .6], [-5.6, 8], 1.05); else if (k === "edge") { AV.s = "climb"; AV.x = rnd(-4.2, -1.8); AV.y = .30; AV.h = Math.PI; AV.then = function () { go_([AV.x, AV.y + .0], [AV.x - .6, AV.y + 7], 1.55); }; }
  else if (k === "hole" || k === "low") { var x = H[0] + (k === "low" ? 1.35 : rnd(-1.2, 1.2)), y = H[1] - (k === "low" ? .3 : rnd(-.9, 1.3)); if (Math.abs(x - H[0]) < .7) x = H[0] + .9; AV.s = "open"; AV.shown = 0; AV.x = x; AV.y = y + .05; AV.h = k === "low" ? .15 : rnd(-.5, .8); AV.hole = { x: x, y: y, r: .78, o: 0, li: k === "low" ? 1 : 0, low: k === "low" }; AV.then = function () { var d = [Math.sin(AV.h), -Math.cos(AV.h)]; go_([AV.x, AV.y], [AV.x + d[0] * 1.4, AV.y + d[1] * 1.4], .85); }; }
  else if (k === "jet") { AV.s = "jet"; AV.x = H[0] + 3; AV.y = H[1] + 9; AV.z = FLOORZ + 17; AV.h = H[3]; } else if (k === "surf") { AV.s = "surf"; AV.x = 6; AV.y = 46; AV.z = FLOORZ + 9; } else if (k === "pole") { AV.s = "pole"; AV.x = H[0]; AV.y = H[1]; AV.z = FLOORZ + 15; AV.h = H[3]; AV.drop = 0; }
}
function turnTo(h, k) { AV.h += bin(h - AV.h) * k; }
function stepMan(dt) {
  var A = AV, i, q, J = null, H = AHOME, s; if (!A.ready || !cur) { if (cur && manHere(cur)) loadMan(); return; } A.n += dt; A.t += dt; poke(dt);
  for (i = 0; i < A.puff.length; i++) { q = A.puff[i]; q.t += dt; if (q.t > q.l) { A.puff.splice(i--, 1); continue; } if (q.t < 0) continue; var dr = Math.exp(-dt * 1.7); q.v[0] *= dr; q.v[1] *= dr; q.v[2] = q.v[2] * dr + dt * .5; for (var j = 0; j < 3; j++) q.p[j] += q.v[j] * dt; }
  for (i = 0; i < A.fire.length; i++) { q = A.fire[i]; q.t += dt; if (q.t > q.l) { A.fire.splice(i--, 1); continue; } if (q.t < 0) continue; q.v[2] -= q.g * dt; for (j = 0; j < 3; j++) q.p[j] += q.v[j] * dt; if (q.p[2] < FLOORZ + .03 && q.v[2] < 0) { q.p[2] = FLOORZ + .03; q.v[2] *= -.4; q.v[0] *= .6; q.v[1] *= .6; } }
  if (A.hole && A.hole.shut) { A.hole.o -= dt * .5; if (A.hole.li) A.hole.li = Math.max(0, A.hole.li - dt * .6); if (A.hole.o <= 0) A.hole = null; }
  if (A.s === "home") { A.x = H[0]; A.y = H[1]; A.z = H[2]; A.h = H[3]; A.wv -= dt; if (A.wv < 0) { A.wt += dt; if (A.wt > 3.4) { A.wt = 0; A.wv = rnd(4, 9); } } var w = A.wv < 0 ? AR.ss(A.wt / .55) * AR.ss((3.4 - A.wt) / .6) : 0; J = AR.wave(A.n, w); look_(J, dt); }
  else if (A.s === "fly") { A.v[2] -= 15 * dt * (A.t > .25 ? 1 : .4); A.x += A.v[0] * dt; A.y += A.v[1] * dt; A.z += A.v[2] * dt; J = AR.tumble(A.t); A.q = AR.qe([A.t * A.spin[1] * 40, A.t * A.spin[0] * 20, A.t * A.spin[2] * 20]); if (Math.random() < dt * 40) A.puff.push({ p: [A.x, A.y, A.z + .8], v: [0, 0, .2], r: .25, a: .45, t: 0, l: 1, s: Math.random() * 20, hot: .4 }); if (A.t > 1.9 || A.z > FLOORZ + 20.5 || A.z < FLOORZ - 2) { A.s = "gone"; A.t = 0; A.shown = 0; fire_(A.x, A.y, A.z + .5, 10, { s: 1.5, up: 1, hot: 0, r: 2.2, l: .5, g: 0 }); EF.av = "ting"; EF.avp = [A.x, A.y, A.z]; A.wait = rnd(1.6, 3.2); } }
  else if (A.s === "gone") { A.hot = 0; if (A.t > A.wait && !(drag && AV.on)) back(pickWay()); }
  else if (A.s === "open") { var h = A.hole; if (h.low) { if (A.t < .9) { if (Math.random() < dt * 9) { fire_(h.x + rnd(-.4, .4), h.y + rnd(-.4, .4), FLOORZ + .05, 3, { s: 1, up: 3 }); EF.av = "knock"; EF.avp = [h.x, h.y, FLOORZ]; } h.o = .10 * Math.floor(A.t / .3); } else { if (!h.b) { h.b = 1; put_(h.x, h.y, .5, 12, { v: 1.6, up: 2, a: .6 }); fire_(h.x, h.y, FLOORZ + .1, 30, { s: 3, up: 7 }); EF.av = "crash"; EF.avp = [h.x, h.y, FLOORZ]; } h.o = Math.min(1, h.o + dt * 7); } } else { if (!h.b) { h.b = 1; EF.av = "crumble"; EF.avp = [h.x, h.y, FLOORZ]; } h.o = AR.ss(A.t / 1.1); if (Math.random() < dt * 10) put_(h.x, h.y, .6, 1, { v: .3, up: .4, a: .3 }); } if (A.t > (h.low ? 1.7 : 1.3)) { A.s = "climb"; A.t = 0; A.shown = 1; A.noref = 1; } J = AR.climb(0); }
  else if (A.s === "climb") { J = AR.climb(A.t); A.noref = A.t < 3.4; if (A.t > 4.4) { if (A.hole) A.hole.shut = 1; A.noref = 0; A.t = 0; A.then(); } }
  else if (A.s === "crawl") { s = Math.min(1, A.t * A.sv / A.w.L); var k = .00 + s, p = A.w.f(k), p2 = A.w.f(Math.min(1, k + .03)), p3 = A.w.f(Math.max(0, k - .03)); A.x = p[0]; A.y = p[1]; var hd = Math.atan2(p2[0] - p3[0], -(p2[1] - p3[1])); if (A.t < dt * 1.5 && A.k !== "edge" && !/hole|low/.test(A.k)) A.h = hd; turnTo(hd, Math.min(1, dt * 5)); var ph = A.t * A.sv / .44; J = AR.crawl(ph); if (Math.floor(ph * 2) !== A.stp) { A.stp = Math.floor(ph * 2); EF.av = "pat"; EF.avp = [A.x, A.y, FLOORZ]; } if (s >= 1) { A.s = "up"; A.t = 0; A.cr = ph; } }
  else if (A.s === "up") { turnTo(H[3], Math.min(1, dt * 2.6)); var c0 = AR.crawl(A.cr); J = A.t < .3 ? AR.blend(c0, AR.getup(0), AR.ss(A.t / .3)) : AR.getup((A.t - .3) * .82); if (A.t > .3 + 2.3 / .82) { A.s = "dust"; A.t = 0; } }
  else if (A.s === "dust") { turnTo(H[3], Math.min(1, dt * 4)); J = AR.dust(A.t); if (A.t > .3 && A.t < 3.2 && Math.random() < dt * 9) { put_(A.x, A.y, .22, 1, { v: .5, up: .2, a: .34, r: .7, l: .7, z: FLOORZ + rnd(.5, 1.1) }); } var bt = Math.floor(A.t * 2.6 * 1); if (A.t > .3 && A.t < 3.2 && bt !== A.stp) { A.stp = bt; EF.av = "brush"; EF.avp = [A.x, A.y, FLOORZ + 1]; } if (A.t > 4.5) { A.s = "home"; A.wv = .2; A.wt = 0; } }
  else if (A.s === "jet") { s = Math.min(1, A.t / 6.2); var e = 1 - Math.pow(1 - s, 2.2), sp_ = Math.sin(A.t * 3.1) * (1 - s); A.cut = Math.sin(A.t * 7.3) + Math.sin(A.t * 11.9) > 1.15 && s < .93; A.sag = (A.sag || 0) + ((A.cut ? 1 : 0) - (A.sag || 0)) * Math.min(1, dt * 5); A.x = H[0] + 3.2 * (1 - e) + sp_ * .9; A.y = H[1] + 9 * (1 - e) + Math.cos(A.t * 2.3) * .5 * (1 - s); A.z = FLOORZ + 16 * (1 - e) - A.sag * .5 * (1 - s) + .02; A.h = H[3] + 1.2 * sp_; J = AR.jet(A.t); [-1, 1].forEach(function (x) { var q = A.J && w3_(AR.add(A.J.c, AR.qr(A.J.T, [x * .135, .300, -.16]))); if (!q) return; if (!A.cut) { for (var i = 0; i < 2; i++) A.fire.push({ p: q.slice(), v: [rnd(-.5, .5), rnd(-.5, .5), -rnd(4, 7)], t: 0, l: rnd(.08, .22), r: rnd(.07, .15), hot: Math.random() < .3 ? 0 : 1, g: 0, b: .8 }); } if (Math.random() < dt * (A.cut ? 30 : 12)) A.puff.push({ p: q.slice(), v: [rnd(-.3, .3), rnd(-.3, .3), -1.5], r: .22, a: .5, t: 0, l: 1.3, s: Math.random() * 20, hot: A.cut ? 0 : .6 }); }); EF.jet = A.cut ? .15 : 1; EF.avj = [A.x, A.y, A.z]; if (s >= 1) { A.pz = J; A.s = "land"; A.t = 0; EF.jet = 0; EF.av = "thud"; EF.avp = [A.x, A.y, FLOORZ]; put_(A.x, A.y, .4, 9, { v: 1.8, up: .4, a: .5 }); } }
  else if (A.s === "land") { A.z = FLOORZ; turnTo(H[3], Math.min(1, dt * 4)); J = AR.land(A.t, A.pz); if (A.t > 1.15) { A.s = "dust"; A.t = 0; } }
  else if (A.s === "surf") { s = Math.min(1, A.t / 4.6); var g = s * s * (1.6 - .6 * s), P = SURFP, a = P(g), b = P(Math.min(1, g + .02)); A.x = a[0]; A.y = a[1]; A.z = a[2] - .06; A.h = s < 1 ? Math.atan2(b[0] - a[0], -(b[1] - a[1])) : A.h; J = AR.surf(A.t); A.ring = g; for (i = 0; i < 5; i++) A.fire.push({ p: [a[0] + rnd(-.25, .25), a[1] + rnd(-.3, .3), a[2] + rnd(-.05, .06)], v: [rnd(-1.2, 1.2), rnd(0, 3), rnd(-.3, 2)], t: 0, l: rnd(.12, .5), r: rnd(.05, .16), hot: 0, g: 3, b: 1 }); A.tr = A.tr || []; EF.zip = 1; EF.avj = a; if (s >= 1) { A.pz = J; A.s = "land"; A.t = 0; EF.zip = 0; EF.av = "thud"; EF.avp = [A.x, A.y, FLOORZ]; fire_(A.x, A.y, FLOORZ + .2, 26, { s: 4, up: 3, hot: 0 }); var pp = halfNow(), ww = where(pp, { x: A.x, y: A.y, z: FLOORZ }); if (ww.u > 0 && ww.u < 1 && ww.v > 0 && ww.v < 1) shoot(pp, ww, 10, { l: 12, v: 36, w: 1, e: 1 }); } }
  else if (A.s === "pole") { var dn = AR.ss(A.t / .9); A.wire = [H[0] + .0, H[1] - .0, FLOORZ + 20 * (1 - dn) + .02]; s = Math.max(0, A.t - 1.1); var d = 15 - 7.2 * s - .5 * s * s + .8 * Math.max(0, s - 1.1); d = Math.max(0, d); A.z = FLOORZ + d; A.x = H[0] - Math.sin(H[3] + s * .9) * .155 * -1; A.y = H[1] + Math.cos(H[3] + s * .9) * -.155 * -1; A.h = H[3] + s * .9; J = AR.pole(A.t); A.shown = A.t > 1.0; if (s > 0 && d > 0) { EF.zip = .6; EF.avj = [A.x, A.y, A.z]; if (Math.random() < dt * 30) fire_(H[0], H[1], A.z + 1.5, 1, { s: 1.5, up: 1, l: .6 }); } if (d <= 0) { A.pz = J; A.s = "land"; A.t = 0; EF.zip = 0; A.lift = 1; EF.av = "thud"; EF.avp = [A.x, A.y, FLOORZ]; put_(A.x, A.y, .3, 7, { v: 1.4, up: .4, a: .45 }); } }
  if (A.lift) { A.lift += dt; var u = AR.ss((A.lift - 1.3) / 1.4); A.wire = [H[0], H[1], FLOORZ + 22 * u + .02]; if (u >= 1) { A.wire = 0; A.lift = 0; } if (A.s === "land" || A.s === "dust") { A.x += (H[0] - Math.sin(-H[3]) * 0 - A.x) * 0; } }
  if (A.s === "dust" || A.s === "land") { var kk = Math.min(1, dt * 3); if (!A.lift) { A.x += (H[0] - A.x) * kk; A.y += (H[1] - A.y) * kk; } }
  if (!J) return; A.J = AR.body(J); var c = Math.cos(A.h), n = Math.sin(A.h); A.W = [c, n, 0, 0, -n, c, 0, 0, 0, 0, 1, 0, A.x, A.y, A.z, 1]; if (A.s === "fly") { var m = qmat(A.q, [0, 0, 0]), ce = [0, 0, 1]; var r = AR.qr(A.q, ce); m[12] = -r[0]; m[13] = -r[1]; m[14] = 1 - r[2]; A.W = mmul(A.W, m); } if (manHere(cur) || manHere(nxt)) A.L = dress(A.J);
}
function look_(J, dt) {                                      // he keeps an eye on your pointer
  var ty = 0, tp = 0; if (MG.on && cur && !nxt && AV.W) { var n = w3_([0, 0, 1.6]); if (proj(164, n[0], n[1], n[2])) { ty = Math.max(-1, Math.min(1, (MG.tx - SX[164]) * 1.4)) * 42; tp = Math.max(-1, Math.min(1, (MG.ty - SY[164]) * 1.4)) * 20; } } AV.hy += (ty - AV.hy) * Math.min(1, dt * 3); AV.hp += (tp - AV.hp) * Math.min(1, dt * 3); J.H = AR.qm(J.H, AR.qe([-AV.hp * -1, 0, AV.hy]));
}
// ---------- the ending: the last stop asks a question, and then the same hand that broke things puts them right
var HL = { on: 0, w: 140, h: 80, a: null, tex: null, zero: null, t: 0, ask: 0, done: 0, dirty: 0 }, ASK = null;
function healTex(G) {                                       // how healed every patch of the picture is
  if (!HL.tex) { HL.a = new Uint8Array(HL.w * HL.h); HL.f = new Float32Array(HL.w * HL.h); HL.tex = gl.createTexture(); HL.dirty = 1; gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, HL.tex); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); }); }
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, HL.tex); if (HL.dirty) { HL.dirty = 0; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, HL.w, HL.h, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, HL.a); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); } gl.uniform1i(G.u.hm, 2); gl.activeTexture(gl.TEXTURE0);
}
function unheal() { if (HL.a) { for (var i = 0; i < HL.a.length; i++) { HL.a[i] = 0; HL.f[i] = 0; } HL.dirty = 1; } HL.on = HL.done = 0; }
function told(k, tap) {                                     // Magellan reads the ending: after the guided tour, or whenever the sound is on
  if (muted && !snd || !(snd || over || HL.v) || talk) return; if (!V) { if (!tap) return; makeVoice(); } HL.v = 1; V.at = -1; V.src = "voice/" + k + ".mp3"; var p = V.play(); HL.say = 1; if (p && p.catch) p.catch(function () { HL.say = 0; });
}
function quiet() { if (HL.say) { HL.say = 0; if (V && !talk) V.pause(); } }
function askNow(v) { if (!ASK) { ASK = document.createElement("button"); ASK.type = "button"; ASK.id = "ask"; ASK.textContent = "How would you fix this?"; ASK.onclick = function () { healOn(); }; cv.parentNode.appendChild(ASK); } var c = v ? "on" : ""; if (ASK.className !== c) { ASK.className = c; if (v) told("e1"); } }
function healOn() { if (HL.on || !cur || !isOff) return; HL.on = 1; HL.done = 0; HL.t = 0; askNow(0); if (!talk) say("What's the next bright idea?", "Move over the damage and put it right."); told("e2", 1); }
function healing(dt) {
  var S = st_ && st_.storm, lastOne = cur && idx === STOPS.length - 1 && !nxt && NEWFX; if (!lastOne || !isOff) { if (HL.on || HL.ask) { if (!HL.done) unheal(); HL.on = 0; HL.ask = 0; askNow(0); if (S) S.well = null; if (!HL.done) quiet(); } if (!lastOne) quiet(); if (HL.done && (!lastOne || off01 < .02)) unheal(); return; }
  if (!HL.on) { HL.ask += dt; if ((HL.ask > 9 || over && HL.ask > 2) && !talk) askNow(1); return; }
  HL.t += dt; var s = MG.on ? spotAt(cur, MG.tx, MG.ty) : null, W = HL.w, H = HL.h, i, j, n = 0, R = 7.5, V = cur.lat[1] - cur.lat[0]; EF.heal = 0;
  for (i = 0; i < HL.f.length; i++) { var g0 = HL.f[i]; if (g0 > .10 && g0 < 1) { HL.f[i] = g0 = Math.min(1, g0 + dt * 1.5); HL.a[i] = Math.round(255 * g0); HL.dirty = 1; } }   // once started, it finishes by itself
  if (s) { var cx = s.u * W, cy = s.v * H, kx = 2 * HALF / W, ky = V / H, new_ = 0; for (j = Math.max(0, Math.floor(cy - R / ky)); j < Math.min(H, cy + R / ky); j++) for (i = Math.max(0, Math.floor(cx - R / kx)); i < Math.min(W, cx + R / kx); i++) { var r = Math.sqrt(Math.pow((i + .5 - cx) * kx, 2) + Math.pow((j + .5 - cy) * ky, 2)) / R; if (r >= 1) continue; var o = j * W + i, f = HL.f[o], g = Math.min(1, f + dt * 8 * Math.pow(1 - r * r, 1.5)); if (g > f) { new_ += g - f; HL.f[o] = g; HL.a[o] = Math.round(255 * g); HL.dirty = 1; } } if (new_ > 1.2) EF.heal = Math.min(1, new_ / 8); if (EF.heal && Math.random() < dt * 14) motes(); }
  if (S) { S.well = S.well || []; var L_ = 0; S.sites.forEach(function (q, k) { if (!S.well[k]) { var x = q[0] - cur.cam[0], y = S.y - cur.cam[1], z = q[1] - cur.cam[2], u = (Math.atan2(x, y) / RAD + cur.yaw + HALF) / (2 * HALF), v = (cur.lat[1] - Math.atan2(z, Math.sqrt(x * x + y * y)) / RAD) / V; if (u < .02 || u > .98) S.well[k] = 1; else if (HL.f && HL.f[Math.min(H - 1, Math.floor(v * H)) * W + Math.min(W - 1, Math.floor(u * W))] > .55) { S.well[k] = 1; EF.cure = 1; RW[RK++ % 3] = { x: MG.tx, y: MG.ty, r: .02, a: .9, dx: 0, dy: 0, v: .8 }; } } var see = onScreen(198, q[0], S.y, q[1]) && Math.abs(SX[198]) < .97 && Math.abs(SY[198]) < 1; if (S.well[k] || !see) n++; else L_++; }); if (L_ === S.sites.length) n = 0; if (n >= S.sites.length && !HL.done && (HL.t > 5 || !HL.say)) { HL.done = 1; EF.cure = 2; RW[RK++ % 3] = { x: 0, y: -.3, r: .02, a: 1.7, dx: 0, dy: 0, v: 1.2 }; S.well = null; HL.on = 0; flip(false); if (!talk) say("Fixed", "The columns balance again and the lines sit evenly. Every better chip starts with somebody asking that question."); told("e3"); } }
}
function motes() { var i, a = Math.random() * 6.28, r = .05 + .10 * Math.random(), as = cv.width / cv.height, x = MG.tx + Math.cos(a) * r / as, y = MG.ty + Math.sin(a) * r, p = []; for (i = 0; i < 5; i++) p.push([x + (MG.tx - x) * i / 4 + (i % 4 ? (Math.random() - .5) * .015 : 0), y + (MG.ty - y) * i / 4 + (i % 4 ? (Math.random() - .5) * .02 : 0)]); SPK.push({ p: p, t: 0, l: .5, gold: 1 }); }

// ---------- camera
var cur = null, nxt = null, fly = 0, from = null, isOff = false, off01 = 0, eye = [0, 0, 0], look = { a: 0, p: 0 }, want = { a: 0, p: 0 }, zoom = 1, M = new Float32Array(16), fv, fh, idx = 0, last = 0, named = true, split = .5;
var q = 1, fN = 0, fT = 0;                                    // slower machines get fewer pixels, so the motion stays smooth
function pace(ms) { if (HD || OPEN || MEND || nxt || document.hidden || ms > 400) { fN = fT = 0; return; } fT += ms; if (++fN < 45) return; if (fT / fN > 36 && q > .62) q = Math.max(.6, q * .82); fN = fT = 0; }
var ZMIN = 1, WIDE = 106;
function fit() {
  var w = cv.clientWidth, h = cv.clientHeight, r = HD ? Math.min(Math.max(1.6, (window.devicePixelRatio || 1) * 1.25), 3, Math.sqrt(8.3e6 / Math.max(1, w * h))) : Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / Math.max(1, w * h))) * q; if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
  var as = w / h; fv = as > 1 ? 52 : Math.min(66, 2 * Math.atan(Math.tan(27 * RAD) / as) / RAD); ZMIN = fv / Math.max(fv, Math.min((nxt || cur).lat[1] - (nxt || cur).lat[0] - .8, 2 * Math.atan(Math.tan(WIDE / 2 * RAD) / as) / RAD)); if (zoom < ZMIN) zoom = ZMIN; fv /= zoom; fh = 2 * Math.atan(Math.tan(fv / 2 * RAD) * as) / RAD;
  if (fh > 112) { fh = 112; fv = 2 * Math.atan(Math.tan(56 * RAD) / as) / RAD; }
}
function clampLook(o, st) {
  var lo = st.lat[0] + fv / 2 + .3, hi = st.lat[1] - fv / 2 - .3; o.p = lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, o.p));
  var p = Math.abs(o.p) * RAD, e = Math.atan(Math.tan(fh / 2 * RAD) / Math.max(.2, Math.cos(p) - Math.tan(fv / 2 * RAD) * Math.sin(p))) / RAD, m = Math.max(0, HALF - .3 - e); o.a = Math.max(-m, Math.min(m, o.a));
}
var AX = null;
function matrix(a, p) {                                      // a: degrees right of straight in, p: degrees up
  var sa = Math.sin(a * RAD), ca = Math.cos(a * RAD), sp = Math.sin(p * RAD), cp = Math.cos(p * RAD), R = [ca, -sa, 0], Fw = [sa * cp, ca * cp, sp], U = [-sa * sp, -ca * sp, cp], fy = 1 / Math.tan(fv / 2 * RAD), fx = fy * cv.height / cv.width, n = .25, f = 1400, i;
  AX = R.concat(U, Fw, [1 / fx, 1 / fy]); for (i = 0; i < 3; i++) { M[i * 4] = R[i] * fx; M[i * 4 + 1] = U[i] * fy; M[i * 4 + 2] = Fw[i] * (f + n) / (f - n); M[i * 4 + 3] = Fw[i]; }
  var d = function (v) { return v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]; }; M[12] = -d(R) * fx; M[13] = -d(U) * fy; M[14] = -d(Fw) * (f + n) / (f - n) - 2 * f * n / (f - n); M[15] = -d(Fw);
}
function heading(st, l) { return l.a - st.yaw; }
var st_ = null;
function drawScene(st, al, dt) {
  if (!st || !st.ton) return; st_ = stormOf(st); var S = st_ && storm(st_, dt || 0), D_ = NEWFX && !S && st.world === 'trench' && off01 > .02, SCENE = S ? LIT : D_ ? DIM : SCENE0; gl.useProgram(SCENE); magnet(SCENE); if (D_) { gl.uniform1f(DIM.u.tm, calm ? 3 : last % 3600); gl.uniform1f(DIM.u.px, 1.2 / 4096); } if (S) { gl.uniform4fv(LIT.u['L[0]'], LV); gl.uniform4fv(LIT.u['W[0]'], WV); gl.uniform4fv(LIT.u['H[0]'], HV); gl.uniform4fv(LIT.u['J[0]'], JV); gl.uniform4fv(LIT.u.G, S.g); healTex(LIT); FOLD = S.g[0] ? null : S.g[1]; gl.uniform3fv(LIT.u.eyeo, st.cam); gl.uniform1f(LIT.u.sc, S.sc); gl.uniform1f(LIT.u.py, S.y); gl.uniform1f(LIT.u.tm, last % 600); var im = st.bigoff ? 1.3 / 4096 : 1.3 / 2048; gl.uniform2f(LIT.u.px, im, im * 2 * HALF / (st.lat[1] - st.lat[0])); } gl.uniformMatrix4fv(SCENE.u.m, false, M); gl.uniform3fv(SCENE.u.home, st.cam); gl.uniform1f(SCENE.u.k, off01 * (st.pulse ? 1 - .10 * off01 * (1 + Math.sin(last * 5) * Math.sin(last * 3.1)) * (calm ? 0 : 1) : 1)); gl.uniform1f(SCENE.u.al, al);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, st.ton); gl.uniform1i(SCENE.u.a, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, st.toff); gl.uniform1i(SCENE.u.b, 1); gl.activeTexture(gl.TEXTURE0);
  gl.enableVertexAttribArray(SCENE.a.p); gl.enableVertexAttribArray(SCENE.a.t);
  st.mesh.forEach(function (q) { gl.bindBuffer(gl.ARRAY_BUFFER, q[0]); gl.vertexAttribPointer(SCENE.a.p, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(SCENE.a.t, 2, gl.FLOAT, false, 20, 12); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, q[1]); gl.drawElements(gl.TRIANGLES, q[2], gl.UNSIGNED_SHORT, 0); });
  gl.disableVertexAttribArray(SCENE.a.p); gl.disableVertexAttribArray(SCENE.a.t);
}
function frame(ms) {
  requestAnimationFrame(frame); var t = ms / 1000, gone = last ? t - last : 0, dt = Math.min(.05, gone); if (last) pace((t - last) * 1000); last = t; if (!cur || !cur.ready) return; if (nxt) zoom += (1 - zoom) * Math.min(1, dt * 4); fit();
  off01 += ((isOff ? 1 : 0) - off01 > 0 ? 1 : -1) * Math.min(Math.abs((isOff ? 1 : 0) - off01), dt / (calm ? .3 : 1.1));
  var h, p, e = 0, i;
  var jump = nxt && nxt.world !== cur.world;
  if (nxt) {
    fly = Math.min(1, fly + Math.min(.2, gone) / (calm ? .5 : jump ? 1.1 : 2.1)); e = fly * fly * fly * (fly * (fly * 6 - 15) + 10); var a = from.eye, b = nxt.cam, c = nxt.via || [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) * .6 + Math.max(a[1], b[1]) * .4 - 1.5, (a[2] + b[2]) / 2], cut = calm || jump;
    for (i = 0; i < 3; i++) eye[i] = cut ? (e < .5 ? a[i] : b[i]) : (1 - e) * (1 - e) * a[i] + 2 * e * (1 - e) * c[i] + e * e * b[i];
    if (cut) { h = e < .5 ? from.h : heading(nxt, want); p = e < .5 ? from.p : want.p; } else { h = from.h + (heading(nxt, want) - from.h) * e; p = from.p + (want.p - from.p) * e; }
  } else {
    if (Math.abs(vel.a) + Math.abs(vel.p) > .02 && !drag) { want.a += vel.a; want.p += vel.p; vel.a *= .93; vel.p *= .93; }
    clampLook(want, cur); var s = Math.min(1, dt * 14); look.a += (want.a - look.a) * s; look.p += (want.p - look.p) * s; clampLook(look, cur); for (i = 0; i < 3; i++) eye[i] = cur.cam[i]; h = heading(cur, look); p = look.p;
  }
  stepMagnet(dt); voice(Math.min(1, gone)); matrix(h, p); gl.viewport(0, 0, cv.width, cv.height); gl.depthMask(true); gl.clearColor(.004, .012, .018, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
  if (jump) { var on2 = e >= .5, v = Math.abs(e - .5) * 2; layer(on2 ? nxt : cur, v, dt, t, v); }
  else {
    var x = nxt ? Math.max(0, Math.min(1, (e - .30) / .45)) : 0;
    if (x > 0 && x < 1) { gl.disable(gl.BLEND); drawScene(cur, 1); violet(cur, 1 - x); visitor(cur, 1 - x); gl.clear(gl.DEPTH_BUFFER_BIT); layer(nxt, x, dt, t, 1); } else layer(x ? nxt : cur, 1, dt, t, 1);
  }
  if (nxt && fly >= 1) { var old = cur; cur = nxt; nxt = null; look.a = want.a; look.p = want.p; if (old !== cur) drop(old); sharp(cur); tags(); if (cur.demo) showDemo(); soon(); var g = STOPS[idx + 1]; if (g) get("img/" + (g.kon || g.key + "-on") + "-small.jpg", 5e5, function () {}); }
  orbit(t); feel(dt); healing(dt); stepMan(dt); breaker(dt); listen(dt); swipe(dt); stepDemo(dt); place();
}
function layer(st, al, dt, t, fade) {                        // one stop, or two designs either side of the divider
  var P = parts(st), W = cv.width, X = Math.round(W * split);
  P.forEach(function (p, i) {
    if (st.b) { gl.enable(gl.SCISSOR_TEST); if (i) gl.scissor(X, 0, W - X, cv.height); else gl.scissor(0, 0, X, cv.height); }
    if (al < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND);
    drawScene(p, al, dt); PIC = p; drawHurt(p, al); violet(p, fade * al); drawBeads(p, dt, t, fade); drawBits(p, fade); visitor(p, fade); drawRuns(p, fade);
  });
  gl.disable(gl.SCISSOR_TEST);
}


// ---------- the divider shows what it does: a hand takes it, slides it across and back, and the design that fills the view is named in big letters
var demo = null, DM = null;
function showDemo() {
  if (calm || demo) return; if (!DM) {
    DM = { box: document.createElement("div") }; DM.box.id = "demo"; DM.box.setAttribute("aria-hidden", "true");
    DM.box.innerHTML = '<p></p><svg viewBox="0 0 64 74"><g class="op" fill="#f6fafb" stroke="#0a1c24" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><path d="M19 42 V16 a4.6 4.6 0 0 1 9.2 0 V10 a4.6 4.6 0 0 1 9.2 0 V12.5 a4.6 4.6 0 0 1 9.2 0 V20 a4.4 4.4 0 0 1 8.8 0 V46 C55.4 60 48 69 36.5 69 C27 69 22.500 64.500 18.500 57 L8.800 42.500 C5.600 37.200 11.600 32.600 15.800 37 L19 41"/><path d="M28.2 16 V33 M37.400 12 V32 M46.600 14 V33" fill="none"/></g><g class="sh" fill="#f6fafb" stroke="#0a1c24" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><path d="M16.500 46 C12.500 42 12.500 35.500 17.500 34 V31.500 a5 5 0 0 1 9.600 -2 a5.200 5.200 0 0 1 9.800 -.8 a5.200 5.200 0 0 1 9.600 1.400 a4.800 4.800 0 0 1 8.900 2.600 V48 C55.400 61 48 69 36.500 69 C28 69 23.500 65.500 20.500 59 Z"/><path d="M27.100 31 V39 M36.900 30 V39 M46.500 31.500 V39.500 M17.500 34 V45" fill="none"/></g></svg>';
    cv.parentNode.appendChild(DM.box); DM.word = DM.box.firstChild; DM.hand = DM.box.lastChild;
  }
  DM.word.style.fontSize = Math.round(Math.min(132, cv.clientWidth * .108)) + "px"; demo = { t: -.5 }; cv.parentNode.className = "demo";
}
function endDemo() { if (!demo) return; demo = null; DM.word.style.opacity = DM.hand.style.opacity = 0; cv.parentNode.className = ""; }
function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (x * 6 - 15) + 10); }
function ramp(t, a, b) { return Math.max(0, Math.min(1, (t - a) / (b - a))); }
function stepDemo(dt) {
  if (!demo) return; if (!cur || !cur.b || nxt) { endDemo(); return; } var t = demo.t += dt, L = .07, R = .93; if (t < 0) return;
  split = .5 + (R - .5) * ease(ramp(t, 1.1, 2.7)) + (L - R) * ease(ramp(t, 4.7, 7.1)) + (.5 - L) * ease(ramp(t, 9.1, 10.4)); $("split").style.left = split * 100 + "%";
  var a = ramp(t, 2.1, 2.7) * (1 - ramp(t, 4.6, 5)), b = ramp(t, 6.4, 7) * (1 - ramp(t, 9, 9.4)), w = a > 0 ? "Planar" : "Superjunction", o = Math.max(a, b), come = ease(ramp(t, 0, .8)), go_ = ease(ramp(t, 10.6, 11.5)), off = 1 - come + go_, grab = t > .85 && t < 10.5;
  if (DM.word.textContent !== w) DM.word.textContent = w; DM.word.style.opacity = o; DM.word.style.transform = "translate(-50%,-50%) scale(" + (.94 + .06 * ease(o)).toFixed(3) + ")";
  DM.hand.setAttribute("class", grab ? "grab" : ""); DM.hand.style.opacity = Math.min(1, come * 1.4) * (1 - go_); DM.hand.style.left = split * 100 + "%"; DM.hand.style.transform = "translate(" + (-56 + off * 70).toFixed(1) + "%," + (-42 + off * 90).toFixed(1) + "%)";
  if (t > 11.5) endDemo();
}

// ---------- names in the picture
var tagEls = [];
function tags() {
  var box = $("tags"); box.innerHTML = ""; tagEls = []; if (!cur) return;
  cur.labels.forEach(function (l) { var b = document.createElement("button"); b.type = "button"; b.textContent = l[0]; b.onclick = function () { full(false); say(l[0], l[2]); }; var ln = document.createElement("i"); box.appendChild(ln); box.appendChild(b); tagEls.push([b, l[1], l[3], ln]); });
  $('split').style.display = cur.b ? 'block' : 'none'; $('split').style.left = split * 100 + '%';
}
function place() {
  var w = cv.clientWidth, h = cv.clientHeight, used = [], two = cur.b && !nxt ? h - 75 : 1e4, tw = w * split; if (two < 1e4) used.push([tw - 50, two, 46], [tw + 74, two, 72]);
  if (!nxt && (cur.key === 't1' || cur.key === 't3')) { var A_ = [], B_; [[-28.05], [-29.95]].forEach(function (z) { var c = M[3] * -2.6 + M[7] * 9 + M[11] * z[0] + M[15]; if (c > 0) A_.push([((M[0] * -2.6 + M[4] * 9 + M[8] * z[0] + M[12]) / c * .5 + .5) * w, (.5 - (M[1] * -2.6 + M[5] * 9 + M[9] * z[0] + M[13]) / c * .5) * h]); }); if (A_.length > 1) for (B_ = A_[0][1]; B_ <= A_[1][1] + 1; B_ += 34) used.push([A_[0][0], B_, (A_[1][1] - A_[0][1]) * .27]); }   // no name may cover the astronaut
  tagEls.forEach(function (q) {
    var v = q[1]; if (q[2] === 's' && AV.ready) v = [AV.x + .58, AV.y, AV.z - .13]; var c = M[3] * v[0] + M[7] * v[1] + M[11] * v[2] + M[15], x = (M[0] * v[0] + M[4] * v[1] + M[8] * v[2] + M[12]) / c, y = (M[1] * v[0] + M[5] * v[1] + M[9] * v[2] + M[13]) / c, on = named && !nxt && !(q[2] === 's' && AV.ready && AV.s !== 'home' && AV.s !== 'dust') && !(cur.sw && isOff) && c > 0 && Math.abs(x) < .97 && Math.abs(y) < .94;
    var X = (x * .5 + .5) * w, Y = (.5 - y * .5) * h, half = q[0].offsetWidth / 2 || 40, T, k, hit = function (u) { return Math.abs(u[0] - X) < u[2] + half + 4 && Math.abs(u[1] - T) < 36; };
    if (q[2] === 's') { var sd = 1, px_ = X, L_ = Math.max(18, w * .02); X += L_ + half; if (X > w - half - 4) on = false; T = Math.min(Y, h - 24); if (on && used.some(hit)) on = false; if (on) used.push([X, T, half]); q[0].style.visibility = q[3].style.visibility = on ? 'visible' : 'hidden'; q[0].style.transform = 'translate(' + X.toFixed(1) + 'px,' + T.toFixed(1) + 'px) translate(-50%,-50%)'; q[3].className = 'side'; q[3].style.transform = 'translate(' + px_.toFixed(1) + 'px,' + T.toFixed(1) + 'px)'; q[3].style.width = L_ + 'px'; return; }   // the astronaut: the name stands beside, never over the face or the wave
    if (X < half + 4 || X > w - half - 4) on = false; if (q[2] === 'l' && X + half > w * split - 6 || q[2] === 'r' && X - half < w * split + 6) on = false;
    T = Math.max(Y + 38, h * .3); if (Math.abs(T - two) < 38 && X + half > tw - 104 && X - half < tw + 154) T = Math.min(two - 37, Y - 26); for (k = 0; on && k < 3 && used.some(hit); k++) T += 38;      // names hang below the part they name, never over the top of the picture
    if (used.some(hit) || T > h - 20 || T > h - 70 && X + half > w - 146) on = false; if (on) used.push([X, T, half]);
    q[0].style.visibility = q[3].style.visibility = on ? "visible" : "hidden"; q[0].style.transform = "translate(" + X.toFixed(1) + "px," + T.toFixed(1) + "px) translate(-50%,-50%)";
    q[3].style.transform = "translate(" + X.toFixed(1) + "px," + Y.toFixed(1) + "px)"; q[3].style.height = Math.max(0, T - Y - 15).toFixed(1) + "px";
  });
}

// the pointer draws the electrons; it follows a little late and lets go slowly
var MG = { x: 0, y: 0, z: 0, tx: 0, ty: 0, on: 0, at: 0 };
function magnet() {}
function stepMagnet(dt) { var k = Math.min(1, dt * (EF.mat === 2 ? 3.2 : 7)), g = MG.on && last - MG.at < 5 ? 1 : 0; MG.x += (MG.tx - MG.x) * k; MG.y += (MG.ty - MG.y) * k; MG.z += (g - MG.z) * Math.min(1, dt * (g ? 4 : 1.8)); if (MG.z < .002) MG.z = 0; }
function pull(e) { if (calm && !drag) return; var r = cv.getBoundingClientRect(), q = pt(e), x = (q[0] - r.left) / (r.width || 1) * 2 - 1, y = 1 - (q[1] - r.top) / (r.height || 1) * 2; if (Math.abs(x) > 1 || Math.abs(y) > 1) { MG.on = 0; return; } MG.tx = x; MG.ty = y; if (MG.z < .03) { MG.x = x; MG.y = y; } MG.on = 1; MG.at = last; }
function letgo() { MG.on = 0; }
window.addEventListener("mousemove", pull); cv.addEventListener("touchstart", function (e) { if (e.touches.length === 1) pull(e); }, false); cv.addEventListener("touchmove", function (e) { if (e.touches.length === 1) pull(e); }, false); cv.addEventListener("touchend", letgo); cv.addEventListener("touchcancel", letgo); document.addEventListener("mouseleave", letgo);

// ---------- controls
var drag = null, vel = { a: 0, p: 0 }, pinch = 0;
function pt(e) { var t = e.touches ? e.touches[0] : e; return [t.clientX, t.clientY]; }
function gap(e) { return Math.hypot ? Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY) : 100; }
function down(e) { if (e.touches && e.touches.length === 2) { pinch = gap(e) / zoom; drag = null; e.preventDefault(); return; } if (e.button) return; endDemo(); drag = pt(e); vel.a = vel.p = 0; cv.className = "grab"; if (e.touches) e.preventDefault(); }
function move(e) {
  if (e.touches && e.touches.length === 2 && pinch) { zoom = Math.max(ZMIN, Math.min(2.2, gap(e) / pinch)); e.preventDefault(); return; }
  if (HL.on && e.touches) { if (e.cancelable) e.preventDefault(); return; } if (!drag || nxt) return; var q = pt(e), k = fv / cv.clientHeight, da = -(q[0] - drag[0]) * k, dp = (q[1] - drag[1]) * k; want.a += da; want.p += dp; vel.a = da; vel.p = dp; drag = q; swing = -1; hint(); if (e.cancelable) e.preventDefault();
}
function up() { drag = null; pinch = 0; cv.className = ""; }
cv.addEventListener("mousedown", down); window.addEventListener("mousemove", move); window.addEventListener("mouseup", up);
cv.addEventListener("touchstart", down, false); cv.addEventListener("touchmove", move, false); cv.addEventListener("touchend", up); cv.addEventListener("touchcancel", up);
cv.addEventListener("wheel", function (e) { e.preventDefault(); zoom = Math.max(ZMIN, Math.min(2.2, zoom * Math.exp(-e.deltaY * .0015))); }, false);
function hint() { $("hint").style.opacity = 0; }
setTimeout(hint, 7000);
function go(i) {
  if (nxt || i === idx && cur || i < 0 || i >= STOPS.length) return; if (cur) shut(); endDemo(); var st = STOPS[i], was = STOPS[idx]; idx = i; if (!!st.sw !== !!was.sw || st.sw || talk) isOff = false; paint(); if (talk) cue(); else if (V) V.at = -1;
  load(st, function () {
    if (STOPS[idx] !== st) return; showWait();
    if (!cur) { cur = st; look.a = want.a = st.look[0]; look.p = want.p = st.look[1]; tags(); sharp(st); soon(); if (st.demo) showDemo(); return; }
    from = { eye: eye.slice(), h: heading(cur, look), p: look.p }; nxt = st; fly = 0; var z0 = zoom; zoom = 1; want.a = st.look[0]; want.p = st.look[1]; vel.a = vel.p = 0; fit(); clampLook(want, st); zoom = z0; sharp(st); $('split').style.display = 'none';
  });
}
function say(h, t) { $("name").textContent = h; $("text").textContent = t; }
var ghost = null;
function level(s) {                                          // room for the longer of a stop's two texts, so the picture keeps its size when you switch
  var t = $("text"); if (!ghost) { ghost = document.createElement("p"); ghost.style.cssText = "position:absolute;visibility:hidden;left:0;top:0;margin:0;pointer-events:none"; ghost.setAttribute("aria-hidden", "true"); document.body.appendChild(ghost); }
  var c = window.getComputedStyle(t), w = t.clientWidth; if (!w) return; ghost.style.width = w + "px"; ghost.style.font = c.fontStyle + " " + c.fontWeight + " " + c.fontSize + "/" + c.lineHeight + " " + c.fontFamily;
  ghost.textContent = s.on; var a = ghost.offsetHeight; ghost.textContent = s.off; t.style.minHeight = Math.max(a, ghost.offsetHeight) + "px"; ghost.textContent = "";
}
window.addEventListener("resize", function () { level(STOPS[idx]); });
function paint() {
  var s = STOPS[idx], c = CH[s.ch], sw = s.sw || ["Switched on", "Switched off"], nx = STOPS[idx + 1]; say(s.name, isOff ? s.off : s.on); $("prev").disabled = idx === 0; $("next").disabled = !nx; level(s);
  if ($("dots").ch !== s.ch) { $("dots").ch = s.ch; $("dots").innerHTML = ""; c.stops.forEach(function (q) { var b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", "Stop " + (q.n + 1) + ": " + q.name); b.onclick = function () { go(STOPS.indexOf(q)); }; $("dots").appendChild(b); }); }
  Array.prototype.forEach.call($("dots").children, function (b, i) { b.setAttribute("aria-current", i === s.n ? "step" : "false"); });
  Array.prototype.forEach.call($("tabs").querySelectorAll("button"), function (b, i) { b.setAttribute("aria-pressed", String(i === s.ch)); });
  $("on").textContent = sw[0]; $("off").textContent = sw[1]; $("on").setAttribute("aria-pressed", String(!isOff)); $("off").setAttribute("aria-pressed", String(isOff)); document.body.className = s.sw ? "wrong" : "";
}
function flip(v) { isOff = v; paint(); sharp(cur); }
function showWait() {
  var s = STOPS[idx], w = $("wait"); if (s.ready) { w.style.display = "none"; return; }
  var g = 0, a = 0, bad = 0; (s.want || []).forEach(function (q) { g += Math.min(q.got, q.all); a += q.all; bad = bad || q.bad; });
  w.style.display = "block"; w.textContent = bad ? "A picture didn't load. Check the connection and reload the page." : "Loading " + (a ? Math.round(100 * g / a) : 0) + "%";
}
CH.forEach(function (c, i) { var b = document.createElement("button"); b.type = "button"; b.textContent = c.name; b.onclick = function () { for (var k = 0; k < STOPS.length; k++) if (STOPS[k].ch === i) { if (STOPS[idx].ch !== i) go(k); break; } }; $("tabs").appendChild(b); });
if (CH.length < 2) $("tabs").style.display = "none";
(function () {                                               // the divider between two designs
  var h = $("split"), held = false, set = function (x) { var r = cv.getBoundingClientRect(); split = Math.max(.08, Math.min(.92, (x - r.left) / (r.width || 1))); h.style.left = split * 100 + "%"; h.setAttribute("aria-valuenow", Math.round(split * 100)); };
  var dn = function (e) { endDemo(); held = true; e.preventDefault(); e.stopPropagation(); }, mv = function (e) { if (held) { set(pt(e)[0]); if (e.cancelable) e.preventDefault(); } }, en = function () { held = false; };
  h.addEventListener("mousedown", dn); h.addEventListener("touchstart", dn, false); window.addEventListener("mousemove", mv); window.addEventListener("touchmove", mv, false); window.addEventListener("mouseup", en); window.addEventListener("touchend", en);
  h.addEventListener("keydown", function (e) { var d = e.key === "ArrowLeft" ? -.05 : e.key === "ArrowRight" ? .05 : 0; if (d) { endDemo(); split = Math.max(.08, Math.min(.92, split + d)); h.style.left = split * 100 + "%"; e.stopPropagation(); e.preventDefault(); } });
})();
$("prev").onclick = function () { go(idx - 1); }; $("next").onclick = function () { go(idx + 1); }; $("on").onclick = function () { flip(false); }; $("off").onclick = function () { flip(true); };
$("names").onclick = function () { named = !named; this.setAttribute("aria-pressed", String(named)); if (!named) paint(); };
function full(v) { $("stage").className = v ? "full" : ""; $("full").setAttribute("aria-pressed", String(v)); $("full").setAttribute("aria-label", v ? "Leave full screen" : "Full screen"); if (!v) level(STOPS[idx]); }
// ---------- the walkthrough fills the screen: the full screen button presses itself, the view grows, and the button glows once more to show the way back
var FS = { on: 0, t: 0, g: 0, real: 0 };
function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
function fsIn() { var d = document.documentElement, f = d.requestFullscreen || d.webkitRequestFullscreen, p; if (!f || fsEl()) return; try { p = f.call(d); if (p && p.catch) p.catch(function () {}); } catch (e) {} }      // where a browser says no, the picture still fills the window
function fsOut() { var f = document.exitFullscreen || document.webkitExitFullscreen, p; if (!f || !fsEl()) return; try { p = f.call(document); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
function isFull() { return $("stage").className === "full"; }
function fsGlow() { var b = $("full"); clearTimeout(FS.g); b.classList.remove("press"); b.classList.remove("glow"); void b.offsetWidth; b.classList.add("glow"); FS.g = setTimeout(function () { b.classList.remove("glow"); }, 3600); }
function fsShow() {                                           // once per walkthrough; a pause or leaving full screen doesn't bring it back
  if (FS.on) return; FS.on = 1; if (isFull()) { fsIn(); fsGlow(); return; } var b = $("full"); clearTimeout(FS.t); b.classList.remove("glow"); b.classList.add("press");
  FS.t = setTimeout(function () { FS.t = 0; b.classList.remove("press"); if (!talk || isFull()) return; full(true); fsIn(); fsGlow(); }, 950);      // browsers take this as part of the tap for about a second
}
$("full").onclick = function () { clearTimeout(FS.t); FS.t = 0; this.classList.remove("press"); this.classList.remove("glow"); if (isFull()) { full(false); fsOut(); } else { full(true); fsIn(); } };
["fullscreenchange", "webkitfullscreenchange"].forEach(function (n) { document.addEventListener(n, function () { if (fsEl()) FS.real = 1; else if (FS.real) { FS.real = 0; $("full").classList.remove("glow"); if (isFull()) full(false); } }); });
$("about").onclick = function () { hush(); $("sheet").hidden = false; $("close").focus(); }; $("close").onclick = function () { $("sheet").hidden = true; $("about").focus(); };
window.addEventListener("keydown", function (e) {
  if (e.key === "Escape") { if ($("sheet").hidden && isFull()) { full(false); fsOut(); return; } if ($("sheet").hidden) { try { if (parent !== window && parent.CHIPT) parent.CHIPT.back(); } catch (x) {} } $("sheet").hidden = true; return; } if (!$("sheet").hidden || e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return;
  if (e.key === "ArrowRight" || e.key === "PageDown") go(idx + 1); else if (e.key === "ArrowLeft" || e.key === "PageUp") go(idx - 1); else if (e.key === " ") flip(!isOff); else if (e.key === "a") want.a -= 8; else if (e.key === "d") want.a += 8; else if (e.key === "w") want.p += 6; else if (e.key === "s") want.p -= 6; else if (e.key === "-" || e.key === "_") zoom = Math.max(ZMIN, zoom / 1.15); else if (e.key === "=" || e.key === "+") zoom = Math.min(2.2, zoom * 1.15); else return; e.preventDefault();
});
cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); hush(); $("wait").style.display = "block"; $("wait").textContent = "The phone ran short of memory. Reload the page to go on."; });

// ---------- the tour that plays by itself: one voice file per stop, fetched only after Play is pressed
var V = null, talk = 0, rest = 0, swing = 0, over = false;      // talk: 0 quiet, 1 speaking, 2 on the way to a stop
function face() { document.body.setAttribute("data-play", talk ? "1" : "0"); $("play").lastChild.data = talk ? "Pause" : "Play tour"; $("words").setAttribute("aria-live", talk ? "off" : "polite"); }
function hush() { if (!talk) return; talk = 0; if (V) V.pause(); face(); }
function here() { return cur && cur === STOPS[idx] && cur.ready && !nxt; }
function cue() { V.pause(); if (V.at !== idx) { V.src = "voice/" + STOPS[idx].key + ".mp3"; V.at = idx; V.flipped = false; V.load(); } talk = 2; rest = .15; swing = 0; }
function ahead() {                                            // fetch the next stop's pictures while this one is being read
  var g = STOPS[idx + 1]; if (!talk || !g || g.pre || g.ready) return; g.pre = 1;
  parts(g).forEach(function (p) { ["img/" + (p.shape || p.key) + "-depth.png", "img/" + (p.kon || p.key + "-on") + "-small.jpg", "img/" + (p.koff || p.key + "-off") + "-small.jpg"].forEach(function (u) { get(u, 4e5, function () {}); }); });
}
function speak() { talk = 1; setTimeout(ahead, 2500); var p = V.play(); if (p && p.catch) p.catch(function (e) { if (talk === 1 && e.name !== "AbortError") { hush(); if (e.name !== "NotAllowedError") lost(); } }); }
function lost() { var h = $("hint"); h.textContent = "The voice didn't load. Check the connection."; h.style.opacity = 1; setTimeout(hint, 6000); }
function makeVoice() {
    V = new Audio(); V.at = -1; V.muted = muted && !snd; V.preload = "auto"; V.onerror = function () { if (talk) { hush(); V.at = -1; lost(); } };
    V.onended = function () { if (talk !== 1) return; if (idx + 1 < STOPS.length) { talk = 3; rest = .7; } else { over = true; FS.on = 0; V.at = -1; hush(); } };
    V.onpause = function () { if (talk === 1 && !V.ended) hush(); };
}
function play() {
  shut();
  if (talk) { hush(); return; } hint();
  quiet(); if (!V) makeVoice();
  if (over && idx === STOPS.length - 1) { over = false; if (!snd) { muted = false; sound(true); } talk = 2; go(0); V.play(); V.pause(); face(); fsShow(); return; }
  over = false; if (V.at !== idx || V.ended) { V.at = -1; if (isOff) flip(false); cue(); }
  if (!snd && (!FS.on || !muted)) { muted = false; sound(true); } speak(); if (!here()) { talk = 2; V.pause(); } fsShow();                // the tap itself has to start the sound on an iPhone
  face();
}
function voice(dt) {                                          // called every frame: start on arrival, switch with the words, move on at the end
  if (!talk) return;
  if (talk === 1) {
    if (!V.flipped && V.currentTime >= STOPS[idx].at) { V.flipped = true; if (!isOff) flip(true); }
    if (swing >= 0 && !drag && !calm && !nxt) { swing += dt; want.a = STOPS[idx].look[0] + 3.5 * Math.sin(swing * .22); }
  } else if (talk === 2) { if (here() && (rest -= dt) <= 0) speak(); }
  else if ((rest -= dt) <= 0) go(idx + 1);
}
$("play").onclick = play;
document.addEventListener("visibilitychange", function () { if (document.hidden) hush(); }); window.addEventListener("pagehide", hush);
// ---------- sound: everything in D minor, made for headphones. One steady hum in the middle of the head, one voice that leans to the ear the mouse is nearest, and lightning that crosses the head along the bolt's own path.
function Sound(ac, sprite, tab) {
  var D = 73.42, now = function () { return ac.currentTime; }, G = function (v, to) { var g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  function osc(type, f, v, to) { var o = ac.createOscillator(), g = G(v, to); o.type = type; o.frequency.value = f; o.connect(g); o.start(); o.g = g; return o; }
  function fil(type, f, q, to) { var b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; }
  function buf(ch, sec, fn) { var b = ac.createBuffer(ch, Math.round(sec * ac.sampleRate), ac.sampleRate), c, i, d; for (c = 0; c < ch; c++) { d = b.getChannelData(c); fn(d, c); } return b; }
  function loop(b, to) { var s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.connect(to); s.start(); return s; }
  var white = buf(1, 3.1, function (d) { for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
  var slow = buf(1, 5.3, function (d) { var i, v = 0, t = 0, n = 0; for (i = 0; i < d.length; i++) { if (n-- <= 0) { t = Math.random(); n = ac.sampleRate * (.02 + .07 * Math.random()); } v += (t - v) * 90 / ac.sampleRate; d[i] = v; } });
  // out: soft safety limiter, then the one volume
  var out = G(.72, ac.destination), cmp = ac.createDynamicsCompressor(); cmp.threshold.value = -12; cmp.knee.value = 8; cmp.ratio.value = 8; cmp.attack.value = .002; cmp.release.value = .16; cmp.connect(out);
  // down in the trench: everything out in the open goes dull, the walls answer sooner and closer, and what is beside you stays near
  var cave = fil("lowpass", 16000, .6, cmp), nearL = fil("lowpass", 16000, .5, cmp), body = fil("lowshelf", 210, .7, nearL); body.gain.value = 0;
  var wl = G(0, cmp), wm = ac.createChannelMerger(2), wf = fil("lowpass", 850, .6), WD = [0, 1].map(function (k) { var d = ac.createDelay(.06), b = G(.34, d); d.delayTime.value = .030; d.connect(b); d.connect(wm, 0, k); return d; }); wm.connect(wf); wf.connect(wl);
  var duct = G(1); WD.forEach(function (d) { duct.connect(d); }); duct.gain.value = .9; var deep = 0, dropAt = 0;
  var dark = fil("lowpass", 9000, .5, cmp), room = ac.createConvolver(), wet = G(.16, dark); room.normalize = true; room.buffer = buf(2, .9, function (d) { for (var i = 0; i < d.length; i++) { var t = i / ac.sampleRate; d[i] = (Math.random() * 2 - 1) * Math.exp(-t * 7.5) * Math.min(1, t * 300); } }); var rh = fil("highpass", 500, .5, room); room.connect(wet);
  // 1. the hum: one steady low chord, equal in both ears, always
  var hum = G(0, cmp); osc("sine", D / 2, 0.373, hum); osc("sine", D * .75, 0.146, hum); osc("sine", D, 0.219, hum); osc("sine", D * 1.5, 0.089, hum); osc("sine", D * 2, 0.073, hum); osc("sine", D * 3, 0.015, hum);   // an octave deeper than the first version, and five percent quieter by ear
  osc("sine", D, .15, hum);
  // 2. what belongs to the mouse: one point in the space around the head, and it goes where the mouse goes
  function space(to, x, y, z) { var n = ac.createPanner(); n.panningModel = "HRTF"; n.distanceModel = "inverse"; n.refDistance = 1; n.rolloffFactor = .7; n.connect(to); put(n, x || 0, y || 0, z === undefined ? -1 : z, 0); return n; }
  var nowT = 0; function put(n, x, y, z, k) { var t = Math.max(nowT, ac.currentTime); if (n.positionX) { if (!k) { n.positionX.value = x; n.positionY.value = y; n.positionZ.value = z; } else { aim(n.positionX, x, t, k); aim(n.positionY, y, t, k); aim(n.positionZ, z, t, k); } } else n.setPosition(x, y, z); }
  var lean = G(1), mouse = space(body); lean.connect(mouse); var tw = G(.5, duct); mouse.connect(tw);
  var air = G(0, lean), n1 = fil("bandpass", D * 12, 9, G(1.5, air)), n2 = fil("bandpass", D * 24, 12, G(.9, air)); loop(white, n1); loop(white, n2); [[D * 4, .10], [D * 6, .085], [D * 8, .05], [D * 12, .022]].forEach(function (q, i) { osc("triangle", q[0] * 1.0012, q[1], air); osc("triangle", q[0] * .9989, q[1], air); });
  // 2b. the hum and swoosh of moving through a field: two close low strings of current, a rasp that comes and goes, and air. Still, it purrs. Moved, it leans up in pitch and opens
  var bl = G(0, lean), blp = fil("lowpass", 420, 1.1, bl), bls = fil("peaking", 430, 1.1, blp), blh = fil("lowshelf", 130, .7, bls), bm = G(.72, blh), bmod = G(.28, bm.gain), vib = ac.createOscillator(), vg = G(.9), BO = []; bls.gain.value = 9; blh.gain.value = -9; vib.frequency.value = 5.1; vib.connect(vg); vib.start(); var gri = osc("triangle", 36.7, 1, bmod);
  [[1, .30, "sawtooth"], [1.0045, .26, "sawtooth"], [.5, .22, "triangle"], [2.003, .20, "sawtooth"], [2.994, .12, "sawtooth"], [5.01, .022, "sine"]].forEach(function (q) { var o = osc(q[2], D * q[0], q[1], bm); vg.connect(o.frequency); o.r = q[0]; BO.push(o); });
  var swo = G(0, lean), sw1 = fil("bandpass", 500, 1.5, swo), sw2 = fil("bandpass", 1300, 2.2, G(.35, swo)); loop(white, sw1); loop(white, sw2); var gust = 0, lastX = 0, lastY = 0, pitch = 1;
  var buzz = G(0, lean), bb = fil("bandpass", 900, 1.1, buzz), chop = G(.35, bb), cm = G(.9, chop.gain); loop(slow, cm); osc("sawtooth", D * 1.5, .5, chop); osc("sawtooth", D * 1.5 * 1.006, .5, chop);
  var siz = G(0, lean), sh = fil("bandpass", 2600, .7, siz); var hiss = G(.10, sh), hc = G(.25, hiss.gain); loop(slow, hc); loop(white, hiss);
  // each material's own voice, all in the same key. N is the open, airy one above. P sits lower, thicker and grainy. The gate hums like a small choir. Oxide goes almost silent, with one thin glassy thread.
  var pv = G(0, lean), pl = fil("lowpass", 340, .8, pv), pg = G(.62, pl), pm = G(.75, pg.gain); loop(slow, pm); [[.7937, .34], [.7985, .30], [1.1892, .24], [1.5874, .16], [2.378, .08]].forEach(function (q) { osc("sawtooth", D * q[0], q[1], pg); });
  var gv = G(0, lean), gf = fil("bandpass", 620, .9, G(1.5, gv)), vb = osc("sine", 4.9, 1.1, null_()); [[2.378, .22], [2.9966, .20], [3.5636, .17], [4.4898, .12]].forEach(function (q, i) { [-1, 1].forEach(function (k) { var o = osc("triangle", D * q[0] * (1 + k * .0013), q[1], gf); vb.g.connect(o.frequency); }); });
  var ov_ = G(0, lean); osc("sine", 2349.3, .55, ov_); osc("sine", 3520, .30, ov_); osc("sine", 2349.3 * 1.0016, .40, ov_);
  function null_() { var g = G(0); return g; }
  var MIX = [[.8, 0, 0, 0], [1, 0, 0, 0], [.28, 1, 0, 0], [.45, 0, 0, 0], [.34, 0, 1, 0], [.12, 0, 0, 1], [1.1, 0, 0, 0]], lastNote = -1, mute_ = 1;
  // 3. the charge that builds before a wave of strikes
  var rum = G(0, cmp), rl = fil("lowpass", 120, .8, rum), rc = G(.5, rl), rm = G(1.1, rc.gain); loop(slow, rm); loop(white, rc); osc("triangle", D / 2, .55, rc);
  function aim(p, v, t, k) { if (p.setTargetAtTime) p.setTargetAtTime(v, t, k); }
  var rub = 0, next = 0, CEIL = .34, tick = 0, lastBolt = -1, lastSmall = -1, live = [];
  function way(p) { // the bolt's path on the picture, carried into the space of the head: what goes up the picture passes through from front to back
    return p.map(function (q, i) { var u = i / (p.length - 1), x = p[0][0] * 1.15 + (q[0] - p[0][0]) * 2.6; x = Math.max(-1.5, Math.min(1.5, x)); if (Math.abs(x) < .1) x = x < 0 ? -.1 : .1; return [x, q[1] * .45, -.75 + 1.35 * u]; });
  }
  function place(t, pts, hold, dur) { var n = ac.createPanner(), i, k; n.panningModel = "HRTF"; n.distanceModel = "inverse"; n.refDistance = 1; n.rolloffFactor = .5; ["positionX", "positionY", "positionZ"].forEach(function (a, j) { if (n[a]) { n[a].setValueAtTime(pts[0][j], Math.max(0, t - .01)); n[a].setValueAtTime(pts[0][j], t + hold); for (i = 1; i < pts.length; i++) n[a].linearRampToValueAtTime(pts[i][j], t + hold + dur * i / (pts.length - 1)); } }); if (!n.positionX) n.setPosition(pts[0][0], pts[0][1], pts[0][2]); n.connect(cave); n.connect(rh); n.connect(duct); return n; }
  var soft = fil("lowpass", 6200, .4, cave), softL = fil("lowpass", 6200, .4, lean);
  function grain(t, v, rate, to) { if (!sprite) return; var a = tab.soft, q = a[Math.floor(Math.random() * a.length)], s = ac.createBufferSource(), g = G(v, to); s.buffer = sprite; s.playbackRate.value = rate; s.connect(g); s.start(t, q[0], q[1]); }   // one soft crackle of the geode
  function burst(t, n, sec, v, to) { for (var i = 0; i < n; i++) { var u = Math.pow(Math.random(), 1.7); grain(t + u * sec, v * (1 - .7 * u) * (.35 + .65 * Math.random()), .72 + .5 * Math.random(), to); } }
  function streak(t, v, up, to) { // the bolt itself running: a thin band of air that sweeps as it goes
    var s = ac.createBufferSource(), b = fil("bandpass", up ? 700 : 2600, 1.6), g = G(0, to); s.buffer = white; s.connect(b); b.connect(g); b.frequency.setValueAtTime(up ? 700 : 2600, t); b.frequency.exponentialRampToValueAtTime(up ? 2600 : 600, t + .36); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .05); g.gain.setTargetAtTime(v * .55, t + .03, .05); g.gain.setTargetAtTime(0, t + .24, .06); s.start(t, Math.random() * 2, .6);
  }
  var SC = [8, 9.514, 10.68, 12, 14.27, 16, 19.03];          // D F G A C D F
  function ping(t, v, x, to) { var f = D * 2 * SC[Math.max(0, Math.min(6, Math.floor((x + 1) * 3.5)))]; [[1, 1, .16], [2.76, .5, .07], [5.4, .25, .035]].forEach(function (q) { var o = ac.createOscillator(), g = G(0, to); o.frequency.value = f * q[0]; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * q[1], t + .002); g.gain.setTargetAtTime(0, t + .004, q[2]); o.connect(g); o.start(t); o.stop(t + .9); }); }
  function thump(t, v) { var o = ac.createOscillator(), g = G(0, cmp); o.frequency.setValueAtTime(D * 1.5, t); o.frequency.exponentialRampToValueAtTime(D / 2, t + .12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.setTargetAtTime(0, t + .03, .09); o.connect(g); o.start(t); o.stop(t + .7); }
  var wind = G(0, lean), WO = [2, 3, 4].map(function (k) { return osc("triangle", D * k, .5, wind); });
  // what stays broken sizzles where it is, and the visitor sounds from where he is
  var leakP = space(cave), leak = G(0, leakP), lf = fil("bandpass", 3100, .8, leak), lg = G(.3, lf), lm = G(.55, lg.gain); loop(slow, lm); loop(white, lg);
  var mover = space(cmp), mvJ = G(0, mover), jf = fil("lowpass", 620, .8, mvJ), jg = G(.5, jf), jm = G(.5, jg.gain); loop(slow, jm); loop(white, jg); var mvZ = G(0, mover), zf = fil("bandpass", 900, 1.2, mvZ); osc("sawtooth", D * 3, .4, zf); osc("sawtooth", D * 3.02, .4, zf); loop(white, G(.5, zf));
  function sweep(t, v, k) { var o = ac.createOscillator(), o2 = ac.createOscillator(), f = fil("bandpass", 420, 1.6), g = G(0, lean), d = .16 + .10 * (1 - k); o.type = o2.type = "sawtooth"; o.frequency.setValueAtTime(D * 2, t); o.frequency.exponentialRampToValueAtTime(D * 2.9, t + d * .45); o.frequency.exponentialRampToValueAtTime(D * 1.8, t + d * 1.9); o2.frequency.setValueAtTime(D * 2.01, t); o2.frequency.exponentialRampToValueAtTime(D * 2.96, t + d * .45); o2.frequency.exponentialRampToValueAtTime(D * 1.79, t + d * 1.9); f.frequency.setValueAtTime(380, t); f.frequency.exponentialRampToValueAtTime(1000 + 1300 * k, t + d * .5); f.frequency.exponentialRampToValueAtTime(320, t + d * 2); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .45); g.gain.setTargetAtTime(0, t + d * .7, d * .5); o.connect(f); o2.connect(f); f.connect(g); o.start(t); o2.start(t); o.stop(t + d * 4); o2.stop(t + d * 4); }
  var open_ = fil("lowpass", 5600, .5, G(.8, cmp));
  function act(k, q, t) { q = q || [0, 0, -1]; var far = place(t, [q, [q[0] * .8, q[1] + (k === "boom" ? 1.6 : 0), q[2] - (k === "boom" ? 1.2 : 0)]], .03, k === "boom" ? .9 : .3), i, un = far.connect(open_), tone = function (t, a, b, d, v, ty) { var o = ac.createOscillator(), g = G(0, far); o.type = ty || "sine"; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.setTargetAtTime(0, t + d * .6, d * .3); o.connect(g); o.start(t); o.stop(t + d * 2.2); }, air_ = function (t, f, d, v, qq) { var s = ac.createBufferSource(), b = fil("bandpass", f, qq || .9), g = G(0, far); s.buffer = white; s.connect(b); b.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.setTargetAtTime(0, t + .012, d); s.start(t, Math.random() * 2, d * 7); };
    if (k === "boom") { burst(t, 14, .4, .5, far); air_(t, 480, .08, .42); tone(t, D * 1.5, D * .6, .22, .26); tone(t + .05, D * 4, D * 15, .95, .05); } else if (k === "ting") { [1, 2.76, 5.4].forEach(function (m, i) { tone(t, D * 16 * m, D * 16 * m * .999, .6 / (1 + i), .035 / (1 + i * 1.4)); }); } else if (k === "pat") { air_(t, 260, .022, .16); grain(t, .05, .6, far); } else if (k === "brush") { air_(t, 2300, .028, .09, .6); } else if (k === "thud") { tone(t, D * 1.6, D * .7, .11, .20); air_(t, 240, .05, .3); grain(t + .02, .2, .6, far); } else if (k === "knock") { tone(t, D * 1.9, D, .07, .30); grain(t, .25, .55, far); } else if (k === "crash") { burst(t, 20, .5, .65, far); tone(t, D * 1.6, D * .6, .22, .26); air_(t, 500, .12, .45); } else if (k === "crumble") { burst(t, 16, 1.1, .32, far); air_(t, 190, .3, .16); } }
  var sub = G(0, cmp); osc("sine", D / 2, .5, sub); osc("sine", D / 2 * 1.008, .22, sub);
  function dive(t, down) {                                   // going in: the air closes over your head, front to back. Coming out, the other way
    var s = ac.createBufferSource(), b = fil("lowpass", down ? 5200 : 500, .8), g = G(0), p = down ? [[0, .9, -1.3], [.15, 1.0, -.2], [-.1, .7, .7], [0, .2, 1.5]] : [[0, -.3, 1.2], [.1, .5, .5], [0, 1, -.3], [0, .8, -1.5]], n = place(t, p, .05, 1.8); s.buffer = white; s.connect(b); b.connect(g); g.connect(n);
    b.frequency.setValueAtTime(down ? 5200 : 420, t); b.frequency.exponentialRampToValueAtTime(down ? 260 : 4200, t + 1.9); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.26, t + .55); g.gain.setTargetAtTime(0, t + 1.0, .38); s.start(t, Math.random(), 2.9);
  }
  function drip(t) { var a = Math.random(), p = a < .4 ? [rnd_(-.4, .4), 1.3, rnd_(-.2, .5)] : a < .75 ? [rnd_(-.8, .8), .2, 1.3] : [(Math.random() < .5 ? -1 : 1) * 1.1, .5, .2], n = place(t, [p, p], 0, .2), i, k = 1 + Math.floor(Math.random() * 3); for (i = 0; i < k; i++) grain(t + i * rnd_(.05, .13), .24 * deep * rnd_(.5, 1), .6 + .3 * Math.random(), n); }   // a loose grain of crystal, above you or behind you
  function rnd_(a, b) { return a + Math.random() * (b - a); }
  return {
    out: out, parts: { hum: hum, air: air, buzz: buzz, siz: siz, rum: rum, pv: pv, gv: gv, ov: ov_ },
    level: function (v, k) { aim(out.gain, .72 * v, now(), k || .25); },
    hum: function (v, t, k) { aim(hum.gain, v, t === undefined ? now() : t, k || .8); },
    frame: function (e, t) {
      t = t === undefined ? now() : t; nowT = t; var x = e.on ? Math.max(-1, Math.min(1, e.x)) : 0;
      if (e.on || e.hold) put(mouse, x * 1.55, e.y * .95, -.42 - .55 * (1 - Math.min(1, Math.abs(x))), .045);
      var dp = e.deep || 0; if (e.dive) dive(t, e.dive > 0); deep = dp; aim(cave.frequency, 16000 * Math.pow(.036, dp), t, .30); aim(cave.Q, .6 + .7 * dp, t, .3); aim(nearL.frequency, 16000 * Math.pow(.042, dp), t, .30); aim(body.gain, 4.5 * dp, t, .4); aim(dark.frequency, 9000 * Math.pow(.09, dp), t, .3); aim(wet.gain, .16 + .16 * dp, t, .4); aim(wl.gain, .48 * Math.pow(dp, 1.2), t, .35); aim(WD[0].delayTime, .030 - .0245 * dp, t, .45); aim(WD[1].delayTime, .037 - .0295 * dp, t, .45); aim(sub.gain, .11 * dp, t, .6);
      if (dp > .3) { if (!dropAt || dropAt < t - 9) dropAt = t + 1; if (t >= dropAt) { drip(t + .01); dropAt = t + rnd_(1.3, 4.2); } } else dropAt = 0;
      var mx = MIX[e.mat || 0], lv = e.on ? (.55 + .45 * Math.min(1, e.sp * .6)) * (1 - .5 * e.storm) : 0; aim(pv.gain, mx[1] * lv * 1.0, t, .16); aim(gv.gain, mx[2] * lv * .30, t, .16); aim(ov_.gain, mx[3] * lv * .020, t, .08);
      if (e.cross && t - lastNote > .15) { lastNote = t; if (e.cross % 10 === 2 || e.cross > 19 && e.cross < 30) { thump(t, .055); ping(t, .026, x * .6 - .4, lean); } else if (e.cross % 10 === 5) ping(t, .012, .99, lean); }
      if (e.note && t - lastNote > .085) { lastNote = t; ping(t, .055 + .03 * Math.min(1, e.sp * .4), ((e.cell * 7919) % 1000) / 500 - 1, lean); }
      if (e.heal && t - lastNote > .13) { lastNote = t; ping(t, .016 + .02 * e.heal, -1 + 2 * Math.random(), lean); } if (e.cure) { [[0, -1], [.09, -.45], [.18, .1], [.30, .99]].forEach(function (w, i) { if (e.cure > 1 || i < 2) ping(t + w[0], .05, w[1], lean); }); }
      if (e.swipe) { streak(t, .16 + .16 * e.swipe, true, lean); }
      var sp1 = e.on ? Math.min(1, e.sp / 3) : 0, fl = e.field || 0; gust += (sp1 - gust) * (sp1 > gust ? .45 : .10); var dv = (Math.abs(e.x) < Math.abs(lastX) ? 1 : -1) * gust; lastX = e.x; pitch += (1 + .20 * gust + .05 * dv * gust - pitch) * .28;
      aim(bl.gain, e.on ? (.035 + .050 * fl + (.16 + .17 * fl) * Math.pow(gust, .8)) * (1 - .45 * e.storm) * (1 + .5 * (e.en || 0)) : 0, t, e.on ? .05 : .4); aim(blp.frequency, 620 + 2500 * gust * (.55 + .45 * fl) + 900 * (e.en || 0), t, .05); aim(bls.frequency, 430 + 620 * gust, t, .06); BO.forEach(function (o) { aim(o.frequency, D * o.r * pitch * (1 + .12 * (e.en || 0)), t, .045); }); aim(gri.frequency, 36.7 * (1 + .6 * gust + .9 * (e.en || 0)), t, .1); aim(vg.gain, .5 + 1.6 * gust, t, .1);
      aim(swo.gain, Math.pow(gust, 1.5) * (.16 + .14 * fl), t, .05); aim(sw1.frequency, 320 + 900 * gust, t, .06); aim(sw2.frequency, 900 + 1500 * gust, t, .06);
      if (e.pluck && t - (e.pl_ || 0) > .05) { e.pl_ = t; sweep(t, .05 + .10 * e.pluck, e.pluck); }
      aim(air.gain, mx[0] * (e.on ? (.16 + .16 * Math.min(1, e.sp * .6)) * (1 - .5 * e.storm) : 0), t, e.on ? .18 : .6); aim(n1.frequency, D * 12 * Math.pow(2, e.y * .35), t, .15);
      aim(rum.gain, e.storm * Math.pow(e.charge, 2.4) * .40, t, e.charge < .1 ? .05 : .09); var h = e.hold ? 1 : .18;
      var en = e.en || 0; aim(buzz.gain, Math.max(e.storm * e.on * Math.pow(e.near, 2.2) * .5, .85 * en * en), t, .09); aim(bb.frequency, 480 + 1500 * Math.max(e.near * e.near * e.storm, en), t, .12); aim(wind.gain, .26 * en * en, t, .1); WO.forEach(function (o, i) { aim(o.frequency, D * [2, 3, 4][i] * (1 + .5 * en), t, .1); });
      if (e.pos) { aim(leak.gain, e.pos.k * .085, t, .2); put(leakP, e.pos.x, e.pos.y, e.pos.z, .08); } else aim(leak.gain, 0, t, .3); if (e.zap) { var zp = [e.zap.x * 1.5, e.zap.y * .9, -.8], zn = place(t, [zp, [zp[0] * .6, zp[1] + .3, -.3]], .02, .2); burst(t, 4, .14, .34 * e.zap.k, zn); streak(t, .10 * e.zap.k, true, zn); e.zap = null; } for (; e.tink > 0; e.tink--) { var tn = t + .05 * e.tink; ping(tn, .016, -.2 + Math.random(), lean); grain(tn, .2, 1.1, softL); } e.tink = 0;
      if (e.av) { act(e.av, e.avq, t); e.av = null; } var jz = Math.max(e.jet || 0, e.zip || 0); aim(mvJ.gain, (e.jet || 0) * .34, t, .03); aim(mvZ.gain, (e.zip || 0) * .16, t, .05); if (jz && e.avj_) put(mover, e.avj_[0], e.avj_[1], e.avj_[2], .05);
      var pr = Math.max(e.storm, e.press || 0); if (e.snap) { burst(t, Math.round(34 * e.snap), .9, .85 * e.snap, softL); burst(t, Math.round(14 * e.snap), .5, .7 * e.snap, soft); thump(t, .42 * e.snap); streak(t, .34 * e.snap, false, lean); ping(t + .04, .045, -.6, lean); ping(t + .13, .03, .1, lean); ping(t + .29, .02, .7, lean); }
      aim(siz.gain, pr * e.on * Math.min(1, e.heat) * h * .62, t, e.hold ? .15 : .35); aim(sh.frequency, 2600 - 1100 * Math.min(1, e.wear), t, .3);
      // rubbing: the faster the mouse, the more crackles and the louder, up to a ceiling; still mouse, silence
      var sp = e.on ? Math.min(1, e.sp / 3.2) : 0; rub += (sp - rub) * (sp > rub ? .30 : .12); if (rub > .03) { if (next < t) next = t; while (next < t + .045) { grain(next, CEIL * (.10 + .90 * Math.pow(rub, 1.25)) * (.4 + .6 * Math.random()), .75 + .45 * Math.random() + .12 * rub, Math.random() < .75 ? softL : soft); next += -Math.log(1 - Math.random() * .98) / (5 + 40 * rub); } }
      if (e.hold && pr > .4 && e.heat > .3) { if (tick < t) tick = t; while (tick < t + .045) { grain(tick, .16 * Math.min(1.2, e.heat) * (.4 + .6 * Math.random()), .7 + .5 * Math.random(), Math.random() < .6 ? softL : soft); tick -= Math.log(1 - Math.random() * .98) / (7 + 12 * Math.min(1.3, e.heat)); } }
    },
    bolt: function (b, t) {
      t = (t === undefined ? now() : t) + b.lead; var pts = way(b.p), x = b.p[0][0], up = b.p[b.p.length - 1][1] > b.p[0][1];
      if (b.small) { if (t - lastSmall < .16) return; lastSmall = t; burst(t, 2, .06, .10, softL); return; }
      if (t - lastBolt < (b.big ? .09 : .34)) return; lastBolt = t; var n = place(t, pts, .035, .42), v = b.big ? .8 + .2 * Math.random() : .5;   // a wave is a run of soft cracks; between waves only a stray one
      burst(t, b.big ? 16 : 9, .42, .60 * v, n); streak(t, .30 * v, up, n); ping(t, .018 * v, x, n); if (b.big) thump(t, .24);
    }
  };
}
var SOFT = {"soft": [[0.0, 0.055], [0.065, 0.055], [0.13, 0.055], [0.195, 0.055], [0.26, 0.055], [0.325, 0.055], [0.39, 0.055], [0.455, 0.055], [0.52, 0.055], [0.585, 0.055], [0.65, 0.055], [0.715, 0.055], [0.78, 0.055], [0.845, 0.055], [0.91, 0.055], [0.975, 0.055], [1.04, 0.055], [1.105, 0.055], [1.17, 0.055], [1.235, 0.055], [1.3, 0.055], [1.365, 0.055], [1.43, 0.055], [1.495, 0.055], [1.56, 0.055], [1.625, 0.055]]};
// ---------- turning the sound on: always from a tap, off again with the same button
var AC = null, SNG = null, snd = false, muted = false, sndAt = 0, lvl = -1, off_ = 0;
function sound(v) {
  var C = window.AudioContext || window.webkitAudioContext, b = document.getElementById("snd"); if (!C) return; snd = v; clearTimeout(off_); b.setAttribute("aria-pressed", String(v)); b.title = v ? "Turn the sound off" : "Turn the sound on, best with headphones"; b.className = !v && muted ? "still" : ""; if (V) V.muted = !v && muted;      // off means everything, Magellan too
 
  if (v) {
    if (!AC) { AC = new C(); var x = new XMLHttpRequest(); x.open("GET", "sound/soft.wav"); x.responseType = "arraybuffer"; x.onload = function () { AC.decodeAudioData(x.response, function (d) { SNG = Sound(AC, d, SOFT); SNG.out.gain.value = 0; lvl = -1; SNG.hum(.34, AC.currentTime, 1.2); }, function () {}); }; x.send(); }
    AC.resume(); EAR = function (k, e) { if (!SNG || AC.state !== "running") return; var w = talk === 1 || HL.say && V && !V.paused && !V.ended ? .36 : 1; if (w !== lvl) { lvl = w; SNG.level(w, w < 1 ? .3 : .7); } if (k === "bolt") SNG.bolt(e); else { var n = AC.currentTime; if (n - sndAt < .028) return; sndAt = n; SNG.frame(e); } };
  } else if (AC) { EAR = null; lvl = -1; if (SNG) SNG.level(0, .07); off_ = setTimeout(function () { AC.suspend(); }, 450); }
}
document.addEventListener("visibilitychange", function () { if (!AC || !snd) return; if (document.hidden) AC.suspend(); else AC.resume(); });
// ---------- the opening: a speck in black space, the dive into its side, the visitor up close, then back to where you stand. One tap ends it.
var OPEN = null, OPENV = 1;
function opening(force) {
  var s; try { s = window.sessionStorage && sessionStorage.getItem("chipOpen"); } catch (e) {} if (!OPENV || calm || s && !force || location.hash && !force || OPEN) return false;
  var v = document.createElement("video"), b = document.createElement("button"), box = document.createElement("div"), pic = cv.parentNode; box.id = "open"; v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.setAttribute("muted", ""); v.setAttribute("aria-hidden", "true"); v.preload = "auto"; v.src = "open/opening.mp4"; b.type = "button"; b.textContent = "Skip"; box.appendChild(v); box.appendChild(b); pic.appendChild(box); OPEN = { box: box, v: v, t0: Date.now(), on: 0 };
  v.addEventListener("playing", function () { if (OPEN) { OPEN.on = 1; try { sessionStorage.setItem("chipOpen", "1"); } catch (e) {} } }); v.addEventListener("ended", function () { AV.n = 159 / 24; AV.wv = -.01; AV.wt = .6; AV.s = AV.s || "home"; shut(); });
  // the live astronaut goes on with the very wave the film ends on
  v.addEventListener("error", shut); box.onclick = shut; var p = v.play(); if (p && p.catch) p.catch(function () { shut(); }); setTimeout(function () { if (OPEN && !OPEN.on) shut(); }, 6000);
  $("hint").style.opacity = 0; return true;
}
function shut() { if (!OPEN) return; var o = OPEN; OPEN = null; o.v.pause(); o.box.className = "gone"; setTimeout(function () { o.v.removeAttribute("src"); o.v.load(); if (o.box.parentNode) o.box.parentNode.removeChild(o.box); }, 700); sign(); }
function sign() { var h = $("hint"); h.textContent = "Drag to look. Hold to heat it up."; h.style.opacity = 1; setTimeout(hint, 6000); }
// ---------- high definition: two taps on the speaker, no setting to find
var HD = 0, tapAt = -9, flashT = 0;
function setHD(v) { HD = v ? 1 : 0; if (HD) q = 1; fN = fT = 0; var n = document.getElementById("hd"); if (!n) { n = document.createElement("span"); n.id = "hd"; n.setAttribute("role", "status"); cv.parentNode.appendChild(n); } n.textContent = HD ? "HD" : "HD off"; n.className = "on"; clearTimeout(flashT); flashT = setTimeout(function () { n.className = ""; }, 900); document.getElementById("snd").setAttribute("data-hd", HD); }
document.getElementById("snd").onclick = function () { var n = Date.now(); if (n - tapAt < 380) { tapAt = -9; sound(!snd); if (snd) muted = false; setHD(!HD); return; } tapAt = n; muted = snd; sound(!snd); if (muted) quiet(); };
// ---------- electrons circle the tour button until someone presses it
var ORBT = null;
(function () {
  var p = $("play"), k; try { k = window.sessionStorage && sessionStorage.getItem("chipPlay"); } catch (e) {} if (k || calm) return; var s = document.createElement("span"); s.className = "orbit"; s.setAttribute("aria-hidden", "true"); var W = [[.17, 2, "#6fb4ff", .16], [.10, 2.2, "#6fb4ff", .32], [.045, 2.6, "#a9d4ff", .65], [.0004, 5.5, "#eef7ff", 1]];
  s.innerHTML = '<svg width="100%" height="100%">' + [0, 1].map(function () { return W.map(function (w) { return '<rect x="0" y="0" width="100%" height="100%" rx="8" ry="8" fill="none" stroke-linecap="round" stroke="' + w[2] + '" stroke-width="' + w[1] + '" stroke-opacity="' + w[3] + '"/>'; }).join(""); }).join("") + "</svg>"; p.insertBefore(s, p.firstChild); ORBT = { s: s, r: s.querySelectorAll("rect"), W: W };
  p.addEventListener("click", function () { if (!ORBT) return; p.removeChild(s); ORBT = null; try { sessionStorage.setItem("chipPlay", "1"); } catch (e) {} });
})();
function orbit(t) { if (!ORBT) return; var w = ORBT.s.clientWidth, h = ORBT.s.clientHeight, P = 2 * (w + h) - 16 + 2 * Math.PI * 8 - 48, i, l, H; if (!w) return; for (i = 0; i < 8; i++) { l = ORBT.W[i % 4][0] * P; H = ((t / 4.6 + (i > 3 ? .5 : 0)) % 1) * P; ORBT.r[i].setAttribute("stroke-dasharray", l.toFixed(2) + " " + (P - l).toFixed(2)); ORBT.r[i].setAttribute("stroke-dashoffset", (l - H).toFixed(2)); } }

$("play").addEventListener("click", function () { shut(); }); $("next").addEventListener("click", shut); $("on").addEventListener("click", shut); $("off").addEventListener("click", shut);
window.TOUR = { ear: function (f) { EAR = f; }, fx: function (v) { if (v !== undefined) NEWFX = !!v; return NEWFX; }, orbs: function () { return on_; }, ms: function () { return orbs.ms; }, play: play, voice: function () { return V; },  go: go, flip: flip, state: function () { return { idx: idx, ready: !!(cur && cur.ready), split: split, isOff: isOff, sharp: !!(cur && (isOff ? cur.bigoff : cur.bigon)), flying: !!nxt, off: off01, talk: talk, a: look.a, p: look.p, zoom: zoom, q: q }; } };
var first = 0; STOPS.forEach(function (s, i) { if ('#' + s.key === location.hash) first = i; }); paint(); opening(); go(first); requestAnimationFrame(frame);
})();
