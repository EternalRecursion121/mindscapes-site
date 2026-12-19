/* shared: a table of replies, one row per layer / seed / question. D = {title, key: [[text, style]…], key2, head, mark: [words],
   mode: 'full' (every reply wrapped in full) | 'line' (one line each, tap a row to open it), rows: [{label, sub, text, cut}]}.
   Rows type in one after another when the figure comes into view; the new word is highlighted as it appears. */
(function () {
  const L = window.LIVE, {INK, MID, LIGHT, FAINT, para, rich, marks, fit} = L;
  L.rows = id => L.fig({
    anim: c => c.end,
    init(c) {
      c.D = L.data('d' + id); c.open = -1;
      const D = c.D, chars = D.rows.reduce((a, r) => a + r.text.length, 0);
      // timing: short tables type each reply; long ones sweep down fast
      c.per = D.mode === 'full' ? Math.min(28, 9000 / chars) : 3;
      c.gap = D.mode === 'full' ? 350 : 110;
      c.starts = []; let s = 300; D.rows.forEach(r => { c.starts.push(s); s += c.gap + (D.mode === 'full' ? r.text.length * c.per : 0); });
      c.end = s + 600;
    },
    tap(c) { if (c.D.mode !== 'line') c.restart(); },
    scene(c, t) {
      const {p, W, fs, lh, D} = c;
      let y = lh;
      if (D.title) { p.fill(INK); p.textStyle(p.BOLD); y = para(p, D.title, 0, y, W, lh); p.textStyle(p.NORMAL); y += lh * 0.25; }
      y = L.keyLine(p, D.key, 0, y, W, lh);
      if (D.key2) { p.fill(MID); y = para(p, D.key2, 0, y, W, lh); }
      y += lh * 0.5;
      // label column: as wide as the longest label, or labels above the text when that would squeeze the replies
      const labs = D.rows.map(r => [r.label || '', r.sub || '']), lab = i => labs[i][0] + (labs[i][0] && labs[i][1] ? '  ' : '') + labs[i][1];
      // a label wider than a third of the width goes on its own line (that row only); the column fits the others
      const fits = labs.map((_, i) => p.textWidth(lab(i)) + fs <= W * 0.32);
      const lw = Math.max(0, ...labs.map((_, i) => fits[i] ? p.textWidth(lab(i)) + fs : 0));
      const tx = lw, tw = W - tx, stacked = false;
      p.fill(MID); p.textStyle(p.BOLD); if (D.headL && p.textWidth(D.headL) < tx) p.text(D.headL, 0, y); p.text(D.head, tx, y); p.textStyle(p.NORMAL);
      y += lh * 0.45; p.stroke(INK); p.strokeWeight(1); p.line(0, y, W, y); p.noStroke(); y += lh;
      const openRow = c.open;
      D.rows.forEach((r, i) => {
        const y0 = y, st = c.starts[i];
        const n = t === Infinity ? Infinity : D.mode === 'full' ? Math.floor((t - st) / c.per) : (t - st > 0 ? Infinity : 0);
        if (i % 2 === 1 && D.zebra !== false) { p.fill(248); p.rect(0, y - lh * 0.8, W, 1); }
        p.fill(i === 0 && D.firstInk !== false ? INK : MID);
        if (!fits[i]) y = para(p, lab(i), 0, y, W, lh);
        else { p.textAlign(D.alignR ? p.RIGHT : p.LEFT); p.text(lab(i), D.alignR ? lw - fs : 0, y); p.textAlign(p.LEFT); }
        const tx_ = fits[i] ? tx : 0, tw_ = fits[i] ? tw : W;
        const segs = marks(r.text + (r.cut ? '…' : ''), D.mark, 'markb');
        if (D.mode === 'line' && i !== openRow) {
          // one line: cut to the width, with the highlight kept
          const one = []; let acc = 0, room = tw_ - p.textWidth('…');
          for (const [s, stl] of segs) {
            p.textStyle(stl === 'markb' ? p.BOLD : p.NORMAL); const w = p.textWidth(s); p.textStyle(p.NORMAL);
            if (acc + w <= room) { one.push([s, stl]); acc += w; continue; }
            let k = s.length; p.textStyle(stl === 'markb' ? p.BOLD : p.NORMAL); while (k > 0 && acc + p.textWidth(s.slice(0, k)) > room) k--; p.textStyle(p.NORMAL);
            one.push([s.slice(0, k).replace(/\s+$/, '') + '…', stl]); acc = W; break;
          }
          rich(p, one, tx_, y, tw_ + 50, lh, {n});
          y += lh;
        } else y = rich(p, segs, tx_, y, tw_, lh, {n});
        if (D.mode === 'line') c.hit(0, y0 - lh * 0.8, W, y - y0 + lh * 0.1, () => { c.open = c.open === i ? -1 : i; c.relayout(); });
        if (i === 0 || D.rule) { p.stroke(FAINT); p.strokeWeight(1); p.line(0, y - lh * 0.55, W, y - lh * 0.55); p.noStroke(); }
        y += D.mode === 'full' ? lh * 0.35 : lh * 0.1;
      });
      return y;
    },
  });
})();
