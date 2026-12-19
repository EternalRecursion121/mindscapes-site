/* 20 — one question, three models: each box is a token in the J-lens reading, its area that token's share. The boxes
   show the whole reading, then it changes once to word-like tokens only, rescaled to 100%: the other tokens
   shrink away and the words take their room. The two buttons switch between the readings; tap or point at a box to see
   its word whole. Boxes, colours, labels and glosses follow the static (fig3.js, treemap-pretext). */
(function () {
  const L = window.LIVE, {INK, MID, LIGHT, ease, para} = L;
  const SOLID = {b: [232, 102, 58], p: [31, 174, 122], z: [43, 123, 214]};
  const TINT = {b: [252, 235, 229], p: [225, 245, 238], z: [229, 239, 250]}, FADED = {b: [254, 245, 242], p: [240, 250, 246], z: [242, 247, 253]};
  const GREY = [239, 238, 233], GREYF = [247, 247, 244], FG3 = [138, 137, 131];
  const LAB = {sw: [11, 11, 11], so: FG3, fw: [133, 133, 133], fo: [196, 196, 193]}, GLO = {sw: [82, 81, 78], so: FG3, fw: [168, 168, 166], fo: [196, 196, 193]};
  const LH = 1.12, ELL = '…', HAN = /[⺀-鿿豈-﫿぀-ヿ가-힯]/, MS = 1300, REF = 8;
  const io = g => g <= 0 ? 0 : g >= 1 ? 1 : g < 0.5 ? 4 * g * g * g : 1 - Math.pow(-2 * g + 2, 3) / 2;
  const clamp01 = v => Math.max(0, Math.min(1, v));

  // ---- the squarified treemap: d3-hierarchy's treemapSquarify (ratio 1), paddingInner(1), round(true), in data order -
  function squarify(vals, W, H) {
    const n = vals.length, total = vals.reduce((a, v) => a + v, 0), out = vals.map(() => [0, 0, 0, 0]);
    const p = 0.5;   // paddingInner 1: half a pixel taken off every side of every leaf, the root's children laid out in [-.5, W+.5]
    let x0 = -p, y0 = -p, x1 = W + p, y1 = H + p, value = total, i0 = 0, i1 = 0;
    while (i0 < n) {
      const dx = x1 - x0, dy = y1 - y0;
      let sum; do sum = vals[i1++]; while (!sum && i1 < n);
      let mn = sum, mx = sum; const alpha = Math.max(dy / dx, dx / dy) / value;
      let beta = sum * sum * alpha, minRatio = Math.max(mx / beta, beta / mn);
      for (; i1 < n; ++i1) {
        const v = vals[i1]; sum += v; const mn2 = Math.min(mn, v), mx2 = Math.max(mx, v);
        beta = sum * sum * alpha; const r = Math.max(mx2 / beta, beta / mn2);
        if (r > minRatio) { sum -= v; break; }
        minRatio = r; mn = mn2; mx = mx2;
      }
      const dice = dx < dy;
      if (dice) { const ny = value ? y0 + dy * sum / value : y1, k = sum && (x1 - x0) / sum; let x = x0; for (let i = i0; i < i1; i++) { out[i] = [x, y0, x += vals[i] * k, ny]; } y0 = ny; }
      else { const nx = value ? x0 + dx * sum / value : x1, k = sum && (y1 - y0) / sum; let y = y0; for (let i = i0; i < i1; i++) { out[i] = [x0, y, nx, y += vals[i] * k]; } x0 = nx; }
      value -= sum; i0 = i1;
    }
    return out.map(([a, b, c, d]) => {
      let X0 = a + p, Y0 = b + p, X1 = c - p, Y1 = d - p;
      if (X1 < X0) X0 = X1 = (X0 + X1) / 2; if (Y1 < Y0) Y0 = Y1 = (Y0 + Y1) / 2;
      X0 = Math.round(X0); Y0 = Math.round(Y0); X1 = Math.round(X1); Y1 = Math.round(Y1);
      return {x: X0, y: Y0, w: X1 - X0, h: Y1 - Y0};
    });
  }

  // ---- label fitting (the static's floor fit: label + gloss, else label, else a prefix and "…", else nothing) ---------
  function fitter(p) {
    const cache = new Map();
    const u = s => { let v = cache.get(s); if (v == null) { p.textSize(100); v = p.textWidth(s) / 100; cache.set(s, v); } return v; };
    const breakable = s => HAN.test(s) || /\S\s+\S/.test(s);
    // lines of s in a column cw wide (in units of the font size), or null if a piece is wider than the column
    function lines(s, cw) {
      if (HAN.test(s) && !/\s/.test(s)) {   // Han / kana / Hangul: may stack, one character to a line at most
        const out = []; let cur = '';
        for (const ch of Array.from(s)) { if (u(ch) > cw) return null; if (cur && u(cur + ch) > cw) { out.push(cur); cur = ch; } else cur += ch; }
        out.push(cur); return out;
      }
      if (!breakable(s)) return u(s) <= cw ? [s] : null;
      const out = []; let cur = '';
      for (const w of s.split(/\s+/)) { if (u(w) > cw) return null; const t = cur ? cur + ' ' + w : w; if (cur && u(t) > cw) { out.push(cur); cur = w; } else cur = t; }
      out.push(cur); return out;
    }
    function fitsAt(lab, g, fs, w, h) {
      const n = lines(lab, w / fs), cap = HAN.test(lab) ? Math.max(3, Array.from(lab).length) : breakable(lab) ? 3 : 1;
      if (!n || n.length > cap) return null;
      let used = n.length * fs * LH, gl = [];
      if (g) { const gfs = fs * 0.62; gl = lines(g, w / gfs); if (!gl || gl.length > 2) return null; used += gl.length * gfs * LH; }
      return used <= h ? {lines: n, glines: gl} : null;
    }
    function largest(lab, g, w, h, max) {
      if (!(w > 0) || !(h > 0)) return 0;
      if (!g && !breakable(lab)) return Math.min(max, h / LH, w / u(lab));
      if (fitsAt(lab, g, max, w, h)) return max;
      let lo = 0, hi = max;
      for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (fitsAt(lab, g, m, w, h)) lo = m; else hi = m; }
      return lo;
    }
    return (lab0, lab1, gloss, bw, bh, F, max) => {
      const iw = bw - Math.min(6, 0.25 * bw), ih = bh - Math.min(4, 0.25 * bh), han = HAN.test(lab0);
      const at = (lab, g, rot) => { const W_ = rot ? ih : iw, H_ = rot ? iw : ih, fs = largest(lab, g, W_, H_, max);
        return fs > 0 ? {fs, rot, lab, W_, H_, score: fs * (rot ? 0.85 : 1)} : null; };
      const best = (cs, f) => { let b = null; for (const c of cs) if (c && c.fs >= f - 1e-9 && (!b || c.score > b.score)) b = c; return b; };
      const cands = (a, b, g) => han ? [at(a, g, false)] : [at(a, g, false), at(b, g, true)];
      const marked = lab0 !== lab1;
      const done = (b, g, trunc) => { const r = fitsAt(b.lab, g, b.fs, b.W_, b.H_ + 1e-6) || {lines: [b.lab], glines: []}; return {...b, g: !!g, trunc, lines: r.lines, glines: g ? r.glines : []}; };
      if (gloss) { const b = best(cands(lab0, lab1, gloss), F / 0.62) || (marked ? best([at(lab1, gloss, false)], F / 0.62) : null); if (b) return done(b, gloss, false); }
      const bare = best(cands(lab0, lab1, null), F) || (marked ? best([at(lab1, null, false)], F) : null);
      if (bare) return done(bare, null, false);
      const parts = [lab0, lab1].map(s => { const m = /^(␣*)(.*)$/su.exec(s); return {mark: m[1], ch: Array.from(m[2])}; });
      for (let k = Math.max(parts[0].ch.length, parts[1].ch.length) - 1; k >= 1; k--) {
        const pre = q => k < q.ch.length ? q.ch.slice(0, k).join('').replace(/\s+$/u, '') : '';
        const a = pre(parts[0]), b = pre(parts[1]);
        const c = best(han ? [a && at(parts[0].mark + a + ELL, null, false)] : [a && at(parts[0].mark + a + ELL, null, false), b && at(b + ELL, null, true)], F);
        if (c) return done(c, null, true);
      }
      return null;
    };
  }

  // a label line centred on (x, y): at its own size from REF px up, below that at REF px under a scale
  function textC(p, s, x, y, fs) {
    if (fs >= REF) { p.textSize(fs); p.text(s, x, y); return; }
    p.push(); p.translate(x, y); p.scale(fs / REF); p.textSize(REF); p.text(s, 0, 0); p.pop();
  }
  function hatch(p, x, y, w, h, ox, oy, a = 1) {
    if (w <= 0 || h <= 0) return;
    const ctx = p.drawingContext; ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    p.stroke(...FG3, 115 * a); p.strokeWeight(0.5);
    const step = 5 * Math.SQRT2, lx0 = x - ox, ly0 = y - oy, ly1 = ly0 + h;
    for (let c = Math.floor((lx0 + ly0) / step) * step; c <= lx0 + w + ly1 + step; c += step) p.line(ox + c - ly1, oy + ly1, ox + c - ly0, oy + ly0);
    p.noStroke(); ctx.restore();
  }
  function hatchIcon(p, x, y, s) {
    p.noFill(); p.stroke(226, 224, 218); p.strokeWeight(1); p.rect(x + 0.5, y + 0.5, s - 1, s - 1);
    p.stroke(...FG3, 150); const k = s / 11;
    for (const [a, b, c, d] of [[0, 4, 4, 0], [0, 9, 9, 0], [5, 11, 11, 5]]) p.line(x + a * k, y + b * k, x + c * k, y + d * k);
    p.noStroke();
  }

  // one map's boxes for state i (0 whole, 1 words) at width W, height H; labels fitted once per size
  function build(p, D, k, i, W, H, F, max, fit) {
    const P = D.models[k][i], vals = P.shown.map(s => s[4]).concat([P.rest]), R = squarify(vals, W, H);
    const boxes = P.shown.map((s, j) => {
      const [rank, lab0, lab1, gloss, , stored, word, wordlike] = s, b = R[j];
      p.textStyle(p.NORMAL);
      const lab = b.w > 0 && b.h > 0 ? fit(lab0, lab1, gloss, b.w, b.h, F, max) : null;
      return {rank, lab0, lab1, gloss, stored, word, wordlike, ...b, lab};
    });
    return {boxes, rest: R[R.length - 1], rl: P.rl, rs: P.rs};
  }

  L.sketches['20'] = L.fig({
    anim: c => c.intro ? 1500 + MS + 100 : MS + 100,
    init(c) { c.D = L.data('d20'); c.a = 0; c.b = 1; c.intro = true; c.sel = null; },
    layout(c) {
      const {p, W, narrow, fs} = c, D = c.D, fit = fitter(p);
      c.MH = Math.round(narrow ? W * 0.5 : Math.min(W * 0.24, 170));
      const F = 3, max = narrow ? 17 : 20;
      c.maps = {};
      for (const k of 'bpz') c.maps[k] = [0, 1].map(i => build(p, D, k, i, W, c.MH, F, max, fit));
      // the gloss key: stored word-like tokens whose gloss is not drawn in one of the model's two maps, if their label
      // is drawn in one of them (fig3.js keyItems, labelledOnly)
      c.keys = {};
      for (const k of 'bpz') {
        const all = c.maps[k].flatMap(m => m.boxes), labelled = new Set(all.filter(b => b.lab).map(b => b.rank)), seen = new Map();
        for (const b of all) if (b.stored && b.wordlike && b.gloss && !(b.lab && b.lab.g) && !seen.has(b.rank)) seen.set(b.rank, b);
        c.keys[k] = [...seen.values()].filter(b => labelled.has(b.rank)).sort((x, y) => x.rank - y.rank).map(b => b.lab1 + ' ' + b.gloss).join(' · ');
      }
      p.textSize(fs);
    },
    tap(c, x, y) { if (y < c.top) { c.intro = true; c.a = 0; c.b = 1; c.sel = null; c.restart(); } },
    scrub(c, x, y) {
      c.sel = null;
      for (const k of 'bpz') {
        const Y = c.mapY[k]; if (Y == null || y < Y || y > Y + c.MH) continue;
        const m = c.maps[k][c.shown], b = m.boxes.find(b => x >= b.x && x <= b.x + b.w && y >= Y + b.y && y <= Y + b.y + b.h);
        if (b) c.sel = {k, rank: b.rank, lab: b.lab1};
      }
    },
    scene(c, t) {
      const {p, W, fs, lh, D, narrow} = c;
      const T = t === Infinity ? Infinity : t;
      // where we are in the morph: g from state a to state b
      const m0 = c.intro ? 1500 : 0, g = T === Infinity ? 1 : io((T - m0) / MS);
      c.shown = g >= 0.5 ? c.b : c.a;
      const grow = () => 1;   // no grow-in: the boxes are there from the start
      let y = lh;
      p.fill(INK); p.textStyle(p.BOLD); y = para(p, '“' + D.prompt + '”', 0, y, W, lh); p.textStyle(p.NORMAL);
      p.fill(MID); y = para(p, D.title2, 0, y, W, lh);
      y += lh * 0.3;
      y = L.marker(p, D.labels, D.read, D.layer, 0, y, W, lh, fs) + lh * 0.1;
      c.top = y - lh;
      // the two readings, as buttons
      const pad = fs * 0.5, bh = lh * 1.15; let bx = 0;
      p.textStyle(p.BOLD);
      D.rows.forEach((s, i) => {
        const w = p.textWidth(s) + pad * 2; if (bx + w > W && bx > 0) { bx = 0; y += bh + 4; }
        const on = i === (g >= 0.5 ? c.b : c.a);
        if (on) { p.fill(INK); p.rect(bx, y - fs - 3, w, bh, 2); p.fill(255); }
        else { p.noFill(); p.stroke(LIGHT); p.strokeWeight(1); p.rect(bx + 0.5, y - fs - 2.5, w - 1, bh - 1, 2); p.noStroke(); p.fill(MID); }
        p.text(s, bx + pad, y);
        c.hit(bx, y - fs - 3, w, bh, () => { if (i === c.shown && g >= 1) return; c.a = c.shown; c.b = i; c.intro = false; c.sel = null; c.restart(); });
        bx += w + fs * 0.6;
      });
      p.textStyle(p.NORMAL);
      y += bh + lh * 0.2;
      c.mapY = {};
      const order = c.maps.z[0].boxes.length;
      for (const k of 'bpz') {
        // header: ■ Base · Base's lens
        const sq = fs * 0.8, [nm, lens] = D.heads[k];
        y += lh * 0.4;
        p.fill(...SOLID[k]); p.rect(0, y - sq, sq, sq);
        p.fill(INK); p.textStyle(p.BOLD); p.text(nm, sq + fs * 0.5, y); const nw = p.textWidth(nm); p.textStyle(p.NORMAL);
        p.fill(MID); p.text(' · ' + lens, sq + fs * 0.5 + nw, y);
        y += lh * 0.45;
        const Y = y; c.mapY[k] = Y;
        const A = c.maps[k][c.a], B = c.maps[k][c.b], byA = new Map(A.boxes.map(b => [b.rank, b])), byB = new Map(B.boxes.map(b => [b.rank, b]));
        const fillOf = (b, k) => b.stored ? (b.word ? TINT[k] : GREY) : (b.word ? FADED[k] : GREYF);
        const ranks = [...new Set([...A.boxes.map(b => b.rank), ...B.boxes.map(b => b.rank)])].sort((x, y) => x - y);
        const geo = {};
        // the hatched rest
        const ra = A.rest, rb = B.rest, rr = {x: ra.x + (rb.x - ra.x) * g, y: ra.y + (rb.y - ra.y) * g, w: ra.w + (rb.w - ra.w) * g, h: ra.h + (rb.h - ra.h) * g};
        const hA = 1;
        hatch(p, rr.x, Y + rr.y, rr.w, rr.h, 0, Y, hA);
        ranks.forEach((r, j) => {
          const a = byA.get(r), b = byB.get(r);
          let x0, y0, w, h, al = 1;
          if (a && b) { x0 = a.x + (b.x - a.x) * g; y0 = a.y + (b.y - a.y) * g; w = a.w + (b.w - a.w) * g; h = a.h + (b.h - a.h) * g; }
          else { const o = a || b, s = a ? 1 - g : g; x0 = o.x + o.w * (1 - s) / 2; y0 = o.y + o.h * (1 - s) / 2; w = o.w * s; h = o.h * s; al = s; }
          const gr = grow(j * 900 / order); if (gr < 1) { x0 += w * (1 - gr) / 2; y0 += h * (1 - gr) / 2; w *= gr; h *= gr; al *= gr; }
          if (w <= 0 || h <= 0) return;
          const fa = fillOf(a || b, k), fb = fillOf(b || a, k);
          p.fill(fa[0] + (fb[0] - fa[0]) * g, fa[1] + (fb[1] - fa[1]) * g, fa[2] + (fb[2] - fa[2]) * g, 255 * al);
          p.rect(x0, Y + y0, w, h);
          geo[r] = {x: x0, y: Y + y0, w, h, al};
        });
        // labels: the leaving state's fade out early in the morph, the arriving state's fade in late
        const lab = (M, la) => {
          if (la <= 0) return;
          p.textAlign(p.CENTER, p.CENTER);
          M.boxes.forEach(b => {
            const G = geo[b.rank]; if (!b.lab || !G) return;
            const L_ = b.lab, kind = (b.stored ? 's' : 'f') + (b.word ? 'w' : 'o');
            const cx = G.x + G.w / 2, cy = G.y + G.h / 2, gfs = L_.fs * 0.62;
            const hTot = L_.lines.length * L_.fs * LH + L_.glines.length * gfs * LH;
            p.push(); p.drawingContext.globalAlpha = la * G.al;
            if (L_.rot) { p.translate(cx, cy); p.rotate(-Math.PI / 2); p.translate(-cx, -cy); }
            let yy = cy - hTot / 2;
            p.fill(...LAB[kind]); L_.lines.forEach(s => { textC(p, s, cx, yy + L_.fs * LH / 2, L_.fs); yy += L_.fs * LH; });
            p.fill(...GLO[kind]); L_.glines.forEach(s => { textC(p, s, cx, yy + gfs * LH / 2, gfs); yy += gfs * LH; });
            p.pop();
          });
          if (M.rs) {   // the hatched box's percentage, where the static prints it
            const R = M.rest, cx = rr.x + rr.w / 2, cy = Y + rr.y + rr.h / 2;
            p.textStyle(p.BOLD); p.textSize(100); const u = p.textWidth(M.rl) / 100;
            const s = Math.min(fs * 1.1, (R.w - 8) / u, (R.h - 4) / 1.3);
            if (s >= 6) { p.push(); p.drawingContext.globalAlpha = la * (c.intro ? hA : 1); p.fill(INK); p.textSize(s); p.text(M.rl, cx, cy); p.pop(); }
            p.textStyle(p.NORMAL);
          }
          p.textAlign(p.LEFT, p.BASELINE); p.textSize(fs);
        };
        const lin = 1;
        if (g < 1) lab(A, lin * (1 - clamp01(g / 0.25)));
        if (g > 0) lab(B, clamp01((g - 0.75) / 0.25));
        // the picked token: outlined here, and in the other models' maps if they show it too
        const still = g <= 0 || g >= 1;
        if (c.sel && still) {
          const M = c.maps[k][c.shown], hit = M.boxes.find(b => b.lab1 === c.sel.lab);
          if (hit && geo[hit.rank]) { const G = geo[hit.rank]; p.noFill(); p.stroke(INK); p.strokeWeight(c.sel.k === k ? 2 : 1); p.rect(G.x, G.y, G.w, G.h); p.noStroke(); }
        }
        y = Y + c.MH;
        c.tipAt = c.tipAt || {};
        if (c.sel && still && c.sel.k === k) {
          const M = c.maps[k][c.shown], b = M.boxes.find(b => b.rank === c.sel.rank);
          if (b) c.tipAt[k] = {b, Y}; else delete c.tipAt[k];
        } else delete c.tipAt[k];
        // key line: glosses that did not fit in their boxes
        if (c.keys[k]) { y += lh * 0.95; p.fill(MID); p.textSize(fs * 0.9); y = para(p, c.keys[k], 0, y, W, lh * 0.9) - lh * 0.9; p.textSize(fs); y += lh * 0.4; }
        y += lh * 0.6;
      }
      // legend
      y += lh * 0.6;
      const sq = fs * 0.8;
      let x = 0;
      const item = (w, draw) => { if (x + w > W && x > 0) { x = 0; y += lh; } draw(x); x += w + fs * 1.2; };
      item(sq * 3 + 4 + fs * 0.5 + p.textWidth(D.leg[0]), x0 => { 'bpz'.split('').forEach((k, i) => { p.fill(...TINT[k]); p.rect(x0 + i * (sq + 2), y - sq, sq, sq); }); p.fill(60); p.text(D.leg[0], x0 + sq * 3 + 4 + fs * 0.5, y); });
      item(sq + fs * 0.5 + p.textWidth(D.leg[1]), x0 => { p.fill(...GREY); p.rect(x0, y - sq, sq, sq); p.fill(60); p.text(D.leg[1], x0 + sq + fs * 0.5, y); });
      item(sq + fs * 0.5 + p.textWidth(D.leg[3]), x0 => { hatchIcon(p, x0, y - sq, sq); p.fill(60); p.text(D.leg[3], x0 + sq + fs * 0.5, y); });
      y += lh; p.fill(60); y = para(p, D.leg[2], 0, y, W, lh);
      // the picked box's word, whole, with its gloss, in a small card by the box
      for (const k of 'bpz') {
        const tp = c.tipAt && c.tipAt[k]; if (!tp) continue;
        const b = tp.b, s = b.lab0 + (b.gloss ? '  ‘' + b.gloss + '’' : ''), w = Math.min(W, p.textWidth(s) + fs);
        // above the box, or inside its top edge when the box starts at the top of the map (the header is above it)
        const tx = Math.max(0, Math.min(W - w, b.x + b.w / 2 - w / 2)), ty = b.y >= lh * 1.3 ? tp.Y + b.y - lh * 1.2 : tp.Y + b.y + 3;
        p.fill(255); p.stroke(INK); p.strokeWeight(1); p.rect(tx, ty, w, lh * 1.05, 2); p.noStroke();
        p.fill(INK); p.text(L.fit(p, s, w - fs), tx + fs / 2, ty + lh * 0.75);
      }
      return y;
    },
  });
})();
