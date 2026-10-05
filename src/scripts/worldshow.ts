import { look } from './look';

export interface World {
  src: string;
  srcM: string;
  name: string;
  tint: string;
  shade: string;
  k: number;
}

interface Glitch {
  start: number;
  dur: number;
  from: number;
  to: number;
  swapped: boolean;
  bucket: number;
}

type LoadedImage = HTMLImageElement & { _ok?: boolean };

const CYCLE_SECONDS = 12;
const GLITCH_INTENSITY = 1;
const GLYPHS = '░▒▓<>/\\|_-=+*#%01ΔΣΨλ';
// Glitch randomness changes every GLITCH_STEP ms, so frames in between are skipped.
const GLITCH_STEP = 55;
// The world art is ~1456px on its long side; rendering the canvas much larger adds cost, not detail.
const MAX_CANVAS_EDGE = 1600;
const CACHE_SIZE = 3;
// The idle drift moves well under a pixel per frame, so it only needs updating this often.
const IDLE_FPS = 10;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = () => document.createElement('canvas');

export class WorldShow {
  canvas = $<HTMLCanvasElement>('canvas');
  word = $<HTMLElement>('word');
  bar = $<HTMLElement>('bar');
  nameEl = $<HTMLElement>('name');
  clockEl = $<HTMLElement>('clock');

  bufA = canvas();
  bufB = canvas();
  small = canvas();
  // Scratch buffers for lens post-processing.
  lensBuf = canvas();
  chanBuf = canvas();
  bloomBuf = canvas();

  // Finished frames (image + tint + lens) per world, so idle frames cost nothing to redraw.
  graded = new Map<number, HTMLCanvasElement>();
  // The idle frame on the main canvas is stale and must be redrawn.
  dirty = true;
  lastIdle = 0;

  // Images are created on first use so a phone only downloads portrait art and a desktop only landscape.
  imgsD: (LoadedImage | undefined)[] = [];
  imgsM: (LoadedImage | undefined)[] = [];

  W = 0;
  H = 0;
  cur: number;
  t0 = performance.now();
  wStart = this.t0;
  nextAt: number;
  glitch: Glitch | null = null;
  scr?: number;
  raf = 0;

