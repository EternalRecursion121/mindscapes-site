// Plays the pre-rendered world slideshow (see marketing/video/render.py) and keeps the page in step with it:
// the world name, the progress bar, and the glitch on the name and the MINDSCAPES wordmark at each transition.
// Nothing runs per frame except during the ~1s transitions; the video itself is decoded by the hardware.

import timeline from '../data/video-timeline.json';

type Segment = (typeof timeline.segments)[number];

const GLYPHS = '░▒▓<>/\\|_-=+*#%01ΔΣΨλ';
const segments = timeline.segments;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const video = $<HTMLVideoElement>('world');
const nameEl = $<HTMLElement>('name');
const bar = $<HTMLElement>('bar');
const word = $<HTMLElement>('word');
const clockEl = $<HTMLElement>('clock');

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const orientation = () => (innerHeight > innerWidth * 1.05 ? 'portrait' : 'landscape');
let current = orientation();

const segmentAt = (t: number) => {
  for (let i = segments.length - 1; i >= 0; i--) if (t >= segments[i].start) return i;
  return 0;
};
const after = (i: number) => segments[(i + 1) % segments.length];

const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};

// Start each visit on a random world.
const first = Math.floor(Math.random() * segments.length);
const load = (orient: string, seg: number, at: number) => {
  video.poster = `/video/poster-${orient}-${seg}.webp`;
  video.src = `/video/worlds-${orient}.mp4#t=${at.toFixed(3)}`;
};
load(current, first, segments[first].start);
// Backup for browsers that ignore the #t= start time.
video.addEventListener('loadedmetadata', () => {
  if (Math.abs(video.currentTime - segments[first].start) > 1 && video.currentTime < 0.5) video.currentTime = segments[first].start;
}, { once: true });
nameEl.textContent = segments[first].name;
if (!reducedMotion) video.play().catch(() => {});

// Text glitch for a transition: scramble the name into the next world's, and shake the wordmark with both tints.
let glitching = -1;
const textGlitch = (from: Segment, to: Segment, index: number) => {
  glitching = index;
  const start = performance.now() - (video.currentTime - from.glitchAt) * 1000;
  const dur = timeline.glitch * 1000;
  let lastStep = -1;
  const frame = (now: number) => {
    const t = Math.min(1, (now - start) / dur);
    const step = Math.floor((now - start) / 45);
    if (t >= 1 || glitching !== index) {
      word.style.transform = '';
      word.style.textShadow = '';
      if (glitching === index) {
        nameEl.textContent = to.name;
        glitching = -1;
      }
      return;
    }
    if (step !== lastStep) {
      lastStep = step;
      const k = Math.pow(Math.sin(Math.PI * t), 0.6), o = k * 7;
      const reveal = Math.max(0, (t - 0.45) / 0.55);
      const src = t < 0.5 ? from.name : to.name;
      nameEl.textContent = [...src]
        .map((ch, i) => (ch === ' ' ? ' ' : i / src.length < reveal ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
        .join('');
      word.style.transform = `translate(${(Math.random() - 0.5) * k * 18}px, 0) skewX(${(Math.random() - 0.5) * k * 6}deg)`;
      word.style.textShadow = `${o}px 0 ${rgba(from.tint, 0.8)}, ${-o}px 0 ${rgba(to.tint, 0.8)}`;
      bar.style.transform = t < 0.5 ? 'scaleX(1)' : 'scaleX(0)';
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};

// Ten times a second: follow the video's position.
let shown = first;
const tick = () => {
  const t = video.currentTime;
  const i = segmentAt(t), seg = segments[i];
  if (t >= seg.glitchAt) {
    if (glitching !== i) textGlitch(seg, after(i), i);
    return;
  }
  if (glitching !== -1) glitching = -1;
  if (shown !== i) {
    shown = i;
    nameEl.textContent = seg.name;
    word.style.transform = '';
    word.style.textShadow = '';
  }
  bar.style.transform = `scaleX(${Math.min(1, (t - seg.start) / (seg.glitchAt - seg.start)).toFixed(3)})`;
};
if (!reducedMotion) {
  setInterval(() => { if (!video.paused) tick(); }, 100);
  video.addEventListener('seeked', tick);
}

// ↻ jumps straight to the next transition.
$('skip').addEventListener('click', () => {
  if (reducedMotion) return;
  const i = segmentAt(video.currentTime), seg = segments[i];
  if (video.currentTime < seg.glitchAt - 0.05) video.currentTime = seg.glitchAt;
  video.play().catch(() => {});
});

// Swap between the landscape and portrait cuts if the window's shape changes.
addEventListener('resize', () => {
  fitWord();
  const next = orientation();
  if (next === current) return;
  current = next;
  const t = video.currentTime;
  load(current, segmentAt(t), t);
  if (!reducedMotion) video.play().catch(() => {});
});

// Elapsed time since the page opened.
const t0 = performance.now();
setInterval(() => {
  const s = Math.floor((performance.now() - t0) / 1000);
  const p = (x: number) => String(x).padStart(2, '0');
  clockEl.textContent = `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
}, 1000);

// Size the MINDSCAPES wordmark to the space under the intro: full width, but never taller than the room left.
const capRatio = () => {
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.font = `100 100px 'Big Shoulders Display'`;
  const m = ctx.measureText('MINDSCAPES');
  const r = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / 100;
  return r > 0.3 ? r : 0.8;
};
function fitWord() {
  const col = word.parentElement!, outer = col.parentElement!;
  const row = col.firstElementChild as HTMLElement, head = outer.firstElementChild as HTMLElement;
  word.style.fontSize = '100px';
  word.style.width = 'max-content';
  const w = word.getBoundingClientRect().width;
  word.style.width = '';
  const gap = parseFloat(getComputedStyle(col).rowGap) || 0;
  const bottom = parseFloat(getComputedStyle(word).paddingBottom) || 0;
  const freeH = outer.clientHeight - head.offsetHeight - row.offsetHeight - gap - bottom - 40;
  const byW = (100 * col.clientWidth * 0.92) / w;
  const byH = Math.max(40, Math.min(freeH, innerHeight * 0.3)) / capRatio();
  word.style.fontSize = Math.min(byW, byH) + 'px';
}
fitWord();
document.fonts?.ready.then(fitWord);
