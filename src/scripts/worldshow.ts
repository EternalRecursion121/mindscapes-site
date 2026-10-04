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
}

type LoadedImage = HTMLImageElement & { _ok?: boolean };

const CYCLE_SECONDS = 12;
const GLITCH_INTENSITY = 1;
// Scales each world's hue wash; the multiply shade (darkening) is unaffected.
const TINT_STRENGTH = 0.5;
const GLYPHS = '░▒▓<>/\\|_-=+*#%01ΔΣΨλ';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export class WorldShow {
  canvas = $<HTMLCanvasElement>('canvas');
  word = $<HTMLElement>('word');
  bar = $<HTMLElement>('bar');
  nameEl = $<HTMLElement>('name');
  clockEl = $<HTMLElement>('clock');

  bufA = document.createElement('canvas');
  bufB = document.createElement('canvas');
  small = document.createElement('canvas');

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
  wordGlitched = false;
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
      img.onload = () => { img!._ok = true; };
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
    const ctx = document.createElement('canvas').getContext('2d')!;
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
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.W = Math.round(c.clientWidth * dpr);
    this.H = Math.round(c.clientHeight * dpr);
    for (const k of [c, this.bufA, this.bufB]) { k.width = this.W; k.height = this.H; }
    this.preload();
    this.fitWord();
  }

  drawCover(ctx: CanvasRenderingContext2D, i: number, now: number) {
    const img = this.image(i);
    ctx.fillStyle = '#07080a';
    ctx.fillRect(0, 0, this.W, this.H);
    if (!img._ok) return;
    const age = Math.min(1, (now - (i === this.cur ? this.wStart : now)) / 20000);
    const sc = Math.max(this.W / img.width, this.H / img.height) * (1.03 + 0.07 * age);
    const w = img.width * sc, h = img.height * sc;
    const dir = i % 2 ? 1 : -1;
    const x = (this.W - w) / 2 + dir * age * this.W * 0.012;
    const y = (this.H - h) / 2 - age * this.H * 0.01;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, x, y, w, h);
    const wd = this.worlds[i];
    ctx.globalCompositeOperation = 'color'; ctx.globalAlpha = wd.k * TINT_STRENGTH; ctx.fillStyle = wd.tint; ctx.fillRect(0, 0, this.W, this.H);
    ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.4; ctx.fillStyle = wd.shade; ctx.fillRect(0, 0, this.W, this.H);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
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
    const g: Glitch = { start: performance.now(), dur: 1100, from: this.cur, to: next, swapped: false };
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
    const ctx = this.canvas.getContext('2d')!;
    const { bar, word } = this;
    if (!this.glitch && now > this.nextAt) this.startGlitch();

    if (!this.glitch) {
      this.drawCover(ctx, this.cur, now);
      bar.style.width = Math.min(100, ((now - this.wStart) / (this.nextAt - this.wStart)) * 100) + '%';
      if (this.wordGlitched) { word.style.transform = ''; word.style.textShadow = ''; this.wordGlitched = false; }
      return;
    }

    const g = this.glitch, t = Math.min(1, (now - g.start) / g.dur);
    if (t >= 0.5 && !g.swapped) { g.swapped = true; this.cur = g.to; this.wStart = now; }
    const k = Math.pow(Math.sin(Math.PI * t), 0.6) * GLITCH_INTENSITY;
    const r = this.rng(Math.floor(now / 55) * 7919 + g.start);
    const A = this.bufA, B = this.bufB;
    this.drawCover(A.getContext('2d')!, g.from, now);
    this.drawCover(B.getContext('2d')!, g.to, now);

    // Pixelate whichever world is dominant, occasionally flashing the other.
    const base = (t < 0.5) !== (r() < 0.12 * k) ? A : B;
    const bs = Math.max(1, Math.round(k * k * 42 * (0.6 + r() * 0.8)));
    if (bs > 2) {
      const sw = Math.max(1, Math.ceil(this.W / bs)), sh = Math.max(1, Math.ceil(this.H / bs));
      this.small.width = sw; this.small.height = sh;
      const sctx = this.small.getContext('2d')!;
      sctx.imageSmoothingEnabled = true;
      sctx.drawImage(base, 0, 0, sw, sh);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.small, 0, 0, this.W, this.H);
    } else {
      ctx.drawImage(base, 0, 0);
    }

    // Horizontal slice displacement.
    const n = Math.floor(3 + k * 22);
    for (let i = 0; i < n; i++) {
      const y = r() * this.H, h = 2 + r() * this.H * 0.07 * k, src = r() < 0.5 ? A : B;
      const dx = (r() - 0.5) * this.W * 0.18 * k;
      ctx.drawImage(src, 0, y, this.W, h, dx, y, this.W, h);
    }

    // Tinted scan bands.
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < Math.floor(k * 6); i++) {
      ctx.fillStyle = this.rgba(this.worlds[r() < 0.5 ? g.from : g.to].tint, 0.3);
      ctx.fillRect(0, r() * this.H, this.W, 1 + r() * 24 * k);
    }
    if (r() < 0.25 * k) { ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(0, r() * this.H, this.W, 1); }
    ctx.globalCompositeOperation = 'source-over';

    this.wordGlitched = true;
    const o = k * 7;
    word.style.transform = `translate(${(r() - 0.5) * k * 18}px, 0) skewX(${(r() - 0.5) * k * 6}deg)`;
    word.style.textShadow = `${o}px 0 ${this.rgba(this.worlds[g.from].tint, 0.8)}, ${-o}px 0 ${this.rgba(this.worlds[g.to].tint, 0.8)}`;
    bar.style.width = t < 0.5 ? '100%' : '0%';

    if (t >= 1) {
      this.glitch = null;
      this.nextAt = now + this.cycleMs();
      this.nameEl.textContent = this.worlds[this.cur].name;
      clearInterval(this.scr);
    }
  };
}
