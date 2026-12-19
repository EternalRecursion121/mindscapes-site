/* Live figures for the Zero post, in xide.quest's house style: white, black ink, monospace, 1px lines.
   Each <figure class="live" data-sketch="NN"> gets a p5 canvas; data comes from <script id="dNN" type="application/json">.
   Every live figure shows the same data as its static version (no new numbers). */
(function () {
  const INK = 0, MID = 120, LIGHT = 200, FAINT = 236;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const data = id => JSON.parse(document.getElementById(id).textContent);
  const clean = s => s.replace(/^\s+/, '').replace(/\n/g, '↵');
  const pct = x => { const v = x * 100; return (v >= 10 ? v.toFixed(0) : v.toFixed(1)) + '%'; };
  const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 3);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // word-wrap text into lines that fit width w (p5 instance p, current font settings)
  function wrap(p, text, w) {
    const out = []; let line = '';
    for (const word of text.split(' ')) {
      const t = line ? line + ' ' + word : word;
      if (p.textWidth(t) > w && line) { out.push(line); line = word; } else line = t;
    }
    if (line) out.push(line);
    return out;
  }

  // draw text wrapped to width w from (x, y); returns the y of the next line
  function para(p, text, x, y, w, lh) {
    wrap(p, text, w).forEach(l => { p.text(l, x, y); y += lh; });
    return y;
  }

  // shorten s with '…' until it fits width w (current font settings)
  function fit(p, s, w) {
    if (p.textWidth(s) <= w) return s;
    while (s.length > 1 && p.textWidth(s + '…') > w) s = s.slice(0, -1);
    return s + '…';
  }

  // start/stop a sketch as it scrolls in and out of view
  function watch(p, el, onFirst) {
    if (!('IntersectionObserver' in window)) { if (onFirst) onFirst(); p.loop(); return; }
    // the clock starts the first time a fair part of the figure is on screen, so an animation is not over before it is seen
    const thr = Math.min(0.25, (window.innerHeight * 0.4) / Math.max(1, el.clientHeight || 1));
    let seen = false;
    new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) { p.noLoop(); return; }
      if (!seen) { if (e.intersectionRatio < thr - 1e-3) return; seen = true; if (onFirst) onFirst(); }
      p.loop();
    }), {threshold: [0, thr, 0.5, 1]}).observe(el);
  }

  // figures drawn at once (no animation): their motion showed nothing (xi 5 Nov: "some of the figures animations serve no
  // actual use / are a bit weird / confusing"). Motion is kept only where it shows something happening: an edit being made
  // (07, 08, 09), the models writing (12, 13, 14, 15, 19), the explainer's steps (00), the switch between two readings (20).
  const STILL = new Set(['01', '02', '03', '04', '05', '16', '06', '10', '11', '17', '18', '21', '22', '23', '24', '25', '27']);

  const sketches = {};

  /* rich text: segs = [[text, style], …], style one of '', 'b' (bold), 'mark' (grey patch), 'inv' (white on black),
     'box' (outlined), 'u' (underlined), 'bu' (bold, underlined), 'dim' (grey ink), 'tag' (small grey outline);
     opts.patches = {style: [r, g, b]} gives a style a coloured patch behind it, spaces included. Wraps at spaces inside segments; draws from (x, y); returns
     the y of the next line. With draw = false it only measures. n = how many characters to show (typing). */
  function rich(p, segs, x, y, w, lh, opts = {}) {
    const words = [];   // [text, style, spaceBefore]
    segs.forEach(([s, st]) => {
      const parts = String(s).split(/( +)/);
      parts.forEach(t => { if (t === '') return; if (/^ +$/.test(t)) words.push([' ', st, true]); else words.push([t, st, false]); });
    });
    const lines = [[]]; let lw = 0;
    const BOLDS = ['b', 'inv', 'box', 'markb', 'bu'], PATCH = opts.patches || {};
    const width = (t, st) => { p.textStyle(BOLDS.includes(st) ? p.BOLD : p.NORMAL); const v = p.textWidth(t); p.textStyle(p.NORMAL); return v; };
    for (let i = 0; i < words.length; i++) {
      const [t, st, sp] = words[i];
      if (sp) { if (lines[lines.length - 1].length) { lines[lines.length - 1].push([' ', st]); lw += width(' ', st); } continue; }
      const tw = width(t, st);
      if (lw + tw > w && lines[lines.length - 1].length) {
        const L = lines[lines.length - 1]; while (L.length && L[L.length - 1][0] === ' ') { L.pop(); }
        lines.push([]); lw = 0;
      }
      if (tw > w) {   // one long token: cut it
        let s = t; while (s.length) { let k = s.length; while (k > 1 && width(s.slice(0, k), st) > w - lw) k--; lines[lines.length - 1].push([s.slice(0, k), st]); s = s.slice(k); if (s.length) { lines.push([]); lw = 0; } else lw += width(lines[lines.length - 1].slice(-1)[0][0], st); }
        continue;
      }
      lines[lines.length - 1].push([t, st]); lw += tw;
    }
    if (opts.draw === false) return y + lines.length * lh;
    let left = opts.n == null ? Infinity : opts.n;
    const ink = opts.ink == null ? INK : opts.ink;
    for (const L of lines) {
      // backgrounds first, one rect per run of the same style on this line (no seams between words)
      const asc = p.textAscent(), dsc = p.textDescent();
      { let cx = x, lft = left, run = null;
        const flush = () => { if (!run) return; p.noStroke(); p.fill(...run.col); p.rect(run.x0 - run.pad, y - asc - 1, run.x1 - run.x0 + run.pad * 2, asc + dsc + 2); run = null; };
        for (const [t, st] of L) {
          if (lft <= 0) break;
          const sv = t.slice(0, Math.max(0, lft)); lft -= t.length;
          const tw = width(sv, st), col = PATCH[st] ? PATCH[st] : st === 'inv' ? [INK, INK, INK] : null, pad = st === 'inv' ? 2 : 1;
          const trailing = t === ' ';
          if (col && run && run.st === st) run.x1 = cx + tw;
          else { flush(); if (col && !trailing) run = {st, col, pad, x0: cx, x1: cx + tw}; }
          cx += tw;
        }
        flush(); }
      let cx = x;
      for (const [t, st] of L) {
        if (left <= 0) break;
        const s = t.slice(0, Math.max(0, left)); left -= t.length;
        const tw = width(s, st);
        p.noStroke();
        if ((st === 'mark' || st === 'markb') && t !== ' ') { p.fill(FAINT - 14); p.rect(cx - 1, y - asc - 1, tw + 2, asc + dsc + 2); }
        if (st === 'tag' && t !== ' ') { p.noFill(); p.stroke(LIGHT); p.strokeWeight(1); p.rect(cx - 2.5, y - asc + 1, tw + 5, asc + dsc - 1, 3); p.noStroke(); }
        if (st === 'box' && t !== ' ') { p.noFill(); p.stroke(INK); p.strokeWeight(1); p.rect(cx - 2.5, y - asc - 1.5, tw + 5, asc + dsc + 3); p.noStroke(); }
        p.fill(st === 'inv' ? 255 : st === 'dim' || st === 'tag' ? MID : ink);
        p.textStyle(BOLDS.includes(st) ? p.BOLD : p.NORMAL);
        p.text(s, cx, y);
        if ((st === 'u' || st === 'bu') && t !== ' ') { p.stroke(INK); p.strokeWeight(st === 'bu' ? 2 : 1); p.line(cx, y + 3, cx + tw, y + 3); p.noStroke(); }
        p.textStyle(p.NORMAL);
        cx += tw;
      }
      y += lh;
    }
    return y;
  }

  /* split text into rich segments, marking every case-insensitive whole-word hit of word(s) with style st */
  function marks(text, words, st = 'mark') {
    if (!words || !words.length) return [[text, '']];
    const esc = words.map(w => w.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).filter(Boolean);
    const re = new RegExp('(' + esc.join('|') + ')', 'gi');
    const out = []; let k = 0, m;
    while ((m = re.exec(text))) { if (m.index > k) out.push([text.slice(k, m.index), '']); out.push([m[0], st]); k = m.index + m[0].length; }
    if (k < text.length) out.push([text.slice(k), '']);
    return out;
  }

  /* fig(spec): a p5 sketch with the shared plumbing (size from the column, height measured from the finished
     frame over every state, lazy start, tap targets, optional scrub). spec:
       init(c)            once, before the first layout (load data into c)
       states(c)          list of functions that set a state, to measure the tallest frame (default: one)
       scene(c, t)        draw one frame at time t ms (Infinity = finished); return the y below the last thing drawn
       anim               ms the intro animation lasts (0 = static); loop: ms to wait, then restart (cycling)
       tap(c, x, y)       optional, after the hit targets
       scrub(c, x, y)     optional, pointer moved / dragged over the canvas
     c: {p, el, W, H, fs, lh, t0, hit(x, y, w, h, fn)} */
  function fig(spec) {
    return el => p => {
      const c = {p, el, W: 300, H: 100, fs: 13, lh: 20, t0: 0, hits: [], measuring: false};
      const fig_ = el.closest && el.closest('figure'), still = !!(fig_ && STILL.has(fig_.dataset.sketch));
      const A = () => still ? 0 : typeof spec.anim === 'function' ? spec.anim(c) : spec.anim;
      const LP = () => still ? 0 : typeof spec.loop === 'function' ? spec.loop(c) : spec.loop;
      c.hit = (x, y, w, h, fn) => { if (!c.measuring) c.hits.push({x, y, w, h, fn}); };
      c.redraw = () => { if (p.isLooping()) return; p.redraw(); };
      c.restart = () => { c.t0 = p.millis(); p.loop(); };
      c.relayout = () => { layout(); p.resizeCanvas(c.W, c.H); };
      function layout() {
        c.W = Math.max(200, Math.floor(el.clientWidth)); c.fs = c.W < 420 ? 12 : 14; c.lh = Math.round(c.fs * 1.6);
        c.narrow = c.W < 560;
        p.textFont('monospace'); p.textSize(c.fs);
        if (spec.layout) spec.layout(c);
        c.measuring = true; let yMax = 0;
        const st = spec.states ? spec.states(c) : [() => {}];
        st.forEach(f => { f(); p.push(); yMax = Math.max(yMax, spec.scene(c, Infinity)); p.pop(); });
        if (spec.restore) spec.restore(c);
        c.measuring = false;
        c.H = Math.ceil(yMax - c.lh + p.textDescent() + 6);
      }
      p.setup = () => {
        if (spec.init) spec.init(c);
        p.createCanvas(10, 10).parent(el); layout(); p.resizeCanvas(c.W, c.H);
        c.t0 = p.millis();
        p.noLoop();
        if (A() && !reduce) watch(p, el, () => { c.t0 = p.millis(); });
      };
      let lastW = 0;
      p.windowResized = () => { const w = Math.floor(el.clientWidth); if (w === lastW || w < 50) return; lastW = w; layout(); p.resizeCanvas(c.W, c.H); c.redraw(); };
      const inside = () => p.mouseX >= 0 && p.mouseY >= 0 && p.mouseX <= c.W && p.mouseY <= c.H;
      p.mousePressed = () => {
        if (!inside()) return;
        for (const h of c.hits.slice().reverse()) if (p.mouseX >= h.x && p.mouseX <= h.x + h.w && p.mouseY >= h.y && p.mouseY <= h.y + h.h) { h.fn(); c.redraw(); return; }
        if (spec.tap) { spec.tap(c, p.mouseX, p.mouseY); c.redraw(); }
        if (spec.scrub) { spec.scrub(c, p.mouseX, p.mouseY); c.redraw(); }
      };
      p.mouseDragged = () => { if (spec.scrub && inside()) { spec.scrub(c, p.mouseX, p.mouseY); c.redraw(); } };
      p.mouseMoved = () => { if (spec.scrub && inside() && !('ontouchstart' in window)) { spec.scrub(c, p.mouseX, p.mouseY); c.redraw(); } };
      p.draw = () => {
        p.background(255); c.hits = [];
        p.textFont('monospace'); p.textSize(c.fs); p.textStyle(p.NORMAL); p.textAlign(p.LEFT); p.noStroke(); p.fill(INK);
        let t = reduce || !A() ? Infinity : p.millis() - c.t0;
        if (LP() && t > A() + LP()) { c.t0 = p.millis(); t = 0; if (spec.next) spec.next(c); }
        spec.scene(c, t);
        if (!A() || (!LP() && t > A())) p.noLoop();
      };
    };
  }

  /* the chat as its tokens, wrapped to width w from (x, y): (start)/(end) for the chat markers, ↵ for a newline;
     opts.mark = indices drawn white on black (the read point), opts.dim = indices in grey, opts.label(i) = override text.
     Returns the y of the next line. */
  function tokLabel(t) { return t === '<|im_start|>' ? '(start)' : t === '<|im_end|>' ? '(end)' : t === '\n' ? '↵' : String(t).replace(/^ /, '').replace(/\n/g, '↵'); }
  function strip(p, tokens, x, y, w, lh, opts = {}) {
    const mark = new Set(opts.mark || []), dim = new Set(opts.dim || []), gap = p.textWidth(' ');
    let cx = x;
    tokens.forEach((t, i) => {
      const s = opts.label && opts.label(i) != null ? opts.label(i) : tokLabel(t), tw = p.textWidth(s);
      if (cx + tw > x + w && cx > x) { cx = x; y += lh * 1.15; }
      if (mark.has(i)) { p.fill(INK); p.rect(cx - 2, y - p.textAscent() - 1, tw + 4, p.textAscent() + p.textDescent() + 2); p.fill(255); p.textStyle(p.BOLD); }
      else p.fill(dim.has(i) || /^\(/.test(s) ? MID : INK);
      p.text(s, cx, y); p.textStyle(p.NORMAL);
      cx += tw + gap * 1.4;
    });
    return y + lh;
  }

  /* where a reading is taken: the last chat tokens (labels) with the read one white on black, and the 34 layers with the read
     layer black. read and layer may be fractional (the marks slide between them). Returns the y of the next line. */
  function marker(p, labels, read, layer, x, y, w, lh, fs) {
    const gap = p.textWidth(' ') * 1.4; let cx = x;
    p.fill(MID); p.text('…', cx, y); cx += p.textWidth('…') + gap;
    const xs = labels.map(s => { const a = cx; cx += p.textWidth(s) + gap; return [a, p.textWidth(s)]; });
    const r0 = Math.floor(read), r1 = Math.min(labels.length - 1, r0 + 1), f = read - r0;
    const rx = xs[r0][0] + (xs[r1][0] - xs[r0][0]) * f, rw = xs[r0][1] + (xs[r1][1] - xs[r0][1]) * f;
    p.fill(INK); p.rect(rx - 3, y - p.textAscent() - 2, rw + 6, p.textAscent() + p.textDescent() + 4);
    labels.forEach((s, i) => {
      const on = Math.abs(i - read) < 0.5;
      p.fill(on ? 255 : MID); p.textStyle(on ? p.BOLD : p.NORMAL); p.text(s, xs[i][0], y); p.textStyle(p.NORMAL);
    });
    y += lh * 1.25;
    const outW = p.textWidth('out') + 4, cw = (w - outW - fs) / 34, Lr = Math.round(layer);
    for (let m = 0; m < 34; m++) { p.fill(m === Lr ? INK : FAINT); p.rect(x + m * cw + 0.5, y - fs * 0.75, cw - 1, fs * 0.75); }
    p.noFill(); p.stroke(INK); p.strokeWeight(1); p.rect(x + layer * cw - 0.5, y - fs * 0.75 - 1.5, cw + 1, fs * 0.75 + 3);
    p.stroke(LIGHT); p.rect(x + 34 * cw + fs, y - fs * 0.75, outW - 1, fs * 0.75); p.noStroke();
    y += lh * 0.85;
    const tick = m => { const tx = x + m * cw + cw / 2; return tx; };
    p.textAlign(p.CENTER);
    [0, 8, 16, 24, 33].filter(m => Math.abs(m - Lr) > 3).forEach(m => { p.fill(MID); p.text(m, tick(m), y); });
    p.fill(INK); p.textStyle(p.BOLD); p.text(Lr, tick(Lr), y); p.textStyle(p.NORMAL);
    p.fill(MID); p.text('out', x + 34 * cw + fs + outW / 2, y);
    p.textAlign(p.LEFT);
    return y + lh;
  }

  /* the selected words as chips, struck out one by one, then the new word in a box (as in the static swap figures).
     D: {selectedLabel, sources: [{text, gloss}], newWord: [label, word]}; T: {chips, word} ms. Returns the y below. */
  function swap(c, D, t, y, T = {chips: 300, word: 2000}) {
    const {p, W, fs, lh} = c, pad = 4, chH = lh * 1.05, n = D.sources.length;
    p.fill(MID); p.textStyle(p.BOLD); p.text(D.selectedLabel, 0, y); p.textStyle(p.NORMAL); y += lh * 1.1;
    let cx = 0;
    D.sources.forEach((s, i) => {
      const w = s.text.replace(/^ /, '␣'), g = s.gloss ? ' ‘' + s.gloss + '’' : '', ww = p.textWidth(w + g) + pad * 2;
      if (cx + ww > W && cx > 0) { cx = 0; y += chH + 3; }
      const a = ease((t - T.chips - i * 12) / 300), k = ease((t - T.chips - 500 - i * (900 / n)) / 200);
      if (a > 0) {
        p.fill(255 - 19 * a); p.rect(cx, y - fs - 1, ww, chH - 1);
        p.fill(p.lerpColor(p.color(255), p.color(k > 0.5 ? MID : INK), a)); p.text(w, cx + pad, y);
        if (g) { p.fill(p.lerpColor(p.color(255), p.color(MID), a)); p.text(g, cx + pad + p.textWidth(w), y); }
        if (k > 0) { p.stroke(INK); p.strokeWeight(1); p.line(cx + 2, y - fs * 0.32, cx + 2 + (ww - 4) * k, y - fs * 0.32); p.noStroke(); }
      }
      cx += ww + 3;
    });
    y += chH + lh * 0.3;
    const nw = ease((t - T.word) / 400);
    p.fill(MID); p.text('→ ' + D.newWord[0], 0, y);
    if (nw > 0) { p.push(); p.drawingContext.globalAlpha = nw; rich(p, [[D.newWord[1], 'box']], p.textWidth('→ ' + D.newWord[0] + ' ') + 3, y, W, lh); p.pop(); }
    return y + lh * 1.6;
  }

  /* words with some highlighted by index (the static's own picks), as rich segments; punctuation stays unmarked */
  function hiWords(words, hi, st = 'markb') {
    const out = [], H = new Set(hi);
    words.forEach((w, i) => {
      const sp = i ? ' ' : '';
      if (!H.has(i)) { out.push([sp + w, '']); return; }
      const m = /^([\W_]*)(.*?)([\W_]*)$/u.exec(w);
      out.push([sp + m[1], ''], [m[2], st], [m[3], '']);
    });
    return out.filter(s => s[0] !== '');
  }

  /* a figure key as rich segments; the grey swatch stays with its words: on one line when the whole key fits,
     else the part before the swatch wraps and the swatch starts a line of its own */
  function keyLine(p, segs, x, y, w, lh, ink = 60) {
    const k = segs.findIndex(s => s[1] === 'mark'), width = segs.reduce((a, [t, st]) => { p.textStyle(['b', 'inv', 'box', 'markb'].includes(st) ? p.BOLD : p.NORMAL); const v = a + p.textWidth(t); p.textStyle(p.NORMAL); return v; }, 0);
    if (k < 1 || width <= w) return rich(p, segs, x, y, w, lh, {ink});
    const before = segs.slice(0, k).map(s => s.slice()); before[k - 1][0] = before[k - 1][0].replace(/[\s·]+$/, '');
    y = rich(p, before, x, y, w, lh, {ink});
    return rich(p, segs.slice(k), x, y, w, lh, {ink});
  }

  window.LIVE = {marker, strip, tokLabel, sketches, INK, MID, LIGHT, FAINT, reduce, data, clean, pct, ease, clamp, wrap, para, fit, rich, marks, fig, swap, hiWords, keyLine};

  /* 00 — what the J-lens shows: the chat, the signal through 34 layers at the reply start, the lens reading, the reply.
     Plays once for Zero when it comes into view; tap a model name to play it for that model. */
  sketches['00'] = (el) => p => {
    const D = data('d00');
    const order = ['z', 'p', 'b'];
    let mi = 0, pinned = false, t0 = 0, W = 300, H = 300, fs = 13, lh = 19, hits = [];
    const T = {tok: 600, layers: 1700, bars: 1300, reply: 1400, hold: 3200};
    const total = T.tok + T.layers + T.bars + T.reply + T.hold;
    const model = () => D.models.find(m => m.k === order[mi]);
    const toks = () => D.tokens.map((t, i) => t === '<|im_start|>' ? '(start)' : t === '<|im_end|>' ? '(end)' : clean(t));
    // height = the tallest finished frame over the three models (measured by drawing it once)
    function layout() {
      W = el.clientWidth; fs = W < 420 ? 12 : 14; lh = Math.round(fs * 1.6);
      p.textFont('monospace'); p.textSize(fs);
      const keep = mi; let yMax = 0;
      for (let i = 0; i < 3; i++) { mi = i; yMax = Math.max(yMax, scene(total - T.hold)); }
      mi = keep; H = Math.ceil(yMax - lh + p.textDescent() + 4);
    }
    p.setup = () => { p.createCanvas(10, 10).parent(el); layout(); p.resizeCanvas(W, H); t0 = p.millis(); p.noLoop(); if (!reduce) watch(p, el, () => { t0 = p.millis(); }); };
    p.windowResized = () => { layout(); p.resizeCanvas(W, H); };
    p.mousePressed = () => {
      if (p.mouseX < 0 || p.mouseY < 0 || p.mouseX > W || p.mouseY > H) return;
      for (const h of hits) if (p.mouseX >= h.x && p.mouseX <= h.x + h.w && p.mouseY >= h.y - lh * 0.8 && p.mouseY <= h.y + lh * 0.3) {
        mi = h.i; t0 = p.millis(); if (reduce) p.redraw(); else p.loop(); return;
      }
    };
    p.draw = () => {
      p.background(255);
      const end = total - T.hold, t = reduce ? end : Math.min(end, p.millis() - t0);
      if (t >= end) p.noLoop();
      scene(t);
    };
    // one frame at time t for model mi; returns the y below the last line
    function scene(t) {
      p.textFont('monospace'); p.textSize(fs); p.noStroke(); p.textStyle(p.NORMAL); p.textAlign(p.LEFT);
      const m = model(); let y = lh;
      // model switch
      let x = 0; hits = [];
      order.forEach((k, i) => {
        const name = D.models.find(mm => mm.k === k).name.toLowerCase();
        const label = i === mi ? '[' + name + ']' : ' ' + name + ' ';
        p.fill(i === mi ? INK : MID); p.textStyle(i === mi ? p.BOLD : p.NORMAL); p.text(label, x, y);
        hits.push({x, y, w: p.textWidth(label), i}); x += p.textWidth(label) + fs;
      });
      p.textStyle(p.NORMAL); y += lh * 1.6;
      // 1 the chat
      p.fill(INK); p.text('1  the chat', 0, y); y += lh * 1.2;
      const tk = toks(); x = 0; const pad = fs * 0.35;
      const tA = ease(t / T.tok);
      tk.forEach((s, i) => {
        const reply = i === D.pos, marker = s.startsWith('(') || s === 'user' || s === 'assistant' || s === '↵';
        const w = p.textWidth(reply ? 'reply▮' : s) + pad * 2;
        if (x + w > W - 1) { x = 0; y += lh * 1.35; }
        p.stroke(reply ? INK : LIGHT); p.strokeWeight(1); p.fill(reply ? INK : 255);
        p.rect(x, y - lh * 0.8, w, lh * 1.05);
        p.noStroke(); p.fill(reply ? 255 : marker ? MID : INK);
        p.text(reply ? 'reply▮' : s, x + pad, y);
        x += w + pad;
      });
      y += lh * 1.9;
      // 2 inside the model: 34 layers at the reply start
      p.fill(INK); y = para(p, '2  inside ' + m.name.toLowerCase() + ': the reply start, layer 0 → 33', 0, y, W, lh) - lh * 0.3;
      const n = 34, gap = 2, cw = (W - gap * (n - 1)) / n, ch = lh * 1.3;
      const tl = clamp((t - T.tok) / T.layers, 0, 1);
      for (let i = 0; i < n; i++) {
        const lit = tl * n - i;
        const g = lit >= 1 ? (i === 33 ? INK : 150) : lit > 0 ? 150 + (1 - lit) * 80 : FAINT;
        p.fill(g); p.rect(i * (cw + gap), y, cw, ch);
      }
      p.fill(MID); p.textSize(fs * 0.85); p.text('0', 0, y + ch + lh * 0.8);
      p.textAlign(p.RIGHT); p.text('33', W, y + ch + lh * 0.8); p.textAlign(p.LEFT); p.textSize(fs);
      y += ch + lh * 2.1;
      // 3 the lens reading at layer 33
      p.fill(INK); y = para(p, '3  read through ' + (m.k === 'z' ? "zero's own lens" : "base's lens") + ' at layer 33', 0, y, W, lh) + lh * 0.3;
      const tb = clamp((t - T.tok - T.layers) / T.bars, 0, 1);
      const top = D.top[m.k];
      const labW = Math.min(W * 0.42, fs * 15), pctW = fs * 4, barW = W - labW - pctW - fs;
      top.forEach(([w, s], i) => {
        const word = clean(w), g = D.gloss[w] ? ' ‘' + D.gloss[w] + '’' : '';
        const k = ease(clamp(tb * 1.6 - i * 0.12, 0, 1));
        p.fill(i === 0 ? INK : MID); p.textStyle(i === 0 ? p.BOLD : p.NORMAL);
        p.text(fit(p, word + g, labW - fs * 0.6), 0, y);
        p.textStyle(p.NORMAL);
        p.fill(i === 0 ? INK : 150); p.rect(labW, y - fs * 0.7, barW * s * k, fs * 0.75);
        p.fill(i === 0 ? INK : MID); p.textAlign(p.RIGHT); if (k > 0.05) p.text(pct(s), W - 2, y); p.textAlign(p.LEFT);
        y += lh;
      });
      p.fill(MID); p.textSize(fs * 0.85); p.text('share of the reading', labW, y); p.textSize(fs); y += lh * 1.5;
      // 4 the reply
      p.fill(INK); p.text('4  ' + m.name.toLowerCase() + "'s reply", 0, y); y += lh * 1.2;
      const tr = clamp((t - T.tok - T.layers - T.bars) / T.reply, 0, 1);
      const rep = D.replies[m.k], shown = rep.slice(0, Math.ceil(rep.length * tr));
      y = para(p, '“' + shown + (tr < 1 && tr > 0 ? '▮' : tr >= 1 ? '”' : ''), 0, y, W, lh);
      return y;
    }
  };

  /* 07 — garden: Zero's 30 strongest words at layer 24 are taken out, 'garden' is written in, the reply changes. */
  sketches['07'] = (el) => p => {
    const D = data('d07');
    let W = 300, H = 300, fs = 13, lh = 19, t0 = 0, paused = false, tp = 0;
    const T = {read: 1800, out: 2600, write: 900, reply: 2600, hold: 3500};
    const total = T.read + T.out + T.write + T.reply + T.hold;
    let chips = [], boxH = 0, repH = 0, hdrN = 1, ttlN = 1;
    const sub = pz => 'zero · edited layer ' + D.layer + ' · temperature sampling' + (pz ? ' · paused' : '');
    function layout() {
      W = el.clientWidth; fs = W < 420 ? 12 : 14; lh = Math.round(fs * 1.6);
      p.textFont('monospace'); p.textSize(fs);
      // the subtitle keeps the same number of lines whether paused or not, so nothing jumps
      hdrN = Math.max(wrap(p, sub(false), W).length, wrap(p, sub(true), W).length);
      p.textStyle(p.BOLD); ttlN = wrap(p, '“' + D.prompt + '”', W).length; p.textStyle(p.NORMAL);
      const pad = fs * 0.4; let x = pad * 2, y = 0; chips = [];
      D.sources.forEach(([w, g], i) => {
        const s = clean(w) + (g ? ' ‘' + g + '’' : '');
        const cw = p.textWidth(s) + pad * 2;
        if (x + cw > W - pad * 2) { x = pad * 2; y += lh * 1.45; }
        chips.push({s, x, y, w: cw, r: Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1});
        x += cw + pad;
      });
      boxH = y + lh * 2.9;
      const half = W < 560;
      const colW = half ? W : (W - fs * 2) / 2;
      const a = wrap(p, D.without + '…', colW).length, b = wrap(p, D.with, colW).length;
      repH = half ? (a + b + 4) * lh : (Math.max(a, b) + 2) * lh;
      repH = half ? (1.3 + a + 0.8 + 1.3 + b) * lh : (1.3 + Math.max(a, b)) * lh;
      H = Math.round(lh * 3.4 + (ttlN - 1 + hdrN - 1) * lh + boxH + lh * 1.8 + repH + lh * 0.2);
    }
    p.setup = () => { layout(); p.createCanvas(W, H).parent(el); t0 = p.millis(); p.noLoop(); if (!reduce) watch(p, el, () => { t0 = p.millis(); }); };
    p.windowResized = () => { layout(); p.resizeCanvas(W, H); };
    p.mousePressed = () => {
      if (p.mouseX < 0 || p.mouseY < 0 || p.mouseX > W || p.mouseY > H) return;
      t0 = p.millis(); if (!reduce) p.loop();
    };
    p.draw = () => {
      p.background(255); p.textFont('monospace'); p.textSize(fs); p.noStroke();
      const end = total - T.hold, t = reduce ? end : Math.min(end, p.millis() - t0);
      if (t >= end) p.noLoop();
      let y = lh;
      p.fill(INK); p.textStyle(p.BOLD); y = para(p, '“' + D.prompt + '”', 0, y, W, lh) + lh * 0.2; p.textStyle(p.NORMAL);
      p.fill(MID); para(p, sub(paused), 0, y, W, lh); y += lh * (hdrN + 0.4);
      // the reading box
      const bx = 0, by = y - lh * 0.2, tOut = clamp((t - T.read) / T.out, 0, 1), tW = clamp((t - T.read - T.out) / T.write, 0, 1);
      p.stroke(INK); p.strokeWeight(1); p.drawingContext.setLineDash([4, 4]); p.noFill(); p.rect(bx, by, W - 1, boxH);
      p.drawingContext.setLineDash([]); p.noStroke();
      p.textSize(fs * 0.85); { const lb = " zero's j-lens · layer " + D.layer + ' '; p.fill(255); p.rect(fs * 0.8, by - fs * 0.6, p.textWidth(lb), fs * 1.1); p.fill(MID); p.text(lb, fs * 0.8, by + fs * 0.3); } p.textSize(fs);
      chips.forEach((c, i) => {
        const k = ease(clamp(tOut * 1.5 - (i / chips.length) * 0.5, 0, 1));   // 0 = in place, 1 = taken out (a faint ghost)
        const cx = c.x + Math.sin(k * Math.PI) * fs * 0.8 * (c.r - 0.5), cy = by + lh * 1.1 + c.y + k * lh * 0.15;
        const a = 255 - 215 * k;
        p.stroke(INK, a); p.noFill(); p.rect(cx, cy - lh * 0.8, c.w, lh * 1.08);
        p.noStroke(); p.fill(INK, a); p.text(c.s, cx + fs * 0.4, cy);
        if (k > 0) { p.stroke(INK, a); p.line(cx + 2, cy - fs * 0.3, cx + c.w - 2, cy - fs * 0.3); p.noStroke(); }
      });
      if (tOut > 0.05) { p.fill(MID); p.textAlign(p.RIGHT); p.text(tOut < 1 ? 'taking out 30 words…' : 'taken out: 30 words', W - fs * 0.6, by + boxH - lh * 0.4); p.textAlign(p.LEFT); }
      if (tW > 0) {   // 'garden' written in
        p.textSize(fs * 1.5); p.textStyle(p.BOLD);
        const gw = p.textWidth(D.target.trim()) + fs * 1.2, gx = (W - gw) / 2, gy = by + boxH / 2 + fs * 0.4;
        p.fill(255); p.stroke(INK); p.strokeWeight(2); p.rect(gx, gy - fs * 1.4, gw, fs * 2.1);
        p.noStroke(); p.fill(INK, 255 * ease(tW)); p.text(D.target.trim(), gx + fs * 0.6, gy);
        p.textStyle(p.NORMAL); p.textSize(fs); p.strokeWeight(1);
        const wl = ' written in ', wx = gx + gw + fs * 0.3;
        p.fill(255); p.rect(wx, gy - fs * 1.1, p.textWidth(wl), fs * 1.5);
        p.fill(MID); p.text(wl, wx, gy - fs * 0.2);
      }
      y = by + boxH + lh * 1.8;
      // replies
      const half = W < 560, colW = half ? W : (W - fs * 2) / 2;
      const tR = clamp((t - T.read - T.out - T.write) / T.reply, 0, 1);
      const col = (title, text, x0, y0, prog, hiWord) => {
        p.fill(MID); p.text(title, x0, y0); p.stroke(LIGHT); p.line(x0, y0 + lh * 0.35, x0 + colW, y0 + lh * 0.35); p.noStroke();
        let yy = y0 + lh * 1.3; const lines = wrap(p, text, colW); let left = Math.ceil(text.length * prog);
        lines.forEach(l => {
          const s = l.slice(0, Math.max(0, left)); left -= l.length + 1;
          let xx = x0;
          for (const part of s.split(/(garden)/)) {
            if (part === hiWord) { p.textStyle(p.BOLD); p.fill(INK); p.text(part, xx, yy); xx += p.textWidth(part); p.stroke(INK); p.line(xx - p.textWidth(part), yy + 3, xx, yy + 3); p.noStroke(); p.textStyle(p.NORMAL); }
            else { p.fill(INK); p.text(part, xx, yy); xx += p.textWidth(part); }
          }
          yy += lh;
        });
        return yy;
      };
      const yEnd = col('unedited reply', D.without + '…', 0, y, 1, null);
      if (half) col('edited reply', D.with, 0, yEnd + lh * 0.8, tR, 'garden');
      else col('edited reply', D.with, colW + fs * 2, y, tR, 'garden');
    };
  };

  /* 26 — where does the new word rank, layer by layer: 4 edited layers, drawn at once. */
  sketches['26'] = (el) => p => {
    const D = data('d26');
    let W = 300, H = 300, fs = 12, lh = 18, t0 = 0, scrub = null;
    const xs = [...Array(34).keys(), 'out'], sweep = 5200, hold = 2500;
    const ylog = r => Math.log10(Math.max(1, r));   // 0 (rank 1) .. 6 (1M)
    let ph = 120, top0 = 0, plotX = 40, plotW = 200;
    function layout() {
      W = el.clientWidth; fs = W < 420 ? 11 : 13; lh = Math.round(fs * 1.6);
      p.textFont('monospace'); p.textSize(fs);
      ph = W < 420 ? 112 : 140; plotX = p.textWidth('100k') + fs; plotW = W - plotX - p.textWidth('out') * 0.6 - 4;
      top0 = header() + lh * 0.4; H = Math.round(top0 + D.panels.length * (ph + lh * 3.6) + lh * 0.4);
    }
    // title, legend and note; returns the y below the note (the panels start just under it)
    function header() {
      p.textFont('monospace'); p.textSize(fs); p.noStroke(); p.textAlign(p.LEFT);
      let y = lh;
      p.fill(INK); p.textStyle(p.BOLD); y = para(p, 'rank of the new word (1 = top), through zero’s lens', 0, y, W, lh) + lh * 0.2; p.textStyle(p.NORMAL);
      const leg = [['word push', () => { p.stroke(INK); p.strokeWeight(2); }], ['same-size random push', () => { p.stroke(MID); p.strokeWeight(1); }], ['unedited', () => { p.stroke(MID); p.strokeWeight(1); p.drawingContext.setLineDash([3, 3]); }]];
      let x = 0;
      leg.forEach(([s, st]) => {
        const w = fs * 2 + p.textWidth(s);
        if (x > 0 && x + w > W) { x = 0; y += lh; }
        st(); p.line(x, y - fs * 0.35, x + fs * 1.5, y - fs * 0.35); p.drawingContext.setLineDash([]); p.noStroke(); p.fill(INK); p.text(s, x + fs * 2, y); x += w + fs * 1.2;
      });
      y += lh; p.noStroke(); p.fill(MID);
      return para(p, 'band: middle half of 42 questions · faint lines: each question · scaling factor 1 · at the reply start', 0, y, W, lh);
    }
    const xAt = m => plotX + (m === 'out' ? 35 : m) / 35 * plotW;
    p.setup = () => { p.createCanvas(10, 10).parent(el); layout(); p.resizeCanvas(W, H); p.noLoop(); };
    p.windowResized = () => { layout(); p.resizeCanvas(W, H); };

    p.draw = () => {
      p.background(255); p.textFont('monospace'); p.textSize(fs);
      const cur = 35;   // everything drawn (the sweep and the scrub are gone: xi 5 Nov)
      header();
      let y = top0;
      D.panels.forEach(P => {
        p.noStroke(); p.fill(INK); p.text('edited at layer ' + P.layer, 0, y); y += lh * 0.9;
        const Y = r => y + (ylog(r) / 6) * ph;
        // grid
        ['1', '10', '100', '1k', '10k', '100k', '1M'].forEach((s, i) => {
          const yy = y + (i / 6) * ph; p.stroke(FAINT); p.strokeWeight(1); p.line(plotX, yy, plotX + plotW, yy);
          p.noStroke(); p.fill(MID); p.textAlign(p.RIGHT); p.text(s, plotX - fs * 0.4, yy + fs * 0.35); p.textAlign(p.LEFT);
        });
        const vis = e => (e.m === 'out' ? 35 : e.m) <= cur + 0.001;
        // faint per-question lines for the word push
        p.noFill(); p.stroke(INK, 22); p.strokeWeight(1);
        for (let q = 0; q < D.questions.length; q++) {
          p.beginShape(); P.word.filter(e => e.m !== 'out' && vis(e)).forEach(e => { if (e.v[q] != null) p.vertex(xAt(e.m), Y(e.v[q])); }); p.endShape();
        }
        // middle-half band (word push)
        const wv = P.word.filter(e => e.m !== 'out' && vis(e));
        if (wv.length > 1) { p.noStroke(); p.fill(INK, 20); p.beginShape(); wv.forEach(e => p.vertex(xAt(e.m), Y(e.q1))); [...wv].reverse().forEach(e => p.vertex(xAt(e.m), Y(e.q3))); p.endShape(p.CLOSE); }
        const line = (arr, st) => { st(); p.noFill(); p.beginShape(); arr.filter(e => e.m !== 'out' && vis(e)).forEach(e => p.vertex(xAt(e.m), Y(e.med))); p.endShape(); p.drawingContext.setLineDash([]); };
        line(P.unedited, () => { p.stroke(MID); p.strokeWeight(1); p.drawingContext.setLineDash([3, 3]); });
        line(P.ctrl, () => { p.stroke(MID); p.strokeWeight(1.2); });
        line(P.word, () => { p.stroke(INK); p.strokeWeight(2); });
        // 'out' = the model's own output: dots past the gap
        if (cur >= 34.5) [[P.word, INK, 4], [P.ctrl, MID, 3], [P.unedited, MID, 3]].forEach(([a, c, r], i) => {
          const e = a.find(z => z.m === 'out'); if (e) { p.noStroke(); p.fill(c); p.circle(xAt('out') + (i - 1) * 5, Y(e.med), r * 2); }
        });
        // x axis: layer strip with the edited layer marked
        const ay = y + ph + lh * 0.5;
        for (let m = 0; m < 34; m++) { p.noStroke(); p.fill(m === P.layer ? INK : FAINT); p.rect(xAt(m) - plotW / 35 / 2 + 1, ay - fs * 0.5, plotW / 35 - 2, fs * 0.6); }
        p.fill(MID); (W < 500 ? [0, 8, 16, 24] : [0, 8, 16, 24, 33]).forEach(m => { p.textAlign(p.CENTER); p.text(m, xAt(m), ay + lh * 0.7); });
        p.text('out', xAt('out'), ay + lh * 0.7); p.textAlign(p.LEFT);
        // cursor
        if (cur < 35) { p.stroke(INK, 90); p.strokeWeight(1); p.line(plotX + cur / 35 * plotW, y, plotX + cur / 35 * plotW, y + ph); }
        y += ph + lh * 2.7;
      });
      p.noStroke();
    };
  };

  // each sketch starts when its figure first comes near the screen (a closed dropdown waits until it is opened)
  function start() {
    const go = f => {
      if (f.dataset.on) return; const id = f.dataset.sketch, el = f.querySelector('.canvas');
      if (!sketches[id] || !window.p5 || el.clientWidth < 50) return;
      f.dataset.on = '1'; f.classList.add('on'); new p5(sketches[id](el));
    };
    const figs = document.querySelectorAll('figure.live');
    if (!('IntersectionObserver' in window)) { figs.forEach(go); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { go(e.target); if (e.target.dataset.on) io.unobserve(e.target); } }), {rootMargin: '600px 0px'});
    figs.forEach(f => io.observe(f));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
