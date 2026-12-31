// Look-around pictures wrapped on their own depth, so moving between stops has real perspective. Electrons are drawn live. Plain WebGL, no libraries.
(function () {
"use strict";
var $ = function (i) { return document.getElementById(i); }, cv = $("view"), HALF = 70, RAD = Math.PI / 180;
var gl = null, opt = { antialias: true, alpha: false, preserveDrawingBuffer: /shot/.test(location.search) };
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
var SCENE = prog(
 "attribute vec3 p;attribute vec2 t;uniform mat4 m;uniform vec3 home;varying vec2 v;varying float d;void main(){v=t;d=length(p-home);gl_Position=m*vec4(p,1.);}",
 "precision mediump float;varying vec2 v;varying float d;uniform sampler2D a,b;uniform float k,al;void main(){float w=clamp(k*1.7-min(d,70.)/100.,0.,1.);w=w*w*(3.-2.*w);gl_FragColor=vec4(mix(texture2D(a,v).rgb,texture2D(b,v).rgb,w),al);}");
var BEAD = prog(
 "attribute vec3 h,q;attribute vec2 c;attribute vec2 s;uniform mat4 m;uniform vec2 px;uniform float foc;varying vec2 v;varying vec3 z;void main(){vec4 H=m*vec4(h,1.),Q=m*vec4(q,1.);float w=max(H.w,.05);float r=s.x*foc/w;float rr=max(r,1.1);vec2 a=H.xy/w,b=Q.xy/max(Q.w,.05);vec2 e=(b-a)*vec2(px.x,px.y);float L=length(e);vec2 u=L>.001?e/L:vec2(0.,1.);vec2 n=vec2(-u.y,u.x);float ex=rr+1.5;float fw=max(L,rr)+1.5;vec2 o=c.x<0.?-u*ex:u*fw;o+=n*c.y*ex;v=vec2(c.x<0.?-ex:fw,c.y*ex)/rr;z=vec3(rr,L/rr,s.y*min(1.,.35+r/1.1*.65));gl_Position=vec4((a+o/px)*H.w,H.z-.004*H.w,H.w);if(H.w<.4||Q.w<.2)gl_Position=vec4(2.,2.,2.,1.);}",
 "precision mediump float;varying vec2 v;varying vec3 z;uniform float fire;void main(){float r=length(v),aa=1./z.x;float head=1.-smoothstep(1.-aa,1.+aa*.6,r);float u=clamp(v.x/max(z.y,.01),0.,1.);float w=.40*pow(1.-u,.85);float tail=(v.x>0.?1.:0.)*(1.-smoothstep(w-aa*.5,w+aa,abs(v.y)))*(1.-u*u)*.85;vec3 core=mix(vec3(.86,.94,1.),vec3(.30,.60,1.),smoothstep(.12,.72,r));core=mix(core,vec3(.05,.17,.42),smoothstep(.74,.90,r)*step(4.,z.x));vec2 g=v-vec2(-.38,.36);core+=vec3(.55)*(1.-smoothstep(.05,.16,length(g)))*step(7.,z.x);vec3 col=mix(vec3(.38,.66,1.),core,head);col=mix(col,vec3(1.,col.g*.72+.05,col.r*.55),fire);float al=max(head,tail)*z.z;gl_FragColor=vec4(col*al,al);}");

var ARC = prog(
 "attribute vec3 p;attribute vec2 w;uniform mat4 m;varying vec2 v;void main(){v=w;gl_Position=m*vec4(p,1.);}",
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
  return parts;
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
function drawBeads(p, dt, t, fade) {
  if (!p.flow) return; var w = p.flow;
  [0, 1].forEach(function (i) {
    if (!w[i]) return; var f = FLOW[w[i]]; if (f.arc) arcs(f, dt); var n = electrons(f, isOff === (i === 1), dt, t, fade); if (!n) return;
    gl.useProgram(BEAD); gl.uniformMatrix4fv(BEAD.u.m, false, M); gl.uniform2f(BEAD.u.px, cv.width / 2, cv.height / 2); gl.uniform1f(BEAD.u.foc, cv.height / 2 / Math.tan(fv / 2 * RAD)); gl.uniform1f(BEAD.u.fire, f.fire ? 1 : 0);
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
  if (!an) return; gl.useProgram(ARC); gl.uniformMatrix4fv(ARC.u.m, false, M); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindBuffer(gl.ARRAY_BUFFER, abuf); gl.bufferData(gl.ARRAY_BUFFER, AV.subarray(0, an * 30), gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(ARC.a.p); gl.enableVertexAttribArray(ARC.a.w); gl.vertexAttribPointer(ARC.a.p, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(ARC.a.w, 2, gl.FLOAT, false, 20, 12);
  gl.drawArrays(gl.TRIANGLES, 0, an * 6); gl.disableVertexAttribArray(ARC.a.p); gl.disableVertexAttribArray(ARC.a.w); gl.enable(gl.DEPTH_TEST);
}
FLOW.corner.arcs = 6; FLOW.corner.fine = 4; FLOW.corner.arc = function (k) { var t = -(.15 + k * .42 + rnd(-.15, .15)), l = rnd(3.5, 8), x = rnd(16.9, 17.5), z = rnd(-29.8, -29.3); return { path: [[rnd(15.7, 16.6), -2.9, rnd(-27.9, -27.3)], [x, -2.9, z], [x + l * Math.cos(t), -2.9, z + l * Math.sin(t)]], r: .065, len: l }; };
FLOW.balance.arcs = 21; FLOW.balance.fine = 3; FLOW.balance.arc = function (k) { var c = FLOW.balance.at[k % 7][0], up = k > 13, t = up ? rnd(1.1, 2) : -rnd(.15, 2.95), l = up ? rnd(9, 20) : rnd(8, 17), x = c + rnd(-4, 4); return { path: [[x, -3.4, -119], [x + l * Math.cos(t), -3.4, -119 + l * Math.sin(t)]], r: .42, len: l }; };

// ---------- camera
var cur = null, nxt = null, fly = 0, from = null, isOff = false, off01 = 0, eye = [0, 0, 0], look = { a: 0, p: 0 }, want = { a: 0, p: 0 }, zoom = 1, M = new Float32Array(16), fv, fh, idx = 0, last = 0, named = true, split = .5;
var q = 1, fN = 0, fT = 0;                                    // slower machines get fewer pixels, so the motion stays smooth
function pace(ms) { if (nxt || document.hidden || ms > 400) { fN = fT = 0; return; } fT += ms; if (++fN < 45) return; if (fT / fN > 36 && q > .62) q = Math.max(.6, q * .82); fN = fT = 0; }
function fit() {
  var w = cv.clientWidth, h = cv.clientHeight, r = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / Math.max(1, w * h))) * q; if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
  var as = w / h; fv = as > 1 ? 52 : Math.min(66, 2 * Math.atan(Math.tan(27 * RAD) / as) / RAD); fv /= zoom; fh = 2 * Math.atan(Math.tan(fv / 2 * RAD) * as) / RAD;
  if (fh > 112) { fh = 112; fv = 2 * Math.atan(Math.tan(56 * RAD) / as) / RAD; }
}
function clampLook(o, st) {
  var lo = st.lat[0] + fv / 2 + .3, hi = st.lat[1] - fv / 2 - .3; o.p = lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, o.p));
  var p = Math.abs(o.p) * RAD, e = Math.atan(Math.tan(fh / 2 * RAD) / Math.max(.2, Math.cos(p) - Math.tan(fv / 2 * RAD) * Math.sin(p))) / RAD, m = Math.max(0, HALF - .3 - e); o.a = Math.max(-m, Math.min(m, o.a));
}
function matrix(a, p) {                                      // a: degrees right of straight in, p: degrees up
  var sa = Math.sin(a * RAD), ca = Math.cos(a * RAD), sp = Math.sin(p * RAD), cp = Math.cos(p * RAD), R = [ca, -sa, 0], Fw = [sa * cp, ca * cp, sp], U = [-sa * sp, -ca * sp, cp], fy = 1 / Math.tan(fv / 2 * RAD), fx = fy * cv.height / cv.width, n = .25, f = 1400, i;
  for (i = 0; i < 3; i++) { M[i * 4] = R[i] * fx; M[i * 4 + 1] = U[i] * fy; M[i * 4 + 2] = Fw[i] * (f + n) / (f - n); M[i * 4 + 3] = Fw[i]; }
  var d = function (v) { return v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]; }; M[12] = -d(R) * fx; M[13] = -d(U) * fy; M[14] = -d(Fw) * (f + n) / (f - n) - 2 * f * n / (f - n); M[15] = -d(Fw);
}
function heading(st, l) { return l.a - st.yaw; }
function drawScene(st, al, home) {
  if (!st || !st.ton) return; gl.useProgram(SCENE); gl.uniformMatrix4fv(SCENE.u.m, false, M); gl.uniform3fv(SCENE.u.home, st.cam); gl.uniform1f(SCENE.u.k, off01 * (st.pulse ? 1 - .10 * off01 * (1 + Math.sin(last * 5) * Math.sin(last * 3.1)) * (calm ? 0 : 1) : 1)); gl.uniform1f(SCENE.u.al, al);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, st.ton); gl.uniform1i(SCENE.u.a, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, st.toff); gl.uniform1i(SCENE.u.b, 1); gl.activeTexture(gl.TEXTURE0);
  gl.enableVertexAttribArray(SCENE.a.p); gl.enableVertexAttribArray(SCENE.a.t);
  st.mesh.forEach(function (q) { gl.bindBuffer(gl.ARRAY_BUFFER, q[0]); gl.vertexAttribPointer(SCENE.a.p, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(SCENE.a.t, 2, gl.FLOAT, false, 20, 12); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, q[1]); gl.drawElements(gl.TRIANGLES, q[2], gl.UNSIGNED_SHORT, 0); });
  gl.disableVertexAttribArray(SCENE.a.p); gl.disableVertexAttribArray(SCENE.a.t);
}
function frame(ms) {
  requestAnimationFrame(frame); var t = ms / 1000, gone = last ? t - last : 0, dt = Math.min(.05, gone); if (last) pace((t - last) * 1000); last = t; if (!cur || !cur.ready) return; fit();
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
  voice(Math.min(1, gone)); matrix(h, p); gl.viewport(0, 0, cv.width, cv.height); gl.depthMask(true); gl.clearColor(.004, .012, .018, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
  if (jump) { var on2 = e >= .5, v = Math.abs(e - .5) * 2; layer(on2 ? nxt : cur, v, dt, t, v); }
  else {
    var x = nxt ? Math.max(0, Math.min(1, (e - .30) / .45)) : 0;
    if (x > 0 && x < 1) { gl.disable(gl.BLEND); drawScene(cur, 1); gl.clear(gl.DEPTH_BUFFER_BIT); layer(nxt, x, dt, t, 1); } else layer(x ? nxt : cur, 1, dt, t, 1);
  }
  if (nxt && fly >= 1) { var old = cur; cur = nxt; nxt = null; look.a = want.a; look.p = want.p; if (old !== cur) drop(old); sharp(cur); tags(); var g = STOPS[idx + 1]; if (g) get("img/" + (g.kon || g.key + "-on") + "-small.jpg", 5e5, function () {}); }
  place();
}
function layer(st, al, dt, t, fade) {                        // one stop, or two designs either side of the divider
  var P = parts(st), W = cv.width, X = Math.round(W * split);
  P.forEach(function (p, i) {
    if (st.b) { gl.enable(gl.SCISSOR_TEST); if (i) gl.scissor(X, 0, W - X, cv.height); else gl.scissor(0, 0, X, cv.height); }
    if (al < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND);
    drawScene(p, al); drawBeads(p, dt, t, fade);
  });
  gl.disable(gl.SCISSOR_TEST);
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
  tagEls.forEach(function (q) {
    var v = q[1], c = M[3] * v[0] + M[7] * v[1] + M[11] * v[2] + M[15], x = (M[0] * v[0] + M[4] * v[1] + M[8] * v[2] + M[12]) / c, y = (M[1] * v[0] + M[5] * v[1] + M[9] * v[2] + M[13]) / c, on = named && !nxt && !(cur.sw && isOff) && c > 0 && Math.abs(x) < .97 && Math.abs(y) < .94;
    var X = (x * .5 + .5) * w, Y = (.5 - y * .5) * h, half = q[0].offsetWidth / 2 || 40, T, k, hit = function (u) { return Math.abs(u[0] - X) < u[2] + half + 4 && Math.abs(u[1] - T) < 36; };
    if (X < half + 4 || X > w - half - 4) on = false; if (q[2] === 'l' && X + half > w * split - 6 || q[2] === 'r' && X - half < w * split + 6) on = false;
    T = Math.max(Y + 38, h * .3); if (Math.abs(T - two) < 38 && X + half > tw - 104 && X - half < tw + 154) T = Math.min(two - 37, Y - 26); for (k = 0; on && k < 3 && used.some(hit); k++) T += 38;      // names hang below the part they name, never over the top of the picture
    if (used.some(hit) || T > h - 20 || T > h - 70 && X + half > w - 146) on = false; if (on) used.push([X, T, half]);
    q[0].style.visibility = q[3].style.visibility = on ? "visible" : "hidden"; q[0].style.transform = "translate(" + X.toFixed(1) + "px," + T.toFixed(1) + "px) translate(-50%,-50%)";
    q[3].style.transform = "translate(" + X.toFixed(1) + "px," + Y.toFixed(1) + "px)"; q[3].style.height = Math.max(0, T - Y - 15).toFixed(1) + "px";
  });
}

// ---------- controls
var drag = null, vel = { a: 0, p: 0 }, pinch = 0;
function pt(e) { var t = e.touches ? e.touches[0] : e; return [t.clientX, t.clientY]; }
function gap(e) { return Math.hypot ? Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY) : 100; }
function down(e) { if (e.touches && e.touches.length === 2) { pinch = gap(e) / zoom; drag = null; e.preventDefault(); return; } if (e.button) return; drag = pt(e); vel.a = vel.p = 0; cv.className = "grab"; if (e.touches) e.preventDefault(); }
function move(e) {
  if (e.touches && e.touches.length === 2 && pinch) { zoom = Math.max(1, Math.min(2.2, gap(e) / pinch)); e.preventDefault(); return; }
  if (!drag || nxt) return; var q = pt(e), k = fv / cv.clientHeight, da = -(q[0] - drag[0]) * k, dp = (q[1] - drag[1]) * k; want.a += da; want.p += dp; vel.a = da; vel.p = dp; drag = q; swing = -1; hint(); if (e.cancelable) e.preventDefault();
}
function up() { drag = null; pinch = 0; cv.className = ""; }
cv.addEventListener("mousedown", down); window.addEventListener("mousemove", move); window.addEventListener("mouseup", up);
cv.addEventListener("touchstart", down, false); cv.addEventListener("touchmove", move, false); cv.addEventListener("touchend", up); cv.addEventListener("touchcancel", up);
cv.addEventListener("wheel", function (e) { e.preventDefault(); zoom = Math.max(1, Math.min(2.2, zoom * Math.exp(-e.deltaY * .0015))); }, false);
function hint() { $("hint").style.opacity = 0; }
setTimeout(hint, 7000);
function go(i) {
  if (nxt || i === idx && cur || i < 0 || i >= STOPS.length) return; var st = STOPS[i], was = STOPS[idx]; idx = i; if (!!st.sw !== !!was.sw || st.sw || talk) isOff = false; paint(); if (talk) cue(); else if (V) V.at = -1;
  load(st, function () {
    if (STOPS[idx] !== st) return; showWait();
    if (!cur) { cur = st; look.a = want.a = st.look[0]; look.p = want.p = st.look[1]; tags(); sharp(st); return; }
    from = { eye: eye.slice(), h: heading(cur, look), p: look.p }; nxt = st; fly = 0; zoom = 1; want.a = st.look[0]; want.p = st.look[1]; vel.a = vel.p = 0; fit(); clampLook(want, st); sharp(st); $('split').style.display = 'none';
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
  var dn = function (e) { held = true; e.preventDefault(); e.stopPropagation(); }, mv = function (e) { if (held) { set(pt(e)[0]); if (e.cancelable) e.preventDefault(); } }, en = function () { held = false; };
  h.addEventListener("mousedown", dn); h.addEventListener("touchstart", dn, false); window.addEventListener("mousemove", mv); window.addEventListener("touchmove", mv, false); window.addEventListener("mouseup", en); window.addEventListener("touchend", en);
  h.addEventListener("keydown", function (e) { var d = e.key === "ArrowLeft" ? -.05 : e.key === "ArrowRight" ? .05 : 0; if (d) { split = Math.max(.08, Math.min(.92, split + d)); h.style.left = split * 100 + "%"; e.stopPropagation(); e.preventDefault(); } });
})();
$("prev").onclick = function () { go(idx - 1); }; $("next").onclick = function () { go(idx + 1); }; $("on").onclick = function () { flip(false); }; $("off").onclick = function () { flip(true); };
$("names").onclick = function () { named = !named; this.setAttribute("aria-pressed", String(named)); if (!named) paint(); };
function full(v) { $("stage").className = v ? "full" : ""; $("full").setAttribute("aria-pressed", String(v)); $("full").setAttribute("aria-label", v ? "Show the text" : "Hide the text for a bigger view"); if (!v) level(STOPS[idx]); }
$("full").onclick = function () { full($("stage").className !== "full"); };
$("about").onclick = function () { hush(); $("sheet").hidden = false; $("close").focus(); }; $("close").onclick = function () { $("sheet").hidden = true; $("about").focus(); };
window.addEventListener("keydown", function (e) {
  if (e.key === "Escape") { if ($("sheet").hidden) { try { if (parent !== window && parent.CHIPT) parent.CHIPT.back(); } catch (x) {} } $("sheet").hidden = true; return; } if (!$("sheet").hidden || e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return;
  if (e.key === "ArrowRight" || e.key === "PageDown") go(idx + 1); else if (e.key === "ArrowLeft" || e.key === "PageUp") go(idx - 1); else if (e.key === " ") flip(!isOff); else if (e.key === "a") want.a -= 8; else if (e.key === "d") want.a += 8; else if (e.key === "w") want.p += 6; else if (e.key === "s") want.p -= 6; else return; e.preventDefault();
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
function play() {
  if (talk) { hush(); return; } hint();
  if (!V) {
    V = new Audio(); V.at = -1; V.preload = "auto"; V.onerror = function () { if (talk) { hush(); V.at = -1; lost(); } };
    V.onended = function () { if (talk !== 1) return; if (idx + 1 < STOPS.length) { talk = 3; rest = .7; } else { over = true; V.at = -1; hush(); } };
    V.onpause = function () { if (talk === 1 && !V.ended) hush(); };
  }
  if (over && idx === STOPS.length - 1) { over = false; talk = 2; go(0); V.play(); V.pause(); face(); return; }
  over = false; if (V.at !== idx || V.ended) { V.at = -1; if (isOff) flip(false); cue(); }
  speak(); if (!here()) { talk = 2; V.pause(); }                // the tap itself has to start the sound on an iPhone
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
window.TOUR = { play: play, voice: function () { return V; },  go: go, flip: flip, state: function () { return { idx: idx, ready: !!(cur && cur.ready), split: split, isOff: isOff, sharp: !!(cur && (isOff ? cur.bigoff : cur.bigon)), flying: !!nxt, off: off01, talk: talk, a: look.a, p: look.p, zoom: zoom, q: q }; } };
var first = 0; STOPS.forEach(function (s, i) { if ('#' + s.key === location.hash) first = i; }); paint(); go(first); requestAnimationFrame(frame);
})();
