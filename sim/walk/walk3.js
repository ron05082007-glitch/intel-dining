/* Walk mode of the lighting simulation: a player walks through the building and presses the wall switches.
   The building, its baked light per push-button group and the picture itself are the game's (sim/game/real.js);
   this file adds the switches, the state of the lamps and the panel. */
(() => {
'use strict';
const SRC = (document.currentScript && document.currentScript.src) || 'sim/walk/walk.js';
const DIR = SRC.replace(/walk3\.js(\?.*)?$/, ''), GAME = DIR + '../game/real3.js?v=18';
const PH = !matchMedia('(hover:hover) and (pointer:fine)').matches && (matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 700);
const NAMES = {H1:'אולם · שורות 1–3', H2:'אולם · שורות 4–6', H3:'אולם · שורה 7', S1:'אולם קטן · 1–3', S2:'אולם קטן · 4–5', V1:'הגשה · 1', V2:'הגשה · 2', V3:'הגשה · 3', K1:'מטבח · 1', K2:'מטבח · 2', K3:'מטבח · 3', B16:'מסדרון B-16R', A13:'מסדרון A-13R', A14:'מסדרון A-14S', REST:'מחסנים וחדרי הכנה', EM:'תאורת חירום', EX:'שלטי יציאה', DAY:'אור יום'};
const ROOMLIGHTS = ['B16', 'A13', 'A14', 'REST'];
let J, D, P, W = {}, E = null, root, opened = false, on = {}, day = false, cut = false, focus = null;
const $ = (s, r = root) => r.querySelector(s);
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e }
function script(u) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(u)) }; document.head.appendChild(s) }) }

function want(L) {
  if (L === 'EX') return 1;
  if (L === 'DAY') return day ? 1 : 0;
  if (cut) return L === 'EM' ? 1 : 0;
  if (L === 'EM') return 0;
  return on[L] ? 1 : 0;
}

