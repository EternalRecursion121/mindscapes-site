// The persona cloud behind the Persona Geology post: the 134 trait adapters (and the later
// ones) as their own words, in Courier Prime, placed by their factor-chart coordinates.
// The post's sections set a state (data-state on each .beat); the scene eases toward it:
//   drift   - uncoloured words turning slowly
//   factors - each word takes the hue of the factor it loads on most
//   poles   - the three shown factors' poles marked with thin crosses and their names
// Every position comes from /geology/data/scene.json (built from the companion's chart data).
// Hover a word to hear it; click it to open its drawer.

import * as THREE from 'three';

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const INK = new THREE.Color('#ece8f1');
const AXES = [0, 1, 2];                       // Warmth, Competence, Timidity: the chart's default view

const canvas = document.getElementById('geo-stage');
const tip = document.getElementById('geo-tip');
const drawer = document.getElementById('geo-drawer');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: innerWidth >= 1000, alpha: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 1000 ? 1.5 : 2));
renderer.setClearColor(0x000000, 1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
camera.position.set(0, 0, 7.2);
const world = new THREE.Group();
scene.add(world);

function hue(i) {
  return new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue(`--f${i}`).trim() || '#ece8f1');
}

// one canvas texture per word: white Courier Prime on transparent, tinted by the material
function wordTexture(text, px) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const font = `700 ${px}px "Courier Prime", ui-monospace, monospace`;
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + 8, h = Math.ceil(px * 1.35);
  c.width = w; c.height = h;
  ctx.font = font; ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 4, h / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = THREE.LinearFilter;
  return { tex: t, aspect: w / h };
}

function makeLabel(text, size, colour) {
  const { tex, aspect } = wordTexture(text, 64);
  const m = new THREE.SpriteMaterial({ map: tex, color: colour, transparent: true, depthWrite: false });
  const s = new THREE.Sprite(m);
  s.scale.set(size * aspect, size, 1);
  return s;
}

const state = { target: 'drift', mix: 0, poles: 0 };
let words = [], poles = [], hovered = null, pinned = null, D = null;

function build(data) {
  D = data;
  const pts = data.adapters.map((a) => AXES.map((k) => a.coords[k]));
  const centre = [0, 1, 2].map((k) => pts.reduce((s, p) => s + p[k], 0) / pts.length);
  const rad = Math.max(...pts.map((p) => Math.hypot(p[0] - centre[0], p[1] - centre[1], p[2] - centre[2])));
  const S = (innerWidth > 900 ? 1.55 : 1.35) / rad;
  data.adapters.forEach((a, i) => {
    const p = pts[i];
    const zoo = a.set !== 'later';
    const sp = makeLabel(a.word.toLowerCase(), zoo ? 0.085 : 0.075, INK);
    sp.position.set((p[0] - centre[0]) * S, (p[1] - centre[1]) * S, (p[2] - centre[2]) * S);
    sp.userData = { i, lead: a.lead, colour: hue(a.lead), zoo };
    world.add(sp);
    words.push(sp);
  });
  // the three shown factors' poles, at the edge of the cloud
  AXES.forEach((k, j) => {
    const f = data.factors[k];
    [1, -1].forEach((sgn) => {
      const pos = new THREE.Vector3(0, 0, 0); pos.setComponent(j, sgn * (innerWidth > 900 ? 1.85 : 1.6));
      const lab = makeLabel((sgn > 0 ? '+' : '−') + ' ' + (sgn > 0 ? f.pole_label_pos : f.pole_label_neg).toUpperCase(), 0.07, INK);
      lab.position.copy(pos);
      lab.material.opacity = 0;
      world.add(lab);
      const g = new THREE.BufferGeometry().setFromPoints([pos.clone().multiplyScalar(0.0), pos.clone().multiplyScalar(0.96)]);
      const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0 }));
      world.add(line);
      poles.push({ lab, line });
    });
  });
}

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // on a phone the cloud sits higher, above the reading column; on desktop it sits left of it
  camera.setViewOffset(w, h, w > 900 ? w * 0.2 : 0, w > 900 ? 0 : h * 0.16, w, h);
  camera.updateProjectionMatrix();
}

// ---------- the post's beats set the target state ----------
const beats = [...document.querySelectorAll('.beat[data-state]')];
const io = new IntersectionObserver((es) => {
  for (const e of es) if (e.isIntersecting) state.target = e.target.dataset.state;
}, { rootMargin: '-45% 0px -45% 0px' });
beats.forEach((b) => io.observe(b));

// ---------- drag to turn, hover to hear, click to open ----------
let rotY = 0.5, rotX = -0.18, vel = REDUCED ? 0 : 0.0016, drag = null;
const ray = new THREE.Raycaster();
const mouse = new THREE.Vector2();
canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, rx: rotX, ry: rotY, moved: 0 }; });
addEventListener('pointerup', (e) => {
  if (drag && drag.moved < 4) pick(e, true);
  drag = null;
});
addEventListener('pointermove', (e) => {
  if (drag) {
    drag.moved = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
    rotY = drag.ry + (e.clientX - drag.x) * 0.006;
    rotX = Math.max(-1.3, Math.min(1.3, drag.rx + (e.clientY - drag.y) * 0.006));
    return;
  }
  pick(e, false);
});

function pick(e, click) {
  if (e.target !== canvas) { if (!click) setHover(null); return; }
  mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  const hit = ray.intersectObjects(words, false)[0];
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
  tip.innerHTML = `<b>${a.word}</b>` + (a.voice ? `<span>${esc(a.voice.text)}</span>` : '');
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
    `<h3>${a.word}</h3>` +
    (a.constitution ? `<p class="geo-d-c">${esc(a.constitution)}</p>` : '') +
    (a.voice ? `<p class="geo-d-k">asked: ${esc(a.voice.prompt)}</p><blockquote>${esc(a.voice.text)}</blockquote>` : '') +
    (bars ? `<ul class="geo-d-bars">${bars}</ul>` : '') +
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
function esc(s) { return String(s).replace(/\*\*|__|^#+\s*/gm, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

// ---------- frame ----------
const tmp = new THREE.Color();
function frame() {
  const k = REDUCED ? 1 : 0.06;
  const wantMix = state.target === 'drift' ? 0 : 1;
  const wantPoles = state.target === 'poles' ? 1 : 0;
  state.mix += (wantMix - state.mix) * k;
  state.poles += (wantPoles - state.poles) * k;
  if (!drag) rotY += vel;
  world.rotation.set(rotX, rotY, 0);
  for (const w of words) {
    const u = w.userData;
    tmp.copy(INK).lerp(u.colour, state.mix);
    const hi = u.i === hovered || u.i === pinned;
    w.material.color.copy(hi ? INK : tmp);
    // nearer words brighter, as in the companion's chart; held-out and later words quieter
    const depth = w.getWorldPosition(new THREE.Vector3()).z;
    w.material.opacity = (hi ? 1 : (0.42 + 0.16 * depth) * (u.zoo ? 1 : 0.7)) * (state.poles > 0.5 && !hi ? 0.8 : 1);
  }
  for (const p of poles) { p.lab.material.opacity = state.poles; p.line.material.opacity = state.poles * 0.32; }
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
