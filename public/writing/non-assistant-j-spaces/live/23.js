/* 23 — Similarity of the models' readings, layer by layer, for three pairs of models. The question set's band and median
   come up first, then this chat's line runs across the layers in all three strips at once. Move or drag across the strips
   to follow one layer through all three; tap the left margin to replay. No values are printed (the static prints none). */
(function () {
  const L = window.LIVE, {INK, MID, LIGHT, FAINT, ease, para} = L;
  const COL = {b: [232, 102, 58], p: [31, 174, 122], z: [43, 123, 214], zb: [111, 110, 105]};
  const T = {band: 200, line: 900, sweep: 2600};
  const kit = (tk, j) => {
    const t = tk[j];
    if (t === '<|im_start|>') return ['⟨start⟩', true];
    if (t === '<|im_end|>') return ['⟨end⟩', true];
    if (['user', 'assistant', 'system'].includes(t) && tk[j - 1] === '<|im_start|>') return [t + ':', true];
    if (t === '\n') return j === tk.length - 1 ? ['reply ▮', true] : ['⏎', true];
    return [t.replace(/^ +/, ''), false];
  };
  function hatch(p, x, y, w, h, step = 3.2, alpha = 0.42) {
    const ctx = p.drawingContext; ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.strokeStyle = '#000'; ctx.lineWidth = 0.7; ctx.globalAlpha *= alpha; ctx.beginPath();
    for (let d = -h; d < w; d += step) { ctx.moveTo(x + d, y + h); ctx.lineTo(x + d + h, y); }
    ctx.stroke(); ctx.restore();
  }
  // a token as a small white chip: leading spaces as a grey ␣, Han followed by its gloss; habit = the core hatched
  function chipTok(p, D, t, x, y, align, habit, sz) {
    const m = /^( +)(.*)$/s.exec(t), lead = m ? '␣'.repeat(m[1].length) : '', core = m ? m[2] : t;
    const g = D.gloss[core.trim()] ? ' ' + D.gloss[core.trim()] : '';
    p.textSize(sz); const wl = p.textWidth(lead), wc = p.textWidth(core); p.textSize(sz * 0.92); const wg = p.textWidth(g); p.textSize(sz);
    const tot = wl + wc + wg, x0 = align === 'center' ? x - tot / 2 : x + 3, asc = p.textAscent();
    p.fill(255); p.stroke(LIGHT); p.strokeWeight(1); p.rect(x0 - 3, y - asc - 2, tot + 6, asc + p.textDescent() + 4, 2); p.noStroke();
    p.fill(MID); p.text(lead, x0, y); p.fill(INK); p.text(core, x0 + wl, y);
    if (g) { p.textSize(sz * 0.92); p.fill(MID); p.text(g, x0 + wl + wc, y); p.textSize(sz); }
    if (habit) hatch(p, x0 + wl - 1, y - asc, wc + 2, asc + 1);
  }
  const dot = (p, x, y, col, hollow, r = 7.4) => {
    if (hollow) { p.fill(255); p.stroke(...col); p.strokeWeight(1.6); p.circle(x, y, r - 0.4); p.noStroke(); }
    else { p.noStroke(); p.fill(...col); p.circle(x, y, r); }
  };
  L.sketches['23'] = L.fig({
    anim: T.line + T.sweep + 900,
    init(c) { c.D = L.data('d23'); c.cur = null; },
    tap(c, x) { if (x < c.PX0 - 6) { c.cur = null; c.restart(); } },
    scrub(c, x) {
      if (c.PX0 == null || x < c.PX0 - c.pitch) return;
      c.cur = x > (c.PX33 + c.OUTX) / 2 ? 34 : L.clamp(Math.round((x - c.PX0) / c.pitch), 0, 33);
    },
    scene(c, t) {
      const {p, W, fs, lh, D, narrow} = c;
      const at = (a, dur) => t === Infinity ? 1 : ease((t - a) / dur);
      const prog = t === Infinity ? 34 : L.clamp((t - T.line) / T.sweep, 0, 1) * 33 + (t > T.line + T.sweep + 300 ? 1 : 0);
      let y = lh;
      p.fill(INK); p.textStyle(p.BOLD); y = para(p, '“' + D.prompt + '”', 0, y, W, lh); p.textStyle(p.NORMAL);
      y += lh * 0.25;
      // the chat as chips, the read token white on black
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
      // key: ink samples only (hue means model)
      const G = [111, 110, 105];
      const items = [
        [23, (x0, yy) => { p.stroke(...G); p.strokeWeight(1.8); p.line(x0, yy - 4, x0 + 18, yy - 4); p.noStroke(); dot(p, x0 + 9, yy - 4, G, false); }, D.key.line],
        [23, (x0, yy) => { p.fill(G[0], G[1], G[2], 38); p.rect(x0, yy - 10, 18, 12); p.stroke(G[0], G[1], G[2], 150); p.strokeWeight(1.1); p.line(x0, yy - 4, x0 + 18, yy - 4); p.noStroke(); }, D.key.band],
        [14, (x0, yy) => dot(p, x0 + 5, yy - 4, G, true), D.key.hollow],
        [p.textWidth(D.key.habit_sample) + 8, (x0, yy) => { p.fill(INK); p.text(D.key.habit_sample, x0, yy); hatch(p, x0 - 1, yy - asc, p.textWidth(D.key.habit_sample) + 2, asc + 1); }, D.key.habit],
      ];
      x = 0;
      items.forEach(([sw, draw, s]) => {
        const tw = p.textWidth(s);
        if (x > 0 && x + sw + tw > W) { x = 0; y += lh; }
        draw(x, y);
        if (sw + tw > W) { p.fill(60); const y2 = para(p, s, sw, y, W - sw, lh); y = y2 - lh; x = W; }
        else { p.fill(60); p.text(s, x + sw, y); x += sw + tw + fs * 1.4; }
      });
      y += lh * 1.6;
      p.fill(INK); p.textStyle(p.BOLD); p.textSize(fs * 1.15); y = para(p, D.heading, 0, y, W, lh * 1.1); p.textSize(fs); p.textStyle(p.NORMAL);
      y += lh * 0.1;
      // geometry: left margin for the end labels, layers 0–33, a gap, then "out"
      const ls = fs * 0.8;
      p.textSize(ls); let mw = Math.max(...D.endTop.concat(D.endBottom).map(s => p.textWidth(s)));
      p.textStyle(p.BOLD); mw = Math.max(mw, p.textWidth(D.yLabel)); p.textStyle(p.NORMAL); p.textSize(fs);
      const PX0 = mw + fs * 1.1, OUTX = W - fs * 2.4, PX33 = OUTX - fs * 3.2, pitch = (PX33 - PX0) / 33;
      Object.assign(c, {PX0, PX33, OUTX, pitch});
      const lx = Lr => Lr === 34 ? OUTX : PX0 + Lr * pitch, SH = narrow ? 62 : 76;
      const yTop = y;
      let sepTop = null, sepBot = null;
      D.pairs.forEach((pr, i) => {
        const col = i === 2 ? COL.zb : COL[pr.a];
        // the pair's names
        const sq = fs * 0.75; let hx = 0;
        [[pr.a, true], [D.vs, false], [pr.b, true]].forEach(([k, isName]) => {
          if (isName) { p.fill(...COL[k]); p.rect(hx, y - sq, sq, sq); hx += sq + fs * 0.4; p.fill(INK); p.textStyle(p.BOLD); p.text(D.name[k], hx, y); hx += p.textWidth(D.name[k]) + fs * 0.6; p.textStyle(p.NORMAL); }
          else { p.fill(MID); p.text(k, hx, y); hx += p.textWidth(k) + fs * 0.6; }
        });
        y += i === 0 ? lh * 1.55 : lh * 0.75;
        const y0 = y, yv = v => y0 + (1 - v) * SH;
        if (i === 0) sepTop = y0 - 4;
        // frame: top and bottom rules, light verticals every 4 layers
        p.stroke(FAINT); p.strokeWeight(1);
        p.line(PX0 - 6, yv(1), PX33 + 6, yv(1)); p.line(OUTX - 11, yv(1), OUTX + 11, yv(1));
        for (let m = 4; m <= 32; m += 4) p.line(lx(m), yv(1), lx(m), yv(0));
        p.stroke(LIGHT); p.line(PX0 - 6, yv(0), PX33 + 6, yv(0)); p.line(OUTX - 11, yv(0), OUTX + 11, yv(0)); p.noStroke();
        // the question set: middle half as a band, median as a thin line; out as a bar and a tick
        const ab = at(T.band, 700);
        if (ab > 0) {
          p.fill(col[0], col[1], col[2], 38 * ab);
          p.beginShape(); for (let m = 0; m <= 33; m++) p.vertex(lx(m), yv(pr.band[m][2])); for (let m = 33; m >= 0; m--) p.vertex(lx(m), yv(pr.band[m][0])); p.endShape(p.CLOSE);
          p.rect(OUTX - 5, yv(pr.band[34][2]), 10, Math.max(1, yv(pr.band[34][0]) - yv(pr.band[34][2])));
          p.noFill(); p.stroke(col[0], col[1], col[2], 140 * ab); p.strokeWeight(1.2);
          p.beginShape(); for (let m = 0; m <= 33; m++) p.vertex(lx(m), yv(pr.band[m][1])); p.endShape();
          p.line(OUTX - 8, yv(pr.band[34][1]), OUTX + 8, yv(pr.band[34][1])); p.noStroke();
        }
        // the cursor
        if (c.cur != null) { p.stroke(INK); p.strokeWeight(1); p.line(lx(c.cur), yv(1) - 4, lx(c.cur), yv(0) + 4); p.noStroke(); }
        // this chat: the line runs across the layers, a point wherever something is shared, hollow where saved words are little
        const v = pr.line, end = Math.min(prog, 33);
        p.stroke(...col); p.strokeWeight(2.4); p.noFill();
        for (let m = 1; m <= Math.ceil(end); m++) {
          const f = Math.min(1, end - (m - 1)); if (f <= 0) break;
          p.line(lx(m - 1), yv(v[m - 1]), lx(m - 1) + (lx(m) - lx(m - 1)) * f, yv(v[m - 1] + (v[m] - v[m - 1]) * f));
        }
        p.noStroke();
        for (let m = 0; m <= Math.floor(end); m++) if (v[m] > 0) dot(p, lx(m), yv(v[m]), col, pr.small[m], c.cur === m ? 10 : 7.4);
        const ao = at(T.line + T.sweep + 300, 300);
        if (ao > 0) {
          p.push(); p.drawingContext.globalAlpha = ao;
          dot(p, OUTX, yv(v[34]), col, pr.small[34], c.cur === 34 ? 10 : 7.4);
          chipTok(p, D, pr.out, OUTX + 7, yv(v[34]) + fs * 0.35, 'left', false, fs * 0.8);
          p.pop();
        }
        // the recurring words over the first strip, as the line reaches them
        if (i === 0) D.peaks.forEach(([m, tk, habit]) => {
          const a = at(T.line + (m / 33) * T.sweep, 300); if (a <= 0) return;
          p.push(); p.drawingContext.globalAlpha = a; chipTok(p, D, tk, lx(m), yv(1) - fs * 0.75, 'center', habit, fs * 0.8); p.pop();
        });
        // left labels: the ends in words on the first strip, "Similarity" on every strip
        p.textSize(ls); p.textAlign(p.RIGHT); const xr = PX0 - fs * 0.9;
        if (i === 0) {
          p.fill(80); p.text(D.endTop[0], xr, yv(1) + ls * 0.35); p.text(D.endTop[1], xr, yv(1) + ls * 1.75);
          p.text(D.endBottom[0], xr, yv(0) - ls * 1.1); p.text(D.endBottom[1], xr, yv(0) + ls * 0.3);
        }
        p.fill(INK); p.textStyle(p.BOLD); p.text(D.yLabel, xr, yv(0.5) + ls * 0.35); p.textStyle(p.NORMAL);
        p.textAlign(p.LEFT); p.textSize(fs);
        // the layer axis under every strip
        const ty = yv(0) + lh * 0.85; p.textSize(fs * 0.85); p.textAlign(p.CENTER);
        [0, 4, 8, 12, 16, 20, 24, 28, 33].forEach(m => { if (c.cur != null && c.cur !== m && Math.abs(m - c.cur) < 3 && c.cur !== 34) return; if (c.cur !== m) { p.fill(MID); p.text(m, lx(m), ty); } });
        if (c.cur != null && c.cur < 34) { p.fill(INK); p.textStyle(p.BOLD); p.text(c.cur, lx(c.cur), ty); p.textStyle(p.NORMAL); }
        p.fill(INK); p.textStyle(p.BOLD); p.text(D.axisOut, OUTX, ty); p.textStyle(p.NORMAL);
        p.textAlign(p.LEFT); p.textSize(fs);
        sepBot = yv(0) + 3;
        y = ty + lh * (i < 2 ? 1.3 : 0.4);
        if (i === 0) { p.stroke(INK); p.strokeWeight(0.8); p.drawingContext.setLineDash([4, 3]); p.line(0, y - lh * 0.55, W, y - lh * 0.55); p.drawingContext.setLineDash([]); p.noStroke(); }
      });
      // "out" set apart from layer 33
      const SEP = (PX33 + pitch / 2 + OUTX - 9) / 2;
      p.stroke(LIGHT); p.strokeWeight(1); p.drawingContext.setLineDash([2, 3]); p.line(SEP, sepTop, SEP, sepBot); p.drawingContext.setLineDash([]); p.noStroke();
      y += lh * 0.8;
      p.textSize(fs * 0.9); p.fill(60);
      const midX = (PX0 + PX33) / 2, aw = p.textWidth(D.axisTitle), nw = p.textWidth(D.outNote);
      p.textAlign(p.CENTER); p.text(D.axisTitle, midX, y); p.textAlign(p.LEFT);
      if (midX + aw / 2 + fs * 1.5 > W - nw) y += lh;
      p.textAlign(p.RIGHT); p.text(D.outNote, W, y); p.textAlign(p.LEFT); p.textSize(fs);
      return y + lh;
    },
  });
})();
