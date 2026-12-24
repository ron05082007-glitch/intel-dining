/* Walk mode of the lighting simulation: a player walks through the building and presses the wall switches.
   Light: one baked layer per push-button group (Blender Cycles), added in linear light. */
(() => {
'use strict';
const SRC = (document.currentScript && document.currentScript.src) || 'sim/walk/walk.js';
const DIR = SRC.replace(/walk\.js(\?.*)?$/, '');
const PH = matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 700;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NAMES = {H1:'אולם · שורות 1–3', H2:'אולם · שורות 4–6', H3:'אולם · שורה 7', S1:'אולם קטן · 1–3', S2:'אולם קטן · 4–5', V1:'הגשה · 1', V2:'הגשה · 2', V3:'הגשה · 3', K1:'מטבח · 1', K2:'מטבח · 2', K3:'מטבח · 3', B16:'מסדרון B-16R', A13:'מסדרון A-13R', A14:'מסדרון A-14S', REST:'מחסנים וחדרי הכנה', EM:'תאורת חירום', EX:'שלטי יציאה', DAY:'אור יום'};
const ROOMLIGHTS = ['B16', 'A13', 'A14', 'REST'];
let J, D, gl, cv, root, raf = 0, opened = false;
let P = {x: 0, y: 0, yaw: 0, pitch: -0.05, vz: 0}, keys = {}, W = {}, on = {}, day = false, cut = false, EXP = 1, expT = 1, last = 0, bob = 0;
let prog = {}, vao = {}, cnt = {}, tex = {}, grid, focus = null, hint;
const $ = (s, r = root) => r.querySelector(s);

function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e }

async function gunzip(buf) {
  if (!('DecompressionStream' in window)) throw new Error('ds');
  const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(s).arrayBuffer();
}

const early = {};      // pictures asked for while the building is still on its way
const warm = u => { (early[u] = load(u)).catch(() => 0) };
// packed arrays (made by website-speed/loading/pack.py): header, gzip of the arrays, and what follows them (a picture)
async function unpack(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(r.status);
  const buf = await r.arrayBuffer(), m = 4 + new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, m - 4)));
  const src = new Uint8Array(await gunzip(new Uint8Array(buf, m, h.gz))), bin = new ArrayBuffer(h.n);
  for (const k in h.b) {
    const [o, l] = h.b[k], [es, st, mode] = h.f[k], s = src.subarray(o, o + l);
    if (!mode) { new Uint8Array(bin, o, l).set(s); continue }
    const out = new (es === 4 ? Uint32Array : es === 2 ? Uint16Array : Uint8Array)(bin, o, l / es), n = out.length, a = n / st;
    const at = es === 4 ? i => s[i] | s[i + n] << 8 | s[i + 2 * n] << 16 | s[i + 3 * n] << 24 : i => s[i] | s[i + n] << 8;
    if (mode === 2) for (let i = 0, next = 0; i < n; i++) { const d = at(i); out[i] = next - d; if (!d) next++ }      // counted back from the next new vertex
    else for (let c = 0, i = 0; c < st; c++) for (let v = 0, p = 0, j = c; v < a; v++, i++, j += st) { const d = es === 1 ? s[i] : at(i); p = p + (es === 1 ? d : d >>> 1 ^ -(d & 1)) | 0; out[j] = p }      // differences
  }
  return {h, bin, rest: new Uint8Array(buf, m + h.gz)};
}

function img(u) { const p = early[u] || load(u); delete early[u]; return p }
function load(u) { return new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => no(new Error(u)); i.src = u }) }

// ---------- GL
function sh(t, s) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o }
function mk(vs, fs, attrs) {
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nprecision highp float;precision highp int;\n' + vs));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;\n' + TONE + fs));
  attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return new Proxy({p}, {get: (t, k) => k in t ? t[k] : (t[k] = gl.getUniformLocation(p, k))});
}
const NL = 18;
const TONE = `uniform float EXP;out vec4 o;
vec3 tone(vec3 c){c*=EXP;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
`;
const VHEAD = `uniform mat4 VP;uniform vec4 Q;in vec3 p;vec4 place(){return VP*vec4(Q.xyz+p*Q.w,1.);}
`;

