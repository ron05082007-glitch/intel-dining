/* The electrician's shift (chapter 3, loads) in the realistic building.
   The building is the walk model of the lighting simulation: geometry with light baked per switch group in Blender
   Cycles, drawn with raw WebGL2. Everything that moves or opens (boards, sockets, doors, people, sparks, beacons,
   the basement transformer room) is three.js, drawn into the same context and the same depth buffer.
   World: metres, x east, y north, z up (the lighting plan's frame). */
(() => {
'use strict';
const SRC = (document.currentScript && document.currentScript.src) || 'sim/game/real.js';
const DIR = SRC.replace(/real\.js(\?.*)?$/, ''), WDIR = DIR + '../walk/', PDIR = DIR + 'people/';
const PH = matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 700;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const THREE_URL = 'lib/three.min.js';
const BV = '?b=8';      // building version: the walk files always load as one matching set
const NL = 18, EYE = 1.62, BZ = -40;      // BZ: height of the basement floor in the world
let T, J, D, G, gl, cv, root, ren, scene, cam, raf = 0, opened = false, grid;
let prog = {}, vao = {}, cnt = {}, tex = {};
const P = {x: 0, y: 0, yaw: 0, pitch: -0.08, jz: 0, vz: 0};
let keys = {}, W = {}, EXP = 1, last = 0, bob = 0, lvl = 0, third = false, run = false, xray = false, showLab = true, lightsOn = true, soundOn = false;
const $ = (s, r = root) => r.querySelector(s);
const ES = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const store = {get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d } catch (e) { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} }};
function el(tag, cls, html, par) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (par) par.appendChild(e); return e }
function img(u) { return new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(new Error(u)); i.src = u }) }
async function gunzip(buf) {
  if (!('DecompressionStream' in window)) throw new Error('ds');
  return await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
function b64(s) { const r = atob(s), u = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u }
function script(u) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => no(new Error(u)); document.head.appendChild(s) }) }

// =====================================================================================  baked building (raw GL)
function sh(t, s) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o }
const TONE = `uniform float EXP;uniform float XR;out vec4 o;
vec3 tone(vec3 c){c*=EXP;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));
 return mix(c,vec3(.05,.09,.16)+vec3(dot(c,vec3(.3,.59,.11)))*vec3(.22,.32,.5),XR);}
`;
function mk(vs, fs, attrs) {
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nprecision highp float;precision highp int;\n' + vs));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;\n' + TONE + fs));
  attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return new Proxy({p}, {get: (t, k) => k in t ? t[k] : (t[k] = gl.getUniformLocation(p, k))});
}
const VHEAD = `uniform mat4 VP;uniform vec4 Q;in vec3 p;vec4 place(){return VP*vec4(Q.xyz+p*Q.w,1.);}
`;
// surface realism: per material id a tileable detail texture at real size, and a soft view-dependent sheen
// MAT[id] = [tile size m, sheen, detail strength]; ids come from lighting_sim/game_mats.py
const MAT = [[1, 0, 0], [1, 0, 1], [1, .03, 1], [1.2, .12, 1], [.8, .05, 1], [1.2, 0, 1], [1, .05, 1], [.6, .1, 1], [.5, .12, 1], [.6, .62, 1], [1, .14, 0], [1, .05, 1], [.6, .1, 1], [1, 0, 0], [1, .3, 0]];
const SURF = `uniform highp sampler2DArray DT;uniform vec3 MS[15];uniform vec3 CP;uniform float DTON;uniform vec3 FLC;
vec3 surf(vec3 alb,vec3 E,vec3 wp,uint m){
 if(m==13u)return alb*1.5+vec3(.02,.05,.09);   // oven touchscreens glow
 if(m==1u||m==2u||m==12u)E=max(E,FLC*.3);else if(m==5u)E=max(E,FLC*.3);   // walls, doors, ceilings: never darker than a third of the floor light here
 if((m==3u||m==4u)&&FLC.g>.01)E=mix(FLC*.7,E,smoothstep(.08,.35,E.g/FLC.g));
 vec3 N=normalize(cross(dFdx(wp),dFdy(wp)));vec3 V=normalize(CP-wp);vec3 s=MS[min(m,14u)];
 vec3 d=vec3(1.);if(m>0u&&DTON>0.){vec3 a=abs(N);vec2 q=a.z>=a.x&&a.z>=a.y?wp.xy:a.x>=a.y?wp.zy:wp.zx;
  d=mix(vec3(1.),texture(DT,vec3(q/s.x,float(m-1u))).rgb*2.,s.z*DTON);}
 if(dot(N,V)<0.)N=-N;float f=pow(1.-max(dot(N,V),0.),5.);
 vec3 R=reflect(-V,N);bool mt=s.y>=.5;
 vec3 env=E*(mt?mix(.1,.62,smoothstep(-.3,.8,R.z)):mix(.22,1.3,smoothstep(-.35,.75,R.z)))*(.7+.3*d.r);   // ceiling above, floor below
 float k=(mt?s.y:min(s.y*(.3+2.7*f),.55))*DTON;                                  // metal: steady; others: fresnel
 return mix(alb*d*E*(mt?.45:1.),env,k);}
`;
function build() {
  // the building samples ONE light texture: the switch layers are summed into it only when a light changes (comp)
  prog.big = mk(VHEAD + `in vec2 u;in uint m;out vec2 v;out vec3 wp;flat out uint mm;void main(){v=vec2(u.x,1.-u.y);wp=Q.xyz+p*Q.w;mm=m;gl_Position=place();}`,
    SURF + `uniform sampler2D CM;uniform sampler2D AL;uniform float AMB;uniform float EM;uniform int ENC;in vec2 v;in vec3 wp;flat in uint mm;
     void main(){vec3 c=texture(CM,v).rgb;vec3 E=ENC==1?c*c*c*EM:c;E+=vec3(AMB);
     vec3 a=texture(AL,v).rgb;o=vec4(tone(surf(a,E,wp,mm)),1.);}`, ['p', 'u', 'm']);
  prog.comp = mk(`void main(){vec2 q=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(q*2.-1.,0.,1.);}`,
    `uniform sampler2DArray LM;uniform float Wt[${NL}];uniform vec3 T[${NL}];uniform float EM;uniform int ENC;
     void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec3 E=vec3(0.);for(int i=0;i<${NL};i++){if(Wt[i]>.0004){float c=texelFetch(LM,ivec3(p,i),0).r;E+=Wt[i]*T[i]*c*c*c;}}
     o=vec4(ENC==1?pow(clamp(E/EM,0.,1.),vec3(1./3.)):E,1.);}`, []);
  prog.small = mk(VHEAD + `in vec3 al;in vec4 l0;in vec4 l1;in vec4 l2;in vec4 l3;in vec4 l4;in uint m;uniform float Wt[${NL}];uniform vec3 T[${NL}];uniform float AMB;out vec3 c;out vec3 e;out vec3 wp;flat out uint mm;
     void main(){float l[20]=float[20](l0.x,l0.y,l0.z,l0.w,l1.x,l1.y,l1.z,l1.w,l2.x,l2.y,l2.z,l2.w,l3.x,l3.y,l3.z,l3.w,l4.x,l4.y,l4.z,l4.w);
     vec3 E=vec3(AMB);for(int i=0;i<${NL};i++){float q=l[i];E+=Wt[i]*T[i]*q*q*q;}c=pow(al,vec3(2.2));e=E;wp=Q.xyz+p*Q.w;mm=m;gl_Position=place();}`,
    SURF + `in vec3 c;in vec3 e;in vec3 wp;flat in uint mm;void main(){o=vec4(tone(surf(c,e,wp,mm)),1.);}`, ['p', 'al', 'l0', 'l1', 'l2', 'l3', 'l4', 'm']);
  prog.glass = mk(VHEAD + `void main(){gl_Position=place();}`, `uniform vec4 G;void main(){o=vec4(tone(G.rgb),G.a);}`, ['p']);
  prog.emit = mk(VHEAD + `in uint g;flat out uint q;void main(){q=g;vec3 w=Q.xyz+p*Q.w;if(w.z>3.)w.z-=.005;gl_Position=VP*vec4(w,1.);}`,
    `uniform float Wt[${NL}];uniform float AMB2;uniform int EXI;flat in uint q;
     void main(){uint i=q%100u;if(q==255u){o=vec4(tone(vec3(AMB2*.5)),1.);return;}float w=Wt[i];
     vec3 col=q>=100u?vec3(.12,1.,.35):(int(i)==EXI?vec3(1.):vec3(1.,.95,.86));
     float k=int(i)==EXI?3.:40.;o=vec4(tone(mix(vec3(AMB2*.6),col*k/max(EXP,.05)*1.2,clamp(w,0.,1.))),1.);}`, ['p', 'g']);
}
function buf(kind, data) { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b }
function geo(bin) {
  const Gg = J.geo, view = (n, Ty) => { const [o, l] = Gg[n]; return new Ty(bin, o, l / Ty.BYTES_PER_ELEMENT) };
  try { cutDoors.n = cutDoors(view('big_pos', Int16Array), view('big_idx', Uint32Array)) + cutDoors(view('small_pos', Int16Array), view('small_idx', Uint32Array)) + cutDoors(view('glass_pos', Int16Array), null) } catch (e) { console.warn('doors', e) }
  vao.big = gl.createVertexArray(); gl.bindVertexArray(vao.big);
  buf(gl.ARRAY_BUFFER, view('big_pos', Int16Array)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 0, 0);
  buf(gl.ARRAY_BUFFER, view('big_uv', Uint16Array)); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, 0, 0);
  const nB = Gg.big_pos[3][0], nS = Gg.small_pos[3][0], MT = geo.mats && geo.mats.length === nB + nS ? geo.mats : new Uint8Array(nB + nS);
  buf(gl.ARRAY_BUFFER, MT.subarray(0, nB)); gl.enableVertexAttribArray(2); gl.vertexAttribIPointer(2, 1, gl.UNSIGNED_BYTE, 0, 0);
  const bi = view('big_idx', Uint32Array); buf(gl.ELEMENT_ARRAY_BUFFER, bi); cnt.big = bi.length;
  vao.small = gl.createVertexArray(); gl.bindVertexArray(vao.small);
  buf(gl.ARRAY_BUFFER, view('small_pos', Int16Array)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 0, 0);
  buf(gl.ARRAY_BUFFER, view('small_alb', Uint8Array)); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.UNSIGNED_BYTE, true, 0, 0);
  buf(gl.ARRAY_BUFFER, view('small_lay', Uint8Array));
  for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.UNSIGNED_BYTE, true, 20, i * 4) }
  buf(gl.ARRAY_BUFFER, MT.subarray(nB)); gl.enableVertexAttribArray(7); gl.vertexAttribIPointer(7, 1, gl.UNSIGNED_BYTE, 0, 0);
  const si = view('small_idx', Uint32Array); buf(gl.ELEMENT_ARRAY_BUFFER, si); cnt.small = si.length;
  vao.glass = gl.createVertexArray(); gl.bindVertexArray(vao.glass);
  const gp = view('glass_pos', Int16Array); buf(gl.ARRAY_BUFFER, gp); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 0, 0); cnt.glass = gp.length / 3;
  vao.emit = gl.createVertexArray(); gl.bindVertexArray(vao.emit);
  const ep = view('emit_pos', Int16Array); buf(gl.ARRAY_BUFFER, ep); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 0, 0); cnt.emit = ep.length / 3;
  buf(gl.ARRAY_BUFFER, view('emit_g', Uint8Array)); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_BYTE, 0, 0);
  gl.bindVertexArray(null);
}
async function textures(progress) {
  const pre = PH ? 'm_' : '', S = PH ? 1024 : 2048, an0 = gl.getExtension('EXT_texture_filter_anisotropic');
  tex.lm = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.lm);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(S) + 1, gl.R8, S, S, NL);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  let n = 0;
  await Promise.all(J.layers.map(async (L, i) => {
    const im = await img(WDIR + pre + 'lm_' + L + '.jpg' + BV);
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
  // the summed light texture: half float where it can be rendered to, else 8 bit with cube-root encoding
  const hf = !!gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
  tex.cmS = S; tex.cmEnc = hf ? 0 : 1;
  tex.cm = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex.cm);
  gl.texStorage2D(gl.TEXTURE_2D, Math.log2(S) + 1, hf ? gl.RGBA16F : gl.RGBA8, S, S);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  tex.cmFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, tex.cmFb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.cm, 0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && hf) {   // half float not renderable after all: 8 bit
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteTexture(tex.cm); tex.cmEnc = 1;
    tex.cm = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex.cm); gl.texStorage2D(gl.TEXTURE_2D, Math.log2(S) + 1, gl.RGBA8, S, S);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, tex.cmFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.cm, 0);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); vao.none = gl.createVertexArray(); tex.cmW = null;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 1);
  if (an0) gl.texParameterf(gl.TEXTURE_2D, an0.TEXTURE_MAX_ANISOTROPY_EXT, PH ? 4 : 8);
  const a = await img(WDIR + pre + 'albedo.jpg' + BV);
  tex.al = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex.al);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, a);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 2);
  const an = gl.getExtension('EXT_texture_filter_anisotropic');
  if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, PH ? 4 : 8);
  // surface detail: 11 tiles stacked vertically in one jpg -> texture array (optional: plain look if it fails)
  tex.dt = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.dt); tex.dtOn = 0;
  gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 1, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
  try {
    const d = await img(DIR + (PH ? 'm_' : '') + 'detail.jpg' + BV), s = d.width, nL = Math.round(d.height / s);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.dt);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, s, s, nL, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, PH ? 4 : 8);
    tex.dtOn = 1;
  } catch (e) { console.warn('detail', e) }
  progress(1);
}

// =====================================================================================  world queries
const LI = L => J.layers.indexOf(L);
const toUV = (x, y) => [x * D.map[2] + D.map[0], -y * D.map[2] + D.map[1]];
const fromUV = (u, v) => [(u - D.map[0]) / D.map[2], -(v - D.map[1]) / D.map[2]];
let extra = [];     // [x0,y0,x1,y1] boxes that block walking (boards)
function blockedG(x, y) {
  const g = J.grid, i = Math.floor((x - g.x0) / g.r), j = Math.floor((y - g.y0) / g.r);
  if (i < 0 || j < 0 || i >= g.w || j >= g.h) return 1;
  const k = j * g.w + i;
  return (grid[k >> 3] >> (7 - (k & 7))) & 1;
}
function blocked(x, y) {
  if (lvl < 0) return bsmBlocked(x, y);
  if (blockedG(x, y)) return true;
  for (const r of extra) if (x > r[0] && x < r[2] && y > r[1] && y < r[3]) return true;
  for (const d of doors) if (d.t < .6 && x > d.box[0] && x < d.box[2] && y > d.box[1] && y < d.box[3]) return true;
  return false;
}
function free(x, y, r = 0.22) { for (let a = 0; a < 8; a++) if (blocked(x + r * Math.cos(a * Math.PI / 4), y + r * Math.sin(a * Math.PI / 4))) return false; return !blocked(x, y) }
function move(dx, dy) {
  if (free(P.x + dx, P.y + dy)) { P.x += dx; P.y += dy; return true }
  if (free(P.x + dx, P.y)) { P.x += dx; return true }
  if (free(P.x, P.y + dy)) { P.y += dy; return true }
  // stuck inside something (a door that closed on you, a spawn point): let the player walk out, but not deeper in
  if (!free(P.x, P.y)) { const n = x => { let k = 0; for (let a = 0; a < 8; a++) if (blocked(x[0] + .22 * Math.cos(a * Math.PI / 4), x[1] + .22 * Math.sin(a * Math.PI / 4))) k++; return k + (blocked(x[0], x[1]) ? 4 : 0) };
    if (n([P.x + dx, P.y + dy]) <= n([P.x, P.y])) { P.x += dx; P.y += dy; return true } }
  return false;
}
function cellRGB(x, y, out) {     // baked light falling on the floor around a point (rgb, same units as the shaders)
  const F = J.floor, i0 = Math.floor((x - J.grid.x0) / F.r), j0 = Math.floor((y - J.grid.y0) / F.r);
  out[0] = out[1] = out[2] = 0; let n = 0;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= F.w || j >= F.h) continue;
    let r = 0, g = 0, b = 0;
    J.layers.forEach((L, k) => { const w = W[L]; if (w > 0) { const v = w * F.v[L][j * F.w + i]; r += v * J.tint[k][0]; g += v * J.tint[k][1]; b += v * J.tint[k][2] } });
    if (r + g + b > 0 || n === 0) { out[0] += r; out[1] += g; out[2] += b; n++ }
  }
  if (n) { out[0] /= n; out[1] /= n; out[2] /= n }
  return out;
}
const _c = [0, 0, 0];
function cellLight(x, y) { cellRGB(x, y, _c); return 0.2126 * _c[0] + 0.7152 * _c[1] + 0.0722 * _c[2] }
function floorLight() {
  const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
  let s = cellLight(P.x, P.y) * 0.3, w = 0.3;
  for (const [d, k] of [[1.5, 0.22], [3, 0.2], [5, 0.16], [8, 0.12], [12, 0.1]]) {
    let hit = false; for (let q = 0.5; q <= d; q += 0.5) if (blockedG(P.x + sy * q, P.y + cy * q)) { hit = true; break }
    if (hit) break;
    s += cellLight(P.x + sy * d, P.y + cy * d) * k; w += k;
  }
  return s / w;
}

// =====================================================================================  game clock & light layers
let clock = 390, roomOff = new Set(), flick = 0;
function dayK() { const h = clock / 60; return Math.max(0, Math.min(1, (h - 6) / 1.5, (19 - h) / 1.5)) }
function want(L) {
  if (L === 'EX') return 1;
  if (L === 'DAY') return lvl < 0 ? 0 : dayK();
  if (L === 'EM') return lightsOn && !anyDown ? 0 : 1;
  if (!lightsOn) return 0;
  const pw = PW[L] == null ? 1 : PW[L];
  if (roomOff.has(L)) return flick > 0 ? (Math.sin(performance.now() / 25) > 0 ? pw : 0) : 0;
  return pw;
}
// ---- breakers: every board has a main switch and one breaker per circuit; C also feeds A, B and CR1/CR2
const BRK = {}, FEEDS = ['לוח A', 'לוח B', 'CR1-CR2', 'קבלים'];
let PW = {}, anyDown = false, LF = null;
// breaker ids: 'l:A-3T' lighting circuit, 's:A-3T' socket circuit, 'f:לוח A' feeder in board C
const boardOf = id => { const l = id.slice(2); return id[0] === 'f' ? 'C' : l.startsWith('CR') ? l.split('-')[0] : l[0] };
function boardFed(k) { const C = BRK.C; if (!C || !C.main) return false; if (k === 'C') return true; return C.on['f:' + (k === 'A' ? 'לוח A' : k === 'B' ? 'לוח B' : 'CR1-CR2')] !== false }
function boardLive(k) { return boardFed(k) && !!BRK[k] && BRK[k].main }
function circLive(id) { const k = boardOf(id); return boardLive(k) && BRK[k].on[id] !== false }
function recalcPower() {
  if (!LF) { LF = {}; for (const f of D.fix) { if (f[4] === 'EM') continue; const g = J.layers.includes(f[4]) ? f[4] : 'REST'; (LF[g] = LF[g] || []).push('l:' + f[2]) } }
  PW = {}; for (const L in LF) PW[L] = LF[L].filter(circLive).length / LF[L].length;
  anyDown = ['A', 'B', 'C'].some(k => BRK[k] && !boardLive(k));
}
function layersIn(x0, y0, x1, y1) {   // light groups with luminaires inside a world box
  const s = new Set();
  for (const f of D.fix) {
    const [x, y] = fromUV(f[0], f[1]);
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1) { const g = f[4] === 'EM' ? 'EM' : J.layers.includes(f[4]) ? f[4] : 'REST'; if (g !== 'EM') s.add(g) }
  }
  return s;
}

// =====================================================================================  three.js helpers (z up)
let M3 = {};
function ctex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t }
function BX(w, d, h, m, x, y, z, par) { const o = new T.Mesh(new T.BoxGeometry(w, d, h), m); o.position.set(x, y, z); (par || scene).add(o); return o }
function facePlane(w, h) { const g = new T.PlaneGeometry(w, h); g.rotateX(Math.PI / 2); g.rotateZ(Math.PI); return g }   // normal +y, up +z
function cylZ(rt, rb, h, seg, m) { const g = new T.CylinderGeometry(rt, rb, h, seg); g.rotateX(Math.PI / 2); return new T.Mesh(g, m) }
function faceTo(o, nx, ny) { o.rotation.z = Math.atan2(-nx, ny) }   // local +y looks along (nx, ny)
const spr = (tx, color, s, noDepth) => { const m = new T.Sprite(new T.SpriteMaterial({map: tx, color: color == null ? 0xffffff : color, transparent: true, depthWrite: false, depthTest: !noDepth})); m.scale.set(s, s, 1); if (noDepth) m.renderOrder = 999; return m };
const COL = {A: 0x2f8cff, B: 0xff8a1f, C: 0x22a86a, CR: 0x8b5cf6};
const nsort = a => a.sort((p, q) => parseInt(p.split('-')[1]) - parseInt(q.split('-')[1]));

// lights for the three.js objects: they follow the baked light where the player stands
let amb, sunL, bsmLights = [];
function setupThree() {
  ren = new T.WebGLRenderer({canvas: cv, context: gl, antialias: !PH});
  ren.autoClear = false; ren.outputEncoding = T.sRGBEncoding;
  const ch = T.ShaderChunk.tonemapping_pars_fragment, re = /vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/;
  if (re.test(ch)) {
    T.ShaderChunk.tonemapping_pars_fragment = ch.replace(re, 'vec3 CustomToneMapping( vec3 color ) { color *= toneMappingExposure; return clamp((color*(2.51*color+.03))/(color*(2.43*color+.59)+.14),0.,1.); }');
    ren.toneMapping = T.CustomToneMapping;
  } else ren.toneMapping = T.ACESFilmicToneMapping;
  scene = new T.Scene();
  cam = new T.PerspectiveCamera(62, 1, 0.05, 120); cam.up.set(0, 0, 1);
  amb = new T.AmbientLight(0xffffff, 0); scene.add(amb);
  sunL = new T.DirectionalLight(0xffffff, 0); sunL.position.set(0.35, 0.25, 1); scene.add(sunL);
  M3 = {
    plate: new T.MeshPhongMaterial({color: 0xf7f7f4, specular: 0x444444, shininess: 60}), face: new T.MeshPhongMaterial({color: 0xe9e9e4}),
    pin: new T.MeshBasicMaterial({color: 0x222222}), ip: new T.MeshPhongMaterial({color: 0x9aa3ab, specular: 0x333333, shininess: 30}), lid: new T.MeshPhongMaterial({color: 0xb7c0c8, transparent: true, opacity: .85}),
    body: new T.MeshPhongMaterial({color: 0xd3d8dc, specular: 0x555555, shininess: 40}), door: new T.MeshPhongMaterial({color: 0xdfe3e6, specular: 0x666666, shininess: 50}),
    kick: new T.MeshLambertMaterial({color: 0x3a3f45}), handle: new T.MeshPhongMaterial({color: 0x30353a, shininess: 80}),
    wood: new T.MeshLambertMaterial({color: 0xb98a5e}), frame: new T.MeshLambertMaterial({color: 0x9aa3ab})
  };
}

