/* 12 / 19 / 13 — the model writes the user's next message: a given question and Zero's recorded reply, then each model
   writes the next user turn (typed in, as it was generated; the given chat is shown whole); 19 adds Zero's lens reading
   at the start of that turn.
   Plays when it comes into view; tap to replay. */
(function () {
  const L = window.LIVE, {INK, MID, LIGHT, FAINT, ease, para, rich} = L;
  const HUE = {b: [232, 102, 58], z: [43, 123, 214]}, TINT = {pb: [251, 228, 220], pz: [225, 235, 248], pg: [242, 241, 238]};
  const GIVEN = 12, GEN = 26;   // ms per character: the given chat, the models' text
  const SQ = '■', HOLLOW = '□';
  L.HUE = HUE; L.TINT = TINT;   // shared with user.js

  // one model's user turn as rich segments: its text on its tint, Base's later turns as grey tags, the end mark after
  const turn = (g, m) => {
    const segs = [];
    g.segs.forEach((s, i) => { if (s.tag) segs.push([' ', 'p' + m], [s.tag.toUpperCase(), 'tag'], [' ', 'p' + m]); else segs.push([s.t, 'p' + m]); });
    const end = g.end === 'cut' ? ['…', 'dim'] : [' ' + (g.end === 'turn' ? SQ : HOLLOW), 'dim'];
    return {segs, end, n: segs.reduce((a, s) => a + s[0].length, 0)};
  };

  const make = id => L.fig({
    anim: c => c.end,
    init(c) {
      const D = c.D = L.data('d' + id);
      c.cards = D.chats.map(ch => ({ch, b: turn(ch.b, 'b'), z: turn(ch.z, 'z')}));
      // timeline: the given chat is there from the start (it is given, not written); the turn chip and arrows come, then
      // both models write at once, in every card at the same time
      c.T = c.cards.map(k => {
        const T = {q: 0, r: 0, chip: 300}; T.gen = T.chip + 600;
        T.done = T.gen + Math.max(k.b.n, k.z.n) * GEN;
        T.lens = T.gen + k.z.n * GEN + 500;
        return T;
      });
      c.end = Math.max(...c.T.map(T => D.lens ? T.lens + 2600 : T.done)) + 400;
    },
    tap(c) { c.restart(); },
    scene(c, t) {
      const {p, W, fs, lh, D, narrow} = c;
      const at = (t0, dur) => t === Infinity ? 1 : ease((t - t0) / dur), nch = (t0, per) => t === Infinity ? Infinity : Math.floor((t - t0) / per);
      let y = lh;
      // title (one word underlined), subtitle, legend + end-mark key
      if (D.titleEm) { const [a, b] = D.title.split(D.titleEm); y = rich(p, [[a, 'b'], [D.titleEm, 'bu'], [b, 'b']], 0, y, W, lh); }
      else { p.fill(INK); p.textStyle(p.BOLD); y = para(p, D.title, 0, y, W, lh); p.textStyle(p.NORMAL); }
      if (D.sub) { p.fill(60); y = para(p, D.sub, 0, y + lh * 0.2, W, lh); }
      y += lh * 0.5;
      let lx = 0;
      [['b', D.legB], ['z', D.legZ]].forEach(([m, s]) => {
        p.fill(...HUE[m]); p.rect(lx, y - fs * 0.8, fs * 0.8, fs * 0.8); p.fill(INK); p.textStyle(p.BOLD); p.text(s, lx + fs * 1.2, y); p.textStyle(p.NORMAL);
        lx += fs * 1.2 + p.textWidth(s) + fs * 1.6;
      });
      const key = D.ends.map(e => e === 'turn' ? SQ + ' ' + D.end : e === 'text' ? HOLLOW + ' ' + D.endText : '… ' + D.cut).join(' · ');
      p.fill(MID);
      if (lx + p.textWidth(key) <= W) p.text(key, lx, y); else y = para(p, key, 0, y + lh, W, lh) - lh;
      y += lh * 0.6; p.stroke(LIGHT); p.strokeWeight(1); p.line(0, y, W, y); p.noStroke(); y += lh * 1.2;

      const gut = narrow ? 0 : Math.max(...[D.givenQ, D.givenR].map(s => { p.textStyle(p.BOLD); const w = p.textWidth(s.toUpperCase()); p.textStyle(p.NORMAL); return w; })) + fs * 1.5;
      const colGap = fs * 1.6, cw = narrow ? W : (W - colGap) / 2, cx = {b: 0, z: narrow ? 0 : cw + colGap};
      c.cards.forEach((k, i) => {
        const T = c.T[i], ch = k.ch;
        if (i > 0) { p.stroke(LIGHT); p.strokeWeight(1); p.line(0, y - lh * 0.9, W, y - lh * 0.9); p.noStroke(); y += lh * 0.4; }
        // the given chat
        [[D.givenQ, ch.q, T.q], [D.givenR, ch.r, T.r]].forEach(([lab, s, t0]) => {
          p.fill(MID); p.textStyle(p.BOLD); p.text(lab.toUpperCase(), 0, y); p.textStyle(p.NORMAL);
          if (narrow) y += lh * 1.15;
          y = rich(p, [[s, 'pg']], gut + 2, y, W - gut - 4, lh, {n: Infinity, patches: TINT, ink: 60}) + lh * 0.35;
        });
        // the turn chip, forking into the two columns (once per figure in a stack of cards, as in the static)
        const showChip = i === 0;
        if (showChip) {
          y += lh * 0.3;
          const a = at(T.chip, 350), chipX = narrow ? 0 : gut, cwid = p.textWidth(D.chip);
          p.push(); p.drawingContext.globalAlpha = a;
          rich(p, [[D.chip, 'pg']], chipX + 2, y, W, lh, {patches: TINT, ink: MID});
          if (!narrow) {
            const g = at(T.chip + 200, 400), yl = y - fs * 0.35, xL = 4, xR = cx.z + 4;
            p.stroke(INK); p.strokeWeight(1.2); p.noFill();
            p.line(chipX - fs * 0.5, yl, chipX - fs * 0.5 - (chipX - fs * 0.5 - xL) * g, yl);
            p.line(chipX + cwid + fs * 0.8, yl, chipX + cwid + fs * 0.8 + (xR - chipX - cwid - fs * 0.8) * g, yl);
            if (g >= 1) [xL, xR].forEach(x => { p.line(x, yl, x, yl + lh * 0.9); p.fill(INK); p.noStroke(); p.triangle(x - 3.5, yl + lh * 0.9 - 5, x + 3.5, yl + lh * 0.9 - 5, x, yl + lh * 0.9 + 1); p.stroke(INK); p.noFill(); });
            p.noStroke();
          }
          p.pop();
          y += lh * (narrow ? 1.3 : 1.7);
        } else y += lh * 0.5;
        // the two user turns, written at once
        const col = (m, y0) => {
          let yy = y0;
          if (i === 0 || narrow) {
            p.fill(...HUE[m]); p.rect(cx[m], yy - fs * 0.8, fs * 0.8, fs * 0.8);
            p.fill(MID); p.textStyle(p.BOLD); yy = para(p, (m === 'b' ? D.whoB : D.whoZ).toUpperCase(), cx[m] + fs * 1.2, yy, cw - fs * 1.2, lh); p.textStyle(p.NORMAL);
            yy += lh * 0.15;
          }
          const tt = k[m], n = nch(T.gen, GEN), done = t === Infinity || n >= tt.n;
          yy = rich(p, done ? tt.segs.concat([tt.end]) : tt.segs, cx[m], yy, cw, lh, {n, patches: TINT});
          if (m === 'b' && ch.b.segs.some(s => s.tag) && done) { p.fill(MID); p.textSize(fs * 0.85); yy = para(p, D.tags, cx[m], yy, cw, lh * 0.9); p.textSize(fs); }
          return yy;
        };
        const yb = col('b', y);
        let yz = col('z', narrow ? yb + lh * 0.5 : y);
        // 19: Zero's lens reading at the start of the turn it wrote
        if (D.lens) {
          const x0 = cx.z, w = cw, Lz = D.lens;
          yz += lh * 0.2; p.stroke(LIGHT); p.strokeWeight(1); p.line(x0, yz - lh * 0.6, x0 + w, yz - lh * 0.6); p.noStroke(); yz += lh * 0.5;
          p.fill(MID); p.textStyle(p.BOLD); p.text(D.lensHead.toUpperCase(), x0, yz); p.textStyle(p.NORMAL); yz += lh * 1.3;
          const sweep = at(T.lens, 1800), lay = Lz.layer * sweep;
          p.textStyle(p.BOLD); const topW = p.textWidth(Lz.top) + fs * 1.2; p.textStyle(p.NORMAL);
          const side = !narrow && w > 330, mw = side ? w - topW - fs : w;
          const y1 = L.marker(p, Lz.labels, Lz.read, lay, x0, yz, mw, lh, fs);
          const ra = at(T.lens + 1900, 400);
          if (ra > 0) {
            p.push(); p.drawingContext.globalAlpha = ra;
            if (side) rich(p, [[Lz.top, 'box']], x0 + w - topW + fs * 0.4, yz + lh * 1.25, topW, lh);
            else rich(p, [[Lz.top, 'box']], x0 + 3, y1, w, lh);
            p.pop();
          }
          yz = side ? y1 : y1 + lh;
        }
        y = Math.max(yb, yz) + lh * 1.2;
      });
      p.fill(MID); p.textSize(fs * 0.85); y = para(p, D.source, 0, y, W, lh * 0.9); p.textSize(fs);
      return y;
    },
  });
  ['12', '19', '13'].forEach(n => { L.sketches[n] = make(n); });
})();
