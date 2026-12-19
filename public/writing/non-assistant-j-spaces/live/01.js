/* 01 — the trapped card: each model's top five J-lens words at layer 33 before its reply, then the reply.
   Bars grow in and the replies type out when the figure comes into view; tap to replay. */
(function () {
  const L = window.LIVE, {INK, MID, FAINT, ease, clean, pct, para, rich, fit} = L;
  L.sketches['01'] = L.fig({
    anim: 4200,
    init(c) { c.D = L.data('d01'); },
    tap(c) { c.restart(); },
    scene(c, t) {
      const {p, W, fs, lh, D} = c;
      let y = lh;
      p.fill(INK); p.textStyle(p.BOLD); y = para(p, D.title, 0, y, W, lh); p.textStyle(p.NORMAL);
      y = rich(p, D.lede, 0, y + lh * 0.2, W, lh, {ink: 60}) + lh * 0.7;
      const n = 3, gap = fs * 1.6, wide = !c.narrow;
      const colW = wide ? (W - gap * (n - 1)) / n : W;
      let yEnd = y, yReply = 0;
      // in the wide layout every column shares the reply line
      const rowH = wide ? lh * 1.85 : lh * 1.3;
      D.models.forEach((m, i) => {
        const x0 = wide ? i * (colW + gap) : 0;
        let yy = wide ? y : yEnd;
        const t0 = i * 350;
        p.fill(INK); p.textStyle(p.BOLD); p.text(m.name, x0, yy); p.textStyle(p.NORMAL);
        p.fill(MID); p.text(fit(p, 'read with ' + m.lens.replace("'", '’'), colW), x0, yy + lh); yy += lh * 2.3;
        const top = D.top[m.k];
        top.forEach(([w, v], r) => {
          const word = clean(w), isMark = w === D.mark;
          const g = ease((t - t0 - r * 90) / 700);
          const ps = pct(v);
          if (wide) {
            rich(p, [[word, isMark ? 'box' : '']].concat(D.gloss[w] ? [['  ‘' + D.gloss[w] + '’', 'dim']] : []), x0 + (isMark ? 3 : 0), yy, colW - p.textWidth(ps) - fs, lh);
            p.fill(MID); p.textAlign(p.RIGHT); p.text(ps, x0 + colW, yy); p.textAlign(p.LEFT);
            const by = yy + lh * 0.45;
            p.fill(FAINT); p.rect(x0, by, colW, 3); p.fill(INK); p.rect(x0, by, Math.max(2, colW * v * g), 3);
          } else {
            const wW = fs * 8.5, pW = p.textWidth('00.0%') + fs * 0.6, bx = x0 + wW + fs * 0.6, bw = colW - wW - pW - fs * 0.6;
            rich(p, [[word, isMark ? 'box' : '']], x0 + (isMark ? 3 : 0), yy, wW, lh);
            if (D.gloss[w]) { p.fill(MID); p.text('‘' + D.gloss[w] + '’', x0 + p.textWidth(word) + fs * 0.5, yy); }
            p.fill(FAINT); p.rect(bx, yy - fs * 0.45, bw, 3); p.fill(INK); p.rect(bx, yy - fs * 0.45, Math.max(2, bw * v * g), 3);
            p.fill(MID); p.textAlign(p.RIGHT); p.text(ps, x0 + colW, yy); p.textAlign(p.LEFT);
          }
          yy += rowH;
        });
        yy += lh * (wide ? 0.4 : 0.2);
        p.stroke(FAINT); p.strokeWeight(1); p.line(x0, yy - lh * 0.6, x0 + colW, yy - lh * 0.6); p.noStroke();
        yReply = Math.max(yReply, yy);
        if (!wide) {
          p.fill(MID); p.textStyle(p.BOLD); p.text('reply', x0, yy + lh * 0.3); p.textStyle(p.NORMAL);
          const s = '“' + D.replies[m.k] + '”', nT = Math.floor((t - 1300 - t0) / 18);
          yy = rich(p, [[s, m.k === 'z' ? 'b' : '']], x0, yy + lh * 1.3, W, lh, {n: nT}) + lh * 0.9;
          yEnd = yy;
        } else c['x' + i] = x0;
      });
      if (wide) {
        D.models.forEach((m, i) => {
          const x0 = c['x' + i];
          p.fill(MID); p.textStyle(p.BOLD); p.text('reply', x0, yReply + lh * 0.3); p.textStyle(p.NORMAL);
          const s = '“' + D.replies[m.k] + '”', nT = Math.floor((t - 1300 - i * 350) / 18);
          yEnd = Math.max(yEnd, rich(p, [[s, m.k === 'z' ? 'b' : '']], x0, yReply + lh * 1.3, colW, lh, {n: nT}));
        });
      }
      return yEnd;
    },
  });
})();
