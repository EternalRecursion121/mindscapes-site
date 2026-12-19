/* 05 and 16 — the words read at a chat marker across all the questions, grouped by meaning, Zero beside Base.
   Chips come in group by group, most frequent first; a darker chip appears in more questions' readings. Tap to replay. */
(function () {
  const L = window.LIVE, {INK, MID, LIGHT, FAINT, ease, para, marker} = L;
  const make = id => L.fig({
    anim: 4200,
    init(c) { c.D = L.data('d' + id); },
    tap(c) { c.restart(); },
    scene(c, t) {
      const {p, W, fs, lh, D} = c;
      let y = lh;
      p.fill(INK); p.textStyle(p.BOLD); y = para(p, D.title, 0, y, W, lh); p.textStyle(p.NORMAL); y += lh * 0.3;
      y = marker(p, D.labels, D.read, D.layer, 0, y, W, lh, fs) + lh * 0.2;
      p.fill(MID); p.textSize(fs * 0.9); y = para(p, D.key, 0, y, W, lh * 0.9);
      if (D.key_self) {   // the token read as itself: a dashed outline
        p.stroke(INK); p.strokeWeight(1); p.drawingContext.setLineDash([2, 2]); p.noFill(); p.rect(0.5, y - fs * 0.8, fs * 1.4, fs * 0.9); p.drawingContext.setLineDash([]); p.noStroke();
        p.fill(MID); y = para(p, D.key_self, fs * 2, y, W - fs * 2, lh * 0.9);
      }
      p.textSize(fs); y += lh * 0.5;
      const cols = c.narrow ? [[0, W]] : [[0, (W - fs * 2) / 2], [(W + fs * 2) / 2, (W - fs * 2) / 2]];
      const pad = 4, chH = lh * 1.05;
      let k = 0, yEnd = y;
      ['z', 'b'].forEach((m, mi) => {
        const [x0, cw] = cols[c.narrow ? 0 : mi];
        let yy = c.narrow ? yEnd + (mi ? lh * 0.6 : 0) : y;
        p.fill(INK); p.textStyle(p.BOLD); p.text(D['head_' + m], x0, yy); p.textStyle(p.NORMAL); yy += lh * 0.4;
        p.stroke(INK); p.strokeWeight(1); p.line(x0, yy, x0 + cw, yy); p.noStroke(); yy += lh;
        D.models[m].forEach(G => {
          p.fill(MID); p.text(G.group, x0, yy); yy += lh * 1.05;
          let cx = x0;
          G.chips.forEach(([w, g, sh, self]) => {
            const gw = g ? p.textWidth(' ‘' + g + '’') : 0;
            p.textStyle(p.NORMAL); const ww = p.textWidth(w) + gw + pad * 2;
            if (cx + ww > x0 + cw && cx > x0) { cx = x0; yy += chH + 3; }
            const a = t === Infinity ? 1 : ease((t - k * 45) / 350); k++;
            if (a > 0) {
              const shade = Math.round(246 - sh * 82);   // near white → mid grey; ink stays readable
              p.fill(255 - (255 - shade) * a); p.rect(cx, yy - fs - 1, ww, chH - 1);
              if (self) { p.stroke(INK); p.strokeWeight(1); p.drawingContext.setLineDash([2, 2]); p.noFill(); p.rect(cx + 0.5, yy - fs - 0.5, ww - 1, chH - 2); p.drawingContext.setLineDash([]); p.noStroke(); }
              p.fill(INK); p.text(w, cx + pad, yy);
              if (g) { p.fill(60); p.text(' ‘' + g + '’', cx + pad + p.textWidth(w), yy); }
            }
            cx += ww + 3;
          });
          yy += chH + lh * 0.4;
        });
        yEnd = Math.max(yEnd, yy);
      });
      return yEnd;
    },
  });
  L.sketches['05'] = make('05');
  L.sketches['16'] = make('16');
})();