// =====================================================================================  people (Rocketbox, skinned on the GPU)
const AV = {};      // name -> {geo, anims:{k:{tex,n,ping,fps,nb}}, map, mask}
const people = [];  // {mesh, av, anim, t, speed, x, y, ...}
const PVS = `attribute vec4 si;attribute vec4 sw;uniform sampler2D bt;uniform vec2 bs;uniform vec3 fr;varying vec2 vUv;varying vec3 vN;varying vec3 vW;varying float vH;
mat4 bm(float b,float f){float x=b*3.;float v=(f+.5)/bs.y;vec4 r0=texture2D(bt,vec2((x+.5)/bs.x,v)),r1=texture2D(bt,vec2((x+1.5)/bs.x,v)),r2=texture2D(bt,vec2((x+2.5)/bs.x,v));
 return mat4(r0.x,r1.x,r2.x,0.,r0.y,r1.y,r2.y,0.,r0.z,r1.z,r2.z,0.,r0.w,r1.w,r2.w,1.);}
mat4 bb(float b){return bm(b,fr.x)*(1.-fr.z)+bm(b,fr.y)*fr.z;}
void main(){mat4 S=bb(si.x)*sw.x+bb(si.y)*sw.y+bb(si.z)*sw.z+bb(si.w)*sw.w;vec4 p=S*vec4(position,1.);vN=normalize(mat3(modelMatrix)*mat3(S)*normal);vUv=vec2(uv.x,1.-uv.y);
 vec4 w=modelMatrix*p;vW=w.xyz;vH=p.z;gl_Position=projectionMatrix*viewMatrix*w;}`;
