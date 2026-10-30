// The persona cloud behind the Persona Geology post: the 134 trait adapters (and the 7 trained
// later) as their own words, in Courier Prime, placed by their factor-chart coordinates from
// /geology/data/scene.json. Each block of the post names a state (data-state on its .beat) and
// the scene eases toward it. States are things that were measured, never a story about them:
//   drift    uncoloured words turning slowly
//   factors  each word in the hue of the factor it loads on most
//   poles    as factors, with the shown factors' poles marked
//   heldout  the 34 held-out lexicon words lit, the 100 markers that defined the axes dimmed
//   empty    the three factors the widest empty direction lives in, with that direction and
//            its opposite marked (the chart treats adapters as lines, so both ends are empty)
//   later    the seven adapters trained later (alignment-relevant traits, words aimed at the gap)
//   stage2   every adapter at its stage-two position (its own frame: compare shape, not place)
// Seven of the answers are not the persona at all ("As an AI, I don't..."); they are flagged
// in scene.json (breaks) but no longer shown differently.
// The canvas is transparent: the section's backdrop (#geo-bg) shows through behind the words.
// Hover a word to hear one of its real answers; click it to open its drawer.

import * as THREE from 'three';

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const INK = new THREE.Color('#ece8f1');
const NARROW = innerWidth <= 900;

const canvas = document.getElementById('geo-stage');
const tip = document.getElementById('geo-tip');
const drawer = document.getElementById('geo-drawer');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: !NARROW, alpha: true, premultipliedAlpha: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, NARROW ? 1.5 : 2));
renderer.setClearColor(0x000000, 0);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
camera.position.set(0, 0, 7.2);
const world = new THREE.Group();
scene.add(world);

const hue = (i) => new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue(`--f${i}`).trim() || '#ece8f1');
const esc = (s) => String(s).replace(/\*\*|__|^#+\s*/gm, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// one canvas texture per label: white Courier Prime on transparent, tinted by the material
function makeLabel(text, size, colour, halo = false) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const font = `700 64px "Courier Prime", ui-monospace, monospace`;
  ctx.font = font;
  const pad = halo ? 22 : 4;
  const w = Math.ceil(ctx.measureText(text).width) + pad * 2, h = halo ? 110 : 86;
  c.width = w; c.height = h;
  ctx.font = font; ctx.textBaseline = 'middle';
  if (halo) {   // a soft black halo under the letters, so they read over the backdrops
    ctx.shadowColor = 'rgba(0,0,0,0.95)'; ctx.shadowBlur = 18;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 14; ctx.lineJoin = 'round';
    ctx.strokeText(text, pad, h / 2); ctx.strokeText(text, pad, h / 2);
    ctx.shadowBlur = 0;
  }
  ctx.fillStyle = '#fff';
  ctx.fillText(text, pad, h / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: colour, transparent: true, depthWrite: false }));
  s.scale.set(size * w / h, size, 1);
  return s;
}

const STATES = {
  drift:   { axes: [0, 1, 2], set: 'stage1', colour: 0, poles: 0, focus: null },
  factors: { axes: [0, 1, 2], set: 'stage1', colour: 1, poles: 0, focus: null },
  poles:   { axes: [0, 1, 2], set: 'stage1', colour: 1, poles: 1, focus: null },
  heldout: { axes: [0, 1, 2], set: 'stage1', colour: 1, poles: 0, focus: 'lexicon' },
  empty:   { axes: [2, 3, 4], set: 'stage1', colour: 1, poles: 1, focus: 'none', empty: 1 },
  later:   { axes: [0, 1, 2], set: 'stage1', colour: 1, poles: 0, focus: 'later' },
  stage2:  { axes: [0, 1, 2], set: 'stage2', colour: 1, poles: 0, focus: null },
};
const R = NARROW ? 1.35 : 1.55;      // radius of the cloud's outermost word

let D = null, words = [], poleSprites = [], emptyMarks = [], axisLines = [], hovered = null, pinned = null;
const cur = { colour: 0, poles: 0, empty: 0, key: 'drift' };

// positions for a coordinate set and three axes: centred, and scaled so the outermost word sits at R
function layout(set, axes) {
  const pts = D.adapters.map((a) => {
    const c = set === 'stage2' ? (a.stage2 || null) : a.coords;
    return c ? axes.map((k) => c[k]) : null;
  });
  const have = pts.filter(Boolean);
  const ctr = [0, 1, 2].map((k) => have.reduce((s, p) => s + p[k], 0) / have.length);
  const rad = Math.max(...have.map((p) => Math.hypot(p[0] - ctr[0], p[1] - ctr[1], p[2] - ctr[2])));
  return pts.map((p) => (p ? new THREE.Vector3((p[0] - ctr[0]) * R / rad, (p[1] - ctr[1]) * R / rad, (p[2] - ctr[2]) * R / rad) : null));
}
const layouts = {};
const layoutFor = (st) => (layouts[st.set + st.axes] ||= layout(st.set, st.axes));