function build() {
  prog.big = mk(VHEAD + `in vec2 u;out vec2 v;void main(){v=vec2(u.x,1.-u.y);gl_Position=place();}`,
    `uniform sampler2DArray LM;uniform sampler2D AL;uniform float Wt[${NL}];uniform vec3 T[${NL}];uniform float AMB;in vec2 v;
     void main(){vec3 E=vec3(AMB);for(int i=0;i<${NL};i++){if(Wt[i]>.0004){float c=texture(LM,vec3(v,float(i))).r;E+=Wt[i]*T[i]*c*c*c;}}
     vec3 a=texture(AL,v).rgb;o=vec4(tone(a*E),1.);}`, ['p', 'u']);
  prog.small = mk(VHEAD + `in vec3 al;in vec4 l0;in vec4 l1;in vec4 l2;in vec4 l3;in vec4 l4;uniform float Wt[${NL}];uniform vec3 T[${NL}];uniform float AMB;out vec3 c;
     void main(){float l[20]=float[20](l0.x,l0.y,l0.z,l0.w,l1.x,l1.y,l1.z,l1.w,l2.x,l2.y,l2.z,l2.w,l3.x,l3.y,l3.z,l3.w,l4.x,l4.y,l4.z,l4.w);
     vec3 E=vec3(AMB);for(int i=0;i<${NL};i++){float q=l[i];E+=Wt[i]*T[i]*q*q*q;}c=pow(al,vec3(2.2))*E;gl_Position=place();}`,
    `in vec3 c;void main(){o=vec4(tone(c),1.);}`, ['p', 'al', 'l0', 'l1', 'l2', 'l3', 'l4']);
  prog.glass = mk(VHEAD + `void main(){gl_Position=place();}`,
    `uniform vec4 G;void main(){o=vec4(tone(G.rgb),G.a);}`, ['p']);
  prog.emit = mk(VHEAD + `in uint g;flat out uint q;void main(){q=g;gl_Position=place();}`,
    `uniform float Wt[${NL}];uniform float AMB2;uniform int EXI;flat in uint q;
     void main(){uint i=q%100u;if(q==255u){o=vec4(tone(vec3(AMB2*.5)),1.);return;}float w=Wt[i];
     vec3 col=q>=100u?vec3(.12,1.,.35):(int(i)==EXI?vec3(1.):vec3(1.,.95,.86));
     float k=int(i)==EXI?3.:40.;o=vec4(tone(mix(vec3(AMB2*.6),col*k/max(EXP,.05)*1.2,clamp(w,0.,1.))),1.);}`, ['p', 'g']);
}

function buf(kind, data) { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b }

function geo(bin, B) {
  const view = (n, T) => { const [o, l] = B[n]; return new T(bin, o, l / T.BYTES_PER_ELEMENT) };
  // big
  vao.big = gl.createVertexArray(); gl.bindVertexArray(vao.big);
  buf(gl.ARRAY_BUFFER, view('big_pos', Int16Array)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 0, 0);
  buf(gl.ARRAY_BUFFER, view('big_uv', Uint16Array)); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, 0, 0);
  const bi = view('big_idx', Uint32Array); buf(gl.ELEMENT_ARRAY_BUFFER, bi); cnt.big = bi.length;
  // small
  vao.small = gl.createVertexArray(); gl.bindVertexArray(vao.small);
  buf(gl.ARRAY_BUFFER, view('small_pos', Int16Array)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 0, 0);
  buf(gl.ARRAY_BUFFER, view('small_alb', Uint8Array)); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.UNSIGNED_BYTE, true, 0, 0);
  buf(gl.ARRAY_BUFFER, view('small_lay', Uint8Array));
  for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.UNSIGNED_BYTE, true, 20, i * 4) }
  const si = view('small_idx', Uint32Array); buf(gl.ELEMENT_ARRAY_BUFFER, si); cnt.small = si.length;
  // glass
  vao.glass = gl.createVertexArray(); gl.bindVertexArray(vao.glass);
  const gp = view('glass_pos', Int16Array); buf(gl.ARRAY_BUFFER, gp); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 0, 0); cnt.glass = gp.length / 3;
  // emitters
  vao.emit = gl.createVertexArray(); gl.bindVertexArray(vao.emit);
  const ep = view('emit_pos', Int16Array); buf(gl.ARRAY_BUFFER, ep); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 0, 0); cnt.emit = ep.length / 3;
  buf(gl.ARRAY_BUFFER, view('emit_g', Uint8Array)); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_BYTE, 0, 0);
  gl.bindVertexArray(null);
}

