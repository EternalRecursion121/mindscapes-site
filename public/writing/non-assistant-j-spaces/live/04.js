/* 04 — words that stand out at the chat markers: Zero vs Base at <|im_start|> (layer 24) and at "assistant" (layer 17).
   Tap a marker's name to switch between them. */
(function () {
  const L = window.LIVE, {INK, MID, LIGHT, FAINT, ease, para, rich, marker} = L;
  const words = (ws, ink) => { const out = []; ws.forEach(([w, g], i) => { if (i) out.push([', ', '']); out.push([w, '']); if (g) out.push([' ‘' + g + '’', 'dim']); }); return out; };
  L.sketches['04'] = L.fig({
    anim: 5200, loop: 1,
    init(c) { c.D = L.data('d04'); c.s = 0; c.pinned = false; },
    next(c) { if (!c.pinned) c.s = 1 - c.s; },
    states(c) { return [0, 1].map(i => () => { c.keep = c.keep == null ? c.s : c.keep; c.s = i; }); },
    restore(c) { c.s = c.keep; c.keep = null; },
    scene(c, t) {
      const {p, W, fs, lh, D} = c;
      const S = D.sections[c.s], P = D.sections[1 - c.s];
      // the first 900 ms the marks slide from the other section's read point to this one's
      const g = t === Infinity ? 1 : ease(t / 900);
      let y = lh;
      p.fill(INK); p.textStyle(p.BOLD); y = para(p, S.title, 0, y, W, lh); p.textStyle(p.NORMAL); y += lh * 0.3;
      y = marker(p, S.labels, P.read + (S.read - P.read) * g, P.layer + (S.layer - P.layer) * g, 0, y, W, lh, fs) + lh * 0.2;
      let ox = 0;
      D.sections.forEach((_, i) => {
        const on = i === c.s, s = (on ? '▸ ' : '  ') + (i ? '“assistant”' : '<|im_start|>');
        p.fill(on ? INK : MID); p.textStyle(on ? p.BOLD : p.NORMAL); p.text(s, ox, y); const w = p.textWidth(s); p.textStyle(p.NORMAL);
        c.hit(ox, y - lh * 0.8, w, lh, () => { c.s = i; });
        ox += w + p.textWidth('   ');
      });
      y += lh * 1.4;
      const fadeIn = k => t === Infinity ? 1 : ease((t - 700 - k * 260) / 500);
      if (!c.narrow) {
        const c1 = W * 0.3, c2 = (W - c1) * 0.5, c3 = W - c1 - c2;
        p.fill(MID); p.textStyle(p.BOLD); p.text(L.fit(p, D.head_z, c2 - fs), c1, y); p.text(L.fit(p, D.head_b, c3), c1 + c2, y); p.textStyle(p.NORMAL);
        y += lh * 0.5; p.stroke(INK); p.strokeWeight(1); p.line(0, y, W, y); p.noStroke(); y += lh;
        S.rows.forEach((r, k) => {
          const a = fadeIn(k), y0 = y;
          p.fill(INK); const yq = para(p, '“' + r.q + '”', 0, y, c1 - fs, lh);
          const y1 = rich(p, words(r.up), c1, y, c2 - fs, lh, {ink: p.lerpColor(p.color(255), p.color(INK), a), n: a > 0 ? Infinity : 0});
          const y2 = rich(p, words(r.down), c1 + c2, y, c3, lh, {ink: p.lerpColor(p.color(255), p.color(80), a), n: a > 0 ? Infinity : 0});
          y = Math.max(yq, y1, y2);
          p.stroke(FAINT); p.line(0, y - lh * 0.55, W, y - lh * 0.55); p.noStroke(); y += lh * 0.3;
        });
      } else {
        S.rows.forEach((r, k) => {
          const a = fadeIn(k);
          p.fill(INK); p.textStyle(p.BOLD); y = para(p, '“' + r.q + '”', 0, y, W, lh); p.textStyle(p.NORMAL);
          const ix = p.textWidth('Base: ');
          [['Zero', r.up, INK], ['Base', r.down, 80]].forEach(([nm, ws, ink]) => {
            p.fill(MID); p.text(nm + ':', 0, y);
            y = rich(p, words(ws), ix, y, W - ix, lh, {ink: p.lerpColor(p.color(255), p.color(ink), a), n: a > 0 ? Infinity : 0});
          });
          y += lh * 0.4;
        });
      }
      return y;
    },
  });
})();
