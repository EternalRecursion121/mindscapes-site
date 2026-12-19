/* 09 — one multi-patch at layer 22: the 30 selected words are struck out, 'happy' goes in, its rank at the reply start
   drops to 1 from layer 22 on, and the reply changes. Plays when it comes into view; tap to replay. */
(function () {
  const L = window.LIVE, {INK, MID, LIGHT, FAINT, ease, para, rich, marks} = L;
  const T = {chips: 300, strike: 1500, word: 2000, unedited: 2300, edited: 3500, reply: 4300};
  L.sketches['09'] = L.fig({
    anim: 8500,
    init(c) { c.D = L.data('d09'); },
    tap(c) { c.restart(); },
    scene(c, t) {
      const {p, W, fs, lh, D} = c;
      let y = lh;
      p.fill(INK); p.textStyle(p.BOLD); y = para(p, D.title, 0, y, W, lh); p.textStyle(p.NORMAL);
      p.fill(60); y = para(p, D.key, 0, y + lh * 0.2, W, lh) + lh * 0.5;
      // the selected words, struck out one by one
      p.fill(MID); p.textStyle(p.BOLD); p.text(D.selectedLabel, 0, y); p.textStyle(p.NORMAL); y += lh * 1.1;
      let cx = 0; const pad = 4, chH = lh * 1.05, n = D.sources.length;
      D.sources.forEach((s, i) => {
        const w = s.text.replace(/^ /, '␣'), g = s.gloss ? ' ‘' + s.gloss + '’' : '';
        const ww = p.textWidth(w + g) + pad * 2;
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
      p.fill(MID); p.text(D.newWord[0], 0, y);
      if (nw > 0) { const x0 = p.textWidth(D.newWord[0] + ' ') + 3; p.push(); p.drawingContext.globalAlpha = nw; rich(p, [[D.newWord[1], 'box']], x0, y, W, lh); p.pop(); }
      y += lh * 1.8;
      // rank of the new word at the reply start, by layer: log scale, rank 1 at the top
      p.fill(MID); p.textStyle(p.BOLD); p.text(D.rankHead.charAt(0) + D.rankHead.slice(1).toLowerCase().replace('‘happy’', '‘happy’'), 0, y); p.textStyle(p.NORMAL); y += lh * 0.8;
      const ax = p.textWidth('100k') + fs * 0.6, pw = W - ax - fs * 1.2, ph = Math.max(110, Math.min(170, W * 0.3)), top = y;
      const X = m => ax + m / 33 * pw, Y = r => top + Math.log10(Math.max(1, r)) / D.decades * ph;
      const labs = ['1', '10', '100', '1k', '10k', '100k', '1M'];
      for (let d = 0; d <= D.decades; d++) {
        p.stroke(d === 0 ? LIGHT : FAINT); p.strokeWeight(1); p.line(ax, Y(Math.pow(10, d)), ax + pw, Y(Math.pow(10, d))); p.noStroke();
        p.fill(MID); p.textAlign(p.RIGHT); p.text(labs[d], ax - fs * 0.4, Y(Math.pow(10, d)) + fs * 0.35); p.textAlign(p.LEFT);
      }
      // the edited layer, as a band
      p.fill(INK, 18); p.rect(X(D.layer) - pw / 66, top, pw / 33, ph);
      const draw = (pts, upto, st) => { p.noFill(); st(); p.beginShape(); pts.filter(([m]) => m <= upto).forEach(([m, r]) => p.vertex(X(m), Y(r))); p.endShape(); p.noStroke(); };
      const u = t === Infinity ? 33 : 33 * ease((t - T.unedited) / 1100), e = t === Infinity ? 33 : D.layer + (33 - D.layer) * ease((t - T.edited) / 700);
      if (u > 0) draw(D.ranks.cl, u, () => { p.stroke(MID); p.strokeWeight(1.2); p.drawingContext.setLineDash([3, 3]); });
      p.drawingContext.setLineDash([]);
      if (t > T.edited) {
        // the drop: from the unedited rank at the edited layer down to the edited rank
        const r0 = (D.ranks.cl.find(([m]) => m === D.layer) || [0, 1])[1], r1 = D.ranks.ed[0][1], dg = ease((t - T.edited) / 350);
        p.stroke(INK); p.strokeWeight(1); p.drawingContext.setLineDash([2, 2]); p.line(X(D.layer), Y(r0), X(D.layer), Y(r0) + (Y(r1) - Y(r0)) * dg); p.drawingContext.setLineDash([]); p.noStroke();
        draw(D.ranks.ed, e, () => { p.stroke(INK); p.strokeWeight(2.2); });
      }
      // line labels at the right end
      if (u >= 33) { const last = D.ranks.cl[D.ranks.cl.length - 1][1], lw = p.textWidth(D.lineLabels[1]), ly = Y(last) + lh * 1.1;
        p.fill(255); p.rect(ax + pw - lw - 3, ly - fs, lw + 6, fs + 4); p.fill(MID); p.textAlign(p.RIGHT); p.text(D.lineLabels[1], ax + pw, ly); p.textAlign(p.LEFT); }
      if (e >= 33 && t > T.edited) { p.fill(INK); p.textAlign(p.RIGHT); p.text(D.lineLabels[0], ax + pw, Y(1) + lh * 0.9); p.textAlign(p.LEFT); }
      y = top + ph + lh * 0.9;
      p.fill(MID); p.textAlign(p.CENTER); [8, 16, 24, 33].filter(m => Math.abs(m - D.layer) > 2).forEach(m => p.text(m, X(m), y));
      p.textAlign(p.LEFT); p.text(D.axisLabel + ' 0', X(0) - p.textWidth('0') / 2, y); p.textAlign(p.CENTER);
      p.fill(INK); p.textStyle(p.BOLD); p.text(D.layer, X(D.layer), y); p.textStyle(p.NORMAL); p.textAlign(p.LEFT);
      y += lh * 1.6;
      // the two replies
      const typ = (s, t0) => t === Infinity ? Infinity : Math.floor((t - t0) / 16);
      const two = !c.narrow, cw = two ? (W - fs * 1.5) / 2 : W;
      const heads = D.replyHeads.map(h => h.charAt(0) + h.slice(1).toLowerCase());
      p.fill(MID); p.textStyle(p.BOLD); p.text(heads[0], 0, y); p.textStyle(p.NORMAL);
      let y1 = rich(p, [[D.without, '']], 0, y + lh * 1.1, cw, lh, {n: typ(D.without, T.reply), ink: 70});
      const x2 = two ? cw + fs * 1.5 : 0, yy = two ? y : y1 + lh * 0.5;
      p.fill(INK); p.textStyle(p.BOLD); p.text(heads[1].replace(/layer (\d+)/, 'layer $1'), x2, yy); p.textStyle(p.NORMAL);
      const y2 = rich(p, marks(D.with, [D.word], 'markb'), x2, yy + lh * 1.1, cw, lh, {n: typ(D.with, T.reply + (two ? 0 : 1600))});
      return Math.max(y1, y2);
    },
  });
})();