const pic = f => DIR + (PH ? 'm_' : '') + f + '.jpg?b=5';
async function textures(progress) {
  const S = PH ? 1024 : 2048;
  tex.lm = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.lm);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(S) + 1, gl.R8, S, S, NL);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  let n = 0;
  await Promise.all(J.layers.map(async (L, i) => {
    const im = await img(pic('lm_' + L));
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.lm);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, gl.RED, gl.UNSIGNED_BYTE, im);
    progress(++n / (NL + 2));
  }));
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.lm);
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const a = await img(pic('albedo'));
  tex.al = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex.al);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, a);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const an = gl.getExtension('EXT_texture_filter_anisotropic');
  if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, PH ? 4 : 8);
  progress(1);
}

// ---------- world
const LI = L => J.layers.indexOf(L);
function blocked(x, y) {
  const g = J.grid, i = Math.floor((x - g.x0) / g.r), j = Math.floor((y - g.y0) / g.r);
  if (i < 0 || j < 0 || i >= g.w || j >= g.h) return true;
  const k = j * g.w + i;
  return (grid[k >> 3] >> (7 - (k & 7))) & 1;
}
function free(x, y) { const r = 0.22; for (let a = 0; a < 8; a++) if (blocked(x + r * Math.cos(a * Math.PI / 4), y + r * Math.sin(a * Math.PI / 4))) return false; return blocked(x, y) === 0 }
function move(dx, dy) {
  if (free(P.x + dx, P.y + dy)) { P.x += dx; P.y += dy; return }
  if (free(P.x + dx, P.y)) { P.x += dx; return }
  if (free(P.x, P.y + dy)) P.y += dy;
}
function cellLight(x, y) {
  const F = J.floor, i0 = Math.floor((x - J.grid.x0) / F.r), j0 = Math.floor((y - J.grid.y0) / F.r);
  let s = 0, n = 0;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= F.w || j >= F.h) continue;
    let v = 0; for (const L of J.layers) if (W[L] > 0) v += W[L] * F.v[L][j * F.w + i];
    if (v > 0 || n === 0) { s += v; n++ }
  }
  return n ? s / n : 0;
}
function floorLight() {   // what the eye meters: the floor where you stand and along the line of sight, up to the first wall
  const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
  let s = cellLight(P.x, P.y) * 0.3, w = 0.3;
  for (const [d, k] of [[1.5, 0.22], [3, 0.2], [5, 0.16], [8, 0.12], [12, 0.1]]) {
    let hit = false; for (let q = 0.5; q <= d; q += 0.5) if (blocked(P.x + sy * q, P.y + cy * q)) { hit = true; break }
    if (hit) break;
    s += cellLight(P.x + sy * d, P.y + cy * d) * k; w += k;
  }
  return s / w;
}function lumT(k) { const t = J.tint[k]; return J.m[k] * (0.2126 * t[0] + 0.7152 * t[1] + 0.0722 * t[2]) / J.m[k] }

function want(L) {
  if (L === 'EX') return 1;
  if (L === 'DAY') return day ? 1 : 0;
  if (cut) return L === 'EM' ? 1 : 0;
  if (L === 'EM') return 0;
  return on[L] ? 1 : 0;
}