// people: light from the ceiling above, a warm bounce from the floor, soft rim at the silhouette, darker near the feet
const PFS = `uniform sampler2D map;uniform vec3 E;varying vec2 vUv;varying vec3 vN;varying vec3 vW;varying float vH;
void main(){vec3 a=pow(texture2D(map,vUv).rgb,vec3(2.2));vec3 n=normalize(vN);vec3 V=normalize(cameraPosition-vW);
 float up=.5+.5*n.z;float k=mix(.34,1.04,up*up)+.14*max(dot(n,normalize(vec3(.3,.25,.4))),0.);
 float ao=mix(.68,1.,smoothstep(.0,.55,vH));float nv=max(dot(n,V),0.);
 vec3 c=a*E*k*ao+a*E*vec3(.1,.05,.035)*(1.-up)                     // warm light scattered into the shadow side
  +E*.07*pow(1.-nv,3.)*(.4+.6*up)                                   // soft rim
  +E*.05*pow(max(dot(reflect(-V,n),vec3(0.,0.,1.)),0.),12.);        // gentle sheen from the ceiling lights
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <encodings_fragment>
}`;
// all avatars ship in one pack: {name: {h: mesh+animations, t: base64 jpg texture}}
let PACK = null;
function peoplePack() {
  return PACK || (PACK = fetch(DIR + (PH ? 'm_' : '') + 'people.json' + ((SRC.match(/\?[^#]*/) || [''])[0]))
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json() })
    .catch(e => { PACK = null; throw e }));
}
async function loadAvatar(name) {
  if (AV[name]) return AV[name];
  const e = (await peoplePack())[name]; if (!e) throw new Error('avatar ' + name);
  const h = e.h;
  const bin = await gunzip(b64(h.gz));
  const v = (k, Ty) => { const [o, l] = h.offs[k]; return new Ty(bin, o, l / Ty.BYTES_PER_ELEMENT) };
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(v('pos', Float32Array), 3));
  g.setAttribute('normal', new T.BufferAttribute(v('nrm', Int8Array), 3, true));
  g.setAttribute('uv', new T.BufferAttribute(v('uv', Uint16Array), 2, true));
  g.setAttribute('si', new T.BufferAttribute(v('si', Uint8Array), 4, false));
  g.setAttribute('sw', new T.BufferAttribute(v('sw', Uint8Array), 4, true));
  g.setIndex(new T.BufferAttribute(v('idx', h.idx16 ? Uint16Array : Uint32Array), 1));
  g.boundingSphere = new T.Sphere(new T.Vector3(0, 0, 0.9), 1.4);
  const anims = {};
  for (const [k, a] of Object.entries(h.anims)) {
    const d = v('an_' + k, Uint16Array), t = new T.DataTexture(d, h.bones * 3, a.n, T.RGBAFormat, T.HalfFloatType);
    t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true;
    anims[k] = {tex: t, n: a.n, ping: a.ping, fps: a.fps, nb: h.bones};
  }
  const TL = new T.TextureLoader();
  const url = URL.createObjectURL(new Blob([b64(e.t)], {type: 'image/jpeg'}));
  const map = TL.load(url, () => URL.revokeObjectURL(url));
  map.flipY = false;     // uv rows were written bottom-up like the images
  map.anisotropy = 4;
  return (AV[name] = {geo: g, anims, map, h: h.height});
}
function frameOf(a, t) {
  const f0 = t * a.fps;
  let f;
  if (a.ping) { const per = 2 * (a.n - 1), q = ((f0 % per) + per) % per; f = q < a.n - 1 ? q : per - q }
  else { const per = a.n - 1; f = ((f0 % per) + per) % per }
  const fa = Math.floor(f); return [fa, Math.min(a.n - 1, fa + 1), f - fa];
}
function person(name, anim, x, y, face, z = 0) {
  const av = AV[name]; if (!av) return null;
  const a = av.anims[anim];
  const mat = new T.ShaderMaterial({vertexShader: PVS, fragmentShader: PFS,
    uniforms: {bt: {value: a.tex}, bs: {value: new T.Vector2(a.nb * 3, a.n)}, fr: {value: new T.Vector3()}, map: {value: av.map}, E: {value: new T.Vector3(.3, .3, .3)}}});
  const m = new T.Mesh(av.geo, mat); m.position.set(x, y, z); m.rotation.z = face + FACE0; m.frustumCulled = true; scene.add(m);
  const p = {mesh: m, av, name, anim, a, t: Math.random() * 30, rate: 0.85 + Math.random() * 0.3, x, y, z, eT: 0};
  people.push(p); return p;
}
function setAnim(p, k) { if (p.anim === k || !p.av.anims[k]) return; p.anim = k; p.a = p.av.anims[k]; const u = p.mesh.material.uniforms; u.bt.value = p.a.tex; u.bs.value.set(p.a.nb * 3, p.a.n) }
let FACE0 = Math.PI / 2;    // Rocketbox people look along -y in their own frame
const _e = [0, 0, 0];
function tickPeople(dt, now) {
  const far = PH ? 22 : 34;
  for (const p of people) {
    const m = p.mesh;
    const d = Math.hypot(p.x - camX(), p.y - camY());
    m.visible = (lvl < 0 ? p.z < 0 : p.z >= 0) && d < far && p.show !== false;
    if (!m.visible) continue;
    p.t += dt * p.rate * (p.speedK || 1);
    const [fa, fb, k] = frameOf(p.a, p.t); m.material.uniforms.fr.value.set(fa, fb, k);
    p.eT -= dt;
    if (p.eT <= 0) {    // light on the person: baked light on the floor there
      p.eT = 0.25 + Math.random() * 0.1;
      if (lvl < 0) m.material.uniforms.E.value.set(1.1, 1.08, 1.02);
      else { cellRGB(p.x, p.y, _e); m.material.uniforms.E.value.set(_e[0] * 1.05 + .004, _e[1] * 1.05 + .004, _e[2] * 1.05 + .004) }
    }
  }
}

// =====================================================================================  scene content
let sockets = [], sHit = [], boards = [], doors = [], labels = [], trays = [], flows = [], feeds = [], halos = [], ticks = [], holos = [];
const BC = {};
function buildSockets() {
  const plateG = new T.BoxGeometry(.086, .014, .086), faceG = new T.CylinderGeometry(.026, .026, .006, 24), pinG = new T.CylinderGeometry(.0045, .0045, .012, 8),
    ipG = new T.BoxGeometry(.1, .045, .11), lidG = new T.BoxGeometry(.094, .012, .085);
  const stickT = {}, sticker = (lb, b) => stickT[lb] || (stickT[lb] = ctex(128, 40, (x, w, h) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#' + COL[b].toString(16).padStart(6, '0'); x.fillRect(0, 0, 10, h);
    x.fillStyle = '#111'; x.font = 'bold 24px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(lb, 68, 21) }));
  for (const s of G.sockets) {
    const [lb, b, t, x, y, nx, ny, px, py, post, sz = 1.35] = s, wet = t === 'W';
    const u = new T.Group(); u.position.set(x, y, sz); faceTo(u, nx, ny); scene.add(u);
    if (post) { const c = new T.Mesh(new T.BoxGeometry(.12, .1, 1.45), M3.ip); c.position.set(0, -.06, -.62); u.add(c) }
    let hit;
    if (wet) {
      hit = new T.Mesh(ipG, M3.ip); hit.position.y = .022; u.add(hit);
      const f = new T.Mesh(faceG, M3.face); f.position.y = .047; u.add(f);
      const lid = new T.Mesh(lidG, M3.lid); lid.position.set(0, .07, .045); lid.rotation.x = .9; u.add(lid);
    } else {
      hit = new T.Mesh(plateG, M3.plate); hit.position.y = .007; u.add(hit);
      const f = new T.Mesh(faceG, M3.face); f.position.y = .013; u.add(f);
    }
    for (const [qx, qz] of [[-.011, .007], [.011, .007], [0, -.012]]) { const p = new T.Mesh(pinG, M3.pin); p.position.set(qx, wet ? .05 : .016, qz); u.add(p) }
    const st = new T.Mesh(facePlane(.09, .028), new T.MeshLambertMaterial({map: sticker(lb, b)})); st.position.set(0, wet ? .046 : .016, -.075); u.add(st);
    const o = {lb, b, t, x: x + nx * .3, y: y + ny * .3, sx: x, sy: y, sz, nx, ny, done: false, i: sockets.length, u, hit};
    hit.userData = {sock: o}; sockets.push(o); sHit.push(hit);
    labels.push({t: lb, b, p: new T.Vector3(x, y, sz + .25), k: 's'});
    const tk = spr(TICK, null, .09); tk.position.set(0, .06, .1); tk.visible = false; u.add(tk); ticks.push(tk);
    const hl = spr(GLOW, COL[b] || 0xffffff, .55, true); hl.position.set(x, y, sz); hl.visible = false; scene.add(hl); halos.push(hl);
  }
}
let TICK, GLOW, SMOKE;
function boardTex(name) { return ctex(256, 128, (x, w, h) => { x.fillStyle = '#f4f4f2'; x.fillRect(0, 0, w, h); x.fillStyle = '#c62828'; x.fillRect(0, 0, w, 26); x.fillStyle = '#fff'; x.font = 'bold 18px Arial'; x.textAlign = 'center'; x.fillText('לוח חשמל', w / 2, 19); x.fillStyle = '#111'; x.font = 'bold 34px Arial'; x.fillText(name.replace('לוח ', ''), w / 2, 84); x.font = '15px Arial'; x.fillText('230/400V', w / 2, 114) }) }
// the inside of a board: a main switch and a row of breakers per group, drawn on a canvas that is redrawn when one flips
function makePanel(key) {
  const c = BC[key] || {s: [], l: []}, groups = [];
  if (key === 'C') groups.push(['הזנות', FEEDS.map(l => 'f:' + l)]);
  if (c.l.length) groups.push(['תאורה', nsort([...c.l]).map(l => 'l:' + l)]);
  if (c.s.length) groups.push(['שקעים', nsort([...c.s]).map(l => 's:' + l)]);
  const per = 12, rows = groups.reduce((a, g) => a + Math.ceil(g[1].length / per), 0), H = Math.max(400, 150 + rows * 118);
  const cvs = document.createElement('canvas'); cvs.width = 512; cvs.height = H;
  const tx = new T.CanvasTexture(cvs); tx.encoding = T.sRGBEncoding; tx.anisotropy = 4;
  const B = BRK[key] = {main: true, on: {}, panel: {groups, cvs, tx, hits: [{x: 196, y: 14, w: 120, h: 74, id: 'MAIN'}], titles: []}};
  let y = 150;
  groups.forEach(([t, items]) => { for (let r = 0; r < items.length; r += per) { if (r === 0) B.panel.titles.push([t, y]); B.panel.rows = (B.panel.rows || []).concat([y]);
    items.slice(r, r + per).forEach((id, i) => { B.panel.hits.push({x: 20 + i * 40, y: y + 12, w: 34, h: 62, id}); B.on[id] = true }); y += 118 } });
  return B.panel;
}
const brkName = id => id === 'MAIN' ? 'המפסק הראשי' : id.slice(2);
function drawPanel(key) {
  const B = BRK[key], P = B.panel, x = P.cvs.getContext('2d'), w = 512, h = P.cvs.height, fed = boardFed(key), live = fed && B.main;
  x.fillStyle = '#c9ced3'; x.fillRect(0, 0, w, h); x.fillStyle = '#b5bbc1'; for (let i = 0; i < w; i += 6) x.fillRect(i, 0, 2, h);
  // main switch: lever up = on
  x.fillStyle = '#2b2f33'; x.fillRect(196, 14, 120, 74);
  x.fillStyle = B.main ? '#d6392b' : '#7a2018'; x.fillRect(236, B.main ? 20 : 46, 40, 36); x.fillStyle = '#fff'; x.fillRect(250, B.main ? 24 : 70, 12, 10);
  x.fillStyle = '#111'; x.font = 'bold 15px Arial'; x.textAlign = 'center'; x.fillText(B.main ? 'MAIN · ON' : 'MAIN · OFF', 256, 104);
  // supply lamp
  x.fillStyle = live ? '#3ddc84' : '#e6392b'; x.beginPath(); x.arc(40, 50, 14, 0, 7); x.fill(); x.fillStyle = '#111'; x.font = 'bold 13px Arial'; x.fillText(live ? 'מתח' : 'אין מתח', 40, 84);
  ['#b87333', '#c98a44', '#a9652a'].forEach((c, i) => { x.fillStyle = c; x.fillRect(20, 116 + i * 8, 472, 5) });
  for (const y of P.rows || []) { x.fillStyle = '#8d949b'; x.fillRect(14, y + 20, 484, 10) }
  for (const [t, y] of P.titles) { x.fillStyle = '#1b1f23'; x.font = 'bold 15px Arial'; x.textAlign = 'right'; x.fillText(t, 498, y + 8) }
  for (const q of P.hits) {
    if (q.id === 'MAIN') continue;
    const on = B.on[q.id], trip = !on && fault && fault.id === q.id, bx = q.x, y = q.y - 12;
    x.fillStyle = trip ? '#ffd8c2' : '#f4f4f2'; x.fillRect(bx, y + 12, 34, 62); x.strokeStyle = trip ? '#e6392b' : '#999'; x.lineWidth = trip ? 3 : 1; x.strokeRect(bx, y + 12, 34, 62); x.lineWidth = 1;
    x.fillStyle = '#2a2d31'; x.fillRect(bx + 11, y + 18, 12, 38);                       // slot
    x.fillStyle = on ? '#3ddc84' : '#e6392b'; x.fillRect(bx + 9, on ? y + 18 : y + 38, 16, 18); // lever
    x.fillStyle = '#111'; x.font = 'bold 10px Arial'; x.textAlign = 'center'; x.fillText(on ? 'ON' : trip ? 'TRIP' : 'OFF', bx + 17, y + 66);
    const ph = q.id.slice(-1); x.fillStyle = q.id[0] === 'f' ? '#555' : ph === 'R' ? '#d6392b' : ph === 'S' ? '#c98a00' : ph === 'T' ? '#1f5fc4' : '#555'; x.fillRect(bx, y + 70, 34, 4);
    x.save(); x.translate(bx + 17, y + 96); x.rotate(-Math.PI / 2); x.fillStyle = '#111'; x.font = 'bold 12px Arial'; x.textAlign = 'center'; x.fillText(q.id.slice(2), 0, 5); x.restore();
  }
  P.tx.needsUpdate = true;
}
function drawPanels() { for (const k in BRK) drawPanel(k) }
let infoBd = null, infoHid = false;
function infoBoard(bd) {
  const info = $('.rg-info'), hid = !!bd && infoHid; infoBd = bd; root.classList.toggle('binfo', !!bd && !hid); info.classList.toggle('hid', hid);
  if (!bd) { info.style.display = 'none'; return }
  if (hid) { info.innerHTML = `<button type="button" class="show">☰ מפסקי ${ES(bd.n)}</button><button type="button" class="shut">סגירת הלוח</button>`; info.style.display = 'flex';
    info.querySelector('.show').onclick = () => { infoHid = false; infoBoard(bd); cv.focus() }; info.querySelector('.shut').onclick = () => { toggleBoard(bd); cv.focus() }; return }
  const B = BRK[bd.key], live = boardLive(bd.key);
  const btn = id => `<button type="button" class="brk${B.on[id] ? ' on' : ''}${fault && fault.id === id && !B.on[id] ? ' trip' : ''}" data-id="${ES(id)}" aria-pressed="${!!B.on[id]}"><bdi dir="ltr">${ES(id.slice(2))}</bdi></button>`;
  info.innerHTML = `<button type="button" class="x" aria-label="הסתרת החלון, הלוח נשאר פתוח" title="הסתרת החלון, הלוח נשאר פתוח">✕</button><b>${ES(bd.n)}</b><p><span>הספק:</span> ${KW[bd.key] || ''} · ${live ? '🟢 יש מתח' : boardFed(bd.key) ? '🔴 המפסק הראשי מורד' : '🔴 אין הזנה מלוח C'}</p>
    <div class="brks"><button type="button" class="brk main${B.main ? ' on' : ''}" data-id="MAIN" aria-pressed="${B.main}">מפסק ראשי</button></div>` +
    B.panel.groups.map(([t, ids]) => `<p><span>${t}:</span></p><div class="brks">${ids.map(btn).join('')}</div>`).join('') + '<p class="tip">לחיצה על מפסק מורידה או מרימה אותו. אפשר גם ללחוץ על המפסקים בתוך הלוח עצמו.</p><button type="button" class="shut">סגירת הלוח</button>';
  info.style.display = 'block';
  info.querySelector('.x').onclick = () => { infoHid = true; infoBoard(bd); cv.focus() };
  info.querySelector('.shut').onclick = () => { toggleBoard(bd); cv.focus() };
  info.querySelectorAll('.brk').forEach(b => b.onclick = () => flip(bd.key, b.dataset.id));
}
function flip(key, id) {
  const B = BRK[key]; if (!B) return;
  if (id === 'MAIN') B.main = !B.main; else B.on[id] = !B.on[id];
  const on = id === 'MAIN' ? B.main : B.on[id];
  sfx('click'); tone(on ? 180 : 120, .12, 'square', .05);
  if (fault && id === fault.id && on) {
    if (fault.stage === 'reset') { recalcPower(); drawPanels(); fixFault(); return }
    B.on[id] = false; flash.material.opacity = 1; noise(.25, .12, 1800); sfx('bad');
    toast(`💥 המפסק ${ES(id.slice(2))} קפץ שוב: עדיין יש קצר במעגל!${fault.stage === 'find' ? ' קודם תמצא את השקע התקול.' : ''}`, 'bad');
  } else toast(`${on ? '⬆️' : '⬇️'} ${ES(brkName(id))} ${id === 'MAIN' ? 'של ' + ES(BRD[key].n) + ' ' : ''}${on ? 'הורם: יש מתח' : 'הורד: אין מתח'}`);
  recalcPower(); drawPanels(); if (infoBd) infoBoard(infoBd);
}
const KW = {A: '307.8 kW', B: '187.9 kW', C: '812.4 kW', CR1: '11.2 kW', CR2: '11.2 kW'};
function meterTex(v) {   // the door's power meter: backlit LCD
  return ctex(208, 136, (q, w, h) => { q.fillStyle = '#0c1a14'; q.fillRect(0, 0, w, h); q.fillStyle = '#7dffb6'; q.font = '20px Arial'; q.textAlign = 'left'; q.fillText('P  L1-L3', 12, 30);
    q.font = 'bold 44px Arial'; q.textAlign = 'right'; q.fillText(v.replace(' kW', ''), w - 14, 84); q.font = '22px Arial'; q.fillText('kW   cosφ 0.98', w - 14, 120) });
}
function buildBoards() {
  M3.louver = new T.MeshLambertMaterial({map: ctex(128, 64, (q, w, h) => { q.fillStyle = '#dfe3e6'; q.fillRect(0, 0, w, h); for (let y = 6; y < h; y += 10) { q.fillStyle = '#2a2f35'; q.fillRect(6, y, w - 12, 4); q.fillStyle = '#fff'; q.fillRect(6, y + 4, w - 12, 1) } })});
  M3.yellow = new T.MeshLambertMaterial({color: 0xffcf00}); M3.red = new T.MeshPhongMaterial({color: 0xd01818, shininess: 60});
  const warnT = ctex(128, 112, (x) => { x.fillStyle = '#ffd400'; x.beginPath(); x.moveTo(64, 6); x.lineTo(122, 106); x.lineTo(6, 106); x.closePath(); x.fill(); x.lineWidth = 6; x.strokeStyle = '#111'; x.stroke();
    x.fillStyle = '#111'; x.beginPath(); x.moveTo(70, 30); x.lineTo(48, 70); x.lineTo(64, 70); x.lineTo(56, 96); x.lineTo(82, 58); x.lineTo(66, 58); x.lineTo(74, 30); x.closePath(); x.fill() });
  for (const [t, n, key, x, y, nx, ny] of G.boards) {
    const w = t === 'PM' ? 1.6 : t === 'P' ? 1.0 : .6, h = t === 'PC' ? .8 : 2.0, z0 = t === 'PC' ? 1.1 : 0, dep = t === 'PC' ? .2 : .32;
    const u = new T.Group(); u.position.set(x + nx * dep / 2, y + ny * dep / 2, z0); faceTo(u, nx, ny); scene.add(u);
    if (t !== 'PC') BX(w - .04, dep - .04, .1, M3.kick, 0, 0, .05, u);
    const b0 = t !== 'PC' ? .1 : 0, ih = h - b0; BX(w, dep, ih, M3.body, 0, 0, b0 + ih / 2, u);
    const pan = makePanel(key), inn = new T.Mesh(facePlane(w - .08, ih - .08), new T.MeshLambertMaterial({map: pan.tx})); inn.position.set(0, dep / 2 + .002, b0 + ih / 2); u.add(inn); inn.userData = {panel: key}; sHit.push(inn);
    const nd = t === 'PM' ? 2 : 1, dw = w / nd, bd = {n, key, open: false, t: 0, piv: [], x, y, nx, ny, px: x + nx * (dep + .8), py: y + ny * (dep + .8), z: z0 + h / 2};
    for (let i = 0; i < nd; i++) {
      const sg = i === 0 ? 1 : -1, hx = i === 0 ? -w / 2 : w / 2;
      const pv = new T.Group(); pv.position.set(hx, dep / 2 + .012, b0 + ih / 2); u.add(pv);
      const dr = BX(dw - .02, .02, ih - .04, M3.door, sg * dw / 2, 0, 0, pv); dr.userData = {board: bd};
      BX(.025, .04, .16, M3.handle, sg * (dw - .07), .02, .1, pv).userData = {board: bd};
      const ws = new T.Mesh(facePlane(.16, .14), new T.MeshLambertMaterial({map: warnT, transparent: true})); ws.position.set(sg * dw / 2, .012, ih / 2 - .16); pv.add(ws);
      if (i === 0) { const pl = new T.Mesh(facePlane(Math.min(.5, w * .7), Math.min(.25, w * .35)), new T.MeshLambertMaterial({map: boardTex(n)})); pl.position.set(sg * dw / 2, .012, ih / 2 - .45); pv.add(pl) }
      if (t !== 'PC') {
        // a modern form-4 door: vent louvers top and bottom, a digital power meter with phase lamps; the main board gets a rotary main switch
        for (const zz of [-ih / 2 + .12, -ih / 2 + .26]) { const lv = new T.Mesh(facePlane(dw - .16, .12), M3.louver); lv.position.set(sg * dw / 2, .0115, zz); pv.add(lv) }
        if (i === 0) {
          const mz = 1.3 - b0 - ih / 2, mx = sg * Math.min(dw / 2, dw - .2);
          BX(.16, .03, .16, M3.handle, mx, .025, mz, pv);
          const lcd = new T.Mesh(facePlane(.13, .085), new T.MeshBasicMaterial({map: meterTex(KW[key] || '')})); lcd.position.set(mx, .041, mz + .02); pv.add(lcd);
          [0xff3b30, 0xffcc00, 0x2f7bff].forEach((c3, j) => { const l = new T.Mesh(new T.CylinderGeometry(.016, .016, .02, 14), new T.MeshBasicMaterial({color: c3})); l.position.set(mx + (1 - j) * .05, .02, mz - .14); pv.add(l) });
        }
        if (t === 'PM' && i === 1) {
          BX(.2, .01, .2, M3.yellow, sg * dw / 2, .015, 1.25 - b0 - ih / 2, pv);
          BX(.05, .05, .05, M3.handle, sg * dw / 2, .035, 1.25 - b0 - ih / 2, pv);
          BX(.035, .04, .15, M3.red, sg * dw / 2, .07, 1.25 - b0 - ih / 2, pv).rotation.y = .5;
        }
      }
      bd.piv.push([pv, sg]); sHit.push(dr);
    }
    if (t !== 'PC') {   // cable roof and lifting eyes
      BX(w + .02, dep + .02, .05, M3.body, 0, 0, h + .025, u);
      for (const s of [-1, 1]) { const e = new T.Mesh(new T.TorusGeometry(.03, .008, 6, 14), M3.handle); e.rotation.x = Math.PI / 2; e.rotation.z = Math.PI / 2; e.position.set(s * (w / 2 - .08), 0, h + .08); u.add(e) }
    }
    const led = new T.Mesh(new T.CircleGeometry(.025, 12), new T.MeshBasicMaterial({color: COL[key.length > 1 ? 'CR' : key]})); led.geometry.rotateX(Math.PI / 2); led.geometry.rotateZ(Math.PI); led.position.set(w / 2 - .06, dep / 2 + .008, h - .06); u.add(led);
    boards.push(bd);
    const ex = [x + Math.min(0, nx * dep) - (ny ? w / 2 : .05), y + Math.min(0, ny * dep) - (nx ? w / 2 : .05)];
    extra.push([Math.min(x, x + nx * (dep + .05)) - (ny ? w / 2 : 0.02), Math.min(y, y + ny * (dep + .05)) - (nx ? w / 2 : 0.02), Math.max(x, x + nx * (dep + .05)) + (ny ? w / 2 : 0.02), Math.max(y, y + ny * (dep + .05)) + (nx ? w / 2 : 0.02)]);
    labels.push({t: n, b: key.length > 1 ? 'CR' : key, p: new T.Vector3(x + nx * .4, y + ny * .4, z0 + h + .35), k: 'p'});
    // hologram: spinning rings and the board's load
    const c = COL[key.length > 1 ? 'CR' : key], top = z0 + h + .1, hg = new T.Group(); hg.position.set(x + nx * .5, y + ny * .5, top); scene.add(hg);
    const ring = new T.Mesh(new T.TorusGeometry(.32, .015, 8, 48), new T.MeshBasicMaterial({color: c, transparent: true, opacity: .7})); ring.rotation.x = Math.PI / 2; ring.position.z = .42; hg.add(ring);
    const ring2 = new T.Mesh(new T.TorusGeometry(.22, .01, 8, 40), new T.MeshBasicMaterial({color: c, transparent: true, opacity: .5})); ring2.position.z = .42; hg.add(ring2);
    const tx = ctex(256, 96, (q, W2, H2) => { q.clearRect(0, 0, W2, H2); q.fillStyle = '#' + c.toString(16).padStart(6, '0'); q.font = 'bold 40px Arial'; q.textAlign = 'center'; q.fillText(KW[key] || '', W2 / 2, 62) });
    const sp = new T.Sprite(new T.SpriteMaterial({map: tx, transparent: true, depthWrite: false})); sp.scale.set(1.0, .38, 1); sp.position.z = .9; hg.add(sp);
    holos.push({g: hg, ring, ring2, sp});
  }
}
function toggleBoard(bd) {
  bd.open = !bd.open;
  if (bd.open) { boards.forEach(b => { if (b !== bd && b.open) { b.open = false } }); infoBoard(bd) } else if (infoBd === bd) infoBoard(null);
  sfx('click'); if (GM.onBoard) GM.onBoard(bd);
}
// every door of the plan opens: 'x' solid doors, 'd' openings (wood leaf), 'D' glass double doors.
// The baked closed leaves of 'x' and 'D' are cut out of the building mesh at load (cutDoors) and replaced by leaves that swing.
function doorRects() {
  const out = [];
  for (const [u0, v0, u1, v1, k] of D.walls) {
    if (!'xdD'.includes(k)) continue;
    const [x0, y1] = fromUV(u0, v0), [x1, y0] = fromUV(u1, v1), horiz = (u1 - u0) > (v1 - v0);
    out.push({k, horiz, x0, y0, x1, y1, a0: horiz ? x0 : y0, a1: horiz ? x1 : y1, c: horiz ? (y0 + y1) / 2 : (x0 + x1) / 2});
  }
  return out;
}
function cutBoxes(r) {   // boxes in (along, across, z) around the baked leaf
  if (r.k === 'x') return [[r.a0 - .003, r.a1 + .003, .08, -.01, 2.115]];
  if (r.k === 'D') { const m = (r.a0 + r.a1) / 2; return [[r.a0 - .003, r.a1 + .003, .046, -.01, 2.305], [m - .16, m + .16, .1, .8, 1.6]] }
  return [];
}
function cutDoors(pos, idx) {   // pos int16 xyz (world = Q.xyz + p*Q.w); idx: triangle list or null (non-indexed)
  const Q = J.q, R = doorRects().filter(r => r.k !== 'd').map(r => [r, cutBoxes(r)]);
  const W = i => [Q[0] + pos[i * 3] * Q[3], Q[1] + pos[i * 3 + 1] * Q[3], Q[2] + pos[i * 3 + 2] * Q[3]];
  const inside = (p, r, b) => { const al = r.horiz ? p[0] : p[1], ac = (r.horiz ? p[1] : p[0]) - r.c; return al >= b[0] && al <= b[1] && Math.abs(ac) <= b[2] && p[2] >= b[3] && p[2] <= b[4] };
  const nt = idx ? idx.length / 3 : pos.length / 9; let cut = 0;
  for (let t = 0; t < nt; t++) {
    const vi = idx ? [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]] : [t * 3, t * 3 + 1, t * 3 + 2];
    const p = vi.map(W);
    const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
    if (Math.max(...xs) < -1e9) continue;
    let hit = false;
    for (const [r, boxes] of R) {
      if (Math.min(...xs) > r.x1 + .2 || Math.max(...xs) < r.x0 - .2 || Math.min(...ys) > r.y1 + .2 || Math.max(...ys) < r.y0 - .2) continue;
      for (const b of boxes) if (p.every(q => inside(q, r, b))) {
        // keep the flat underside of the wall above a glass door (it lies at the box top)
        if (p.every(q => q[2] >= b[4] - .006) && r.k === 'D') { const ac = p.map(q => Math.abs((r.horiz ? q[1] : q[0]) - r.c)); if (Math.max(...ac) > .042) continue }
        hit = true; break;
      }
      if (hit) break;
    }
    if (!hit) continue;
    cut++;
    if (idx) { idx[t * 3 + 1] = idx[t * 3]; idx[t * 3 + 2] = idx[t * 3] }
    else for (const v of vi.slice(1)) { pos[v * 3] = pos[vi[0] * 3]; pos[v * 3 + 1] = pos[vi[0] * 3 + 1]; pos[v * 3 + 2] = pos[vi[0] * 3 + 2] }
  }
  return cut;
}
function freeDoorCells() {      // the collision grid treats door openings as open; closed leaves block in blocked()
  const g = J.grid;
  for (const r of doorRects()) for (let y = r.y0 - .05; y <= r.y1 + .05; y += g.r / 2) for (let x = r.x0 - .05; x <= r.x1 + .05; x += g.r / 2) {
    const i = Math.floor((x - g.x0) / g.r), j = Math.floor((y - g.y0) / g.r); if (i < 0 || j < 0 || i >= g.w || j >= g.h) continue;
    const k = j * g.w + i; grid[k >> 3] &= ~(1 << (7 - (k & 7)));
  }
}
function buildDoors() {
  const brown = new T.MeshLambertMaterial({color: 0x8a6440}), glass = new T.MeshPhongMaterial({color: 0xd8eef5, transparent: true, opacity: .22, shininess: 90, specular: 0xffffff, depthWrite: false}),
    steel = new T.MeshPhongMaterial({color: 0x2b2f33, shininess: 60});
  for (const r of doorRects()) {
    const L = r.a1 - r.a0, base = r.horiz ? 0 : Math.PI / 2, H = r.k === 'x' ? 2.1 : 2.28;
    const at = a => r.horiz ? [a, r.c] : [r.c, a];
    const leaves = r.k === 'D' ? [[r.a0, base, L / 2], [r.a1, base + Math.PI, L / 2]] : [[r.a0, base, L]];
    const d = {k: r.k, r, leaves: [], t: 0, open: false, staff: false, sgn: 1, cx: at((r.a0 + r.a1) / 2)[0], cy: at((r.a0 + r.a1) / 2)[1],
      box: r.horiz ? [r.x0, r.c - .1, r.x1, r.c + .1] : [r.c - .1, r.y0, r.c + .1, r.y1]};
    for (const [a, rot, len] of leaves) {
      const [px, py] = at(a), piv = new T.Group(); piv.position.set(px, py, 0); piv.rotation.z = rot; scene.add(piv);
      let leaf;
      if (r.k === 'D') {
        leaf = new T.Mesh(new T.BoxGeometry(len - .02, .012, H - .02), glass); leaf.position.set(len / 2, 0, H / 2); leaf.renderOrder = 5;
        for (const [w, h, x, z] of [[.06, H, .03, H / 2], [.06, H, len - .04, H / 2], [len, .07, len / 2, .05], [len, .07, len / 2, H - .04]]) { const f = new T.Mesh(new T.BoxGeometry(w, .05, h), steel); f.position.set(x, 0, z); piv.add(f); f.userData = {door: d}; sHit.push(f) }
        const hd = new T.Mesh(new T.CylinderGeometry(.014, .014, .7, 10), M3.ip); hd.rotation.x = Math.PI / 2; hd.position.set(len - .12, .08, 1.2); piv.add(hd);
        const hd2 = hd.clone(); hd2.position.y = -.08; piv.add(hd2);
      } else {
        leaf = new T.Mesh(new T.BoxGeometry(len - .04, .045, H - .02), r.k === 'x' ? brown : M3.wood); leaf.position.set((len - .04) / 2 + .02, 0, (H - .02) / 2);
        for (const sy of [.04, -.04]) { const kn = new T.Mesh(new T.BoxGeometry(.13, .02, .025), M3.ip); kn.position.set(len / 2 - .14, sy, 1.02 - (H - .02) / 2); leaf.add(kn) }
      }
      piv.add(leaf); leaf.userData = {door: d}; sHit.push(leaf);
      d.leaves.push({piv, rot, mir: rot !== base ? -1 : 1});
    }
    doors.push(d);
  }
}
function toggleDoor(d) {
  if (!d.open) {   // swing away from the player
    const r = d.r, side = (r.horiz ? P.y : P.x) - r.c;
    d.sgn = (r.horiz ? (side < 0 ? 1 : -1) : (side > 0 ? 1 : -1));
  }
  d.open = !d.open; tone(d.open ? 320 : 220, .08, 'triangle', .04); if (d.open && soundOn) noise(.18, .03, 400);
}
function tickDoors(dt) {
  for (const d of doors) {
    let st = false; for (const w of people) if (w.patrol && Math.hypot(d.cx - w.x, d.cy - w.y) < 1.6) { st = true; break }
    const tg = d.open || st ? 1 : 0;
    if (d.t !== tg) { d.t += Math.sign(tg - d.t) * Math.min(Math.abs(tg - d.t), dt * 1.7); const e = d.t * d.t * (3 - 2 * d.t);
      for (const l of d.leaves) l.piv.rotation.z = l.rot + l.mir * d.sgn * e * Math.PI / 2 * .95 }
  }
}
function buildTrays() {
  const TY = 3.32, trayM = new T.MeshBasicMaterial({color: 0x7fb6ff, transparent: true, opacity: .55, depthTest: false, depthWrite: false});
  G.routes.forEach((r, ri) => {
    for (let i = 0; i < r.length - 1; i++) {
      const a = r[i], b = r[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) + .3, hz = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]);
      const t = new T.Mesh(new T.BoxGeometry(hz ? len : .35, hz ? .35 : len, .08), trayM); t.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, TY); t.renderOrder = 990; t.visible = false; scene.add(t); trays.push(t);
    }
    let pts = r.map(p => new T.Vector3(p[0], p[1], TY + .1)); if (ri < 2) pts = pts.reverse();
    const end = pts[pts.length - 1]; pts.push(new T.Vector3(end.x, end.y, 1.9));
    const cu = new T.CurvePath(); for (let i = 0; i < pts.length - 1; i++) cu.add(new T.LineCurve3(pts[i], pts[i + 1]));
    const N = Math.round(cu.getLength() * 1.2), geo = new T.BufferGeometry(), pos = new Float32Array(N * 3); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    const pm = new T.Points(geo, new T.PointsMaterial({color: 0x2f8cff, size: .32, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending})); pm.frustumCulled = false; pm.renderOrder = 991; pm.visible = false; scene.add(pm);
    flows.push({cu, geo, pos, N, off: Math.random(), len: cu.getLength(), pm});
  });
  const fm = new T.MeshBasicMaterial({color: 0xb08bff, transparent: true, opacity: .8, depthTest: false});
  for (const [x, y] of G.feeds) { const m = new T.Mesh(new T.BoxGeometry(.22, .22, .22), fm); m.position.set(x, y, 1.05); m.visible = false; m.renderOrder = 992; scene.add(m); feeds.push(m) }
}
// basement stairs on the ground floor, next to board C
let stairs = null;
// the view out of the windows: Jerusalem hills, pines, campus blocks and the sky, on a ring around the building
let sky = null;
function buildSky() {
  const R = 95, H = 70, cx = -2, cy = -20;
  const pano = ctex(2048, 512, (x, w, h) => {
    const hz = h * 0.62, g = x.createLinearGradient(0, 0, 0, hz);
    g.addColorStop(0, '#5d93cf'); g.addColorStop(0.7, '#a9c8e6'); g.addColorStop(1, '#e4ecf1'); x.fillStyle = g; x.fillRect(0, 0, w, hz);
    let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    x.globalAlpha = .55; x.fillStyle = '#ffffff';                       // a few soft clouds
    for (let i = 0; i < 14; i++) { const cx_ = rnd() * w, cy_ = 40 + rnd() * hz * .45, r = 30 + rnd() * 70; for (let k = 0; k < 6; k++) { x.beginPath(); x.ellipse(cx_ + (k - 3) * r * .45, cy_ + (rnd() - .5) * 10, r * .6, r * .22, 0, 0, 7); x.fill() } }
    x.globalAlpha = 1;
    const ridge = (base, amp, col, f) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w; i += 8) x.lineTo(i, base - amp * (0.5 + 0.3 * Math.sin(i / w * 6.283 * f) + 0.2 * Math.sin(i / w * 6.283 * f * 3.7 + 1))); x.lineTo(w, h); x.fill() };
    ridge(hz + 4, 46, '#b7bfae', 3); ridge(hz + 10, 30, '#9fa88f', 5);
    for (let i = 0; i < 10; i++) { const bx = rnd() * w, bw = 60 + rnd() * 120, bh = 22 + rnd() * 40; x.fillStyle = rnd() < .5 ? '#d9d2c1' : '#cfc7b4'; x.fillRect(bx, hz + 14 - bh, bw, bh); x.fillStyle = '#8fa3b3'; for (let r = 0; r < bh / 8 - 1; r++) x.fillRect(bx + 4, hz + 14 - bh + 5 + r * 8, bw - 8, 3) }
    for (let i = 0; i < 160; i++) { const tx = rnd() * w, th = 14 + rnd() * 26, ty = hz + 18 + rnd() * 10; x.fillStyle = rnd() < .5 ? '#4e5f3c' : '#5f6f45'; x.beginPath(); x.ellipse(tx, ty - th * .6, th * .32, th * .55, 0, 0, 7); x.fill(); x.fillStyle = '#5a4a38'; x.fillRect(tx - 1, ty - th * .15, 2, th * .2) }
    x.fillStyle = '#8d8f80'; x.fillRect(0, hz + 26, w, h - hz - 26);
  });
  pano.wrapS = T.RepeatWrapping;
  const g = new T.CylinderGeometry(R, R, H, 64, 1, true); g.rotateX(Math.PI / 2);
  const mat = new T.MeshBasicMaterial({map: pano, side: T.DoubleSide, depthWrite: false, fog: false});
  const cyl = new T.Mesh(g, mat); cyl.position.set(cx, cy, 1.2 + H * 0.12); cyl.renderOrder = -10;
  const ground = new T.Mesh(new T.CircleGeometry(R, 48), new T.MeshBasicMaterial({map: ctex(256, 256, (x, w, h) => { x.fillStyle = '#7b7d70'; x.fillRect(0, 0, w, h); for (let i = 0; i < 1800; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '40,40,36' : '170,168,150'},.18)`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2) } }), depthWrite: true}));
  ground.material.map.wrapS = ground.material.map.wrapT = T.RepeatWrapping; ground.material.map.repeat.set(40, 40);
  ground.position.set(cx, cy, -0.6); ground.renderOrder = -11;
  sky = new T.Group(); sky.add(cyl, ground); scene.add(sky);
}
function tickSky() {     // day light from the window layer; dusk blue at night
  if (!sky) return; sky.visible = lvl === 0 && !xray;
  const d = Math.min(1, W.DAY || 0), k = 0.06 + 0.94 * d;
  for (const m of sky.children) m.material.color.setRGB(k * (0.85 + .15 * d), k * (0.88 + .12 * d), k + (1 - d) * .05);
}
function buildStairs() {
  const [x, y] = G.stairs, g = new T.Group(); g.position.set(x, y, 0); scene.add(g);
  const yb = ctex(64, 64, (q) => { for (let i = -4; i < 8; i++) { q.fillStyle = i % 2 ? '#111' : '#f2c500'; q.beginPath(); q.moveTo(i * 16, 0); q.lineTo(i * 16 + 16, 0); q.lineTo(i * 16 + 80, 64); q.lineTo(i * 16 + 64, 64); q.closePath(); q.fill() } });
  yb.wrapS = yb.wrapT = T.RepeatWrapping;
  const hole = new T.Mesh(new T.PlaneGeometry(1.1, 1.5), new T.MeshBasicMaterial({color: 0x07090c, polygonOffset: true, polygonOffsetFactor: -2})); hole.position.z = .006; g.add(hole);
  for (let k = 0; k < 5; k++) { const s = new T.Mesh(new T.PlaneGeometry(1.0, .2), new T.MeshLambertMaterial({color: 0x6d7378 - k * 0x0a0a0a, polygonOffset: true, polygonOffsetFactor: -3})); s.position.set(0, -.6 + k * .28, .007); g.add(s) }
  [[0, .79, 1.3, .08], [0, -.79, 1.3, .08], [.59, 0, .08, 1.66], [-.59, 0, .08, 1.66]].forEach(([a, b, w, d]) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshLambertMaterial({map: yb, polygonOffset: true, polygonOffsetFactor: -4})); m.position.set(a, b, .008); g.add(m) });
  for (const sx of [-.6, .6]) { const r = new T.Mesh(new T.BoxGeometry(.04, 1.5, .04), M3.frame); r.position.set(sx, 0, 1.0); g.add(r); for (const sy of [-.72, .72]) { const p = new T.Mesh(new T.BoxGeometry(.04, .04, 1.0), M3.frame); p.position.set(sx, sy, .5); g.add(p) } }
  const sg = ctex(320, 110, (q, w, h) => { q.fillStyle = '#0068b5'; q.fillRect(0, 0, w, h); q.fillStyle = '#fff'; q.textAlign = 'center'; q.font = 'bold 34px Arial'; q.fillText('⬇ מרתף', w / 2, 46); q.font = 'bold 26px Arial'; q.fillText('חדר שנאי', w / 2, 88) });
  const sp = new T.Sprite(new T.SpriteMaterial({map: sg})); sp.scale.set(1.0, .34, 1); sp.position.z = 2.2; g.add(sp);
  stairs = {x, y, arm: true};
}

// =====================================================================================  basement: transformer room (dry type 1,250 kVA)
let bsm = null, bsmBox = null, bsmBlk = [];
function buildBasement() {
  const ox = G.stairs[0] + 1.0, oy = G.stairs[1] - 2.4, L = 5.4, Wd = 4.2, hh = 3.6;   // room corner (x0,y0) in the world
  const g0 = new T.Group(); g0.position.set(ox, oy, BZ); scene.add(g0); g0.visible = false;
  const g = new T.Group(); g0.add(g);     // simple stand-in room, replaced by the baked one once it has loaded
  loadBakedRoom(g0, g);
  const conc = new T.MeshStandardMaterial({color: 0xb9b4ab, roughness: .95}), concIn = new T.MeshStandardMaterial({color: 0xd8d4cc, roughness: .9});
  const add = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o };
  const t = .25, dy0 = 1.4, dy1 = 2.6;      // door opening on the west wall (x = 0), y from dy0 to dy1
  add(new T.BoxGeometry(L, Wd, .1), new T.MeshStandardMaterial({color: 0x8f9396, roughness: .85}), L / 2, Wd / 2, -.05);
  add(new T.BoxGeometry(L + t * 2, t, hh), conc, L / 2, -t / 2, hh / 2); add(new T.BoxGeometry(L + t * 2, t, hh), conc, L / 2, Wd + t / 2, hh / 2);
  add(new T.BoxGeometry(t, Wd, hh), conc, L + t / 2, Wd / 2, hh / 2);
  add(new T.BoxGeometry(t, dy0, hh), conc, -t / 2, dy0 / 2, hh / 2); add(new T.BoxGeometry(t, Wd - dy1, hh), conc, -t / 2, (dy1 + Wd) / 2, hh / 2);
  add(new T.BoxGeometry(t, dy1 - dy0, hh - 2.3), conc, -t / 2, (dy0 + dy1) / 2, 2.3 + (hh - 2.3) / 2);
  add(new T.BoxGeometry(L + .5, Wd + .5, .25), concIn, L / 2, Wd / 2, hh + .12);
  // stair well outside the door (going up, west)
  for (let k = 0; k < 12; k++) add(new T.BoxGeometry(.28, dy1 - dy0, .3 * (k + 1)), new T.MeshStandardMaterial({color: 0xa9adb0, roughness: .9}), -t - .4 - k * .28, (dy0 + dy1) / 2, .15 * (k + 1));
  add(new T.BoxGeometry(4.2, .2, hh + 1), conc, -t - 2, dy0 - .1, hh / 2); add(new T.BoxGeometry(4.2, .2, hh + 1), conc, -t - 2, dy1 + .1, hh / 2);
  // fire-rated steel door, open outward, with panic bar and the danger sign
  const doorP = new T.Group(); doorP.position.set(-t, dy0, 0); g.add(doorP); doorP.rotation.z = -1.2;
  const dl = new T.Mesh(new T.BoxGeometry(.06, dy1 - dy0, 2.25), new T.MeshStandardMaterial({color: 0x8b2b22, roughness: .5, metalness: .3})); dl.position.set(-.03, (dy1 - dy0) / 2, 1.125); doorP.add(dl);
  const bar = new T.Mesh(new T.BoxGeometry(.06, (dy1 - dy0) * .8, .05), new T.MeshStandardMaterial({color: 0xd0d4d8, metalness: .8, roughness: .3})); bar.position.set(.04, (dy1 - dy0) / 2, 1.05); doorP.add(bar);
  const danger = ctex(256, 200, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffd400'; x.beginPath(); x.moveTo(128, 8); x.lineTo(196, 120); x.lineTo(60, 120); x.closePath(); x.fill(); x.lineWidth = 6; x.strokeStyle = '#111'; x.stroke();
    x.fillStyle = '#111'; x.beginPath(); x.moveTo(134, 34); x.lineTo(112, 82); x.lineTo(128, 82); x.lineTo(118, 112); x.lineTo(146, 70); x.lineTo(130, 70); x.lineTo(140, 34); x.closePath(); x.fill();
    x.fillStyle = '#d6392b'; x.font = 'bold 30px Arial'; x.textAlign = 'center'; x.fillText('סכנת מוות!', 128, 156); x.fillStyle = '#111'; x.font = 'bold 22px Arial'; x.fillText('מתח גבוה', 128, 186) });
  const ds = new T.Mesh(new T.PlaneGeometry(.45, .35), new T.MeshLambertMaterial({map: danger})); ds.geometry.rotateX(Math.PI / 2); ds.geometry.rotateZ(Math.PI / 2); ds.position.set(.07, (dy1 - dy0) / 2, 1.6); doorP.add(ds);
  // ventilation louvres: low inlets on the south wall, high outlets on the north wall (natural cooling AN)
  const louv = (x, y, z, rz) => { const u = new T.Group(); u.position.set(x, y, z); u.rotation.z = rz; g.add(u);
    const fr = new T.Mesh(new T.BoxGeometry(1.2, .06, .6), new T.MeshStandardMaterial({color: 0x5b636b, roughness: .6, metalness: .4})); u.add(fr);
    for (let i = 0; i < 6; i++) { const b = new T.Mesh(new T.BoxGeometry(1.12, .08, .03), new T.MeshStandardMaterial({color: 0x868e96, metalness: .5, roughness: .4})); b.position.set(0, .03, -.25 + i * .1); b.rotation.x = .6; u.add(b) } };
  louv(L / 2 - .8, .02, .5, 0); louv(L / 2 + .8, .02, .5, 0); louv(L / 2 - .8, Wd - .02, 3.1, Math.PI); louv(L / 2 + .8, Wd - .02, 3.1, Math.PI);
  // transformer on vibration pads inside an IP21 mesh enclosure
  const tx = L / 2 + .4, ty = Wd / 2, Tg = new T.Group(); Tg.position.set(tx, ty, 0); g.add(Tg);
  const st = new T.MeshStandardMaterial({color: 0x4a5561, roughness: .6, metalness: .4}), cu = new T.MeshStandardMaterial({color: 0xd8893f, roughness: .35, metalness: .9}),
    res = new T.MeshStandardMaterial({color: 0x2c3a46, roughness: .45}), lam = new T.MeshStandardMaterial({color: 0x6b737b, roughness: .5, metalness: .6});
  [-.62, .62].forEach(x => [-.25, .25].forEach(y => { const p = new T.Mesh(new T.BoxGeometry(.18, .18, .1), new T.MeshStandardMaterial({color: 0x222222})); p.position.set(x, y, .05); Tg.add(p) }));
  const bse = new T.Mesh(new T.BoxGeometry(1.75, .66, .1), st); bse.position.z = .15; Tg.add(bse);
  [-.6, 0, .6].forEach(x => { const c = cylZ(.33, .33, 1.25, 32, res); c.position.set(x, 0, .98); Tg.add(c); const l = new T.Mesh(new T.BoxGeometry(.22, .22, 1.6), lam); l.position.set(x, 0, .98); Tg.add(l) });
  [.25, 1.72].forEach(z => { const yk = new T.Mesh(new T.BoxGeometry(1.5, .22, .24), lam); yk.position.z = z; Tg.add(yk) });
  [-.6, 0, .6, .85].forEach(x => { const b = new T.Mesh(new T.BoxGeometry(.08, .012, .7), cu); b.position.set(x, -.2, 2.2); Tg.add(b) });
  const mesh = new T.Mesh(new T.BoxGeometry(2.3, 1.35, 2.45), new T.MeshBasicMaterial({color: 0x56606a, wireframe: true, transparent: true, opacity: .45})); mesh.position.set(tx, ty, 1.24); g.add(mesh);
  const plate = ctex(256, 128, (x, w, h) => { x.fillStyle = '#d9dde0'; x.fillRect(0, 0, w, h); x.fillStyle = '#111'; x.font = 'bold 22px Arial'; x.textAlign = 'center'; x.fillText('DRY TRANSFORMER', w / 2, 34); x.font = 'bold 30px Arial'; x.fillText('1250 kVA', w / 2, 74); x.font = '18px Arial'; x.fillText('22 / 0.4 kV · Dyn11 · AN', w / 2, 106) });
  const pl = new T.Mesh(facePlane(.5, .25), new T.MeshLambertMaterial({map: plate})); pl.rotation.z = Math.PI; pl.position.set(0, -.34, .45); Tg.add(pl);
  // RMU 22 kV, earthing bar, CO2 extinguisher, rubber mat
  const rmu = new T.Mesh(new T.BoxGeometry(1.4, .9, 1.8), new T.MeshStandardMaterial({color: 0xd8dcdf, roughness: .5, metalness: .3})); rmu.position.set(.95, .5, .9); g.add(rmu);
  const rf = ctex(256, 320, (x, w, h) => { x.fillStyle = '#e6e9ec'; x.fillRect(0, 0, w, h); x.fillStyle = '#c62828'; x.fillRect(0, 0, w, 36); x.fillStyle = '#fff'; x.font = 'bold 20px Arial'; x.textAlign = 'center'; x.fillText('RMU 22 kV', w / 2, 25);
    for (let i = 0; i < 3; i++) { x.strokeStyle = '#666'; x.strokeRect(14 + i * 80, 50, 72, 250); x.fillStyle = '#2b333b'; x.fillRect(34 + i * 80, 80, 32, 32); x.fillStyle = i === 1 ? '#22a86a' : '#d6392b'; x.beginPath(); x.arc(50 + i * 80, 150, 12, 0, 7); x.fill(); x.fillStyle = '#111'; x.font = '15px Arial'; x.fillText(['IN', 'T', 'OUT'][i], 50 + i * 80, 200) } });
  const rff = new T.Mesh(facePlane(1.3, 1.6), new T.MeshLambertMaterial({map: rf})); rff.position.set(.95, .96, .95); g.add(rff);
  const eb = new T.Mesh(new T.BoxGeometry(.6, .02, .05), cu); eb.position.set(L - .6, Wd - .02, .4); g.add(eb);
  const ext = new T.Group(); ext.position.set(.35, Wd - .35, 0); g.add(ext);
  const cyl = cylZ(.09, .09, .62, 16, new T.MeshStandardMaterial({color: 0xc62828, roughness: .4})); cyl.position.z = .32; ext.add(cyl);
  const hd = cylZ(.03, .05, .12, 10, new T.MeshStandardMaterial({color: 0x111111})); hd.position.z = .68; ext.add(hd);
  const mat = new T.Mesh(new T.PlaneGeometry(1.0, 1.4), new T.MeshStandardMaterial({color: 0x2a2e33, roughness: 1})); mat.position.set(.95, 1.65, .006); g.add(mat);
  // light fittings + the cable tray riser to board C above
  [[L / 2 - 1, Wd / 2], [L / 2 + 1, Wd / 2]].forEach(([a, b]) => { const lp = new T.Mesh(new T.BoxGeometry(1.2, .15, .06), new T.MeshBasicMaterial({color: 0xfffbea})); lp.position.set(a, b, hh - .05); g.add(lp);
    const pl2 = new T.PointLight(0xfff4e0, 0, 9, 1.6); pl2.position.set(a, b, hh - .3); g0.add(pl2); bsmLights.push(pl2) });
  const trayM = new T.MeshStandardMaterial({color: 0x7b838a, metalness: .6, roughness: .4});
  const tr = new T.Mesh(new T.BoxGeometry(L - 1, .3, .08), trayM); tr.position.set(L / 2, .6, hh - .4); g.add(tr);
  const rs = new T.Mesh(new T.BoxGeometry(.3, .3, .5), trayM); rs.position.set(.6, .6, hh - .15); g.add(rs);
  const cab = new T.Mesh(new T.BoxGeometry(.1, .1, hh - .4 - 2.2), new T.MeshStandardMaterial({color: 0x222222})); cab.position.set(tx, .6, 2.2 + (hh - .4 - 2.2) / 2); g.add(cab);
  bsm = {g: g0, ox, oy, L, Wd, dy0, dy1, tx: ox + tx, ty: oy + ty};
  bsmBox = [ox, oy, ox + L, oy + Wd];
  bsmBlk = [[ox + tx - 1.2, oy + ty - .72, ox + tx + 1.2, oy + ty + .72], [ox + .2, oy + .02, ox + 1.7, oy + .98], [ox + .2, oy + Wd - .6, ox + .55, oy + Wd]];
  labels.push({t: 'מרתף · חדר שנאי · שנאי יבש 1,250 kVA', b: 'C', p: new T.Vector3(ox + tx, oy + ty, BZ + 2.9), k: 'p', lv: -1},
    {t: 'תא מיתוג 22 kV (RMU)', b: 'C', p: new T.Vector3(ox + .95, oy + .5, BZ + 2.0), k: 'p', lv: -1});
}
// the transformer room modelled and light-baked in Blender Cycles (loads_game/bsm_bake.py): one mesh, one texture
function loadBakedRoom(g0, stand) {
  const sc0 = scene;
  fetch(DIR + 'basement.json' + ((SRC.match(/\?[^#]*/) || [''])[0])).then(r => r.ok ? r.json() : null).then(B => {
    if (!B || scene !== sc0) return;
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(b64(B.pos).buffer), 3));
    geo.setAttribute('uv', new T.BufferAttribute(new Uint16Array(b64(B.uv).buffer), 2, true));
    geo.setIndex(new T.BufferAttribute(B.i16 ? new Uint16Array(b64(B.idx).buffer) : new Uint32Array(b64(B.idx).buffer), 1));
    const url = URL.createObjectURL(new Blob([b64(PH ? B.mtex : B.tex)], {type: 'image/jpeg'}));
    const tx = new T.TextureLoader().load(url, () => { URL.revokeObjectURL(url); if (scene !== sc0) return; stand.visible = false; g0.add(mesh) });
    tx.encoding = T.sRGBEncoding; tx.anisotropy = PH ? 4 : 8;
    const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({map: tx, toneMapped: false})); mesh.frustumCulled = false;
  }).catch(e => console.warn('basement', e));
}
function bsmBlocked(x, y) {
  const [x0, y0, x1, y1] = bsmBox, m = .3;
  const inRoom = x > x0 + m && x < x1 - m && y > y0 + m && y < y1 - m;
  const inDoor = x <= x0 + m && x > x0 - 1.2 && y > y0 + bsm.dy0 + m && y < y0 + bsm.dy1 - m;
  if (!inRoom && !inDoor) return true;
  for (const r of bsmBlk) if (x > r[0] - .2 && x < r[2] + .2 && y > r[1] - .2 && y < r[3] + .2) return true;
  return false;
}
// ground floor, with every door leaf counted as shut: a spot that is free only while a door stands open is no place to land
function sBlocked(x, y) {
  if (blockedG(x, y)) return true;
  for (const r of extra) if (x > r[0] && x < r[2] && y > r[1] && y < r[3]) return true;
  for (const d of doors) if (x > d.box[0] && x < d.box[2] && y > d.box[1] && y < d.box[3]) return true;
  return false;
}
function sFree(x, y, r = .45) {     // dense rings: the walls in the grid are one 10 cm cell thin, a sparse ring hops over them
  if (sBlocked(x, y)) return false;
  for (let q = 1; q <= 3; q++) for (let a = 0; a < 16; a++) if (sBlocked(x + r * q / 3 * Math.cos(a * Math.PI / 8), y + r * q / 3 * Math.sin(a * Math.PI / 8))) return false;
  return true;
}
function roomy(x, y, need = 400) {      // flood fill on a 0.25 m lattice: the spot opens onto real floor space, not a dead-end strip
  const h = .2, seen = new Set(['0,0']), q = [[0, 0]];
  while (q.length) { const [i, j] = q.pop(); if (seen.size >= need) return true;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (i + di) + ',' + (j + dj);
      if (!seen.has(k) && Math.abs(i + di) < 60 && Math.abs(j + dj) < 60 && sFree(x + (i + di) * h, y + (j + dj) * h, .3)) { seen.add(k); q.push([i + di, j + dj]) } } }
  return false;
}
function goLevel(L) {
  if (goLevel.busy) return; goLevel.busy = true;     // the frame loop asks every frame until the fade is done
  const f = $('.rg-fade'); f.style.opacity = 1;
  setTimeout(() => {
    goLevel.busy = false; lvl = L; bsm.g.visible = L < 0;
    if (L < 0) { P.x = bsm.ox + .7; P.y = bsm.oy + (bsm.dy0 + bsm.dy1) / 2; P.yaw = Math.PI / 2; EXP = 1.3 }
    else {   // up the stairs: the nearest spot next to the stair opening that is open floor of the hall (not a pocket
      lvl = 0; let best = null;   // between a wall and board C, and not a doorway a passing worker happens to hold open), facing away
      for (let r = 1.0; r <= 5 && !best; r += .2) for (let k = 0; k < 24; k++) {
        const a = k / 24 * Math.PI * 2, x = stairs.x + Math.cos(a) * r, y = stairs.y + Math.sin(a) * r;
        if (sFree(x, y) && sFree(x + Math.cos(a) * .4, y + Math.sin(a) * .4) && roomy(x, y)) { best = [x, y, a]; break }
      }
      if (!best) best = [stairs.x, stairs.y + 1.2, Math.PI / 2];
      P.x = best[0]; P.y = best[1]; P.yaw = Math.PI / 2 - best[2]; stairs.arm = false;
    }
    P.pitch = -0.08; f.style.opacity = 0;
  }, 450);
}

// =====================================================================================  sound
let AC = null, humG = null, coldG = null, nbuf = null;
function ac() { if (!soundOn) return null; try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume() } catch (e) { return null } return AC }
function tone(f, d, type, vol, when) { const a = ac(); if (!a) return; const t = a.currentTime + (when || 0), o = a.createOscillator(), gn = a.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); gn.gain.setValueAtTime(vol || .06, t); gn.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(gn); gn.connect(a.destination); o.start(t); o.stop(t + d + .05) }
function noise(d, vol, freq) { const a = ac(); if (!a) return; if (!nbuf) { nbuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const c = nbuf.getChannelData(0); for (let i = 0; i < c.length; i++) c[i] = Math.random() * 2 - 1 }
  const s = a.createBufferSource(), f = a.createBiquadFilter(), gn = a.createGain(), t = a.currentTime; s.buffer = nbuf; f.type = 'bandpass'; f.frequency.value = freq || 900; gn.gain.setValueAtTime(vol || .05, t); gn.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(f); f.connect(gn); gn.connect(a.destination); s.start(t, Math.random() * .5); s.stop(t + d + .02) }
function sfx(k) { if (!soundOn) return; if (k === 'ok') [523, 659, 784, 1047].forEach((f, i) => tone(f, .28, 'triangle', .06, i * .08)); else if (k === 'bad') { tone(220, .25, 'sawtooth', .05); tone(165, .35, 'sawtooth', .05, .12) }
  else if (k === 'ach') [784, 988, 1175, 1568].forEach((f, i) => tone(f, .35, 'sine', .05, i * .07)); else if (k === 'alarm') { tone(880, .18, 'square', .035); tone(660, .18, 'square', .035, .22) } else if (k === 'click') tone(1400, .04, 'square', .03) }
function humInit() { const a = ac(); if (!a || humG) return; const o = [a.createOscillator(), a.createOscillator()]; humG = a.createGain(); humG.gain.value = 0; o[0].frequency.value = 100; o[1].frequency.value = 200;
  const g2 = a.createGain(); g2.gain.value = .35; o[0].connect(humG); o[1].connect(g2); g2.connect(humG); humG.connect(a.destination); o.forEach(x => x.start());
  const c1 = a.createOscillator(); c1.type = 'sawtooth'; c1.frequency.value = 50; const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160; coldG = a.createGain(); coldG.gain.value = 0; c1.connect(lp); lp.connect(coldG); coldG.connect(a.destination); c1.start() }

// =====================================================================================  the game (same missions, XP, ranks and achievements as the 3D model's game)
const GM = {};
let game = false, stepI = -1, step = null, fault = null, checked = 0, visited = new Set(), openedB = new Set(), fixes = 0, quizStreak = 0, runDist = 0, shiftT0 = 0, tourOn = false, lastStepN = 0, nextFree = 0, uiT = 0, goal = null, xp = 0;
let hud, toastBox, modal, cap, fxCv, fx2, sayBox, ach;
const RANKS = [[0, 'חניך'], [300, 'חשמלאי מעשי'], [900, 'חשמלאי מוסמך'], [1800, 'חשמלאי ראשי'], [3200, 'מהנדס חשמל']];
const rank = x => RANKS.filter(r => x >= r[0]).pop()[1];
const ACH = {board1: ['🔓', 'לוח ראשון', 'פתחת לוח חשמל'], boards: ['🗄️', 'מכיר את כל הלוחות', 'פתחת את כל 5 הלוחות'], tr: ['⚡', 'מתח גבוה', 'נכנסת לחדר השנאי'], cold: ['❄️', '‎-18°C', 'נכנסת לחדרי הקירור'],
  sk25: ['🔌', 'בודק שקעים', 'בדקת 25 שקעים'], sk50: ['🔌', 'חצי הדרך', 'בדקת 50 שקעים'], skAll: ['🏅', 'כל השקעים', 'בדקת את כל השקעים בחדר האוכל'],
  fix1: ['🛠️', 'תקלה ראשונה', 'תיקנת תקלה'], fast: ['⏱️', 'תגובה מהירה', 'תיקנת תקלה בפחות מ־45 שניות'], fix5: ['🔧', 'חשמלאי ותיק', 'תיקנת 5 תקלות'],
  rooms: ['🗺️', 'סייר', 'ביקרת ב־15 חדרים'], xray: ['🩻', 'ראיית חשמל', 'הפעלת ראיית חשמל'], night: ['🌙', 'משמרת לילה', 'עבדת אחרי 20:00'], tour: ['🎬', 'מדריך טיולים', 'סיימת את הסיור המודרך'],
  shift: ['🏆', 'המשמרת הושלמה', 'סיימת את כל המשימות'], quiz: ['🎓', 'שלוש מתוך שלוש', 'ענית נכון על שלוש שאלות בלי טעות'], run: ['🏃', 'ספרינט', 'רצת 100 מטרים']};
const Pn = 36.091, Qn = 22.778, Pd = 812.424, Qd = 163.709, SN = 1250;
const prof = h => { const bump = (c, w, a) => a * Math.exp(-(((h - c) / w) ** 2)); return Math.min(1, bump(8, 1.1, .45) + bump(12.5, 1.6, 1) + bump(18.5, 1.3, .6)) * (h >= 5.5 && h <= 22 ? 1 : 0) };
const loadAt = min => { const f = prof(min / 60), p = Pn + f * (Pd - Pn), q = Qn + f * (Qd - Qn), S = Math.hypot(p, q); return {P: p, Q: q, S, pct: S / SN * 100, f} };
const hhmm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') };
function roomAt(x, y, bs) {
  const B = bs == null ? lvl < 0 : bs;
  if (B) return G.rooms.find(r => r[4] === 'חדר שנאי');
  let best = null, ba = 1e9;
  for (const r of G.rooms) { if (r[4] === 'חדר שנאי') continue; if (x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]) { const a = (r[2] - r[0]) * (r[3] - r[1]); if (a < ba) { ba = a; best = r } } }
  return best;
}
const ROOM = name => G.rooms.find(r => r[4] === name);
const BRD = {}; const pos = k => BRD[k] ? [BRD[k].px, BRD[k].py] : null;
function toast(html, kind) { const t = el('div', 'gT ' + (kind || ''), html, toastBox); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400) }, kind === 'ach' ? 4200 : 3200); while (toastBox.children.length > 4) toastBox.firstChild.remove() }
function freeze() { for (const k in keys) keys[k] = false; stick.on = false; $('.rg-stick').style.display = 'none' }
function openModal(html) { freeze(); modal.innerHTML = `<div class="gQ" role="dialog" aria-modal="true">${html}</div>`; modal.style.display = 'flex'; const b = modal.querySelector('button'); if (b) b.focus(); return modal.firstChild }
function closeModal() { modal.style.display = 'none'; modal.innerHTML = ''; cv.focus() }
function unlock(id) { if (ach.has(id) || !ACH[id]) return; ach.add(id); store.set('ronGameAch', [...ach]); const a = ACH[id]; toast(`${a[0]} הישג חדש: ${a[1]}`, 'ach'); sfx('ach'); addXp(50, true) }
function showAch() { openModal(`<h3>הישגים · ${ach.size}/${Object.keys(ACH).length}</h3><div class="gAch">${Object.entries(ACH).map(([k, a]) => `<div class="${ach.has(k) ? 'on' : ''}"><span>${a[0]}</span><b>${a[1]}</b><small>${a[2]}</small></div>`).join('')}</div><button class="gGo">סגור</button>`); modal.querySelector('.gGo').onclick = closeModal }
function addXp(n, quiet) { const before = rank(xp); xp = Math.max(0, xp + n); if (!quiet && n) toast((n > 0 ? '+' : '') + n + ' XP', n > 0 ? '' : 'bad'); const after = rank(xp); if (after !== before && n > 0) { toast('⬆️ דרגה חדשה: ' + after, 'ach'); burst() } }
// fault effects: beacon, sparks, smoke, flash
let bFault, bGoal, sparks, spPos, spVel, spLife, spGeo, smokes = [], flash;
const SPN = 70;
function beacon(color, icon) {
  const u = new T.Group(); u.visible = false; scene.add(u);
  const bg = new T.CylinderGeometry(.18, .32, 7, 20, 1, true); bg.rotateX(Math.PI / 2);
  const beam = new T.Mesh(bg, new T.MeshBasicMaterial({color, transparent: true, opacity: .28, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide})); beam.position.z = 3.5; u.add(beam);
  const ring = new T.Mesh(new T.RingGeometry(.45, .6, 40), new T.MeshBasicMaterial({color, transparent: true, opacity: .8, depthWrite: false, side: T.DoubleSide})); ring.position.z = .03; u.add(ring);
  const iconT = ctex(128, 128, (x) => { x.fillStyle = '#' + color.toString(16).padStart(6, '0'); x.beginPath(); x.arc(64, 64, 54, 0, 7); x.fill(); x.lineWidth = 8; x.strokeStyle = '#fff'; x.stroke(); x.fillStyle = '#fff'; x.font = 'bold 64px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(icon, 64, 70) });
  const ic = spr(iconT, null, .7, true); ic.position.z = 2.7; u.add(ic); return {u, beam, ring, ic};
}
function buildFx() {
  GLOW = ctex(128, 128, (x) => { const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128) });
  SMOKE = ctex(128, 128, (x) => { for (let i = 0; i < 9; i++) { const cx0 = 40 + Math.random() * 48, cy0 = 40 + Math.random() * 48, r = 22 + Math.random() * 20, gr = x.createRadialGradient(cx0, cy0, 0, cx0, cy0, r); gr.addColorStop(0, 'rgba(70,74,80,.5)'); gr.addColorStop(1, 'rgba(70,74,80,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128) } });
  TICK = ctex(64, 64, (x) => { x.fillStyle = '#22a86a'; x.beginPath(); x.arc(32, 32, 28, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 8; x.lineCap = 'round'; x.beginPath(); x.moveTo(18, 33); x.lineTo(28, 43); x.lineTo(46, 22); x.stroke() });
  bFault = beacon(0xe6392b, '!'); bGoal = beacon(0x2f8cff, '▼');
  spPos = new Float32Array(SPN * 3); spVel = new Float32Array(SPN * 3); spLife = new Float32Array(SPN);
  spGeo = new T.BufferGeometry(); spGeo.setAttribute('position', new T.BufferAttribute(spPos, 3));
  sparks = new T.Points(spGeo, new T.PointsMaterial({color: 0xffc24a, map: GLOW, size: .06, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false})); sparks.visible = false; sparks.frustumCulled = false; scene.add(sparks);
  for (let i = 0; i < 7; i++) { const s = spr(SMOKE, 0xffffff, .5); s.visible = false; s.userData.ph = i / 7; scene.add(s); smokes.push(s) }
  flash = spr(GLOW, 0xffb84a, .8); flash.visible = false; scene.add(flash);
}
function blackout(r, off) {
  if (!r) return;
  const s = layersIn(r[0] - .5, r[1] - .5, r[2] + .5, r[3] + .5);
  if (off) { s.forEach(L => roomOff.add(L)); flick = 1.2 } else s.forEach(L => roomOff.delete(L));
}
function newFault(timed) {
  const c = sockets.filter(s => { if (s.b !== 'A' && s.b !== 'B') return false; const r = roomAt(s.sx, s.sy, false); return r && !/קירור|שנאי|שירותים/.test(r[4]) });
  if (!c.length) return null;
  const s = c[Math.floor(Math.random() * c.length)], r = roomAt(s.sx, s.sy, false);
  fault = {s, r, id: 's:' + s.lb, stage: 'find', t0: performance.now(), timed: timed || 0};
  if (BRK[s.b]) { BRK[s.b].on[fault.id] = false; recalcPower(); drawPanels(); if (infoBd) infoBoard(infoBd) }
  bFault.u.position.set(s.x, s.y, 0); bFault.u.visible = true; sparks.visible = true; smokes.forEach(m => m.visible = true); flash.visible = true; flash.position.set(s.sx + s.nx * .05, s.sy + s.ny * .05, s.sz);
  for (let i = 0; i < SPN; i++) spLife[i] = -Math.random();
  blackout(r, true);
  toast(`⚠️ קצר בשקע! ${ES(r[4])}`, 'bad'); sfx('alarm'); setTimeout(() => sfx('alarm'), 700); return fault;
}
function clearFault() { if (!fault) return; blackout(fault.r, false); const B = BRK[fault.s.b]; if (B) B.on[fault.id] = true; bFault.u.visible = false; sparks.visible = false; smokes.forEach(m => m.visible = false); flash.visible = false; fault = null; recalcPower(); drawPanels(); if (infoBd) infoBoard(infoBd) }
function faultQuiz() {
  const s = fault.s, all = nsort([...((BC[s.b] || {s: []}).s)]).filter(l => l !== s.lb); const opts = [s.lb];
  while (opts.length < 4 && all.length) opts.push(all.splice(Math.floor(Math.random() * all.length), 1)[0]);
  quiz(`${ES(BRD[s.b] ? BRD[s.b].n : s.b)} פתוח. השקע התקול נמצא ב${ES(fault.r[4])} והמדבקה שמתחתיו אומרת <b dir="ltr">${ES(s.lb)}</b>. איזה מפסק תאפס?`, opts, s.lb,
    `נכון. המפסק <b dir="ltr">${ES(s.lb)}</b>: האות הראשונה היא הלוח, המספר הוא מספר המעגל והאות האחרונה היא הפאזה (R, S או T). את המכשיר שעשה קצר כבר ניתקת מהשקע, אז אפשר להחזיר מתח: <b>הרם את המפסק בלוח</b>. הוא מסומן TRIP באדום.`, () => { fault.stage = 'reset'; drawPanels(); if (infoBd) infoBoard(infoBd); toast(`⬆️ עכשיו הרם את המפסק ${ES(s.lb)} בלוח`) });
}
function fixFault() {
  const secs = (performance.now() - fault.t0) / 1000; fixes++; const bonus = secs < 45 ? 100 : secs < 90 ? 50 : 0;
  const bd = boards.find(b => b.key === fault.s.b); if (bd && bd.open) toggleBoard(bd);
  clearFault(); sfx('ok'); burst(); addXp(200 + bonus); toast(`💡 החשמל חזר! ${Math.round(secs)} שניות${bonus ? ` · בונוס מהירות +${bonus}` : ''}`);
  unlock('fix1'); if (secs < 45) unlock('fast'); if (fixes >= 5) unlock('fix5');
  if (step && step.fault) nextStep(); else if (stepI >= STEPS.length) nextFree = performance.now() + 75000;
}
function quiz(q, opts, right, expl, onOk) {
  const o = [...opts].sort(() => Math.random() - .5); let miss = false;
  const box = openModal(`<div class="gQh">❓ שאלה</div><p>${q}</p>${o.map((x, i) => `<button class="opt" data-i="${i}">${ES(x)}</button>`).join('')}<div class="gEx" hidden></div>`);
  box.querySelectorAll('.opt').forEach(b => b.onclick = () => { const val = o[+b.dataset.i];
    if (val === right) { b.classList.add('ok'); box.querySelectorAll('.opt').forEach(x => x.disabled = true); if (!miss) { quizStreak++; if (quizStreak >= 3) unlock('quiz') }
      const ex = box.querySelector('.gEx'); ex.hidden = false; ex.innerHTML = `<p>${expl}</p><button class="gGo">המשך ←</button>`; const go = ex.querySelector('.gGo'); go.focus(); go.onclick = () => { closeModal(); onOk && onOk() } }
    else { b.classList.add('no'); b.disabled = true; miss = true; quizStreak = 0; sfx('bad'); addXp(-20) } });
}
const near = (p, r) => p && Math.hypot(P.x - p[0], P.y - p[1]) < r;
let c0 = 0;
const STEPS = [
  {t: 'קבלת משמרת', d: 'השעה 06:30 והמטבח עוד ריק. לך ללוח הראשי C ופתח את הדלת שלו: מקש E, הכפתור 🚪 או לחיצה על הדלת.', tg: () => pos('C'), board: 'C', xp: 100},
  {t: 'סיור בדיקת שקעים', d: () => `עבור ליד שקעים כדי לבדוק אותם. החץ מוביל לשקע הקרוב שעוד לא נבדק. נבדקו ${checked - c0}/10.`, start() { c0 = checked }, tg: () => nearestOpen(), done: () => checked - c0 >= 10, prog: () => (checked - c0) / 10, xp: 150},
  {t: 'תקלה במטבח!', fault: true, d: () => fault ? (fault.stage === 'find' ? `שקע עשה קצר והחשמל ב${fault.r[4]} נפל. מצא את השקע עם הניצוצות (הסמן האדום).` : fault.stage === 'reset' ? `הרם את המפסק ${fault.s.lb} ב${BRD[fault.s.b].n}: לחיצה עליו בתוך הלוח או ברשימה שליד.` : `מצאת את השקע: המדבקה אומרת ${fault.s.lb}. לך ל${BRD[fault.s.b].n} ופתח אותו.`) : '', start() { newFault() }, xp: 300},
  {t: 'בדיקת חדרי הקירור', d: 'חדרי הקירור CR1 ו־CR2 צריכים להישאר על ‎-18°C. לך ללוח CR1 שבמסדרון ליד החדרים ופתח אותו.', tg: () => pos('CR1'), board: 'CR1', xp: 150},
  {t: 'ביקור בחדר השנאי', d: 'חדר השנאי נמצא במרתף, מתחת ללוח הראשי C. לך למדרגות שליד לוח C ורד למטה. אפשר לקצר דרך עם הכפתור ⚡ לחדר השנאי.', tg: () => lvl < 0 ? [bsm.tx, bsm.ty] : [stairs.x, stairs.y], room: 'חדר שנאי', xp: 150,
    then() { quiz('אתה עומד ליד השנאי של חדר האוכל. איזה שנאי מותקן כאן?', ['שנאי יבש 1,250 kVA עם קירור טבעי (AN)', 'שנאי שמן 1,250 kVA עם קירור טבעי (ONAN)', 'שנאי יבש 1,000 kVA עם קירור מאולץ (AF)', 'שנאי שמן 1,600 kVA עם קירור מאולץ (ONAF)'], 'שנאי יבש 1,250 kVA עם קירור טבעי (AN)',
      'נכון. שנאי יבש בהספק 1,250 kVA. האוויר נכנס דרך התריסים הנמוכים ויוצא דרך הגבוהים, וזה הקירור הטבעי (AN).', () => nextStep()) }},
  {t: 'שעת השיא', d: 'השעון קפץ ל־12:00 וכל המטבח עובד. תסתכל על מד העומס למעלה וענה על השאלה.', start() { clock = 720; setTimeout(() => { if (step && step.peak) quiz(`השעה 12:00 וכל הציוד פועל: P = 812.4 kW ו־S = 828.8 kVA. מה העמסת השנאי (1,250 kVA)?`, ['66%', '83%', '50%', '98%'], '66%', 'נכון. 828.8 ÷ 1,250 = 66.3%. לשנאי נשארת רזרבה של כשליש להרחבות עתידיות.', () => nextStep()) }, 1400) }, peak: true, xp: 200},
  {t: 'תקלה בשעת השיא', fault: true, timed: 120, d: () => fault ? (fault.stage === 'find' ? `בדיוק בשעת השיא! קצר ב${fault.r[4]}. יש לך ${Math.max(0, Math.ceil(120 - (performance.now() - fault.t0) / 1000))} שניות לבונוס.` : fault.stage === 'reset' ? `הרם את המפסק ${fault.s.lb}, מהר!` : `השקע במעגל ${fault.s.lb}. מהר ל${BRD[fault.s.b].n}!`) : '', start() { newFault(120) }, xp: 400}];
function startStep(i) { stepI = i; step = STEPS[i]; if (!step) { endShift(); return } step.arrived = false; if (step.start) step.start(); sfx('click'); toast(`📋 משימה ${i + 1}/${STEPS.length}: ${ES(step.t)}`); uiT = 0 }
function nextStep() { if (!step) return; const x = step.xp || 0; addXp(x); sfx('ok'); step = null; setTimeout(() => startStep(stepI + 1), 900) }
function nearestOpen() { let best = null, bd = 1e9; for (const s of sockets) { if (s.done) continue; const d = Math.hypot(s.x - P.x, s.y - P.y); if (d < bd) { bd = d; best = [s.x, s.y] } } return best }
function startGame() {
  if (tourOn) endTour(); game = true; btnSet('play', true); hud.style.display = ''; hud.classList.remove('min');
  xp = 0; fixes = 0; quizStreak = 0; clock = 390; shiftT0 = performance.now(); clearFault();
  if (lvl < 0) goLevel(0);
  openModal(`<div class="gQh">🎮 משמרת חשמלאי · גרסה מציאותית</div><h3>בוקר טוב! היום אתה החשמלאי של חדר האוכל.</h3><p>יש לך ${STEPS.length} משימות: לפתוח את הלוח הראשי, לבדוק שקעים, לטפל בתקלות, לבדוק את הקירור ולבקר בחדר השנאי. בדרך תצבור XP ודרגות.</p>
    <ul class="gKeys">${PH ? '<li><b>אגודל שמאל</b> הליכה</li><li><b>גרירה</b> להסתובב</li><li><b>🏃</b> ריצה</li><li><b>🚪</b> פתיחת לוח או דלת</li><li><b>🩻</b> ראיית חשמל</li>' : '<li><b>חיצים / WASD</b> הליכה</li><li><b>Shift</b> ריצה</li><li><b>רווח</b> קפיצה</li><li><b>E</b> פתיחת לוח או דלת</li><li><b>X</b> ראיית חשמל</li><li><b>V</b> מבט מאחורי הדמות</li><li>גרירה: להסתובב</li>'}</ul><button class="gGo">בוא נתחיל ←</button>`);
  modal.querySelector('.gGo').onclick = () => { closeModal(); startStep(0) };
}
function stopGame() { game = false; step = null; stepI = -1; clearFault(); bGoal.u.visible = false; hud.style.display = 'none'; btnSet('play', false) }
function endShift() {
  const secs = Math.round((performance.now() - shiftT0) / 1000), best = store.get('ronGameBest', null); let rec = false;
  if (!best || xp > best.xp) { store.set('ronGameBest', {xp, secs}); rec = true } unlock('shift'); burst(); burst(); sfx('ach');
  openModal(`<div class="gQh">🏆 דו״ח משמרת</div><h3>המשמרת הושלמה, ${ES(rank(xp))}!</h3><div class="gRep"><div><b>${xp}</b><span>XP</span></div><div><b>${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}</b><span>זמן</span></div><div><b>${fixes}</b><span>תקלות תוקנו</span></div><div><b>${checked}/${sockets.length}</b><span>שקעים נבדקו</span></div><div><b>${visited.size}</b><span>חדרים</span></div><div><b>${ach.size}/${Object.keys(ACH).length}</b><span>הישגים</span></div></div>
    <p>${rec ? '🎉 שיא אישי חדש!' : best ? `השיא שלך: ${best.xp} XP` : ''}</p><p>מכאן ממשיכים במשחק חופשי: כל דקה וחצי בערך תקפוץ תקלה חדשה.</p><button class="gGo">המשך לשחק</button> <button class="gAgain">משמרת חדשה</button>`);
  modal.querySelector('.gGo').onclick = () => { closeModal(); nextFree = performance.now() + 20000 }; modal.querySelector('.gAgain').onclick = () => { closeModal(); startGame() };
}
GM.onBoard = bd => {
  if (!bd.open) return; openedB.add(bd.key); unlock('board1'); if (openedB.size >= 5) unlock('boards');
  if (!game) return;
  if (step && step.board === bd.key) { toast(`✅ ${ES(bd.n)} פתוח`); nextStep(); return }
  if (fault && fault.stage === 'board' && bd.key === fault.s.b) { fault.stage = 'quiz'; setTimeout(faultQuiz, 500) }
  else if (fault && fault.stage === 'reset' && bd.key === fault.s.b) toast(`⬆️ הרם את המפסק ${ES(fault.s.lb)}`)
  else if (fault && fault.stage === 'find' && bd.key === fault.s.b) toast('קודם תמצא את השקע התקול, כדי לדעת איזה מפסק לאפס', 'bad');
};
// confetti
let parts = [];
function burst() { const w = fxCv.width = root.clientWidth, h = fxCv.height = root.clientHeight; const C = ['#ffd54a', '#2f8cff', '#22a86a', '#ff8a1f', '#e6392b', '#8b5cf6'];
  for (let i = 0; i < 120; i++) parts.push({x: w / 2, y: h * .35, vx: (Math.random() - .5) * 9, vy: -Math.random() * 8 - 2, r: Math.random() * 6.28, s: 5 + Math.random() * 6, c: C[i % 6], l: 1}) }
function drawFx(dt) { if (!parts.length) return; const w = fxCv.width, h = fxCv.height; fx2.clearRect(0, 0, w, h);
  parts.forEach(p => { p.vy += dt * 16; p.x += p.vx * dt * 60; p.y += p.vy * dt * 60; p.r += dt * 8; p.l -= dt * .45; fx2.save(); fx2.globalAlpha = Math.max(0, p.l); fx2.translate(p.x, p.y); fx2.rotate(p.r); fx2.fillStyle = p.c; fx2.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); fx2.restore() });
  parts = parts.filter(p => p.l > 0 && p.y < h + 20); if (!parts.length) fx2.clearRect(0, 0, w, h) }

// ---------- guided tour: the camera flies between the stations
let TOUR = [], tI = 0, tT = 0, tFrom = null, tOpen = null, tCam = null;
function tourStations() {
  const hall = ROOM('אולם ישיבה גדול'), cr = BRD.CR1;
  TOUR = [{v: [14.6, 1.2, 2.4], l: [10, -10, 1.0], t: 'חדר האוכל של אינטל ירושלים', d: `${sockets.length} שקעים, ${G.lit_n} גופי תאורה ו־5 לוחות חשמל. כל האור בהדמיה חושב מראש בתוכנת הדמיה.`},
    {bs: true, t: 'חדר השנאי (מרתף)', d: 'שנאי יבש 1,250 kVA עם קירור טבעי (AN). בשעת השיא הוא מועמס ב־66%.'},
    {k: 'C', t: 'לוח ראשי C', d: '812.4 kW. מזין את לוחות A ו־B, את לוחות CR1 ו־CR2 ואת סוללת הקבלים.'},
    {k: 'A', t: 'לוח A', d: `307.8 kW · ${(BC.A || {s: []}).s.length} מעגלי שקעים ו־${(BC.A || {l: []}).l.length} מעגלי תאורה.`},
    {k: 'B', t: 'לוח B', d: `187.9 kW · ${(BC.B || {s: []}).s.length} מעגלי שקעים ו־${(BC.B || {l: []}).l.length} מעגלי תאורה.`},
    {k: 'CR1', t: 'חדרי הקירור CR1 ו־CR2', d: '11.2 kW כל אחד. הלוחות מותקנים מחוץ לחדרים, והחדרים שומרים על ‎-18°C.'},
    {v: hall ? [(hall[0] + hall[2]) / 2 + 3, hall[1] + 3, 1.9] : [8, -20, 1.9], l: hall ? [(hall[0] + hall[2]) / 2, (hall[1] + hall[3]) / 2, 1.0] : [8, -10, 1], t: 'אולם הישיבה הגדול', d: 'הסועדים יושבים, גופי התאורה במקומות שלהם בתוכנית התאורה, והאור נכנס מהחלונות.'}];
}
function tourView(s) {
  if (s.k && BRD[s.k]) { const b = BRD[s.k]; return {lv: 0, v: [b.x + b.nx * 2.8 + b.ny * .8, b.y + b.ny * 2.8 - b.nx * .8, 1.75], l: [b.x, b.y, 1.1]} }
  if (s.bs) return {lv: -1, v: [bsm.ox + .7, bsm.oy + .5, BZ + 2.6], l: [bsm.tx, bsm.ty, BZ + 1.0]};
  return {lv: 0, v: s.v, l: s.l};
}
function tourShow(i) {
  if (tOpen) { if (tOpen.open) toggleBoard(tOpen); tOpen = null }
  tI = i; tT = 0; const s = TOUR[i], vw = tourView(s);
  tFrom = tCam ? {v: tCam.v.slice(), l: tCam.l.slice()} : {v: [P.x, P.y, (lvl < 0 ? BZ : 0) + EYE], l: [P.x + Math.sin(P.yaw), P.y + Math.cos(P.yaw), (lvl < 0 ? BZ : 0) + EYE]};
  if (vw.lv !== lvl) { lvl = vw.lv; bsm.g.visible = lvl < 0; tFrom = null }
  const bd = s.k && boards.find(b => b.key === s.k); if (bd && !bd.open) { toggleBoard(bd); tOpen = bd }
  cap.innerHTML = `<div class="gCapT">${TOUR.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}<span>${i + 1}/${TOUR.length}</span></div><b>${ES(s.t)}</b><p>${ES(s.d)}</p><div class="gCapB"><button data-a="p" ${i ? '' : 'disabled'}>‹ הקודם</button><button data-a="x">סיום</button><button data-a="n">${i === TOUR.length - 1 ? 'סיום ✓' : 'הבא ›'}</button></div>`;
  cap.querySelectorAll('button').forEach(b => b.onclick = e => { e.stopPropagation(); const a = b.dataset.a; if (a === 'x') endTour(); else if (a === 'p') tourShow(Math.max(0, tI - 1)); else if (tI >= TOUR.length - 1) { unlock('tour'); endTour() } else tourShow(tI + 1) });
}
function startTour() { if (game) stopGame(); tourOn = true; tCam = null; btnSet('tour', true); cap.style.display = 'block'; $('.rg-info').style.display = 'none'; tourStations(); tourShow(0) }
function endTour() { if (tOpen && tOpen.open) toggleBoard(tOpen); tOpen = null; tourOn = false; tCam = null; cap.style.display = 'none'; btnSet('tour', false); if (lvl < 0 && P.x < bsmBox[0] - 2) { lvl = 0; bsm.g.visible = false } }

// =====================================================================================  x-ray, labels, staff talk, minimap
function setXray(on) {
  xray = on; btnSet('xray', on);
  trays.forEach(t => t.visible = on); flows.forEach(f => f.pm.visible = on); feeds.forEach(m => m.visible = on); halos.forEach(h => h.visible = on);
  if (on) { unlock('xray'); toast('🩻 ראיית חשמל: הבניין שקוף, המגשים והשקעים זוהרים לפי הלוח') }
}
let sayIdx = 0;
function talk(w, now) { const txt = G.say[sayIdx++ % G.say.length]; w.say = txt; w.sayUntil = now + 3800; w.next = now + 20000;
  if (soundOn && window.speechSynthesis) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.lang = 'he-IL'; u.rate = 1.05; speechSynthesis.speak(u) } catch (e) {} } }
let miniBase;
function mini() {
  const c = $('.rg-map'), x = c.getContext('2d'), s = c.width / 1600, tx = u => u * s, ty = v => (v - 100) * s;
  if (!miniBase) { miniBase = document.createElement('canvas'); miniBase.width = c.width; miniBase.height = c.height;
    const b = miniBase.getContext('2d'); b.fillStyle = 'rgba(8,14,24,.82)'; b.fillRect(0, 0, c.width, c.height);
    for (const w of D.walls) { b.fillStyle = w[4] === 'g' ? 'rgba(120,190,255,.6)' : w[4] === 'w' ? 'rgba(220,228,240,.85)' : 'rgba(0,0,0,0)'; b.fillRect(tx(w[0]), ty(w[1]), Math.max(1, (w[2] - w[0]) * s), Math.max(1, (w[3] - w[1]) * s)) }
    b.fillStyle = '#ffd54a'; for (const bd of boards) { const [u, v] = toUV(bd.x, bd.y); b.fillRect(tx(u) - 2.5, ty(v) - 2.5, 5, 5) } }
  x.drawImage(miniBase, 0, 0);
  const t = performance.now() / 1000;
  x.fillStyle = '#ff8a1f'; for (const p of people) if (p.staff) { const [u, v] = toUV(p.x, p.y); x.beginPath(); x.arc(tx(u), ty(v), 2, 0, 7); x.fill() }
  if (goal && lvl === 0) { const [u, v] = toUV(goal[0], goal[1]); x.strokeStyle = '#2f8cff'; x.lineWidth = 2.5; x.beginPath(); x.arc(tx(u), ty(v), 5 + 2 * Math.sin(t * 5), 0, 7); x.stroke() }
  if (fault) { const [u, v] = toUV(fault.s.sx, fault.s.sy); x.fillStyle = Math.sin(t * 8) > 0 ? '#e6392b' : '#ffb84a'; x.beginPath(); x.arc(tx(u), ty(v), 4.5, 0, 7); x.fill() }
  const [u, v] = lvl < 0 ? toUV(stairs.x, stairs.y) : toUV(P.x, P.y);
  x.save(); x.translate(tx(u), ty(v)); x.rotate(P.yaw); x.fillStyle = '#ff3b30'; x.beginPath(); x.moveTo(0, -7); x.lineTo(5, 5); x.lineTo(-5, 5); x.closePath(); x.fill(); x.restore();
}

// =====================================================================================  camera
let player = null;   // third-person body
const camX = () => cam.position.x, camY = () => cam.position.y;
function placeCamera(dt) {
  const a = cv.clientWidth / Math.max(1, cv.clientHeight);
  cam.fov = a < 1 ? 74 : 62; cam.aspect = a; cam.updateProjectionMatrix();
  const z0 = lvl < 0 ? BZ : 0, bb = RM ? 0 : Math.sin(bob) * 0.025;
  const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw), cp = Math.cos(P.pitch), sp = Math.sin(P.pitch);
  if (tourOn && TOUR[tI]) {
    const vw = tourView(TOUR[tI]); tT += dt;
    const k = RM ? 1 : Math.min(1, tT / 2.4), e = k * k * (3 - 2 * k), orb = RM ? 0 : Math.sin(tT * .25) * .5;
    const v = vw.v.map((q, i) => tFrom ? tFrom.v[i] + (q - tFrom.v[i]) * e : q), l = vw.l.map((q, i) => tFrom ? tFrom.l[i] + (q - tFrom.l[i]) * e : q);
    v[0] += orb * (k); tCam = {v, l};
    cam.position.set(v[0], v[1], v[2]); cam.lookAt(l[0], l[1], l[2]);
    if (tT > 10 && tI < TOUR.length - 1) tourShow(tI + 1);
  } else if (third && player) {
    const hz = z0 + 1.55 + P.jz;
    let d = 2.7; for (let q = .3; q <= 2.7; q += .1) if (blocked(P.x - sy * q, P.y - cy * q)) { d = Math.max(.35, q - .3); break }
    const want = new T.Vector3(P.x - sy * d * cp, P.y - cy * d * cp, hz + .35 - sp * d);
    if (!placeCamera.init) { cam.position.copy(want); placeCamera.init = true } else cam.position.lerp(want, Math.min(1, dt * 8));
    cam.lookAt(P.x + sy * 2 * cp, P.y + cy * 2 * cp, hz + sp * 2);
  } else {
    placeCamera.init = false;
    cam.position.set(P.x, P.y, z0 + EYE + bb + P.jz);
    cam.lookAt(P.x + sy * cp, P.y + cy * cp, z0 + EYE + bb + P.jz + sp);
  }
  cam.updateMatrixWorld();
}

// =====================================================================================  frame
function frame(now) {
  if (!opened) return;
  raf = requestAnimationFrame(frame); if (INL && (!VIS || document.hidden)) { last = 0; return }
  const _t0 = performance.now();
  if (last) dynRes(now - last, now);
  const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
  const busy = modal.style.display === 'flex';
  // ---- move
  let f = 0, s = 0, t = 0;
  if (!busy && !tourOn) {
    if (keys.KeyW || keys.ArrowUp) f += 1; if (keys.KeyS || keys.ArrowDown) f -= 1;
    if (keys.KeyD) s += 1; if (keys.KeyA) s -= 1;
    if (keys.ArrowRight) t += 1; if (keys.ArrowLeft) t -= 1;
    if (stick.on) { f += -stick.y; s += stick.x }
  }
  P.yaw += t * dt * 1.9;
  const running = run || keys.ShiftLeft || keys.ShiftRight;
  const mag = Math.min(1, Math.hypot(f, s)), sp = (running ? 3.4 : 1.6) * mag;
  let moving = false;
  if (mag > 0.05) {
    const k = sp * dt / Math.hypot(f, s), cy = Math.cos(P.yaw), sy = Math.sin(P.yaw);
    moving = move((f * sy + s * cy) * k, (f * cy - s * sy) * k);
    if (moving) { bob += dt * sp * 5.2; if (running && game) { runDist += sp * dt; if (runDist > 100) unlock('run') } }
  }
  if (P.jz > 0 || P.vz > 0) { P.jz += P.vz * dt; P.vz -= 12 * dt; if (P.jz <= 0) { P.jz = 0; P.vz = 0 } }
  // footsteps
  if (soundOn && moving) { const n = Math.floor(bob / Math.PI); if (n !== lastStepN) { lastStepN = n; noise(.06, running ? .07 : .045, 700 + Math.random() * 300) } }
  // ---- clock, lights, eye
  if (game) { clock = (clock + dt * 2) % 1440; if (clock >= 1200 || clock < 300) unlock('night') }
  if (flick > 0) flick -= dt;
  for (const L of J.layers) { const w = want(L), c = W[L] || 0; W[L] = w > c ? Math.min(w, c + dt / 0.18) : Math.max(w, c - dt / 0.12) }
  if (lvl < 0) { EXP += (0.85 - EXP) * Math.min(1, dt * 2) }
  else if (!tourOn || true) {
    const E = (tourOn && tCam ? cellLight(tCam.v[0], tCam.v[1]) : floorLight()) + 0.002, tgt = Math.min(game || fault ? 3 : 6, Math.max(0.2, 0.34 / E));
    EXP += (tgt - EXP) * (1 - Math.exp(-dt / (tgt < EXP ? 0.35 : 1.6)));
  }
  // ---- stairs between the floors
  if (!tourOn) {
    if (lvl === 0) { const d = Math.hypot(P.x - stairs.x, P.y - stairs.y); if (d > 1.4) stairs.arm = true; else if (stairs.arm && d < .7) goLevel(-1) }
    else if (P.x < bsm.ox - .55 && Math.abs(P.y - (bsm.oy + (bsm.dy0 + bsm.dy1) / 2)) < .9) goLevel(0);
  }
  // ---- player body (third person)
  if (player) {
    player.show = third && !tourOn;
    player.x = P.x; player.y = P.y; player.z = (lvl < 0 ? BZ : 0) + P.jz; player.mesh.position.set(P.x, P.y, player.z); player.mesh.rotation.z = -P.yaw + Math.PI / 2 + FACE0 - Math.PI / 2;
    setAnim(player, moving ? 'walk' : 'idle'); player.speedK = moving ? sp / 1.35 : 1;
  }
  // ---- staff walk their patrols, face the player when they talk
  const tt = now / 1000;
  for (const w of people) if (w.patrol) {
    const [a, b] = w.patrol, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (w.sayUntil > now) { setAnim(w, 'work'); w.mesh.rotation.z = Math.atan2(P.y - w.y, P.x - w.x) + FACE0; continue }
    setAnim(w, 'walk'); w.u += dt * 1.05 * w.dir / L; if (w.u > 1 || w.u < 0) { w.dir *= -1; w.u = Math.max(0, Math.min(1, w.u)) }
    w.x = a[0] + (b[0] - a[0]) * w.u; w.y = a[1] + (b[1] - a[1]) * w.u; w.mesh.position.set(w.x, w.y, 0);
    w.mesh.rotation.z = Math.atan2((b[1] - a[1]) * w.dir, (b[0] - a[0]) * w.dir) + FACE0;
  }
  // ---- doors (the player opens them, staff on patrol open them as they pass); board doors
  tickDoors(dt);
  if (!tourOn) for (const bd of boards) if (bd.open && (lvl < 0 || Math.hypot(bd.px - P.x, bd.py - P.y) > 5)) toggleBoard(bd);
  for (const bd of boards) { const tg = bd.open ? 1 : 0; if (bd.t !== tg) { bd.t += Math.sign(tg - bd.t) * Math.min(Math.abs(tg - bd.t), dt * 2.2); bd.piv.forEach(([pv, sg]) => pv.rotation.z = sg * bd.t * 1.85) } }
  holos.forEach(h => { h.g.visible = xray; if (!xray) return; const L2 = loadAt(clock); h.ring.rotation.z += dt * (.9 + L2.f * 2.2); h.ring2.rotation.z -= dt * 1.6; h.sp.position.z = .9 + Math.sin(tt * 2) * .05 });
  // ---- game logic
  const _p = window.__rgProf, _t = performance.now(), _m = (k, t0) => { if (_p) { const n = performance.now(); _p[k] = (_p[k] || 0) + n - t0; return n } return t0 };
  let _q = _m('pre', _t0);
  gameTick(dt, now, tt, moving); _q = _m('game', _q);
  // ---- lights for three.js objects
  if (lvl < 0) { amb.intensity = 0.16; amb.color.setRGB(1, 1, 1); sunL.color.setRGB(1, 1, 1); sunL.intensity = 0.12; bsmLights.forEach(l => l.intensity = 0.9) }
  else { cellRGB(cam.position.x, cam.position.y, _e); amb.color.setRGB(_e[0] * 0.95 + .002, _e[1] * 0.95 + .002, _e[2] * 0.95 + .002); amb.intensity = 1; sunL.color.setRGB(_e[0] * .5, _e[1] * .5, _e[2] * .5); sunL.intensity = 1; bsmLights.forEach(l => l.intensity = 0) }
  tickPeople(dt, now); _q = _m('people', _q);
  placeCamera(dt);
  gpuPoll(); const _g = gpuBegin(); draw(); gpuEnd(_g); _q = _m('draw', _q);  hudTick(dt, now); _q = _m('hud', _q);
  drawFx(dt); _m('fx', _q);
  if (_p) { _p.n = (_p.n || 0) + 1; const ft = now - (_p.lastNow || now); _p.lastNow = now; (_p.ft = _p.ft || []).push(ft) }
}
function gameTick(dt, now, tt, moving) {
  const L = loadAt(clock);
  // sockets inspection
  if (game && lvl === 0) for (const s of sockets) { if (s.done) continue; if (Math.abs(s.x - P.x) < 1.5 && Math.abs(s.y - P.y) < 1.5 && Math.hypot(s.x - P.x, s.y - P.y) < 1.45) { s.done = true; checked++; ticks[s.i].visible = true; sfx('click');
    if (checked === 25) unlock('sk25'); if (checked === 50) unlock('sk50'); if (checked === sockets.length) unlock('skAll'); if (checked % 5 === 0) toast(`🔌 ${checked} שקעים נבדקו`); addXp(5, true) } }
  // rooms
  const r = roomAt(P.x, P.y);
  if (r !== gameTick.room) { gameTick.room = r; $('.rg-room').textContent = '📍 ' + (r ? r[4] : '—') + (lvl < 0 ? ' · מרתף' : '') }
  if (r && !tourOn) { if (!visited.has(r[4])) { visited.add(r[4]); if (visited.size >= 15) unlock('rooms') }
    if (r[4] === 'חדר שנאי') unlock('tr'); if (/קירור CR/.test(r[4])) unlock('cold');
    if (game && step && step.room && r[4] === step.room && !step.arrived) { step.arrived = true; toast(`📍 הגעת: ${ES(r[4])}`); if (step.then) setTimeout(step.then, 500); else nextStep() } }
  // hum near the transformer and the freezers
  if (humG && AC) { const dT = lvl < 0 ? Math.hypot(P.x - bsm.tx, P.y - bsm.ty) : 30; humG.gain.value = soundOn ? Math.min(.09, .5 / (1 + dT * dT * .25)) : 0;
    const cr = ROOM('חדרי קירור CR1, CR2'), dC = cr && lvl === 0 ? Math.hypot(P.x - (cr[0] + cr[2]) / 2, P.y - (cr[1] + cr[3]) / 2) : 99; coldG.gain.value = soundOn ? Math.min(.05, .25 / (1 + dC * dC * .2)) : 0 }
  // steps
  if (game && step) { if (step.done && step.done()) nextStep();
    if (step && step.fault && fault && fault.stage === 'find' && lvl === 0 && near([fault.s.x, fault.s.y], 2.1)) { fault.stage = 'board'; toast(`🔎 מצאת! מעגל ${ES(fault.s.lb)}. עכשיו ל${ES(BRD[fault.s.b].n)}`); sfx('click') } }
  if (game && !step && stepI >= STEPS.length && !fault && nextFree && now > nextFree && modal.style.display !== 'flex') { newFault(90); nextFree = 0 }
  if (game && !step && stepI >= STEPS.length && fault && fault.stage === 'find' && lvl === 0 && near([fault.s.x, fault.s.y], 2.1)) { fault.stage = 'board'; toast(`🔎 מעגל ${ES(fault.s.lb)}. ל${ES(BRD[fault.s.b].n)}!`) }
  // fault effects
  if (fault) {
    const s = fault.s, ox = s.sx + s.nx * .05, oy = s.sy + s.ny * .05;
    bFault.u.visible = Math.hypot(s.x - P.x, s.y - P.y) > 1.6 || lvl < 0;
    const pu = 1 + .15 * Math.sin(tt * 6); bFault.ic.scale.set(.7 * pu, .7 * pu, 1); bFault.ring.scale.set(pu, pu, 1); bFault.beam.material.opacity = .18 + .12 * Math.sin(tt * 5);
    for (let i = 0; i < SPN; i++) { spLife[i] -= dt; if (spLife[i] <= 0 && Math.random() < .25) { spLife[i] = .35 + Math.random() * .4; spPos[i * 3] = ox; spPos[i * 3 + 1] = oy; spPos[i * 3 + 2] = s.sz; spVel[i * 3] = (Math.random() - .5) * 2.4 + s.nx; spVel[i * 3 + 1] = (Math.random() - .5) * 2.4 + s.ny; spVel[i * 3 + 2] = Math.random() * 2.6 }
      if (spLife[i] > 0) { spVel[i * 3 + 2] -= 9.8 * dt; spPos[i * 3] += spVel[i * 3] * dt; spPos[i * 3 + 1] += spVel[i * 3 + 1] * dt; spPos[i * 3 + 2] = Math.max(.02, spPos[i * 3 + 2] + spVel[i * 3 + 2] * dt) } else spPos[i * 3 + 2] = -50 }
    spGeo.attributes.position.needsUpdate = true;
    smokes.forEach(m => { const p = (tt * .25 + m.userData.ph) % 1; m.position.set(ox + Math.sin(p * 9 + m.userData.ph * 20) * .15 + s.nx * p * .3, oy + s.ny * p * .3, s.sz + .05 + p * 1.6); const sc = .35 + p * .9; m.scale.set(sc, sc, 1); m.material.opacity = .3 * (1 - p) });
    flash.material.opacity = Math.random() < .3 ? .9 : .15;
    if (soundOn && lvl === 0 && Math.random() < dt * 3 && Math.hypot(P.x - s.sx, P.y - s.sy) < 8) noise(.05, .05, 2500);
    if (now - (fault.al || 0) > 4000 && fault.stage === 'find') { fault.al = now; sfx('alarm') }
  }
  // goal beacon
  goal = null; if (game && step) { if (step.fault && fault) goal = fault.stage === 'find' ? null : pos(fault.s.b); else if (step.tg) goal = step.tg() }
  else if (game && fault && fault.stage !== 'find') goal = pos(fault.s.b);
  if (goal) { bGoal.u.visible = Math.hypot(goal[0] - P.x, goal[1] - P.y) > 2.4 || third; bGoal.u.position.set(goal[0], goal[1], lvl < 0 && step && step.room ? BZ : 0); const pu = 1 + .12 * Math.sin(tt * 4); bGoal.ic.scale.set(.6 * pu, .6 * pu, 1); bGoal.ic.position.z = 2.6 + .15 * Math.sin(tt * 3) } else bGoal.u.visible = false;
  // flows
  if (xray) flows.forEach(f => { f.off = (f.off + dt * (RM ? 0 : 1) * (2.2 / f.len)) % 1; for (let i = 0; i < f.N; i++) { const q = f.cu.getPointAt((i / f.N + f.off) % 1); f.pos[i * 3] = q.x; f.pos[i * 3 + 1] = q.y; f.pos[i * 3 + 2] = q.z } f.geo.attributes.position.needsUpdate = true });
  // staff talk
  let sayHtml = '';
  if (lvl === 0 && !tourOn) for (const w of people) { if (!w.staff) continue; const d = Math.hypot(w.x - P.x, w.y - P.y); if (d < 2.6 && !(w.next > now)) talk(w, now);
    if (w.sayUntil > now) { if (!w.patrol) w.mesh.rotation.z = Math.atan2(P.y - w.y, P.x - w.x) + FACE0; const p = new T.Vector3(w.x, w.y, 2.05).project(cam);
      if (p.z < 1) sayHtml += `<span style="left:${(p.x + 1) / 2 * cv.clientWidth}px;top:${(1 - p.y) / 2 * cv.clientHeight}px">${ES(w.say)}</span>` } }
  if (sayHtml !== gameTick.say) { sayBox.innerHTML = sayHtml; gameTick.say = sayHtml }
}
function draw() {
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, cv.width, cv.height);
  gl.disable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
  gl.clearColor(0, 0, 0, 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.POLYGON_OFFSET_FILL);
  const VP = new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements;
  const Q = J.q;
  const Wt = draw.Wt || (draw.Wt = new Float32Array(NL)), Tt = draw.Tt || (draw.Tt = new Float32Array(NL * 3)), TV = draw.TV || (draw.TV = new Float32Array(NL * 3));
  J.layers.forEach((L, i) => { Wt[i] = W[L] || 0; for (let c = 0; c < 3; c++) { Tt[i * 3 + c] = J.tint[i][c] * J.m[i]; TV[i * 3 + c] = J.tint[i][c] * J.mv[i] } });
  const xr = xray ? 0.82 : 0;
  if (lvl === 0) {
    // sum the switch layers into one light texture, only when a light changed since the last sum
    let EM = 1e-6; for (let i = 0; i < NL; i++) EM += Wt[i] * Math.max(Tt[i * 3], Tt[i * 3 + 1], Tt[i * 3 + 2]);
    if (!tex.cmW || Wt.some((w, i) => Math.abs(w - tex.cmW[i]) > 1e-4)) {
      tex.cmW = Wt.slice(); tex.cmEM = EM;
      const p = prog.comp; gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, tex.cmFb); gl.viewport(0, 0, tex.cmS, tex.cmS);
      gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.lm); gl.uniform1i(p.LM, 0);
      gl.uniform1fv(p['Wt[0]'], Wt); gl.uniform3fv(p['T[0]'], Tt); gl.uniform1f(p.EM, EM); gl.uniform1i(p.ENC, tex.cmEnc);
      gl.bindVertexArray(vao.none); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindTexture(gl.TEXTURE_2D, tex.cm); gl.generateMipmap(gl.TEXTURE_2D);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    }
    for (const k of ['big', 'small']) {
      const p = prog[k]; gl.useProgram(p.p);
      gl.uniformMatrix4fv(p.VP, false, VP); gl.uniform4f(p.Q, Q[0], Q[1], Q[2], Q[3]);
      gl.uniform1f(p.AMB, 0.0015); gl.uniform1f(p.EXP, EXP); gl.uniform1f(p.XR, xr);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.dt); gl.uniform1i(p.DT, 2);
      gl.uniform3fv(p['MS[0]'], draw.MS || (draw.MS = new Float32Array(MAT.flat()))); gl.uniform1f(p.DTON, xray ? 0 : tex.dtOn);
      gl.uniform3f(p.CP, cam.position.x, cam.position.y, cam.position.z);
      { const fc = draw.fc || (draw.fc = [0, 0, 0]); cellRGB(cam.position.x, cam.position.y, fc); gl.uniform3f(p.FLC, fc[0], fc[1], fc[2]) }
      if (k === 'big') { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.cm); gl.uniform1i(p.CM, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.al); gl.uniform1i(p.AL, 1);
        gl.uniform1f(p.EM, tex.cmEM); gl.uniform1i(p.ENC, tex.cmEnc) }
      else { gl.uniform1fv(p['Wt[0]'], Wt); gl.uniform3fv(p['T[0]'], TV) }
      gl.bindVertexArray(vao[k]); gl.drawElements(gl.TRIANGLES, cnt[k], gl.UNSIGNED_INT, 0);
    }
    const p = prog.emit; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.VP, false, VP); gl.uniform4f(p.Q, Q[0], Q[1], Q[2], Q[3]); gl.uniform1fv(p['Wt[0]'], Wt); gl.uniform1f(p.EXP, EXP); gl.uniform1f(p.XR, xr);
    gl.uniform1f(p.AMB2, 0.05 + 0.2 * floorLight()); gl.uniform1i(p.EXI, LI('EX'));
    gl.bindVertexArray(vao.emit); gl.drawArrays(gl.TRIANGLES, 0, cnt.emit);
    gl.bindVertexArray(null);
  }
  // three.js on top, sharing the depth buffer
  tickSky();
  ren.resetState();
  ren.toneMappingExposure = EXP;
  ren.setViewport(0, 0, cv.width / ren.getPixelRatio(), cv.height / ren.getPixelRatio());
  ren.render(scene, cam);
  ren.resetState();
  if (lvl === 0) {     // glass last
    gl.viewport(0, 0, cv.width, cv.height); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE);
    const p = prog.glass; gl.useProgram(p.p);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.uniformMatrix4fv(p.VP, false, VP); gl.uniform4f(p.Q, Q[0], Q[1], Q[2], Q[3]); gl.uniform1f(p.EXP, EXP); gl.uniform1f(p.XR, xr);
    const dw = W.DAY || 0; gl.uniform4f(p.G, 0.003 + 0.25 * dw, 0.005 + 0.3 * dw, 0.011 + 0.38 * dw, 0.3 + 0.1 * dw);   // clear glass: the view outside shows through
    gl.bindVertexArray(vao.glass); gl.drawArrays(gl.TRIANGLES, 0, cnt.glass);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    ren.resetState();
  }
}

// =====================================================================================  HUD, labels, interaction
let lel = [], focus = null;
function interactables() {
  // what the crosshair points at (a breaker, a board door, a door), else the nearest board or door
  if (!tourOn && lvl === 0 && cv) { const r = cv.getBoundingClientRect(), o = pick(r.left + r.width / 2, r.top + r.height / 2, 3.2); if (o && (o.brk || o.board || o.door)) return o }
  let best = null, bd = 1e9;
  for (const b of boards) { if (lvl !== 0) break; const d = Math.hypot(b.px - P.x, b.py - P.y); if (d < 2.4 && d < bd) { bd = d; best = {board: b} } }
  for (const d of doors) { if (lvl !== 0) break; const q = Math.hypot(d.cx - P.x, d.cy - P.y); if (q < 1.8 && q < bd) { bd = q; best = {door: d} } }
  return best;
}
function act(o) {
  if (!o) return;
  if (o.brk) flip(o.brk.key, o.brk.id);
  else if (o.board) toggleBoard(o.board);
  else if (o.door) toggleDoor(o.door);
}
function hudTick(dt, now) {
  focus = interactables();
  const pr = $('.rg-prompt');
  if (focus && !tourOn && modal.style.display !== 'flex') { const K = PH ? '🚪' : '<kbd>E</kbd>', t = focus.brk ? `${K} ${(focus.brk.id === 'MAIN' ? BRK[focus.brk.key].main : BRK[focus.brk.key].on[focus.brk.id]) ? 'הורדת' : 'הרמת'} ${ES(brkName(focus.brk.id))}` : focus.board ? `${K} ${focus.board.open ? 'סגירת' : 'פתיחת'} ${ES(focus.board.n)}` : `${K} ${focus.door.open ? 'סגירת' : 'פתיחת'} ${focus.door.k === 'D' ? 'דלת הזכוכית' : 'הדלת'}`; if (pr.innerHTML !== t) pr.innerHTML = t; pr.style.opacity = 1 } else pr.style.opacity = 0;
  // labels
  if (showLab) { const w = cv.clientWidth, h = cv.clientHeight, v = new T.Vector3();
    labels.forEach((l, i) => { const e = lel[i]; const lv = l.lv || 0;
      const on = lv === lvl && !(infoBd && l.k === 'p') && (l.k === 'p' || (l.k === 's' && cam.position.distanceTo(l.p) < 6));
      if (!on || tourOn && l.k === 's') { if (e.style.display !== 'none') e.style.display = 'none'; return }
      v.copy(l.p).project(cam); if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1 || cam.position.distanceTo(l.p) > (l.k === 'p' ? 26 : 6)) { e.style.display = 'none'; return }
      e.style.display = ''; e.style.left = ((v.x + 1) / 2 * w) + 'px'; e.style.top = ((1 - v.y) / 2 * h) + 'px' }) }
  mini();
  // the game panel, 5 times a second
  uiT -= dt; if (!game || uiT > 0) return; uiT = .2;
  const L = loadAt(clock);
  $('.gClk').textContent = '🕐 ' + hhmm(clock); $('.gLoad').textContent = `⚡ ${Math.round(L.P)} kW · ${Math.round(L.pct)}%`; $('.gLoad').className = 'gLoad' + (L.pct > 60 ? ' hot' : '');
  $('.gXp').innerHTML = `${ES(rank(xp))} · <bdi>${xp} XP</bdi>`; $('.gSk').textContent = `🔌 ${checked}/${sockets.length}`;
  const st = step || (stepI >= STEPS.length ? {t: fault ? 'תקלה!' : 'משחק חופשי', d: fault ? (fault.stage === 'find' ? `קצר ב${fault.r[4]}. מצא את השקע.` : fault.stage === 'reset' ? `הרם את המפסק ${fault.s.lb} ב${BRD[fault.s.b].n}.` : `מעגל ${fault.s.lb}: לך ל${BRD[fault.s.b].n} ופתח אותו.`) : 'שמור על המטבח. תקלה חדשה יכולה לקפוץ בכל רגע. בינתיים אפשר לבדוק עוד שקעים.'} : {t: '…', d: ''});
  $('.gStep').textContent = stepI < STEPS.length ? `משימה ${Math.max(1, stepI + 1)}/${STEPS.length}` : `משחק חופשי · ${fixes} תקלות תוקנו`;
  $('.gT', hud).textContent = st.t; $('.gD').textContent = typeof st.d === 'function' ? st.d() : st.d;
  const prg = step && step.prog ? step.prog() : stepI / STEPS.length; $('.gProg').style.width = Math.round(Math.min(1, Math.max(0, prg)) * 100) + '%';
  const tgt = goal || (fault && fault.stage === 'find' ? [fault.s.x, fault.s.y] : null), arr = $('.gArr'), dl = $('.gDist');
  if (tgt && (lvl === 0 || (step && step.room))) { const dx = tgt[0] - P.x, dy = tgt[1] - P.y, fw = dx * Math.sin(P.yaw) + dy * Math.cos(P.yaw), rt = dx * Math.cos(P.yaw) - dy * Math.sin(P.yaw);
    arr.style.transform = `rotate(${Math.atan2(rt, fw)}rad)`; arr.style.visibility = 'visible'; dl.textContent = `${Math.round(Math.hypot(dx, dy))} מ׳` }
  else { arr.style.visibility = 'hidden'; dl.textContent = '' }
}
const stick = {on: false, x: 0, y: 0, id: null, ox: 0, oy: 0};
const pointer = {down: false, id: null, lx: 0, ly: 0, moved: 0};
function pick(cx, cy, far = 4) {
  const r = cv.getBoundingClientRect(), m = new T.Vector2((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1);
  const ray = new T.Raycaster(); ray.setFromCamera(m, cam); ray.far = far;
  const h = ray.intersectObjects(sHit.filter(o => o.visible !== false), false)[0];
  if (!h) return null;
  if (lvl === 0) {   // no picking through walls
    const c = cam.position, dx = h.point.x - c.x, dy = h.point.y - c.y, L = Math.hypot(dx, dy);
    for (let q = .15; q < L - .3; q += .1) if (blockedG(c.x + dx * q / L, c.y + dy * q / L)) return null;
  }
  const u = h.object.userData;
  if (u.panel) {
    const B = BRK[u.panel], bd = BRD[u.panel]; if (!bd || !bd.open || !h.uv) return {board: bd};
    const X = h.uv.x * 512, Y = (1 - h.uv.y) * B.panel.cvs.height, q = B.panel.hits.find(q => X >= q.x - 3 && X <= q.x + q.w + 3 && Y >= q.y - 3 && Y <= q.y + q.h + 3);
    return q ? {brk: {key: u.panel, id: q.id}} : {board: bd};
  }
  if (u.board) return {board: u.board}; if (u.door) return {door: u.door};
  if (u.sock) return {sock: u.sock}; return null;
}
function bind() {
  const onKey = e => {
    if (!opened) return;
    const down = e.type === 'keydown';
    if (INL && down && !root.contains(document.activeElement)) return;
    if (modal.style.display === 'flex') { if (down && e.code === 'Escape') { const b = modal.querySelector('.gGo'); if (b && !b.closest('[hidden]')) b.click(); e.preventDefault() } return }
    if (down && e.code === 'Escape') { if (tourOn) endTour(); else if (INL) { keys = {}; cv.blur() } else close(); e.preventDefault(); return }
    if (down && (e.code === 'KeyE' || e.code === 'Enter')) { act(focus); e.preventDefault(); return }
    if (down && e.code === 'Space') { if (P.jz <= 0) { P.vz = 4.3; sfx('click') } e.preventDefault(); return }
    if (down && e.code === 'KeyX' && !e.repeat) { setXray(!xray); return }
    if (down && e.code === 'KeyV' && !e.repeat) { toggleThird(); return }
    if (/^(Key[WASD]|Arrow|Shift)/.test(e.code)) { keys[e.code] = down; e.preventDefault() }
  };
  addEventListener('keydown', onKey); addEventListener('keyup', onKey);
  const blur = () => { keys = {} }; addEventListener('blur', blur);
  bind.off = () => { removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); removeEventListener('blur', blur) };
  cv.addEventListener('pointerdown', e => {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (e.pointerType === 'touch') root.classList.add('touch');
    if (e.pointerType === 'touch' && x < r.width * 0.45 && y > r.height * 0.4 && !stick.on) {
      stick.on = true; stick.id = e.pointerId; stick.ox = x; stick.oy = y; stick.x = stick.y = 0;
      const k = $('.rg-stick'); k.style.display = 'block'; k.style.transform = `translate(${x - 60}px,${y - 60}px)`; $('.rg-knob').style.transform = 'translate(0,0)';
      cv.setPointerCapture(e.pointerId); return;
    }
    if (pointer.id !== null) return;
    pointer.id = e.pointerId; pointer.down = true; pointer.lx = x; pointer.ly = y; pointer.moved = 0; cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (stick.on && e.pointerId === stick.id) { let dx = (x - stick.ox) / 50, dy = (y - stick.oy) / 50; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m } stick.x = dx; stick.y = dy; $('.rg-knob').style.transform = `translate(${dx * 40}px,${dy * 40}px)`; return }
    if (pointer.down && e.pointerId === pointer.id && !tourOn) {
      const k = e.pointerType === 'touch' ? 0.0055 : 0.004;
      P.yaw += (x - pointer.lx) * k; P.pitch = Math.max(-1.2, Math.min(1.2, P.pitch - (y - pointer.ly) * k));
      pointer.moved += Math.abs(x - pointer.lx) + Math.abs(y - pointer.ly); pointer.lx = x; pointer.ly = y;
    }
  });
  const up = e => {
    if (stick.on && e.pointerId === stick.id) { stick.on = false; stick.id = null; stick.x = stick.y = 0; $('.rg-stick').style.display = 'none'; return }
    if (e.pointerId !== pointer.id) return;
    if (e.type === 'pointerup' && pointer.moved < 8 && !tourOn) { const o = pick(e.clientX, e.clientY); if (o && (o.brk || o.board || o.door)) act(o); else if (o && o.sock) toast(`שקע ${ES(o.sock.lb)} · לוח ${o.sock.b} · ${o.sock.t === 'W' ? 'מוגן מים' : 'רגיל'} · ${circLive('s:' + o.sock.lb) ? '🟢 יש מתח' : '🔴 אין מתח'}`) }
    pointer.down = false; pointer.id = null;
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  [hud, modal, cap, $('.rg-bar'), $('.rg-pad'), $('.rg-info')].forEach(x => { x.addEventListener('pointerdown', e => e.stopPropagation()) });
  $('.rg-bar').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k;
    if (k === 'x') close(); else if (k === 'play') { if (game) stopGame(); else startGame() } else if (k === 'xray') setXray(!xray); else if (k === 'tour') { if (tourOn) endTour(); else startTour() }
    else if (k === 'light') { lightsOn = !lightsOn; btnSet('light', lightsOn); toast(lightsOn ? '💡 התאורה דולקת' : 'התאורה כבויה: רק תאורת החירום') }
    else if (k === 'third') toggleThird(); else if (k === 'snd') { soundOn = !soundOn; btnSet('snd', soundOn); if (soundOn) { ac(); humInit() } else if (humG) { humG.gain.value = 0; coldG.gain.value = 0 } }
    else if (k === 'lab') { showLab = !showLab; btnSet('lab', showLab); $('.rg-lab').style.display = showLab ? '' : 'none' }
    else if (k === 'tr') { if (tourOn) endTour(); if (lvl === 0) goLevel(-1) }
    else if (k === 'ach') showAch();
    else if (k === 'fs') { try { if (document.fullscreenElement) document.exitFullscreen(); else root.requestFullscreen().catch(() => toast('מסך מלא לא זמין כאן', 'bad')) } catch (e2) { toast('מסך מלא לא זמין כאן', 'bad') } }
    else if (k === 'more') $('.rg-bar').classList.toggle('fold');
    cv.focus() });
  const pad = $('.rg-pad');
  pad.querySelector('[data-p=door]').addEventListener('click', e => { e.stopPropagation(); act(focus) });
  pad.querySelector('[data-p=run]').addEventListener('click', e => { e.stopPropagation(); run = !run; e.currentTarget.setAttribute('aria-pressed', run) });
  pad.querySelector('[data-p=jump]').addEventListener('click', e => { e.stopPropagation(); if (P.jz <= 0) P.vz = 4.3 });
  $('.gMin', hud).onclick = e => { e.stopPropagation(); hud.classList.toggle('min'); $('.gMin', hud).textContent = hud.classList.contains('min') ? '+' : '–' };
  $('.gAchB', hud).onclick = e => { e.stopPropagation(); showAch() };
}
function toggleThird() { third = !third; btnSet('third', third); if (third && !player) toast('הדמות עוד נטענת…') }
function btnSet(k, v) { const b = root && root.querySelector(`.rg-bar [data-k=${k}]`); if (b) b.setAttribute('aria-pressed', v ? 'true' : 'false') }
// resolution follows the frame rate: drops when frames are slow, comes back when there is room
// With a GPU timer it follows the GPU's own time per frame (a browser that caps the frame rate, like a hidden tab,
// does not fool it); without one it follows the frame time, and only for really slow frames.
const DYN = {rs: 1, acc: 0, n: 0, t: 0, gacc: 0, gn: 0, ext: null, q: null, gpu: 0};
function gpuBegin() { if (!DYN.ext || DYN.q) return false; DYN.q = gl.createQuery(); gl.beginQuery(DYN.ext.TIME_ELAPSED_EXT, DYN.q); return true }
function gpuEnd(began) { if (began) gl.endQuery(DYN.ext.TIME_ELAPSED_EXT) }
function gpuPoll() {
  const q = DYN.q; if (!q) return;
  if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return;
  const bad = gl.getParameter(DYN.ext.GPU_DISJOINT_EXT), ns = gl.getQueryParameter(q, gl.QUERY_RESULT);
  gl.deleteQuery(q); DYN.q = null; if (!bad) { DYN.gpu = ns / 1e6; DYN.gacc += DYN.gpu; DYN.gn++; const p = window.__rgProf; if (p) { p.gpu = (p.gpu || 0) + DYN.gpu; p.gn = (p.gn || 0) + 1 } }
}
function dynRes(ms, now) {
  if (document.hidden || ms > 250) return;
  DYN.acc += ms; DYN.n++;
  if (now - DYN.t < 1500 || DYN.n < 40) return;
  const avg = DYN.acc / DYN.n, g = DYN.gn >= 10 ? DYN.gacc / DYN.gn : null; DYN.acc = DYN.n = DYN.gacc = DYN.gn = 0; DYN.t = now;
  let rs = DYN.rs;
  // a computer with GPU time to spare renders above screen resolution (up to 2x, supersampled): sharper edges and textures
  const top = PH ? 1 : Math.max(1, 2 / Math.min(devicePixelRatio || 1, 1.5));
  if (g != null) { if (g > 13) rs = Math.max(0.5, rs * Math.max(0.7, Math.sqrt(10 / g))); else if (g < 7 && rs < top) rs = Math.min(top, rs * (rs < 1 ? 1.1 : 1.06)) }
  else { if (avg > 36) rs = Math.max(0.5, rs * 0.85); else if (avg < 20 && rs < 1) rs = Math.min(1, rs * 1.08) }
  if (Math.abs(rs - DYN.rs) > 0.01) { DYN.rs = rs; size() }
}
function size() {
  const dpr = Math.min(devicePixelRatio || 1, PH ? 1.25 : 1.5) * DYN.rs;
  cv.width = Math.max(2, Math.round(cv.clientWidth * dpr)); cv.height = Math.max(2, Math.round(cv.clientHeight * dpr));
  if (ren) { ren.setPixelRatio(dpr); ren.setSize(cv.clientWidth, cv.clientHeight, false) }
  miniBase = null;
}

// =====================================================================================  open / close
async function open(mode, host) {
  if (opened) return; opened = true; if (typeof mode !== 'string') mode = ''; INL = host && host.nodeType === 1 ? host : null;
  root = el('div', 'rg'); root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'משמרת חשמלאי בבניין המציאותי');
  if (PH) root.classList.add('touch'); if (INL) root.classList.add('inl');
  root.innerHTML = `<canvas class="rg-c" tabindex="0" aria-label="תצוגת המשחק"></canvas><div class="rg-lab"></div><div id="rgSay"></div><div class="rg-cross" aria-hidden="true"></div>
   <div class="rg-prompt" aria-live="polite"></div><div class="rg-room"></div><canvas class="rg-map" width="200" height="225" aria-hidden="true"></canvas><div class="rg-info"></div>
   <div class="rg-bar">
    <button type="button" data-k="x" class="rg-x" aria-label="סגור">✕ יציאה</button>
    <button type="button" data-k="more" class="rg-more" aria-label="עוד כפתורים">☰</button>
    <button type="button" data-k="play" class="rg-play" aria-pressed="false">🎮 משמרת חשמלאי</button>
    <button type="button" data-k="xray" aria-pressed="false">🩻 ראיית חשמל</button>
    <button type="button" data-k="tour" aria-pressed="false">🎬 סיור מודרך</button>
    <button type="button" data-k="tr">⚡ לחדר השנאי</button>
    <button type="button" data-k="light" aria-pressed="true">💡 תאורה</button>
    <button type="button" data-k="third" aria-pressed="false">🎥 מבט מאחורי הדמות</button>
    <button type="button" data-k="snd" aria-pressed="false">🔊 קול</button>
    <button type="button" data-k="lab" aria-pressed="true">🏷️ תוויות</button>
    <button type="button" data-k="ach">🏆 הישגים</button>
    <button type="button" data-k="fs">⛶ מסך מלא</button>
   </div>
   <div class="rg-pad"><button type="button" data-p="jump" aria-label="קפיצה">⤒</button><button type="button" data-p="run" aria-label="ריצה" aria-pressed="false">🏃</button><button type="button" data-p="door" aria-label="פתח לוח או דלת">🚪</button></div>
   <div class="rg-stick" aria-hidden="true"><div class="rg-knob"></div></div><div class="rg-fade"></div>
   <div class="gHud" style="display:none"><div class="gBtns"><button class="gAchB" aria-label="הישגים">🏆</button><button class="gMin" aria-label="מזער">–</button></div><div class="gTop"><span class="gClk" dir="ltr">06:30</span><span class="gLoad" dir="ltr">⚡ —</span><span class="gSk" dir="ltr">🔌 0/100</span><span class="gXp">0 XP</span></div><div class="gBody"><div class="gStep"></div><b class="gT"></b><p class="gD"></p><div class="gNav"><i class="gArr" aria-hidden="true">▲</i><span class="gDist"></span></div><div class="gBar"><i class="gProg"></i></div></div></div>
   <div class="gToast"></div><div class="gModal"></div><div class="gCap"></div><canvas class="gFx"></canvas>
   <div class="rg-load"><div><h3>🎮 משמרת חשמלאי · הבניין המציאותי</h3>
    <p>אותו משחק כמו בהדמיה, בתוך חדר האוכל כמו שהוא באמת: האור חושב מראש בתוכנת הדמיה, ויש עובדים במטבח וסועדים באולמות.</p>
    ${PH ? '<p><b>הליכה:</b> אגודל שמאל · <b>הסתכלות:</b> גרירה בכל מקום אחר · <b>🚪</b> פותח לוח או דלת.</p>' : '<p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> הליכה · <kbd>Shift</kbd> ריצה · גרירה להסתכלות · <kbd>E</kbd> לוח או דלת · <kbd>X</kbd> ראיית חשמל · <kbd>V</kbd> מבט מאחורי הדמות</p>'}
    <div class="rg-bar2"><i></i></div><p class="rg-lt">טוען… 0%</p>
    <div class="rg-go"><button type="button" class="go" disabled>התחל משמרת ←</button><button type="button" class="sec walk" disabled>רק להסתובב</button></div></div></div>`;
  if (INL) { INL.appendChild(root); VIS = true; if ('IntersectionObserver' in window) { open.io = new IntersectionObserver(es => { VIS = es[0].isIntersecting }); open.io.observe(root) } } else { document.body.appendChild(root); document.documentElement.classList.add('rg-open') }
  cv = $('.rg-c'); hud = $('.gHud'); toastBox = $('.gToast'); modal = $('.gModal'); cap = $('.gCap'); fxCv = $('.gFx'); fx2 = fxCv.getContext('2d'); sayBox = $('#rgSay');
  ach = new Set(store.get('ronGameAch', []));
  const LT = $('.rg-lt'), LB = $('.rg-bar2 i'), prog2 = p => { LT.textContent = 'טוען… ' + Math.round(p * 100) + '%'; LB.style.width = Math.round(p * 100) + '%' };
  try {
    gl = cv.getContext('webgl2', {antialias: !PH, alpha: false, powerPreference: 'high-performance', stencil: false});
    if (!gl) throw new Error('webgl2');
    DYN.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); DYN.q = null; DYN.rs = 1;
    if (!window.THREE) await script(THREE_URL);
    T = window.THREE;
    const [j, d, g, bin, mats] = await Promise.all([
      fetch(WDIR + 'walk.json' + BV).then(r => r.json()), fetch(WDIR + '../data.json').then(r => r.json()), fetch(DIR + 'game.json?v=10').then(r => r.json()),
      fetch(WDIR + 'geo.json' + BV).then(r => { if (!r.ok) throw new Error(r.status); return r.json() }).then(x => gunzip(b64(x.gz))),
      fetch(DIR + 'mats.json' + BV).then(r => r.ok ? r.json() : null).then(x => x ? gunzip(b64(x.gz)) : null).catch(() => null)]);
    J = j; D = d; G = g; geo.mats = mats ? new Uint8Array(mats) : null;
    grid = b64(J.grid.bits); freeDoorCells();
    Object.assign(BC, G.bc);
    build(); geo(bin);
    await textures(p => prog2(p * 0.8));
    if (!opened) return;
    setupThree(); buildFx(); buildSockets(); buildBoards(); buildDoors(); buildTrays(); buildStairs(); buildBasement(); buildSky();
    for (const b of boards) BRD[b.key] = b;
    recalcPower(); drawPanels();
    scene.traverse(o => { const m = o.material; if (m && (m.isMeshBasicMaterial || m.isSpriteMaterial || m.isPointsMaterial)) m.toneMapped = false });
    $('.rg-lab').innerHTML = labels.map(l => `<span class="${l.k === 'p' ? 'p' : ''}">${ES(l.t)}</span>`).join(''); lel = [...$('.rg-lab').children];
    // start in front of board C, in the corridor next to the kitchen
    const c = BRD.C; P.x = c.px + c.nx * 1.2; P.y = c.py + c.ny * 1.2; P.yaw = Math.atan2(-c.nx, -c.ny); P.pitch = -0.1;
    if (!free(P.x, P.y)) { for (let r = .2; r < 4 && !free(P.x, P.y); r += .2) for (let k = 0; k < 16; k++) { const x = c.px + Math.cos(k / 16 * 6.283) * r, y = c.py + Math.sin(k / 16 * 6.283) * r; if (free(x, y)) { P.x = x; P.y = y; break } } }
    for (const k of J.layers) W[k] = want(k);
    EXP = 2;
    prog2(0.85);
    bind(); size(); addEventListener('resize', size);
    // the people: staff first, then the diners (they keep streaming in while you play)
    await loadAvatar('Chef_Female_01'); prog2(0.92);
    G.staff.forEach(([x, y, f, to, task], i) => {
      const face = Math.atan2(-Math.cos(f), Math.sin(f));
      const p = person('Chef_Female_01', to ? 'walk' : 'work', x, y, face); if (!p) return;
      p.staff = true; p.next = 0;
      if (to) { p.patrol = [[x, y], to]; p.u = Math.random(); p.dir = 1 }
    });
    prog2(1);
    LT.textContent = 'מוכן.';
    const go = $('.rg-load .go'), wk = $('.rg-load .walk'); go.disabled = wk.disabled = false; go.focus();
    go.onclick = () => { $('.rg-load').remove(); cv.focus(); startGame() };
    wk.onclick = () => { $('.rg-load').remove(); cv.focus(); toast('הליכה חופשית. 🎮 מתחיל את המשמרת.') };
    if (INL && mode === 'walk' && free(12, -2)) { P.x = 12; P.y = -2; P.yaw = Math.PI * 0.75; P.pitch = -0.12 }   // the dining hall, as on the page's poster
    last = 0; raf = requestAnimationFrame(frame);
    // opened from a button of the page's 3D model: go straight into that mode
    if (mode === 'game') go.click();
    else if (mode) { wk.click(); const k = {xray: 'xray', tour: 'tour', tr: 'tr'}[mode]; if (k) setTimeout(() => { const b = $(`.rg-bar [data-k=${k}]`); if (b) b.click() }, 300) }
    loadPeople();
  } catch (e) {
    console.error(e);
    LT.textContent = e.message === 'ds' ? 'הדפדפן הזה ישן מדי למשחק. נסה Chrome, Edge, Firefox או Safari עדכני.' : e.message === 'webgl2' ? 'הדפדפן לא תומך ב־WebGL2, שנדרש למשחק.' : 'הטעינה נכשלה. בדוק את החיבור ונסה שוב.';
  }
}
const DINERS = ['Female_Adult_02', 'Male_Adult_01', 'Female_Adult_05', 'Male_Adult_10', 'Business_Female_01', 'Male_Adult_08', 'Female_Adult_08', 'Business_Male_02', 'Female_Adult_11', 'Male_Adult_14', 'Female_Adult_14', 'Business_Male_05', 'Male_Adult_04'];
async function loadPeople() {
  try {
    const pl = await loadAvatar('Male_Adult_06');
    if (!opened) return;
    player = person('Male_Adult_06', 'idle', P.x, P.y, 0); player.mesh.visible = false; player.show = undefined;
    const ds = G.diners.filter((_, i) => !PH || i % 3 === 0).slice(0, PH ? 40 : 120);
    for (let k = 0; k < DINERS.length; k++) {
      const name = DINERS[k];
      await loadAvatar(name); if (!opened) return;
      ds.forEach(([x, y, rot, fy], i) => { if (i % DINERS.length !== k) return; const p = person(name, 'sit', x, y, Math.atan2(fy, 0) + (Math.random() - .5) * .15); if (p) p.t = Math.random() * 100 });
      if (name === 'Male_Adult_04') {   // a kitchen porter walking the corridor
        const w = G.staff.find(s => s[3]); if (w) { const p = person(name, 'walk', w[3][0], w[3][1], 0); if (p) { p.staff = true; p.patrol = [w[3], [w[0], w[1]]]; p.u = .5; p.dir = -1; p.next = 0 } }
      }
    }
  } catch (e) { console.warn('people', e) }
}
let INL = null, VIS = true;
function close() {
  opened = false; cancelAnimationFrame(raf); removeEventListener('resize', size); if (bind.off) bind.off();
  try { if (window.speechSynthesis) speechSynthesis.cancel() } catch (e) {}
  if (AC) { try { AC.close() } catch (e) {} AC = null; humG = coldG = null; nbuf = null }
  try { if (ren) ren.dispose() } catch (e) {}
  const x = gl && gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
  if (open.io) { open.io.disconnect(); open.io = null } const host = INL; INL = null;
  if (root) root.remove(); document.documentElement.classList.remove('rg-open'); if (host && close.onInline) close.onInline(host);
  gl = null; ren = null; scene = null; keys = {}; miniBase = null; vao = {}; prog = {}; tex = {};
  for (const k in AV) delete AV[k];
  people.length = 0; sockets = []; sHit = []; boards = []; doors = []; labels = []; trays = []; flows = []; feeds = []; halos = []; ticks = []; holos = []; extra = []; smokes = []; bsmLights = [];
  infoBd = null; for (const k in BRK) delete BRK[k]; PW = {}; anyDown = false;
  player = null; game = false; step = null; stepI = -1; fault = null; tourOn = false; lvl = 0; xray = false; roomOff.clear(); checked = 0; visited = new Set(); openedB = new Set();
  const b = document.querySelector('.lr-game'); if (b) b.focus();
}
if (!document.getElementById('rg-css')) { const s = el('style'); s.id = 'rg-css'; s.textContent = "/* Realistic loads game: full-screen overlay. The game panels copy the look of the 3D model's game (chapter 3). */\nhtml.rg-open,html.rg-open body{overflow:hidden}\n.rg{--paper:#0b1422;--ink:#eef4fb;--bg:#04070d;--line:rgba(60,200,255,.35);--mut:#9fb0c0;--soft:rgba(120,180,255,.07);\n position:fixed;inset:0;z-index:2147483000;background:#000;color:var(--ink);font:14px/1.45 Heebo,system-ui,sans-serif;direction:rtl;user-select:none;-webkit-user-select:none;touch-action:none}\n.rg.inl{position:absolute;inset:0;z-index:5;touch-action:none}\nhtml.rg-open .rg.inl{z-index:5}\n.rg>canvas.rg-c{position:absolute;inset:0;width:100%;height:100%;display:block;outline:none}\n.rg button{font:inherit}\n.rg-bar{position:absolute;top:10px;right:10px;display:flex;flex-direction:column;align-items:stretch;gap:6px;z-index:6;max-height:calc(100% - 20px);overflow:auto}\n.rg-bar button{display:flex;align-items:center;gap:6px;min-height:36px;padding:5px 11px;border-radius:10px;border:1px solid var(--line);background:rgba(8,14,24,.78);color:#fff;cursor:pointer;backdrop-filter:blur(6px);white-space:nowrap;font-size:13px;font-weight:700}\n.rg-bar button[aria-pressed=true]{background:#2f8cff;border-color:#2f8cff}\n.rg-bar button.rg-play{background:linear-gradient(135deg,#ffb300,#ff7a00);border-color:transparent;color:#1d1200}\n.rg-bar button.rg-play[aria-pressed=true]{background:#22a86a;color:#fff}\n.rg-bar .rg-x{background:#d6392b;border-color:#d6392b;justify-content:center}\n.rg-bar.fold button:not(.rg-x):not(.rg-more){display:none}\n.rg-more{display:none!important}\n.rg-room{position:absolute;bottom:12px;left:50%;transform:translateX(-50%);background:rgba(8,14,24,.75);border:1px solid var(--line);border-radius:999px;padding:4px 14px;font-weight:700;font-size:13px;z-index:3;pointer-events:none;white-space:nowrap;max-width:70%;overflow:hidden;text-overflow:ellipsis}\n.rg-cross{position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:rgba(255,255,255,.8);box-shadow:0 0 0 2px rgba(0,0,0,.35);pointer-events:none;z-index:2}\n.rg-prompt{position:absolute;left:50%;top:calc(50% + 34px);transform:translateX(-50%);background:rgba(8,14,24,.85);border:1px solid var(--line);border-radius:10px;padding:5px 12px;font-weight:700;font-size:13px;z-index:3;pointer-events:none;opacity:0;transition:opacity .15s;white-space:nowrap}\n.rg-prompt kbd{display:inline-block;border:1px solid rgba(255,255,255,.5);border-radius:5px;padding:0 5px;margin:0 2px;font:700 12px ui-monospace,monospace}\n.rg-map{position:absolute;left:12px;bottom:12px;width:min(170px,30vw);height:auto;border:1px solid var(--line);border-radius:10px;z-index:3;pointer-events:none}\n.rg-fade{position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .45s;z-index:7}\n.rg-stick{position:absolute;width:120px;height:120px;border-radius:50%;border:2px solid rgba(255,255,255,.35);background:rgba(255,255,255,.06);left:0;top:0;display:none;pointer-events:none;z-index:4}\n.rg-knob{position:absolute;left:35px;top:35px;width:50px;height:50px;border-radius:50%;background:rgba(255,255,255,.35)}\n.rg-pad{position:absolute;right:12px;bottom:12px;display:none;gap:8px;z-index:4;direction:ltr}\n.rg-pad button{width:58px;height:58px;border-radius:50%;border:1px solid var(--line);background:rgba(8,14,24,.7);color:#fff;font-size:24px;touch-action:none;backdrop-filter:blur(6px)}\n.rg-pad button[aria-pressed=true]{background:#2f8cff;border-color:#2f8cff}\n.rg.touch .rg-pad{display:flex}\n.rg-load{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 40%,#13233a,#04070d);z-index:9;padding:16px}\n.rg-load>div{width:min(520px,100%);background:#0b1422;border:1px solid var(--line);border-radius:16px;padding:18px 20px;box-shadow:0 30px 70px rgba(0,0,0,.6)}\n.rg-load h3{margin:0 0 8px;font-size:21px}\n.rg-load p{margin:6px 0;color:#d6dee5}\n.rg-load kbd{display:inline-block;border:1px solid rgba(255,255,255,.45);border-radius:5px;padding:0 6px;margin:0 2px;font:700 12px ui-monospace,monospace}\n.rg-load .rg-bar2{height:6px;border-radius:3px;background:rgba(255,255,255,.12);margin:12px 0 6px;overflow:hidden}\n.rg-load .rg-bar2 i{display:block;height:100%;width:0;background:linear-gradient(90deg,#2f8cff,#7be0ff);transition:width .2s}\n.rg-load .rg-go{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}\n.rg-load button{min-height:44px;padding:8px 18px;border-radius:10px;border:0;background:#2f8cff;color:#fff;font:700 15px Heebo,sans-serif;cursor:pointer}\n.rg-load button.sec{background:#e9f3ff;color:#04070d}\n.rg-load button:disabled{opacity:.4;cursor:default}\n.rg-lab{position:absolute;inset:0;pointer-events:none;z-index:2;overflow:hidden}\n.rg-lab span{position:absolute;transform:translate(-50%,-100%);background:rgba(8,14,24,.82);border:1px solid var(--line);border-radius:6px;padding:1px 6px;font-size:12px;font-weight:700;white-space:nowrap;color:#fff;direction:ltr}\n.rg-lab span.p{background:linear-gradient(135deg,#7be0ff,#2f8cff);color:#021019;border-color:transparent;font-size:13px;direction:rtl}\n.rg-info{position:absolute;top:12px;left:50%;transform:translateX(-50%);max-width:min(420px,80%);max-height:60%;overflow:auto;background:rgba(8,14,24,.92);border:1px solid var(--line);border-radius:12px;padding:10px 14px;font-size:13px;line-height:1.6;z-index:5;display:none}\n.rg-info b{font-size:16px}.rg-info>button.x{float:left}.rg-info p{margin:6px 0}.rg-info span{font-weight:700}\n/* the game panels, as in the 3D model's game */\n.rg #rgSay{position:absolute;inset:0;pointer-events:none;z-index:2}\n.rg #rgSay span{position:absolute;transform:translate(-50%,-100%);background:#fff;color:#141a21;border:2px solid #141a21;border-radius:14px;padding:6px 12px;font:700 15px Heebo,sans-serif;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,.25)}\n.rg #rgSay span::after{content:'';position:absolute;left:50%;bottom:-9px;border:8px solid transparent;border-top-color:#141a21;transform:translateX(-50%)}\n.rg .gHud{position:absolute;top:12px;left:12px;width:min(310px,64%);background:rgba(12,17,23,.88);color:#eef2f5;border-radius:14px;padding:9px 11px 10px;font:13px/1.45 Heebo,system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.35);z-index:5;direction:rtl;backdrop-filter:blur(4px)}\n.rg .gHud .gTop{display:flex;flex-wrap:wrap;gap:5px;align-items:center;padding-left:70px;min-height:28px}\n.rg .gHud .gBtns{position:absolute;top:8px;left:8px;display:flex;gap:4px}\n.rg .gHud .gTop span{background:rgba(255,255,255,.1);border-radius:999px;padding:2px 8px;font-weight:700;white-space:nowrap;unicode-bidi:isolate;font-size:12px}\n.rg .gHud .gTop span.hot{background:#c98a00;color:#141a21}\n.rg .gHud .gBtns button{border:0;background:rgba(255,255,255,.12);color:#fff;border-radius:8px;min-width:30px;height:28px;cursor:pointer;font:inherit}\n.rg .gHud.min .gBody{display:none}\n.rg .gHud .gStep{margin-top:8px;font-size:12px;color:#9fb0c0;font-weight:700}\n.rg .gHud b.gT{display:block;font-size:16px;line-height:1.25;margin:2px 0 3px;color:#fff}\n.rg .gHud p{margin:0;max-width:none;color:#d6dee5}\n.rg .gHud .gNav{display:flex;align-items:center;gap:8px;margin-top:7px;min-height:30px}\n.rg .gHud .gArr{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:50%;background:#2f8cff;color:#fff;font-style:normal;font-size:15px;transition:transform .15s linear}\n.rg .gHud .gDist{font-weight:700;color:#9fd0ff}\n.rg .gHud .gBar{height:6px;border-radius:3px;background:rgba(255,255,255,.12);margin-top:7px;overflow:hidden}\n.rg .gHud .gBar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#22a86a,#7be0a8);transition:width .3s}\n.rg .gToast{position:absolute;top:12px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px;z-index:8;pointer-events:none;width:max-content;max-width:90%}\n.rg .gToast .gT{background:rgba(12,17,23,.92);color:#fff;border-radius:999px;padding:6px 14px;font:700 14px Heebo,sans-serif;box-shadow:0 6px 16px rgba(0,0,0,.3);animation:rgIn .3s ease-out;transition:opacity .4s,transform .4s;text-align:center}\n.rg .gToast .gT.ach{background:linear-gradient(90deg,#ffd54a,#ffb300);color:#1d1600}\n.rg .gToast .gT.bad{background:#d6392b}\n.rg .gToast .gT.out{opacity:0;transform:translateY(-8px)}\n.rg .gModal{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(5,8,12,.55);z-index:10;padding:12px}\n.rg .gModal .gQ{background:#0b1422;border:1px solid rgba(60,200,255,.35);color:var(--ink);border-radius:16px;width:min(460px,100%);max-height:100%;overflow:auto;padding:16px 18px;direction:rtl;box-shadow:0 30px 70px rgba(0,0,0,.6),0 0 40px -10px rgba(60,200,255,.5);animation:rgIn .25s}\n.rg .gModal .gQh{font-weight:800;color:#5ea4ff;font-size:13px}\n.rg .gModal h3{margin:4px 0 8px;font-size:20px;line-height:1.25}\n.rg .gModal p{max-width:none;margin:8px 0}\n.rg .gModal .opt{display:block;width:100%;text-align:right;margin:7px 0;padding:10px 12px;min-height:44px;border:1px solid var(--line);border-radius:10px;background:rgba(120,180,255,.06);color:inherit;font:inherit;font-weight:700;cursor:pointer}\n.rg .gModal .opt:hover:not(:disabled){border-color:#2f8cff}\n.rg .gModal .opt.ok{background:#22a86a;border-color:#22a86a;color:#fff}\n.rg .gModal .opt.no{background:#d6392b;border-color:#d6392b;color:#fff;animation:rgShake .35s}\n.rg .gModal .gGo,.rg .gModal .gAgain{min-height:44px;padding:8px 18px;border-radius:10px;border:0;background:#2f8cff;color:#fff;font:700 15px Heebo,sans-serif;cursor:pointer;margin-top:6px}\n.rg .gModal .gAgain{background:#e9f3ff;color:#04070d}\n.rg .gModal .gKeys{list-style:none;padding:0;margin:8px 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:4px 12px;font-size:14px}\n.rg .gModal .gKeys b{display:inline-block;min-width:74px}\n.rg .gModal .gAch{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin:8px 0}\n.rg .gModal .gAch div{border:1px solid var(--line);border-radius:10px;padding:8px;opacity:.45;filter:grayscale(1)}\n.rg .gModal .gAch div.on{opacity:1;filter:none;border-color:#ffb300;background:rgba(255,213,74,.14)}\n.rg .gModal .gAch span{font-size:22px;display:block}.rg .gModal .gAch b{display:block;font-size:13px}.rg .gModal .gAch small{font-size:12px;color:var(--mut)}\n.rg .gModal .gRep{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:10px 0}\n.rg .gModal .gRep div{background:rgba(120,180,255,.07);border-radius:10px;padding:8px;text-align:center}\n.rg .gModal .gRep b{display:block;font-size:20px;unicode-bidi:isolate}.rg .gModal .gRep span{font-size:12px;color:var(--mut)}\n.rg .gCap{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);width:min(560px,calc(100% - 24px));background:rgba(12,17,23,.9);color:#fff;border-radius:14px;padding:11px 14px;z-index:6;display:none;direction:rtl;font:14px/1.5 Heebo,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.35)}\n.rg .gCap b{font-size:18px;display:block;margin-top:2px}.rg .gCap p{margin:3px 0 8px;max-width:none;color:#d6dee5}\n.rg .gCap .gCapT{display:flex;align-items:center;gap:5px;font-size:12px;color:#9fb0c0}.rg .gCap .gCapT i{width:18px;height:4px;border-radius:2px;background:rgba(255,255,255,.2)}.rg .gCap .gCapT i.on{background:#2f8cff}.rg .gCap .gCapT span{margin-inline-start:auto}\n.rg .gCap .gCapB{display:flex;gap:8px;justify-content:flex-end}\n.rg .gCap .gCapB button{min-height:40px;padding:6px 14px;border-radius:9px;border:1px solid rgba(255,255,255,.25);background:transparent;color:#fff;font:700 14px Heebo,sans-serif;cursor:pointer}\n.rg .gCap .gCapB button[data-a=n]{background:#2f8cff;border-color:#2f8cff}.rg .gCap .gCapB button:disabled{opacity:.35;cursor:default}\n.rg .gFx{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:11}\n@keyframes rgIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}\n@keyframes rgShake{0%,100%{transform:none}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}\n@media (max-width:700px),(pointer:coarse){\n .rg-bar{top:auto;bottom:84px;right:8px;gap:5px}\n .rg-bar button{min-height:34px;padding:4px 9px;font-size:12px}\n .rg-bar .rg-more{display:flex!important;justify-content:center}\n .rg .gHud{top:8px;left:8px;width:min(290px,calc(100% - 16px));padding:7px 9px 8px;font-size:12px}\n .rg .gHud b.gT{font-size:14px}\n .rg-map{width:110px;left:8px;bottom:auto;top:auto}\n .rg .gHud~.rg-map{display:block}\n .rg-room{bottom:auto;top:8px;right:8px;left:auto;transform:none;max-width:45%}\n .rg-pad button{width:54px;height:54px;font-size:22px}\n}\n@media (max-width:700px){.rg-map{top:auto;bottom:150px}}\n/* breakers in the board panel */\n.rg-info{max-height:70%;width:min(460px,92%)}\n.rg-info .x{float:left;border:0;background:none;font-size:18px;cursor:pointer;color:#fff}\n.rg-info .brks{display:flex;flex-wrap:wrap;gap:4px;direction:ltr;justify-content:flex-end}\n.rg-info .brk{min-width:52px;min-height:34px;padding:2px 6px;border-radius:7px;border:1px solid rgba(255,255,255,.25);background:#5a1f1a;color:#ffd7d2;font:700 12px ui-monospace,monospace;cursor:pointer;position:relative}\n.rg-info .brk::before{content:'▼ ';font-size:9px}\n.rg-info .brk.on{background:#14532d;border-color:#22a86a;color:#d7ffe6}\n.rg-info .brk.on::before{content:'▲ '}\n.rg-info .brk.main{font-family:Heebo,sans-serif;min-width:110px}\n.rg-info .brk.trip{background:#e6392b;color:#fff;border-color:#fff;animation:rgTrip .8s infinite}\n.rg-info .shut,.rg-info .show{min-height:36px;padding:5px 12px;border-radius:9px;border:1px solid var(--line);background:rgba(120,180,255,.14);color:#fff;font-weight:700;cursor:pointer}\n.rg-info .x{min-width:40px;min-height:40px;font-size:22px}\n.rg .rg-info.hid{width:auto;min-width:0;padding:6px;gap:6px;left:auto;max-height:none}\n.rg-info .tip{font-size:12px;color:#9fb0c0}\n@keyframes rgTrip{50%{box-shadow:0 0 0 4px rgba(230,57,43,.45)}}\n.rg-info{top:12px;left:auto;right:210px;transform:none;width:min(400px,calc(100% - 560px));min-width:260px;max-height:calc(100% - 90px)}\n@media (max-width:900px),(pointer:coarse){.rg-info{top:auto;bottom:8px;left:8px;right:8px;width:auto;min-width:0;max-height:42%;z-index:7}}\n@media (max-width:900px),(pointer:coarse){.rg.binfo .rg-bar,.rg.binfo .rg-map{display:none}.rg.binfo .rg-pad{bottom:calc(42% + 16px)}}\n"; document.head.appendChild(s) }
window.RealGame = {open, close, detail(on) { tex.dtOn = on ? 1 : 0; if (sky) sky.children.forEach(m => m.visible = !!on) },get state() { return {P, lvl, EXP, game, stepI, fault: fault && {lb: fault.s.lb, stage: fault.stage}, checked, xp, people: people.length, xray, third, clock} }, set(x, y, yaw, pitch = -0.08) { P.x = x; P.y = y; P.yaw = yaw; P.pitch = pitch },
  keys: () => keys, face(v) { FACE0 = v; for (const p of people) p.mesh.rotation.z += 0 }, toggleBoard: k => toggleBoard(BRD[k]), board: k => BRD[k], step: () => step && step.t, startStep: i => startStep(i), newFault: () => newFault(), goLevel, sockets: () => sockets, G: () => G, people: () => people, dbg: () => ({scene, cam, ren, gl}), _f: n => { for (let i = 0; i < n; i++) { last = performance.now() - 33 - i; frame(performance.now()); cancelAnimationFrame(raf) } }};
})();
