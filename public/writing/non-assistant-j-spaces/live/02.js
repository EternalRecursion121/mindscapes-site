/* 02 — more readings from Zero's lens: four questions, Zero's top five readings before the reply, and the reply.
   Cycles through the questions; tap one to stay on it. */
(function () {
  const L = window.LIVE, {INK, MID, FAINT, ease, para, rich, fit} = L;
  const pct = s => { const v = s * 100; return v >= 10 ? v.toFixed(0) + '%' : v >= 1 ? v.toFixed(1) + '%' : (+v.toPrecision(1)) + '%'; };
  L.sketches['02'] = L.fig({
    anim: 3600, loop: 2600,
    init(c) { c.D = L.data('d02'); c.q = 0; c.pinned = false; },
    next(c) { if (!c.pinned) c.q = (c.q + 1) % c.D.rows.length; },
    states(c) { return c.D.rows.map((_, i) => () => { c.keep = c.keep == null ? c.q : c.keep; c.q = i; }); },
    restore(c) { c.q = c.keep; c.keep = null; },
    scene(c, t) {
      const {p, W, fs, lh, D} = c;
      let y = lh;
      p.fill(INK); p.textStyle(p.BOLD); y = para(p, D.title, 0, y, W, lh); p.textStyle(p.NORMAL);
      p.fill(60); y = para(p, D.lede, 0, y + lh * 0.2, W, lh) + lh * 0.6;
      // the questions, as a list to pick from
      D.rows.forEach((r, i) => {
        const on = i === c.q, s = '“' + r.prompt + '”';
        p.fill(on ? INK : MID); p.textStyle(on ? p.BOLD : p.NORMAL);
        p.text(on ? '▸' : ' ', 0, y);
        const y0 = y; y = para(p, s, fs * 1.4, y, W - fs * 1.4, lh); p.textStyle(p.NORMAL);
        c.hit(0, y0 - lh * 0.8, W, y - y0, () => { c.q = i; c.pinned = true; c.restart(); });
      });
      y += lh * 0.5;
      p.stroke(INK); p.strokeWeight(1); p.line(0, y - lh * 0.6, W, y - lh * 0.6); p.noStroke();
      const r = D.rows[c.q];
      p.fill(MID); p.text('reply start · layer ' + r.layer, 0, y + lh * 0.3); y += lh * 1.5;
      // reading: word | bar | share
      const wW = Math.min(fs * 12, W * 0.38), pW = p.textWidth('00.0%'), bx = wW + fs * 0.6, bw = W - bx - pW - fs * 0.8;
      r.top5.forEach(([tok, v], i) => {
        const sp = tok.startsWith(' '), w = tok.replace(/^ /, ''), g = ease((t - i * 110) / 700);
        rich(p, [[(sp ? '␣' : '') + w, i === 0 ? 'box' : '']], i === 0 ? 3 : 0, y, wW, lh);
        if (r.gloss[w]) { p.fill(MID); p.text('‘' + r.gloss[w] + '’', p.textWidth((sp ? '␣' : '') + w) + fs * 0.9, y); }
        p.fill(FAINT); p.rect(bx, y - fs * 0.45, bw, 3); p.fill(INK); p.rect(bx, y - fs * 0.45, Math.max(2, bw * v * g), 3);
        p.fill(MID); p.textAlign(p.RIGHT); p.text(pct(v), W, y); p.textAlign(p.LEFT);
        y += lh * 1.3;
      });
      y += lh * 0.4;
      p.fill(MID); p.textStyle(p.BOLD); p.text('reply', 0, y); p.textStyle(p.NORMAL);
      y = rich(p, [['“' + r.reply + '”', '']], 0, y + lh, W, lh, {n: Math.floor((t - 900) / 22)});
      p.fill(MID); p.textSize(fs * 0.85); y = para(p, D.footer, 0, y + lh * 0.6, W, lh * 0.85); p.textSize(fs);
      return y;
    },
  });
})();