// ---------- camera
function mat() {
  const a = cv.width / cv.height, fy = (a < 1 ? 78 : 62) * Math.PI / 180, f = 1 / Math.tan(fy / 2), n = 0.05, z = 120;
  const pr = [f / a, 0, 0, 0, 0, f, 0, 0, 0, 0, (z + n) / (n - z), -1, 0, 0, 2 * z * n / (n - z), 0];
  const cy = Math.cos(P.yaw), sy = Math.sin(P.yaw), cp = Math.cos(P.pitch), sp = Math.sin(P.pitch);
  const F = [sy * cp, cy * cp, sp], R = [cy, -sy, 0], U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]];
  const e = [P.x, P.y, 1.62 + (RM ? 0 : Math.sin(bob) * 0.025)];
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const vw = [R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, -dot(R, e), -dot(U, e), dot(F, e), 1];
  const m = new Float32Array(16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += pr[k * 4 + j] * vw[i * 4 + k]; m[i * 4 + j] = s }
  return {m, e, F, R, U, f, a};
}
function project(C, x, y, z) {
  const m = C.m, X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], Wc = m[3] * x + m[7] * y + m[11] * z + m[15];
  if (Wc < 0.05) return null;
  return [(X / Wc * 0.5 + 0.5) * cv.clientWidth, (1 - (Y / Wc * 0.5 + 0.5)) * cv.clientHeight, Wc];
}

// ---------- switches
function pickAt(C, sx, sy) {   // the switch nearest to the ray through a screen point (or the centre)
  let best = null, bd = 1e9;
  for (const b of D.btn) {
    const dx = b[0] - P.x, dy = b[1] - P.y, d = Math.hypot(dx, dy, b[2] - C.e[2]);
    if (d > 2.6) continue;
    const p = project(C, b[0], b[1], b[2]); if (!p) continue;
    const px = Math.hypot(p[0] - sx, p[1] - sy), lim = Math.max(26, 60 / d);
    if (px < lim && px + d * 8 < bd) { bd = px + d * 8; best = b }
  }
  return best;
}
function press(b) {
  if (!b) return;
  const g = b[4];
  if (cut) { say('אין מתח ברשת: רק תאורת החירום דולקת. החזר את החשמל כדי להדליק.'); return }
  on[g] = !on[g]; click(); panel();
  say(`${on[g] ? 'הדלקת' : 'כיבית'}: ${NAMES[g] || g} · מעגלים <bdi dir="ltr">${b[5]}</bdi>`);
}
let ac;
function click() { try { ac = ac || new AudioContext(); const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = 1900; g.gain.setValueAtTime(.05, ac.currentTime); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + .05); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + .06) } catch (e) {} }
let st;
function say(t) { const m = $('.lw-msg'); m.innerHTML = t; m.style.opacity = 1; clearTimeout(st); st = setTimeout(() => m.style.opacity = 0, 3200) }