function build(data) {
  D = data;
  data.adapters.forEach((a, i) => {
    const zoo = a.set !== 'later';
    const sp = makeLabel(a.word.toLowerCase(), NARROW ? 0.06 : (zoo ? 0.052 : 0.046), INK);
    sp.userData = { i, colour: hue(a.lead), zoo, set: a.set, breaks: !!a.breaks, phase: Math.random() * 1000 };
    world.add(sp);
    words.push(sp);
  });
  const start = layoutFor(STATES.drift);
  words.forEach((w, i) => w.position.copy(start[i]));
  // a pole label for each end of every factor; only the three on the shown axes are visible
  data.factors.forEach((f, k) => [1, -1].forEach((sgn) => {
    const lab = makeLabel((sgn > 0 ? '+ ' : '− ') + (sgn > 0 ? f.pole_label_pos : f.pole_label_neg).toUpperCase(), 0.085, INK, true);
    lab.material.opacity = 0;
    lab.userData = { k, sgn };
    world.add(lab);
    poleSprites.push(lab);
  }));
  // an axis line through the cloud for each shown factor, drawn with the poles
  for (let j = 0; j < 3; j++) {
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0, depthWrite: false }));
    line.userData = { j };
    world.add(line);
    axisLines.push(line);
  }
  // the widest empty direction and its opposite, as a faint ring on the sphere's surface
  if (data.empty) {
    [1, -1].forEach((sgn) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.215, 64), new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
      const lab = makeLabel(sgn > 0 ? `EMPTY · ${data.empty.gap_deg}° FROM ANY ADAPTER` : 'AND ITS OPPOSITE', 0.058, INK, true);
      lab.material.opacity = 0;
      world.add(ring); world.add(lab);
      emptyMarks.push({ ring, lab, sgn });
    });
  }
}

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // desktop: the cloud sits left of the reading column; phone: above it
  camera.setViewOffset(w, h, w > 900 ? w * 0.2 : 0, w > 900 ? 0 : h * 0.16, w, h);
  camera.updateProjectionMatrix();
}

// ---------- the post's beats choose the state ----------
const beats = [...document.querySelectorAll('.beat[data-state]')];
const io = new IntersectionObserver((es) => {
  for (const e of es) if (e.isIntersecting && STATES[e.target.dataset.state]) cur.key = e.target.dataset.state;
}, { rootMargin: '-45% 0px -45% 0px' });
beats.forEach((b) => io.observe(b));

// ---------- drag to turn, hover to hear, click to open ----------
let rotY = 0.5, rotX = -0.18, drag = null;
const spin = REDUCED ? 0 : 0.0014;
const ray = new THREE.Raycaster();
const mouse = new THREE.Vector2();
canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, rx: rotX, ry: rotY, moved: 0 }; });
addEventListener('pointerup', (e) => { if (drag && drag.moved < 4) pick(e, true); drag = null; });
addEventListener('pointercancel', () => { drag = null; });
addEventListener('pointermove', (e) => {
  if (drag) {
    drag.moved = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
    if (e.pointerType === 'touch' && Math.abs(e.clientY - drag.y) > Math.abs(e.clientX - drag.x)) return;  // let phones scroll
    rotY = drag.ry + (e.clientX - drag.x) * 0.006;
    rotX = Math.max(-1.3, Math.min(1.3, drag.rx + (e.clientY - drag.y) * 0.006));
    return;
  }
  pick(e, false);
});

function pick(e, click) {
  if (!D || e.target !== canvas) { if (!click) setHover(null); return; }
  mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  const hit = ray.intersectObjects(words, false).find((h) => h.object.material.opacity > 0.2);
  const i = hit ? hit.object.userData.i : null;
  if (click) { if (i !== null) openDrawer(i); return; }
  setHover(i, e.clientX, e.clientY);
}

function setHover(i, x, y) {
  hovered = i;
  if (i === null || !D) { tip.hidden = true; canvas.style.cursor = 'grab'; return; }
  const a = D.adapters[i];
  canvas.style.cursor = 'pointer';
  tip.hidden = false;
  tip.innerHTML = `<b>${esc(a.word)}</b>` + (a.voice ? `<span>${esc(a.voice.text)}</span>` : `<span class="none">${a.set === 'later' ? 'trained later; no battery answers' : 'held-out word; no battery answers'}</span>`);
  tip.style.left = Math.min(x + 16, innerWidth - tip.offsetWidth - 12) + 'px';
  tip.style.top = Math.min(y + 16, innerHeight - tip.offsetHeight - 12) + 'px';
}