  constructor(private worlds: World[]) {
    const n = worlds.length;
    this.cur = Math.floor(Math.random() * n);
    this.nextAt = this.t0 + this.cycleMs();
    $('seed').textContent = '0x' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0');
    this.nameEl.textContent = worlds[this.cur].name;

    window.addEventListener('resize', () => this.resize());
    this.resize();
    document.fonts?.ready.then(() => this.fitWord());
    $('skip').addEventListener('click', () => this.startGlitch());

    this.raf = requestAnimationFrame(this.loop);
    setInterval(() => {
      const s = Math.floor((performance.now() - this.t0) / 1000);
      const p = (x: number) => String(x).padStart(2, '0');
      this.clockEl.textContent = `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
    }, 1000);
  }

  get portrait() {
    return this.H > this.W * 1.05;
  }

  image(i: number): LoadedImage {
    const set = this.portrait ? this.imgsM : this.imgsD;
    let img = set[i];
    if (!img) {
      img = new Image() as LoadedImage;
      img.decoding = 'async';
      img.onload = () => { img!._ok = true; this.dirty = true; };
      img.src = this.portrait ? this.worlds[i].srcM : this.worlds[i].src;
      set[i] = img;
    }
    return img;
  }

  preload() {
    // Current world first, then the rest in the background.
    this.image(this.cur);
    const rest = () => this.worlds.forEach((_, i) => this.image(i));
    'requestIdleCallback' in window ? requestIdleCallback(rest) : setTimeout(rest, 1500);
  }

  cycleMs() {
    return CYCLE_SECONDS * 1000 * (0.75 + Math.random() * 0.5);
  }

  // Height of the wordmark's capitals as a fraction of font size (Big Shoulders caps overflow the 0.74 line box).
  capRatio() {
    const ctx = canvas().getContext('2d')!;
    ctx.font = `100 100px 'Big Shoulders Display'`;
    const m = ctx.measureText('MINDSCAPES');
    const r = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / 100;
    return r > 0.3 ? r : 0.8;
  }

  fitWord() {
    const el = this.word;
    const col = el.parentElement!, outer = col.parentElement!;
    const row = col.firstElementChild as HTMLElement, head = outer.firstElementChild as HTMLElement;
    el.style.fontSize = '100px';
    el.style.width = 'max-content';
    const w = el.getBoundingClientRect().width;
    el.style.width = '';
    const avail = col.clientWidth * 0.92;
    const gap = parseFloat(getComputedStyle(col).rowGap) || 0;
    const bottom = parseFloat(getComputedStyle(el).paddingBottom) || 0;
    // Space left for the wordmark, keeping clear air above it.
    const freeH = outer.clientHeight - head.offsetHeight - row.offsetHeight - gap - bottom - 40;
    const byW = (100 * avail) / w;
    const byH = Math.max(40, Math.min(freeH, window.innerHeight * 0.3)) / this.capRatio();
    el.style.fontSize = Math.min(byW, byH) + 'px';
  }

  resize() {
    const c = this.canvas;
    const cw = c.clientWidth, ch = c.clientHeight;
    const scale = Math.min(window.devicePixelRatio || 1, 1.5, MAX_CANVAS_EDGE / Math.max(cw, ch, 1));
    this.W = Math.round(cw * scale);
    this.H = Math.round(ch * scale);
    for (const k of [c, this.bufA, this.bufB, this.lensBuf, this.chanBuf]) { k.width = this.W; k.height = this.H; }
    this.invalidate();
    this.preload();
    this.fitWord();
  }

  invalidate() {
    this.graded.clear();
    this.dirty = true;
  }

  // World i rendered once at cover size with tint and lens applied; null until its image has loaded.
  gradedFrame(i: number): HTMLCanvasElement | null {
    const hit = this.graded.get(i);
    if (hit) {
      this.graded.delete(i);
      this.graded.set(i, hit);
      return hit;
    }
    const img = this.image(i);
    if (!img._ok) return null;
    const out = canvas();
    out.width = this.W;
    out.height = this.H;
    const ctx = out.getContext('2d')!;
    const sc = Math.max(this.W / img.width, this.H / img.height);
    const w = img.width * sc, h = img.height * sc;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, (this.W - w) / 2, (this.H - h) / 2, w, h);
    this.applyTint(ctx, this.worlds[i]);
    this.applyLens(ctx, out);
    this.graded.set(i, out);
    if (this.graded.size > CACHE_SIZE) this.graded.delete(this.graded.keys().next().value!);
    return out;
  }

  // Slow drift-and-zoom over a world's life: scale and offset (as fractions of the frame).
  drift(i: number, age: number) {
    const dir = i % 2 ? 1 : -1;
    return { s: 1.03 + 0.07 * age, x: dir * age * 0.012, y: -age * 0.01 };
  }

  age(now: number) {
    return Math.min(1, (now - this.wStart) / 20000);
  }

  // Draw a world's finished frame with its drift baked in (used for glitch sources).
  drawDrifted(ctx: CanvasRenderingContext2D, i: number, age: number) {
    const { W, H } = this;
    ctx.fillStyle = '#07080a';
    ctx.fillRect(0, 0, W, H);
    const g = this.gradedFrame(i);
    if (!g) return;
    const d = this.drift(i, age);
    const w = W * d.s, h = H * d.s;
    ctx.drawImage(g, (W - w) / 2 + d.x * W, (H - h) / 2 + d.y * H, w, h);
  }

  fill(ctx: CanvasRenderingContext2D, op: GlobalCompositeOperation, style: string | CanvasGradient, alpha = 1) {
    ctx.globalCompositeOperation = op;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = style;
    ctx.fillRect(0, 0, this.W, this.H);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  // Hue wash ('color' blend) plus a darkening shade ('multiply'), shaped by the current tint mode.
  applyTint(ctx: CanvasRenderingContext2D, wd: World) {
    const { W, H } = this;
    const a = wd.k * look.tintStrength;
    const stops = (g: CanvasGradient, hex: string, pts: [number, number][]) => {
      for (const [at, alpha] of pts) g.addColorStop(at, this.rgba(hex, Math.min(1, alpha)));
      return g;
    };
    switch (look.tint) {
      case 'natural':
        return;
      case 'flat':
        this.fill(ctx, 'color', wd.tint, a);
        this.fill(ctx, 'multiply', wd.shade, 0.4);
        return;
      case 'gradient': {
        // Washed at the top and bottom where the text sits; the middle keeps its own colour.
        const lin = () => ctx.createLinearGradient(0, 0, 0, H);
        this.fill(ctx, 'color', stops(lin(), wd.tint, [[0, a], [0.3, 0], [0.55, 0], [1, a * 1.4]]));
        this.fill(ctx, 'multiply', stops(lin(), wd.shade, [[0, 0.5], [0.35, 0.08], [0.6, 0.08], [1, 0.6]]));
        return;
      }
      case 'radial': {
        // Clear centre, tinted periphery.
        const r = Math.hypot(W, H) * 0.6;
        const rad = () => ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, r);
        this.fill(ctx, 'color', stops(rad(), wd.tint, [[0, 0], [0.4, 0], [1, a * 1.4]]));
        this.fill(ctx, 'multiply', stops(rad(), wd.shade, [[0, 0.05], [0.45, 0.1], [1, 0.65]]));
        return;
      }
    }
  }

  applyLens(ctx: CanvasRenderingContext2D, src: HTMLCanvasElement) {
    if (look.lens === 'chromatic') this.chromatic(ctx, src);
    else if (look.lens === 'bloom') this.bloom(ctx, src, false);
    else if (look.lens === 'anamorphic') this.bloom(ctx, src, true);
  }

  // Split RGB channels and scale each slightly differently from the centre, so colour fringes grow towards the edges.
  chromatic(ctx: CanvasRenderingContext2D, src: HTMLCanvasElement) {
    const { W, H } = this;
    const l = this.lensBuf.getContext('2d')!, c = this.chanBuf.getContext('2d')!;
    l.globalCompositeOperation = 'copy';
    l.drawImage(src, 0, 0);
    this.fill(ctx, 'copy', '#000');
    for (const [col, s] of [['#ff0000', 1.009], ['#00ff00', 1.0045], ['#0000ff', 1]] as const) {
      const w = W * s, h = H * s;
      c.globalCompositeOperation = 'copy';
      c.drawImage(this.lensBuf, (W - w) / 2, (H - h) / 2, w, h);
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = col;
      c.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(this.chanBuf, 0, 0);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // Glow from the highlights: blur a tiny copy, square it to keep only bright areas, screen it back.
  // `streak` squashes the copy horizontally for anamorphic-style flares.
  bloom(ctx: CanvasRenderingContext2D, src: HTMLCanvasElement, streak: boolean) {
    const { W, H } = this;
    const b = this.bloomBuf, x = b.getContext('2d')!;
    const bw = streak ? 14 : Math.ceil(W / 12), bh = streak ? Math.ceil(H / 4) : Math.ceil(H / 12);
    if (b.width !== bw || b.height !== bh) { b.width = bw; b.height = bh; }
    x.globalCompositeOperation = 'copy';
    x.imageSmoothingEnabled = true;
    x.filter = streak ? 'none' : 'blur(1.5px)';
    x.drawImage(src, 0, 0, bw, bh);
    x.filter = 'none';
    x.globalCompositeOperation = 'multiply';
    x.drawImage(b, 0, 0);
    if (streak) { x.fillStyle = '#9db8ff'; x.fillRect(0, 0, bw, bh); }
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = streak ? 0.8 : 0.6;
    ctx.drawImage(b, 0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  rgba(hex: string, a: number) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  }

  rng(seed: number) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  startGlitch(next?: number) {
    if (this.glitch) return;
    if (next == null) {
      const n = this.worlds.length;
      do { next = Math.floor(Math.random() * n); } while (n > 1 && next === this.cur);
    }
    const now = performance.now();
    const g: Glitch = { start: now, dur: 1100, from: this.cur, to: next, swapped: false, bucket: -1 };
    // Freeze both worlds into the glitch buffers once; their drift is imperceptible over the 1.1s glitch.
    this.drawDrifted(this.bufA.getContext('2d')!, g.from, this.age(now));
    this.drawDrifted(this.bufB.getContext('2d')!, g.to, 0);
    this.canvas.style.transform = '';
    this.glitch = g;
    clearInterval(this.scr);
    const target = this.worlds[next].name;
    this.scr = window.setInterval(() => {
      if (this.glitch !== g) { clearInterval(this.scr); return; }
      const t = (performance.now() - g.start) / g.dur;
      const reveal = Math.max(0, (t - 0.45) / 0.55);
      const src = t < 0.5 ? this.worlds[g.from].name : target;
      this.nameEl.textContent = src
        .split('')
        .map((ch, k) => (ch === ' ' ? ' ' : k / src.length < reveal ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
        .join('');
    }, 45);
  }

  loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    if (!this.W) return;
    if (!this.glitch && now > this.nextAt) this.startGlitch();
    if (this.glitch) this.glitchFrame(now);
    else this.idleFrame(now);
  };

  // Idle: the finished frame is drawn once; the drift is a CSS transform, which the compositor handles.
  idleFrame(now: number) {
    if (!this.dirty && now - this.lastIdle < 1000 / IDLE_FPS) return;
    this.lastIdle = now;
    if (this.dirty) {
      const ctx = this.canvas.getContext('2d')!;
      const g = this.gradedFrame(this.cur);
      ctx.fillStyle = '#07080a';
      ctx.fillRect(0, 0, this.W, this.H);
      if (g) { ctx.drawImage(g, 0, 0); this.dirty = false; }
    }
    const d = this.drift(this.cur, this.age(now));
    this.canvas.style.transform = `translate(${d.x * 100}%, ${d.y * 100}%) scale(${d.s})`;
    this.bar.style.width = Math.min(100, ((now - this.wStart) / (this.nextAt - this.wStart)) * 100) + '%';
  }

  glitchFrame(now: number) {
    const g = this.glitch!, t = Math.min(1, (now - g.start) / g.dur);
    if (t >= 0.5 && !g.swapped) { g.swapped = true; this.cur = g.to; this.wStart = now; }

    if (t >= 1) {
      this.glitch = null;
      this.nextAt = now + this.cycleMs();
      this.nameEl.textContent = this.worlds[this.cur].name;
      clearInterval(this.scr);
      this.word.style.transform = '';
      this.word.style.textShadow = '';
      this.dirty = true;
      this.idleFrame(now);
      return;
    }

    // Nothing changes between random steps, so skip those frames.
    const bucket = Math.floor(now / GLITCH_STEP);
    if (bucket === g.bucket) return;
    g.bucket = bucket;

    const ctx = this.canvas.getContext('2d')!;
    const { W, H, word, bar } = this;
    const k = Math.pow(Math.sin(Math.PI * t), 0.6) * GLITCH_INTENSITY;
    const r = this.rng(bucket * 7919 + g.start);
    const A = this.bufA, B = this.bufB;

    // Pixelate whichever world is dominant, occasionally flashing the other.
    const base = (t < 0.5) !== (r() < 0.12 * k) ? A : B;
    const bs = Math.max(1, Math.round(k * k * 42 * (0.6 + r() * 0.8)));
    if (bs > 2) {
      const sw = Math.max(1, Math.ceil(W / bs)), sh = Math.max(1, Math.ceil(H / bs));
      if (this.small.width !== sw || this.small.height !== sh) { this.small.width = sw; this.small.height = sh; }
      const sctx = this.small.getContext('2d')!;
      sctx.imageSmoothingEnabled = true;
      sctx.drawImage(base, 0, 0, sw, sh);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.small, 0, 0, W, H);
    } else {
      ctx.drawImage(base, 0, 0);
    }

    // Horizontal slice displacement.
    const n = Math.floor(3 + k * 22);
    for (let i = 0; i < n; i++) {
      const y = r() * H, h = 2 + r() * H * 0.07 * k, src = r() < 0.5 ? A : B;
      const dx = (r() - 0.5) * W * 0.18 * k;
      ctx.drawImage(src, 0, y, W, h, dx, y, W, h);
    }

    // Tinted scan bands.
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < Math.floor(k * 6); i++) {
      ctx.fillStyle = this.rgba(this.worlds[r() < 0.5 ? g.from : g.to].tint, 0.3);
      ctx.fillRect(0, r() * H, W, 1 + r() * 24 * k);
    }
    if (r() < 0.25 * k) { ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(0, r() * H, W, 1); }
    ctx.globalCompositeOperation = 'source-over';

    const o = k * 7;
    word.style.transform = `translate(${(r() - 0.5) * k * 18}px, 0) skewX(${(r() - 0.5) * k * 6}deg)`;
    word.style.textShadow = `${o}px 0 ${this.rgba(this.worlds[g.from].tint, 0.8)}, ${-o}px 0 ${this.rgba(this.worlds[g.to].tint, 0.8)}`;
    bar.style.width = t < 0.5 ? '100%' : '0%';
  }
}