// ---------- frame
function frame(now) {
  if (!opened) return;
  raf = requestAnimationFrame(frame);
  const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
  // move
  let f = 0, s = 0, t = 0;
  if (keys.KeyW || keys.ArrowUp) f += 1; if (keys.KeyS || keys.ArrowDown) f -= 1;
  if (keys.KeyD) s += 1; if (keys.KeyA) s -= 1;
  if (keys.ArrowRight) t += 1; if (keys.ArrowLeft) t -= 1;
  if (stick.on) { f += -stick.y; s += stick.x }
  P.yaw += t * dt * 1.9;
  const mag = Math.min(1, Math.hypot(f, s)), sp = (keys.ShiftLeft || keys.ShiftRight ? 3.2 : 1.5) * mag;
  if (mag > 0.05) {
    const k = sp * dt / Math.hypot(f, s), cy = Math.cos(P.yaw), sy = Math.sin(P.yaw);
    move((f * sy + s * cy) * k, (f * cy - s * sy) * k);
    bob += dt * sp * 5.2;
  }
  // lights: LED drivers come up in a fraction of a second
  for (const L of J.layers) { const w = want(L), c = W[L] || 0; W[L] = w > c ? Math.min(w, c + dt / 0.18) : Math.max(w, c - dt / 0.12) }
  // eye adaptation: quick into the light, slow into the dark
  const E = floorLight() + 0.002;
  const tgt = Math.min(6, Math.max(0.2, 0.4 / E));
  expT = tgt; EXP += (tgt - EXP) * (1 - Math.exp(-dt / (tgt < EXP ? 0.35 : 1.6)));
  draw();
  hud();
}
function draw() {
  const C = mat();
  gl.viewport(0, 0, cv.width, cv.height);
  gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
  const Wt = new Float32Array(NL), T = new Float32Array(NL * 3), TV = new Float32Array(NL * 3);
  J.layers.forEach((L, i) => { Wt[i] = W[L] || 0; for (let c = 0; c < 3; c++) { T[i * 3 + c] = J.tint[i][c] * J.m[i]; TV[i * 3 + c] = J.tint[i][c] * J.mv[i] } });
  const amb = day ? 0 : 0.0015;
  const Q = J.q;
  for (const k of ['big', 'small']) {
    const p = prog[k]; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.VP, false, C.m); gl.uniform4f(p.Q, Q[0], Q[1], Q[2], Q[3]);
    gl.uniform1fv(p['Wt[0]'], Wt); gl.uniform3fv(p['T[0]'], k === 'big' ? T : TV); gl.uniform1f(p.AMB, amb); gl.uniform1f(p.EXP, EXP);
    if (k === 'big') { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.lm); gl.uniform1i(p.LM, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.al); gl.uniform1i(p.AL, 1) }
    gl.bindVertexArray(vao[k]); gl.drawElements(gl.TRIANGLES, cnt[k], gl.UNSIGNED_INT, 0);
  }
  let p = prog.emit; gl.useProgram(p.p);
  gl.uniformMatrix4fv(p.VP, false, C.m); gl.uniform4f(p.Q, Q[0], Q[1], Q[2], Q[3]); gl.uniform1fv(p['Wt[0]'], Wt); gl.uniform1f(p.EXP, EXP);
  gl.uniform1f(p.AMB2, 0.05 + 0.2 * floorLight()); gl.uniform1i(p.EXI, LI('EX'));
  gl.bindVertexArray(vao.emit); gl.drawArrays(gl.TRIANGLES, 0, cnt.emit);
  p = prog.glass; gl.useProgram(p.p);
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  gl.uniformMatrix4fv(p.VP, false, C.m); gl.uniform4f(p.Q, Q[0], Q[1], Q[2], Q[3]); gl.uniform1f(p.EXP, EXP);
  const dw = W.DAY || 0;
  gl.uniform4f(p.G, 0.003 + 1.35 * dw, 0.005 + 1.6 * dw, 0.011 + 2.0 * dw, 0.5 + 0.35 * dw);
  gl.bindVertexArray(vao.glass); gl.drawArrays(gl.TRIANGLES, 0, cnt.glass);
  gl.depthMask(true); gl.disable(gl.BLEND);
  gl.bindVertexArray(null);
  draw.C = C;
}