function openDrawer(i) {
  const a = D.adapters[i];
  pinned = i;
  const bars = a.loadings ? D.factors.map((f, k) => {
    const v = a.loadings[k];
    return `<li style="--c:var(--f${k})"><span>${f.title}</span><i style="--w:${Math.min(1, Math.abs(v) / 0.8) * 100}%;--o:${v < 0 ? 1 : 0}"></i><em>${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(3)}</em></li>`;
  }).join('') : '';
  drawer.querySelector('.geo-drawer-body').innerHTML =
    `<p class="geo-d-k">${a.set === 'later' ? 'trained later' : (a.group ? a.group.replace('EmotionalStability', 'Emotional stability') + (a.keyed ? ' ' + a.keyed : '') : 'held-out word')}</p>` +
    `<h3>${esc(a.word)}</h3>` +
    (a.constitution ? `<p class="geo-d-c">${esc(a.constitution)}</p>` : '') +
    (a.voice ? `<p class="geo-d-k">asked: ${esc(a.voice.prompt)}</p><blockquote>${esc(a.voice.text)}</blockquote>` : '') +
    (bars ? `<p class="geo-d-k">loadings</p><ul class="geo-d-bars">${bars}</ul>` : '') +
    `<p><a class="geo-btn" href="/persona/traits/${a.slug}.html">the full trait page →</a></p>`;
  drawer.hidden = false;
  tip.hidden = true;
  requestAnimationFrame(() => drawer.classList.add('open'));
}
drawer.querySelector('.geo-drawer-close').addEventListener('click', closeDrawer);
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrawer(); });
function closeDrawer() {
  pinned = null;
  drawer.classList.remove('open');
  setTimeout(() => { if (pinned === null) drawer.hidden = true; }, 350);
}

// ---------- frame ----------
const tmp = new THREE.Color(), wp = new THREE.Vector3();
// a break: for ~0.5s in every ~15s (offset per word), the word loses its colour and dips slightly
const breaking = (u, t) => { const c = (t / 1000 + u.phase) % 15; return c < 0.5 ? 0.78 + 0.22 * (Math.sin(t / 90 + u.phase) > 0) : 1; };
const ease = (now, want, k) => now + (want - now) * k;
function frame(now = 0) {
  const st = STATES[cur.key] || STATES.drift;
  const k = REDUCED ? 1 : 0.055;
  cur.colour = ease(cur.colour, st.colour, k);
  cur.poles = ease(cur.poles, st.poles, k);
  cur.empty = ease(cur.empty, st.empty || 0, k);
  if (!drag) rotY += spin;
  world.rotation.set(rotX, rotY, 0);
  const target = layoutFor(st);
  for (const w of words) {
    const u = w.userData;
    const t = target[u.i];
    if (t) w.position.lerp(t, REDUCED ? 1 : 0.06);
    const hi = u.i === hovered || u.i === pinned;
    const br = 1;   // the breaking-voice flicker is off (Samuel, 2026-10-30); breaking() kept for reference
    tmp.copy(INK).lerp(u.colour, cur.colour * (br < 1 ? 0 : 1));
    w.material.color.copy(hi ? INK : tmp);
    const depth = w.getWorldPosition(wp).z;
    let o = (0.5 + 0.18 * depth) * (u.zoo ? 1 : 0.75) * (NARROW ? 1.12 : 1);
    if (st.focus) o *= (st.focus === u.set ? 1.9 : (st.focus === 'none' ? 0.45 : 0.22));
    o *= br;
    // the later adapters have no stage-two position: they fade out there
    w.material.opacity = !t ? Math.max(0, w.material.opacity - 0.05) : (hi ? 1 : Math.min(1, o));
  }
  for (const p of poleSprites) {
    const j = st.axes.indexOf(p.userData.k);
    if (j >= 0) { const v = new THREE.Vector3(); v.setComponent(j, p.userData.sgn * (R + 0.3)); p.position.lerp(v, REDUCED ? 1 : 0.08); }
    p.material.opacity = ease(p.material.opacity, j < 0 ? 0 : cur.poles * 0.68, 0.08);
  }
  for (const l of axisLines) {
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    a.setComponent(l.userData.j, -(R + 0.12)); b.setComponent(l.userData.j, R + 0.12);
    l.geometry.setFromPoints([a, b]);
    l.material.opacity = cur.poles * 0.55;
  }
  if (D && D.empty) {
    const d = new THREE.Vector3(...st.axes.map((a) => D.empty.u[a])).normalize();
    for (const m of emptyMarks) {
      const pos = d.clone().multiplyScalar(m.sgn * (R + 0.05));
      m.ring.position.copy(pos);
      m.ring.lookAt(pos.clone().multiplyScalar(2));
      // the cap breathes slowly: the one region of the map no word reached
      m.ring.material.opacity = cur.empty * (m.sgn > 0 ? 0.75 + 0.25 * Math.sin(now / 900) : 0.45);
      m.ring.scale.setScalar(m.sgn > 0 ? 1 + 0.6 * cur.empty : 1);
      m.lab.position.copy(d.clone().multiplyScalar(m.sgn * (R + 0.42)));
      m.lab.material.opacity = cur.empty * (m.sgn > 0 ? 0.95 : 0.6);
    }
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

addEventListener('resize', resize);
resize();
Promise.all([
  fetch('/geology/data/scene.json').then((r) => r.json()),
  document.fonts.load('700 64px "Courier Prime"').catch(() => null),
]).then(([data]) => { build(data); frame(); })
  .catch((e) => { console.error('geology scene:', e); document.documentElement.classList.add('static'); });
