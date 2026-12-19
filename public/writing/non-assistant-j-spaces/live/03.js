/* 03 — which words stand out more in each model's reading, by layer group (Zero vs Base + prompt, at the reply start).
   A cursor runs up through the 34 layers and each group's words appear as it passes; tap a group to mark its layers. */
(function () {
  const L = window.LIVE, {INK, MID, LIGHT, FAINT, para, rich, strip} = L;
  L.sketches['03'] = L.fig({
    anim: 4200,
    init(c) { c.D = L.data('d03'); c.sel = -1; },
    tap(c) { c.sel = -1; },
    scene(c, t) {
      const {p, W, fs, lh, D} = c;
      let y = lh;
      p.fill(INK); p.textStyle(p.BOLD); y = para(p, '“' + D.prompt + '”', 0, y, W, lh); p.textStyle(p.NORMAL);
      p.fill(60); y = para(p, D.title2, 0, y, W, lh) + lh * 0.5;
      y = strip(p, D.tokens, 0, y, W, lh, {mark: [D.pos], label: i => i === D.pos ? 'reply ▮' : null}) + lh * 0.3;
      // layer ruler 0–33, the cursor, and the three groups under it
      const cur = t === Infinity ? 34 : Math.min(34, t / 3000 * 34);
      const cw = W / 34;
      for (let m = 0; m < 34; m++) {
        const B = D.bands.find(b => m >= b.lo && m <= b.hi), bi = D.bands.indexOf(B);
        p.fill(m < cur ? (c.sel === bi ? INK : c.sel >= 0 ? FAINT : LIGHT) : FAINT);
        p.rect(m * cw + 1, y - fs * 0.8, cw - 2, fs * 0.8);
      }
      p.fill(MID); p.text('layer 0', 1, y + lh * 0.7); [12, 24].forEach(m => p.text(m, m * cw + 1, y + lh * 0.7));
      p.textAlign(p.RIGHT); p.text(33, W - 1, y + lh * 0.7); p.textAlign(p.LEFT);
      y += lh * 1.9;
      const a = D.names[D.a], b = D.names[D.b];
      const words = (ws, gs) => { const out = []; ws.forEach((w, i) => { if (i) out.push([', ', '']); out.push([w, '']); if (gs[i]) out.push([' ‘' + gs[i] + '’', 'dim']); }); return out; };
      if (!c.narrow) {
        const c1 = fs * 11, c2 = (W - c1) / 2;
        p.fill(MID); p.textStyle(p.BOLD); p.text('layers', 0, y); p.text('higher in ' + a, c1, y); p.text('higher in ' + b, c1 + c2, y); p.textStyle(p.NORMAL);
        y += lh * 0.5; p.stroke(INK); p.strokeWeight(1); p.line(0, y, W, y); p.noStroke(); y += lh;
        D.bands.forEach((B, i) => {
          const y0 = y, on = cur > B.lo;
          p.fill(c.sel === i ? INK : MID); p.textStyle(c.sel === i ? p.BOLD : p.NORMAL); p.text(B.name + ' (' + B.lo + '–' + B.hi + ')', 0, y); p.textStyle(p.NORMAL);
          if (on) {
            const y1 = rich(p, words(B.up, B.gup), c1, y, c2 - fs, lh, {ink: INK});
            const y2 = rich(p, words(B.down, B.gdown), c1 + c2, y, c2 - fs, lh, {ink: 70});
            y = Math.max(y1, y2);
          } else y += lh;
          c.hit(0, y0 - lh, W, y - y0 + lh * 0.2, () => { c.sel = c.sel === i ? -1 : i; });
          p.stroke(FAINT); p.line(0, y - lh * 0.55, W, y - lh * 0.55); p.noStroke(); y += lh * 0.25;
        });
      } else {
        D.bands.forEach((B, i) => {
          const y0 = y, on = cur > B.lo;
          p.fill(c.sel === i ? INK : MID); p.textStyle(p.BOLD); p.text(B.name + ' layers (' + B.lo + '–' + B.hi + ')', 0, y); p.textStyle(p.NORMAL); y += lh;
          [[a, B.up, B.gup, INK], [b, B.down, B.gdown, 70]].forEach(([nm, ws, gs, ink]) => {
            p.fill(MID); p.text(nm + ':', 0, y);
            const ix = p.textWidth('Base + prompt: ');
            y = on ? rich(p, words(ws, gs), ix, y, W - ix, lh, {ink}) : y + lh;
          });
          c.hit(0, y0 - lh, W, y - y0 + lh * 0.2, () => { c.sel = c.sel === i ? -1 : i; });
          y += lh * 0.4;
        });
      }
      p.fill(MID); p.textSize(fs * 0.85); y = para(p, D.footer, 0, y + lh * 0.3, W, lh * 0.85); p.textSize(fs);
      return y;
    },
  });
})();