// ---------- HUD
const stick = {on: false, x: 0, y: 0, id: null, ox: 0, oy: 0};
let hudT = '';
function hud() {
  const C = draw.C;
  const sx = pointer.x != null ? pointer.x : cv.clientWidth / 2, sy = pointer.x != null ? pointer.y : cv.clientHeight / 2;
  const b = pickAt(C, PH ? cv.clientWidth / 2 : sx, PH ? cv.clientHeight / 2 : sy) || (PH ? pickAt(C, cv.clientWidth / 2, cv.clientHeight * 0.6) : null);
  focus = b;
  const ring = $('.lw-ring'), pr = $('.lw-prompt');
  if (b) {
    const p = project(C, b[0], b[1], b[2]);
    if (p) { ring.style.display = 'block'; ring.style.transform = `translate(${p[0] - 22}px,${p[1] - 22}px)`; ring.classList.toggle('on', !!on[b[4]] && !cut) }
    const t = `${PH ? '<b>הקש על הלחצן</b>' : '<kbd>E</kbd> או לחיצה'} · ${on[b[4]] && !cut ? 'כיבוי' : 'הדלקה'}: ${NAMES[b[4]] || b[4]} · <bdi dir="ltr">${b[5]}</bdi>`;
    if (t !== hudT) { pr.innerHTML = t; hudT = t } pr.style.opacity = 1;
  } else { ring.style.display = 'none'; pr.style.opacity = 0; hudT = '' }
  mini();
}
let miniBase;
function mini() {
  const c = $('.lw-map'), x = c.getContext('2d'), M = D.map, s = c.width / 1600;
  const tx = u => (u) * s, ty = v => (v - 100) * s;
  if (!miniBase) {
    miniBase = document.createElement('canvas'); miniBase.width = c.width; miniBase.height = c.height;
    const b = miniBase.getContext('2d'); b.fillStyle = 'rgba(8,14,24,.82)'; b.fillRect(0, 0, c.width, c.height);
    for (const w of D.walls) { b.fillStyle = w[4] === 'g' ? 'rgba(120,190,255,.6)' : w[4] === 'w' ? 'rgba(220,228,240,.85)' : 'rgba(0,0,0,0)'; b.fillRect(tx(w[0]), ty(w[1]), Math.max(1, (w[2] - w[0]) * s), Math.max(1, (w[3] - w[1]) * s)) }
  }
  x.drawImage(miniBase, 0, 0);
  for (const f of D.fix) {
    const g = f[4] === 'EM' ? 'EM' : J.layers.includes(f[4]) ? f[4] : 'REST';
    const w = W[g] || 0; if (w < 0.5) continue;
    x.fillStyle = g === 'EM' ? '#7fd1ff' : '#ffe9b0'; x.fillRect(tx(f[0]) - 1.5, ty(f[1]) - 1.5, 3, 3);
  }
  const u = P.x * M[2] + M[0], v = -P.y * M[2] + M[1];
  x.save(); x.translate(tx(u), ty(v)); x.rotate(P.yaw); x.fillStyle = '#ff6a3d';
  x.beginPath(); x.moveTo(0, -7); x.lineTo(5, 5); x.lineTo(-5, 5); x.closePath(); x.fill(); x.restore();
}
function panel() {
  const b = $('.lw-side');
  const nOn = D.fix.filter(f => { const g = f[4] === 'EM' ? 'EM' : J.layers.includes(f[4]) ? f[4] : 'REST'; return want(g) > 0 }).length;
  $('.lw-count').innerHTML = `דולקים <b>${nOn}</b> מתוך <b>${D.fix.length}</b> גופים`;
  b.querySelectorAll('[data-r]').forEach(e => e.setAttribute('aria-pressed', ROOMLIGHTS.every(L => on[L])));
  b.querySelector('[data-day]').setAttribute('aria-pressed', day);
  b.querySelector('[data-cut]').setAttribute('aria-pressed', cut);
}