// ---------- switches
let V = null;
function project(x, y, z) {
  V = V || new THREE.Vector3(); V.set(x, y, z).applyMatrix4(E.cam.matrixWorldInverse); const d = -V.z; if (d < .05) return null; V.applyMatrix4(E.cam.projectionMatrix);
  return [(V.x * .5 + .5) * E.cv.clientWidth, (.5 - V.y * .5) * E.cv.clientHeight, d];
}
const FACE = {N: [0, 1], S: [0, -1], E: [1, 0], W: [-1, 0]};     // the side of the wall a switch is on
const seen = b => { const n = FACE[b[3]]; return !n || (P.x - b[0]) * n[0] + (P.y - b[1]) * n[1] > 0 };
function pickAt(sx, sy) {   // the switch nearest to a point on the screen
  let best = null, bd = 1e9;
  for (const b of D.btn) {
    const f = Math.hypot(b[0] - P.x, b[1] - P.y), d = Math.hypot(f, b[2] - E.cam.position.z); if (d > 2.6) continue;
    const p = project(b[0], b[1], b[2]); if (!p) continue;
    const px = Math.hypot(p[0] - sx, p[1] - sy);
    if (px < Math.max(30, 150 / d) && px + d * 8 < bd && seen(b)) { bd = px + d * 8; best = b }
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

// ---------- HUD
const pointer = {x: null, y: null};
let hudT = '';
function tick() {
  const w = E.cv.clientWidth, h = E.cv.clientHeight, free = pointer.x != null && !PH;
  const b = pickAt(free ? pointer.x : w / 2, free ? pointer.y : h / 2) || pickAt(w / 2, h * (PH ? .6 : .5));
  focus = b;
  const ring = $('.lw-ring'), pr = $('.lw-prompt'), door = !b && E.door(); let t = '';
  if (b) {
    const p = project(b[0], b[1], b[2]);
    if (p) { ring.style.display = 'block'; ring.style.translate = `${p[0] - 22}px ${p[1] - 22}px`; ring.classList.toggle('on', !!on[b[4]] && !cut) }
    t = `${PH ? '<b>הקש על הלחצן</b>' : '<kbd>E</kbd> או לחיצה'} · ${on[b[4]] && !cut ? 'כיבוי' : 'הדלקה'}: ${NAMES[b[4]] || b[4]} · <bdi dir="ltr">${b[5]}</bdi>`;
  } else { ring.style.display = 'none'; if (door) t = `${PH ? '<b>הקש על הדלת</b>' : '<kbd>E</kbd> או לחיצה'} · ${door.open ? 'סגירת' : 'פתיחת'} הדלת` }
  if (t !== hudT) { if (t) pr.innerHTML = t; pr.style.opacity = t ? 1 : 0; hudT = t }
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

// ---------- open / close
const HOOK = {
  want, day: () => day, tick,
  progress(p) { const s = root && $('.lw-load span'); if (s) s.textContent = Math.round(p * 100) + '%' },
  key(e, down) {
    // 1 = done here, 2 = leave it to the browser, 0 = the building's own keys
    if (e.code === 'Escape') return 0;
    if (!$('.lw-help').hidden || (e.code === 'Enter' || e.code === 'Space') && e.target.closest && e.target.closest('.lw button')) return 2;
    if (e.code === 'KeyE' || e.code === 'Enter') { if (down && !e.repeat) { if (focus) press(focus); else E.act() } return 1 }
    if (e.code === 'Space') { if (down && !e.repeat && focus) press(focus); return 1 }
    return e.code === 'KeyX' || e.code === 'KeyV' ? 2 : 0;
  },
  tap(cx, cy, type) { const r = E.cv.getBoundingClientRect(), b = pickAt(cx - r.left, cy - r.top) || (type === 'mouse' || E.door() ? null : focus); if (b) press(b); return !!b },
  ready(e) { E = e; J = e.J; D = e.D; P = e.P; W = e.W; e.root.appendChild(root); start(); },
  closed() { opened = false; E = null; focus = null; miniBase = null; hudT = ''; if (root) root.remove(); root = null; document.documentElement.classList.remove('lw-open'); const b = document.querySelector('.ls-walk'); if (b) b.focus() }
};
function jump(u, v, yaw) { P.x = (u - D.map[0]) / D.map[2]; P.y = -(v - D.map[1]) / D.map[2]; P.yaw = yaw; P.pitch = -.05 }
function start() {
  jump(1300, 590, -.85); P.pitch = -.14; panel(); if (PH) E.root.classList.add('touch');
  E.cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { const r = E.cv.getBoundingClientRect(); pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top } });
  E.cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') pointer.x = null });
  root.addEventListener('pointerdown', e => e.stopPropagation());
  root.querySelector('.lw-side').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.all != null) { if (cut) { say('אין מתח ברשת.'); return } const any = Object.keys(NAMES).some(L => on[L]); for (const L of J.layers) if (!['EM', 'EX', 'DAY'].includes(L)) on[L] = !any; say(any ? 'כל התאורה כבויה' : 'כל התאורה דולקת') }
    else if (b.dataset.r != null) { if (cut) { say('אין מתח ברשת.'); return } const v = !ROOMLIGHTS.every(L => on[L]); ROOMLIGHTS.forEach(L => on[L] = v) }
    else if (b.dataset.day != null) { day = !day; say(day ? 'יום: אור טבעי נכנס מהחלונות' : 'לילה: בחוץ חושך') }
    else if (b.dataset.cut != null) { cut = !cut; say(cut ? 'הפסקת חשמל: נדלקת רק תאורת החירום' : 'החשמל חזר') }
    else if (b.dataset.tp) { const [u, v, yw] = b.dataset.tp.split(',').map(Number); jump(u, v, yw) }
    click(); panel(); if (E) E.cv.focus();
  });
  const go = $('.lw-help button'); $('.lw-load').textContent = 'מוכן. הלילה, האולם חשוך: מצא את הלחצנים שליד הדלת.';
  go.onclick = () => { $('.lw-help').hidden = true; E.cv.focus() }; go.disabled = false; go.focus();
}
async function open() {
  if (opened) return;
  opened = true; on = {}; day = false; cut = false;
  root = el('div', 'lw');
  root.setAttribute('dir', 'rtl'); root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'הליכה חופשית בחדר האוכל');
  root.innerHTML = `<div class="lw-ring" aria-hidden="true"></div><div class="lw-cross" aria-hidden="true"></div>
   <div class="lw-top"><b>הליכה חופשית</b><span class="lw-count"></span><button class="lw-x" type="button" aria-label="סגור">✕</button></div>
   <canvas class="lw-map" width="200" height="250" aria-hidden="true"></canvas>
   <div class="lw-side">
    <button type="button" data-all>הדלק / כבה הכול</button><button type="button" data-r aria-pressed="false">מסדרונות וחדרים</button>
    <button type="button" data-day aria-pressed="false">יום</button><button type="button" data-cut aria-pressed="false">הפסקת חשמל</button>
    <span class="lw-go">קפוץ אל:</span><button type="button" data-tp="1300,590,-0.85">כניסה לאולם</button><button type="button" data-tp="860,505,-1.6">אולם קטן</button><button type="button" data-tp="230,600,1.4">הגשה</button><button type="button" data-tp="392,1112,3.14">מטבח</button>
   </div>
   <div class="lw-prompt" aria-live="polite"></div><div class="lw-msg" aria-live="polite"></div>
   <div class="lw-help"><div><h3>הליכה חופשית בחדר האוכל</h3>
    ${PH ? '<p><b>הליכה:</b> גרור את האגודל בצד שמאל של המסך.</p><p><b>הסתכלות:</b> גרור בכל מקום אחר.</p><p><b>הדלקה:</b> התקרב ללחצן שעל הקיר והקש עליו.</p>'
         : '<p><b>הליכה:</b> <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> או החצים · <kbd>Shift</kbd> לריצה</p><p><b>הסתכלות:</b> גרור עם העכבר</p><p><b>הדלקה:</b> התקרב ללחצן שעל הקיר ולחץ עליו, או <kbd>E</kbd></p>'}
    <p>הלחצנים מפעילים בדיוק את המעגלים שבתוכנית התאורה. האור חושב מראש בתוכנת הדמיה לכל לחצן בנפרד.</p>
    <p class="lw-load">טוען… <span>0%</span></p><button type="button" disabled>התחל ללכת</button></div></div>`;
  document.body.appendChild(root); document.documentElement.classList.add('lw-open');
  $('.lw-x').onclick = () => close();
  const mine = root;
  try {
    if (!window.RealGame) await script(GAME);
    if (!opened || root !== mine) return;
    RealGame.close();
    await RealGame.open('light', null, HOOK);
  } catch (e) { console.error(e); fail(e) }
}
function fail(e) { const l = root && $('.lw-load'); if (l) l.textContent = e.message === 'ds' ? 'הדפדפן הזה ישן מדי להליכה החופשית. נסה Chrome, Edge, Firefox או Safari עדכני.' : e.message === 'webgl2' ? 'הדפדפן לא תומך ב־WebGL2, שנדרש להליכה החופשית.' : 'הטעינה נכשלה. בדוק את החיבור ונסה שוב.' }
HOOK.fail = fail;
function close() { if (!opened) return; if (window.RealGame) RealGame.close(); if (opened) HOOK.closed() }
if (!document.getElementById('lw-css')) { const l = el('link'); l.id = 'lw-css'; l.rel = 'stylesheet'; l.href = DIR + 'walk3.css?v=5'; document.head.appendChild(l) }
window.LSWalk = {open, close, get state() { return {P, on, W, day, cut, focus: focus && focus[4]} }, press: g => press(D.btn.find(x => x[4] === g)), set: (x, y, yaw, pitch = -0.05) => { P.x = x; P.y = y; P.yaw = yaw; P.pitch = pitch }, setDay: v => { day = v }, setCut: v => { cut = v }, blocked: (x, y) => E.blocked(x, y)};
})();
