/* 21 — which words stand out more in each model's reading, layer by layer: Zero's bands above the line, Base + prompt's
   below, the rest in grey. The bands sweep in from layer 0 to 33 (the ruler fills as they go), each label as its peak is
   reached. Tap a band to pick out its word; tap outside the chart to replay. Labels are the static's (word, largest gap). */
(function () {
  const L = window.LIVE, {INK, MID, LIGHT, FAINT, ease, para} = L;
  const COL = {b: [232, 102, 58], p: [31, 174, 122], z: [43, 123, 214]}, REST = [239, 238, 233];
  const T1 = 700, SWEEP = 2800;
  const kit = (tk, j) => {
    const t = tk[j];
    if (t === '<|im_start|>') return ['⟨start⟩', true];
    if (t === '<|im_end|>') return ['⟨end⟩', true];
    if (['user', 'assistant', 'system'].includes(t) && tk[j - 1] === '<|im_start|>') return [t + ':', true];
    if (t === '\n') return j === tk.length - 1 ? ['reply ▮', true] : ['⏎', true];
    return [t.replace(/^ +/, ''), false];
  };
  // stack each side's bands outward from the line: lo / hi per layer, then the grey rest
  function stacks(D) {
    const out = {};
    for (const side of ['up', 'down']) {
      const cum = new Array(34).fill(0), S = D[side], bs = [];
      S.bands.forEach((B, bi) => { const lo = cum.slice(), hi = cum.map((x, i) => x + B.v[i]); hi.forEach((v, i) => cum[i] = v); bs.push({key: B.key, side, lo, hi, v: B.v, op: bi % 2 ? 0.5 : 0.9}); });
      const lo = cum.slice(), hi = cum.map((x, i) => x + S.rest[i]);
      out[side] = {bands: bs, rest: {lo, hi}, outer: hi};
    }
    return out;
  }
  L.sketches['21'] = L.fig({
    anim: T1 + SWEEP + 700,
    init(c) { c.D = L.data('d21'); c.S = stacks(c.D); c.sel = null; },
    tap(c, x, y) {
      const g = c.geo;
      if (!g || x < g.x0 || x > g.x1 || y < g.cy - g.ph - 4 || y > g.cy + g.ph + 4) { c.sel = null; c.restart(); return; }
      const i = L.clamp(Math.round((x - g.x0) / g.step), 0, 33), side = y < g.cy ? 'up' : 'down', v = Math.abs(y - g.cy) / g.ph;
      const hit = c.S[side].bands.find(b => v >= b.lo[i] - 0.01 && v <= b.hi[i] + 0.01 && b.v[i] > 0);
      c.sel = hit && hit.key !== c.sel ? hit.key : null;
    },
    scene(c, t) {
      const {p, W, fs, lh, D, narrow} = c;
      const at = (a, dur) => t === Infinity ? 1 : ease((t - a) / dur);
      const prog = t === Infinity ? 33 : L.clamp((t - T1) / SWEEP, 0, 1) * 33;
      let y = lh;
      p.fill(INK); p.textStyle(p.BOLD); y = para(p, '“' + D.prompt + '”', 0, y, W, lh); p.textStyle(p.NORMAL);
      p.fill(60); y = para(p, D.title2, 0, y, W, lh) + lh * 0.3;
      // where it was read: the chat as chips (the read token white on black), and the ruler: every lens layer, 0–33
      const asc = p.textAscent(), dsc = p.textDescent(); let x = 0;
      D.tokens.forEach((_, j) => {
        const [s, mk] = kit(D.tokens, j), read = j === D.pos;
        p.textStyle(read ? p.BOLD : p.NORMAL); const w = p.textWidth(s) + 8; p.textStyle(p.NORMAL);
        if (x + w > W && x > 0) { x = 0; y += lh * 1.35; }
        if (read) p.fill(INK); else if (mk) p.fill(242, 241, 238); else { p.fill(255); p.stroke(LIGHT); p.strokeWeight(1); }
        p.rect(x, y - asc - 3, w, asc + dsc + 6, 2); p.noStroke();
        p.fill(read ? 255 : mk ? MID : INK); p.textStyle(read ? p.BOLD : p.NORMAL); p.text(s, x + 4, y); p.textStyle(p.NORMAL);
        x += w + 4;
      });
      y += lh * 1.5;
      const outW = p.textWidth('out') + 6, rcw = (W - outW - fs) / 34, rch = fs * 0.9;
      for (let m = 0; m < 34; m++) { p.fill(m <= prog ? INK : FAINT); p.rect(m * rcw + 0.5, y - rch, rcw - 1, rch); }
      p.noFill(); p.stroke(LIGHT); p.strokeWeight(1); p.rect(34 * rcw + fs, y - rch, outW - 1, rch); p.noStroke();
      y += lh * 0.95; p.textAlign(p.CENTER); p.fill(MID);
      [0, 8, 16, 24, 33].forEach(m => p.text(m, m * rcw + rcw / 2, y)); p.text('out', 34 * rcw + fs + outW / 2, y); p.textAlign(p.LEFT);
      y += lh * 1.3;
      // legend
      const sq = fs * 0.8; x = 0;
      [[COL[D.a], D.legHi.replace('{}', D.names[D.a])], [COL[D.b], D.legHi.replace('{}', D.names[D.b])], [REST, D.legRest]].forEach(([col, s]) => {
        const w = sq + fs * 0.5 + p.textWidth(s);
        if (x > 0 && x + w > W) { x = 0; y += lh; }
        p.fill(...col); p.rect(x, y - sq, sq, sq); p.fill(INK); p.text(s, x + sq + fs * 0.5, y); x += w + fs * 1.4;
      });
      y += lh * 1.4;
      p.fill(60); p.textStyle(p.BOLD); y = para(p, D.axisTitle, 0, y, W, lh); p.textStyle(p.NORMAL);
      // the plot
      const rs = fs * 0.8, ph = narrow ? 112 : 150;
      p.textSize(rs); const sideW = s => p.textWidth(s);
      const hiA = D.higher.replace('{}', D.names[D.a]) + '↑', hiB = D.higher.replace('{}', D.names[D.b]) + '↓';
      const wrapR = s => sideW(s) <= ph - 8 ? [s] : L.wrap(p, s, ph - 8);
      const rl = [wrapR(hiA), wrapR(hiB)], nRot = Math.max(rl[0].length, rl[1].length);
      const tickW = p.textWidth('+100'); p.textSize(fs);
      const x0 = nRot * rs * 1.25 + tickW + fs * 0.9, x1 = W - 4, step = (x1 - x0) / 33, X = i => x0 + i * step;
      const cy = y + lh * 0.2 + ph, Y = (side, v) => side === 'up' ? cy - v * ph : cy + v * ph;
      c.geo = {x0, x1, step, cy, ph};
      // grid and value ticks
      p.textSize(rs);
      [1, 0.5, -0.5, -1].forEach(v => { p.stroke(FAINT); p.strokeWeight(1); p.line(x0, cy - v * ph, x1, cy - v * ph); p.noStroke(); p.fill(MID); p.textAlign(p.RIGHT); p.text((v > 0 ? '+' : '−') + Math.round(100 * Math.abs(v)), x0 - 6, cy - v * ph + rs * 0.35); });
      p.fill(60); p.text('0', x0 - 6, cy + rs * 0.35); p.textAlign(p.LEFT);
      // the side labels, turned
      [[rl[0], cy - ph / 2], [rl[1], cy + ph / 2]].forEach(([lines, my]) => {
        p.push(); p.translate(0, my); p.rotate(-p.HALF_PI); p.textAlign(p.CENTER); p.fill(60); p.textStyle(p.BOLD);
        lines.forEach((s, k) => p.text(s, 0, rs * 0.95 + k * rs * 1.25)); p.pop();
      });
      p.textSize(fs);
      // the bands, revealed left to right
      const ctx = p.drawingContext; ctx.save(); ctx.beginPath(); ctx.rect(x0 - 1, cy - ph - 6, X(prog) - x0 + 1.5, ph * 2 + 12); ctx.clip();
      const poly = (side, lo, hi) => { p.beginShape(); for (let i = 0; i < 34; i++) p.vertex(X(i), Y(side, hi[i])); for (let i = 33; i >= 0; i--) p.vertex(X(i), Y(side, lo[i])); p.endShape(p.CLOSE); };
      for (const side of ['up', 'down']) {
        const S = c.S[side], col = COL[side === 'up' ? D.a : D.b];
        S.bands.forEach(b => { const dim = c.sel != null && c.sel !== b.key; p.fill(col[0], col[1], col[2], 255 * b.op * (dim ? 0.22 : 1)); p.stroke(255); p.strokeWeight(1.2); poly(side, b.lo, b.hi); });
        p.fill(...REST); p.stroke(255); p.strokeWeight(1.2); poly(side, S.rest.lo, S.rest.hi); p.noStroke();
      }
      ctx.restore();
      p.stroke(80); p.strokeWeight(1); p.line(x0, cy, x1, cy); p.noStroke();
      // labels: each band's word and largest gap; inside the band when it fits, the largest gaps keep their place
      const ls = fs * 0.85; p.textSize(ls); p.textStyle(p.BOLD);
      const labs = [];
      for (const side of ['up', 'down']) c.S[side].bands.forEach(b => {
        const val = Math.max(...b.v), mi = b.v.indexOf(val);
        labs.push({b, side, val, mi, mid: Y(side, b.lo[mi] + val / 2), inside: val * ph >= ls * 1.4, txt: b.key + ' ' + (side === 'up' ? '+' : '−') + Math.round(100 * val)});
      });
      labs.sort((a, b) => b.val - a.val);
      const boxes = [], clamp = (xx, w) => Math.max(x0 + 3 + w / 2, Math.min(x1 - 3 - w / 2, xx));
      const clash = (xx, yy, w) => { const cx = clamp(xx, w); return boxes.some(q => Math.abs(q.y - yy) < ls * 1.2 && Math.abs(q.x - cx) < (q.w + w) / 2 + 4); };
      labs.forEach(lb => {
        const w = p.textWidth(lb.txt), dy = lb.side === 'up' ? -ls * 1.2 : ls * 1.2;
        let ly = lb.inside ? lb.mid + ls * 0.35 : (lb.side === 'up' ? Y('up', c.S.up.outer[lb.mi]) - 10 : Y('down', c.S.down.outer[lb.mi]) + 18);
        const ly0 = ly; while (clash(X(lb.mi), ly, w)) ly += dy;
        lb.ly = ly; lb.moved = ly !== ly0 || !lb.inside; lb.x = clamp(X(lb.mi), w); lb.w = w;
        boxes.push({x: lb.x, y: ly, w});
      });
      labs.forEach(lb => {
        const a = at(T1 + (lb.mi / 33) * SWEEP, 300); if (a <= 0) return;
        const dim = c.sel != null && c.sel !== lb.b.key;
        p.push(); p.drawingContext.globalAlpha = a * (dim ? 0.3 : 1);
        if (lb.moved) { p.stroke(80); p.strokeWeight(1); p.line(X(lb.mi), lb.mid, X(lb.mi), lb.side === 'up' ? lb.ly + 3 : lb.ly - ls); p.noStroke(); }
        p.textAlign(p.CENTER); p.stroke(255); p.strokeWeight(3.2); p.strokeJoin(p.ROUND); p.fill(INK); p.text(lb.txt, lb.x, lb.ly); p.noStroke(); p.text(lb.txt, lb.x, lb.ly);
        p.pop();
      });
      p.textStyle(p.NORMAL); p.textSize(fs);
      // the layer axis and the layer groups
      let ay = cy + ph + 8; p.stroke(MID); p.strokeWeight(1); p.line(x0, ay, x1, ay); p.noStroke();
      p.textSize(rs); p.textAlign(p.CENTER); p.fill(MID);
      for (let m = 0; m <= 32; m += 4) p.text(m, X(m), ay + rs * 1.4);
      const yb = ay + rs * 2.4; let gEnd = yb;
      D.groups.forEach(([nm, a, z]) => {
        const xa = X(a) - step / 2 + 2, xz = X(z) + step / 2 - 2, s = D.groupFmt.replace('{}', nm).replace('{}', a).replace('{}', z);
        p.noFill(); p.stroke(LIGHT); p.strokeWeight(1); p.line(xa, yb - 3, xa, yb); p.line(xa, yb, xz, yb); p.line(xz, yb - 3, xz, yb); p.noStroke();
        p.fill(60); const lines = p.textWidth(s) <= xz - xa ? [s] : [s.slice(0, s.indexOf(' (')), s.slice(s.indexOf(' (') + 1)];
        lines.forEach((ln, k) => p.text(ln, (xa + xz) / 2, yb + rs * 1.3 + k * rs * 1.2)); gEnd = Math.max(gEnd, yb + rs * 1.3 + (lines.length - 1) * rs * 1.2);
      });
      p.textSize(fs); p.fill(60); p.textStyle(p.BOLD); p.text('layer →', (x0 + x1) / 2, gEnd + lh * 1.1); p.textStyle(p.NORMAL); p.textAlign(p.LEFT);
      y = gEnd + lh * 2.4;
      p.fill(60); y = para(p, D.key, 0, y, W, lh);
      p.fill(MID); p.textSize(fs * 0.85); y = para(p, D.source, 0, y + lh * 0.2, W, lh * 0.9); p.textSize(fs);
      return y;
    },
  });
})();
