/* 08 — box words out, garden in: the box words are struck out, 'garden' goes in, and six questions' replies come back
   unedited, with the box words swapped, and with random words swapped. The edit plays once, then the replies appear;
   tap to replay. Narrow: one question at a time with its three replies; tap a question to see its replies. */
(function () {
  const L = window.LIVE, {INK, MID, FAINT, para, rich, hiWords} = L;
  const PER = 9, T0 = 2500;
  const cells = c => c.D.rows.map(r => r.cols.map(k => hiWords(k.words, k.hi)));
  L.sketches['08'] = L.fig({
    anim: c => c.cycled ? 0 : T0 + 500,
    init(c) {
      c.D = L.data('d08'); c.q = 0; c.pinned = false; c.cycled = false; c.S = cells(c);
      c.len = i => Math.max(...c.D.rows[i].cols.map(k => k.words.join(' ').length));
      // wide: rows start one after another; the three cells of a row type together
      c.starts = []; let s = T0; c.D.rows.forEach((_, i) => { c.starts.push(s); s += 450 + c.len(i) * PER * 0.35; });
      c.end = Math.max(...c.starts.map((st, i) => st + c.len(i) * PER)) + 600;
    },
    states(c) { return c.narrow ? c.D.rows.map((_, i) => () => { c.keep = c.keep == null ? c.q : c.keep; c.q = i; }) : [() => {}]; },
    restore(c) { if (c.keep != null) c.q = c.keep; c.keep = null; },
    tap(c) { c.cycled = false; c.restart(); },
    scene(c, t) {
      const {p, W, fs, lh, D} = c;
      let y = lh;
      p.fill(INK); p.textStyle(p.BOLD); y = para(p, D.title, 0, y, W, lh); p.textStyle(p.NORMAL); y += lh * 0.2;
      const parts = D.key.split(' · '), last = parts.pop();
      y = L.keyLine(p, [[parts.join(' · ') + ' ·  ', ''], ['\u00a0\u00a0\u00a0', 'mark'], [' ' + last, '']], 0, y, W, lh);
      y += lh * 0.5;
      y = L.swap(c, D, c.cycled ? Infinity : t, y);
      const tab = c.cycled || t === Infinity ? 1 : L.ease((t - T0) / 450);   // the replies fade in once the edit is made
      const n0 = () => Infinity;
      if (!c.narrow) {
        // the table: three columns, a row per question
        const gap = fs * 1.2, cw = (W - gap * 2) / 3, X = j => j * (cw + gap);
        p.fill(MID); p.textStyle(p.BOLD); y = Math.max(...D.heads.map((h, j) => para(p, h, X(j), y, cw, lh))) - lh; p.textStyle(p.NORMAL);
        y += lh * 0.45; p.stroke(INK); p.strokeWeight(1); p.line(0, y, W, y); p.noStroke(); y += lh;
        p.push(); p.drawingContext.globalAlpha = tab;
        D.rows.forEach((r, i) => {
          p.fill(MID); p.text(r.q + '  ', 0, y); p.fill(INK); p.textStyle(p.BOLD); p.text(r.layer, p.textWidth(r.q + '  '), y); p.textStyle(p.NORMAL);
          y += lh * 1.1;
          const ys = c.S[i].map((segs, j) => rich(p, segs, X(j), y, cw, lh, {n: n0(c.starts[i])}));
          y = Math.max(...ys) + lh * 0.2;
          p.stroke(FAINT); p.strokeWeight(1); p.line(0, y - lh * 0.6, W, y - lh * 0.6); p.noStroke();
          y += lh * 0.5;
        });
        p.pop();
        return y - lh * 0.5;
      }
      // narrow: the questions as a list, then the chosen one's three replies
      D.rows.forEach((r, i) => {
        const on = i === c.q;
        p.fill(on ? INK : MID); p.textStyle(on ? p.BOLD : p.NORMAL); p.text(on ? '▸' : ' ', 0, y);
        const y0 = y; y = para(p, r.q, fs * 1.4, y, W - fs * 1.4, lh); p.textStyle(p.NORMAL);
        c.hit(0, y0 - lh * 0.8, W, y - y0, () => { c.q = i; c.cycled = true; });
      });
      y += lh * 0.3; p.stroke(INK); p.strokeWeight(1); p.line(0, y - lh * 0.6, W, y - lh * 0.6); p.noStroke();
      const r = D.rows[c.q];
      p.fill(INK); p.textStyle(p.BOLD); p.text(r.layer, 0, y + lh * 0.3); p.textStyle(p.NORMAL); y += lh * 1.5;
      const st = 0; p.push(); p.drawingContext.globalAlpha = tab;
      c.S[c.q].forEach((segs, j) => {
        p.fill(MID); p.textStyle(p.BOLD); y = para(p, D.heads[j], 0, y, W, lh); p.textStyle(p.NORMAL);
        y = rich(p, segs, 0, y, W, lh, {n: n0(st)}) + lh * 0.45;
      });
      p.pop();
      return y - lh * 0.45;
    },
  });
})();