// ---------- input
const pointer = {x: null, y: null, down: false, sx: 0, sy: 0, moved: 0, id: null};
function bind() {
  const onKey = e => {
    if (!opened) return;
    if (e.code === 'Escape') { close(); return }
    if (e.type === 'keydown' && (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space')) { press(focus); e.preventDefault(); return }
    if (/^(Key[WASD]|Arrow|Shift)/.test(e.code)) { keys[e.code] = e.type === 'keydown'; e.preventDefault() }
  };
  addEventListener('keydown', onKey); addEventListener('keyup', onKey);
  addEventListener('blur', () => { keys = {} });
  bind.off = () => { removeEventListener('keydown', onKey); removeEventListener('keyup', onKey) };
  cv.addEventListener('pointerdown', e => {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (e.pointerType === 'touch' && x < r.width * 0.42 && y > r.height * 0.35 && !stick.on) {
      stick.on = true; stick.id = e.pointerId; stick.ox = x; stick.oy = y; stick.x = stick.y = 0;
      const k = $('.lw-stick'); k.style.display = 'block'; k.style.transform = `translate(${x - 60}px,${y - 60}px)`; $('.lw-knob').style.transform = 'translate(0,0)';
      cv.setPointerCapture(e.pointerId); return;
    }
    if (pointer.id !== null) return;
    pointer.id = e.pointerId; pointer.down = true; pointer.sx = x; pointer.sy = y; pointer.lx = x; pointer.ly = y; pointer.moved = 0;
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (stick.on && e.pointerId === stick.id) {
      let dx = (x - stick.ox) / 50, dy = (y - stick.oy) / 50; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m }
      stick.x = dx; stick.y = dy; $('.lw-knob').style.transform = `translate(${dx * 40}px,${dy * 40}px)`; return;
    }
    if (e.pointerType === 'mouse') { pointer.x = x; pointer.y = y }
    if (pointer.down && e.pointerId === pointer.id) {
      const k = e.pointerType === 'touch' ? 0.0055 : 0.004;
      P.yaw += (x - pointer.lx) * k; P.pitch = Math.max(-1.2, Math.min(1.2, P.pitch - (y - pointer.ly) * k));
      pointer.moved += Math.abs(x - pointer.lx) + Math.abs(y - pointer.ly); pointer.lx = x; pointer.ly = y;
    }
  });
  const up = e => {
    if (stick.on && e.pointerId === stick.id) { stick.on = false; stick.id = null; stick.x = stick.y = 0; $('.lw-stick').style.display = 'none'; return }
    if (e.pointerId !== pointer.id) return;
    const r = cv.getBoundingClientRect();
    if (e.type === 'pointerup' && pointer.moved < 8) press(pickAt(draw.C, e.clientX - r.left, e.clientY - r.top) || (e.pointerType === 'mouse' ? null : focus));
    pointer.down = false; pointer.id = null;
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') pointer.x = null });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  root.querySelector('.lw-x').onclick = close;
  root.querySelector('.lw-side').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.all != null) { if (cut) { say('אין מתח ברשת.'); return } const any = Object.keys(NAMES).some(L => on[L]); for (const L of J.layers) if (!['EM', 'EX', 'DAY'].includes(L)) on[L] = !any; say(any ? 'כל התאורה כבויה' : 'כל התאורה דולקת') }
    else if (b.dataset.r != null) { if (cut) { say('אין מתח ברשת.'); return } const v = !ROOMLIGHTS.every(L => on[L]); ROOMLIGHTS.forEach(L => on[L] = v) }
    else if (b.dataset.day != null) { day = !day; say(day ? 'יום: אור טבעי נכנס מהחלונות' : 'לילה: בחוץ חושך') }
    else if (b.dataset.cut != null) { cut = !cut; say(cut ? 'הפסקת חשמל: נדלקת רק תאורת החירום' : 'החשמל חזר') }
    else if (b.dataset.tp) { const [u, v, yw] = b.dataset.tp.split(',').map(Number); P.x = (u - D.map[0]) / D.map[2]; P.y = -(v - D.map[1]) / D.map[2]; P.yaw = yw; P.pitch = -0.05 }
    click(); panel();
  });
  root.querySelector('.lw-help button').onclick = () => { root.querySelector('.lw-help').hidden = true; cv.focus() };
}

function size() {
  const dpr = Math.min(devicePixelRatio || 1, PH ? 1.25 : 1.5);
  cv.width = Math.max(2, Math.round(cv.clientWidth * dpr)); cv.height = Math.max(2, Math.round(cv.clientHeight * dpr));
}

// ---------- open / close
async function open() {
  if (opened) return;
  opened = true;
  root = el('div', 'lw');
  root.setAttribute('dir', 'rtl'); root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'הליכה חופשית בחדר האוכל');
  root.innerHTML = `<canvas tabindex="0" aria-label="תצוגת המבנה"></canvas>
   <div class="lw-ring" aria-hidden="true"></div><div class="lw-cross" aria-hidden="true"></div>
   <div class="lw-top"><b>הליכה חופשית</b><span class="lw-count"></span><button class="lw-x" type="button" aria-label="סגור">✕</button></div>
   <canvas class="lw-map" width="200" height="250" aria-hidden="true"></canvas>
   <div class="lw-side">
    <button type="button" data-all>הדלק / כבה הכול</button><button type="button" data-r aria-pressed="false">מסדרונות וחדרים</button>
    <button type="button" data-day aria-pressed="false">יום</button><button type="button" data-cut aria-pressed="false">הפסקת חשמל</button>
    <span class="lw-go">קפוץ אל:</span><button type="button" data-tp="1300,590,-0.85">כניסה לאולם</button><button type="button" data-tp="860,505,-1.6">אולם קטן</button><button type="button" data-tp="230,600,1.4">הגשה</button><button type="button" data-tp="392,1112,3.14">מטבח</button>
   </div>
   <div class="lw-prompt" aria-live="polite"></div><div class="lw-msg" aria-live="polite"></div>
   <div class="lw-stick" aria-hidden="true"><div class="lw-knob"></div></div>
   <div class="lw-help"><div><h3>הליכה חופשית בחדר האוכל</h3>
    ${PH ? '<p><b>הליכה:</b> גרור את האגודל בצד שמאל של המסך.</p><p><b>הסתכלות:</b> גרור בכל מקום אחר.</p><p><b>הדלקה:</b> התקרב ללחצן שעל הקיר והקש עליו.</p>'
         : '<p><b>הליכה:</b> <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> או החצים · <kbd>Shift</kbd> לריצה</p><p><b>הסתכלות:</b> גרור עם העכבר</p><p><b>הדלקה:</b> התקרב ללחצן שעל הקיר ולחץ עליו, או <kbd>E</kbd></p>'}
    <p>הלחצנים מפעילים בדיוק את המעגלים שבתוכנית התאורה. האור חושב מראש בתוכנת הדמיה לכל לחצן בנפרד.</p>
    <p class="lw-load">טוען… <span>0%</span></p><button type="button" disabled>התחל ללכת</button></div></div>`;
  document.body.appendChild(root);
  document.documentElement.classList.add('lw-open');
  cv = root.querySelector('canvas');
  const L = $('.lw-load span'), go = $('.lw-help button');
  try {
    gl = cv.getContext('webgl2', {antialias: !PH, alpha: false, powerPreference: 'high-performance'});
    if (!gl) throw new Error('webgl2');
    warm(pic('albedo'));
    const [j, d, g] = await Promise.all([
      fetch(DIR + 'walk.json?b=5').then(r => r.json()).then(j => { j.layers.forEach(L => warm(pic('lm_' + L))); return j }), fetch(DIR + '../data.json').then(r => r.json()),
      unpack(DIR + 'geo.bin?b=6')]);
    J = j; D = d;
    const raw = atob(J.grid.bits); grid = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) grid[i] = raw.charCodeAt(i);
    build(); geo(g.bin, g.h.b);
    await textures(p => L.textContent = Math.round(p * 100) + '%');
    if (!opened) return;
    P.x = (1300 - D.map[0]) / D.map[2]; P.y = -(590 - D.map[1]) / D.map[2]; P.yaw = -0.85; P.pitch = -0.14;
    for (const k of J.layers) W[k] = want(k);
    EXP = 6;
    $('.lw-load').textContent = 'מוכן. הלילה, האולם חשוך: מצא את הלחצנים שליד הדלת.';
    go.disabled = false; go.focus();
  } catch (e) {
    $('.lw-load').textContent = e.message === 'ds' ? 'הדפדפן הזה ישן מדי להליכה החופשית. נסה Chrome, Edge, Firefox או Safari עדכני.' : e.message === 'webgl2' ? 'הדפדפן לא תומך ב־WebGL2, שנדרש להליכה החופשית.' : 'הטעינה נכשלה. בדוק את החיבור ונסה שוב.';
    console.error(e); return;
  }
  bind(); size(); panel();
  addEventListener('resize', size);
  last = 0; raf = requestAnimationFrame(frame);
}
function close() {
  opened = false; cancelAnimationFrame(raf); removeEventListener('resize', size); if (bind.off) bind.off();
  const x = gl && gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
  if (root) root.remove(); document.documentElement.classList.remove('lw-open');
  gl = null; keys = {}; miniBase = null; vao = {}; prog = {}; tex = {};
  const b = document.querySelector('.ls-walk'); if (b) b.focus();
}
if (!document.getElementById('lw-css')) { const l = el('link'); l.id = 'lw-css'; l.rel = 'stylesheet'; l.href = DIR + 'walk.css'; document.head.appendChild(l) }
window.LSWalk = {open, close, get state() { return {P, on, W, EXP, day, cut, focus: focus && focus[4]} }, press: g => { const b = D.btn.find(x => x[4] === g); press(b) }, set: (x, y, yaw, pitch = -0.05) => { P.x = x; P.y = y; P.yaw = yaw; P.pitch = pitch }, keys, setDay: v => { day = v }, setCut: v => { cut = v }, blocked: (x, y) => blocked(x, y)};
})();
