// Edge letters for the Mindscapes windows (version 2). Each window shows an upright image through a
// tilted cutout; this layer softens the cutout's hard edge with letters packed densely just outside
// it, thinning out quickly with distance so the edge reads as a gradient. Every letter takes the
// exact colour of the (upright) image at its spot; past the image itself the image is mirrored.
// Rendered once, ahead of time, by render-edges.cjs.
const EDGE_FONT = '"Courier Prime", "Courier New", monospace';
const EDGE_IW = 1600, EDGE_IH = Math.round(EDGE_IW * 816 / 1456);
const EDGE_M = Math.round(EDGE_IW * .1);   // margin around the image the letters may reach into

// quad: the cutout's four corners, in pixels of an EDGE_IW-wide image, y down, origin at its centre
async function edgeLayer(img, seed, worldName, quad) {
  const CW = EDGE_IW + 2 * EDGE_M, CH = EDGE_IH + 2 * EDGE_M;
  const c = new OffscreenCanvas(CW, CH), ctx = c.getContext('2d');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

  let st = seed * 2654435761 >>> 0;
  const rand = () => { st = (st + 0x6D2B79F5) >>> 0; let t = st; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // the image with mirror copies around it, so colour can be read anywhere on the canvas
  const ext = new OffscreenCanvas(CW, CH), ex = ext.getContext('2d');
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    ex.setTransform(i ? -1 : 1, 0, 0, j ? -1 : 1,
      i < 0 ? EDGE_M : i > 0 ? EDGE_M + 2 * EDGE_IW : EDGE_M, j < 0 ? EDGE_M : j > 0 ? EDGE_M + 2 * EDGE_IH : EDGE_M);
    ex.drawImage(img, 0, 0, EDGE_IW, EDGE_IH);
  }
  const px = ex.getImageData(0, 0, CW, CH).data;
  const colourAt = (x, y) => {
    const i = (Math.min(CH - 1, Math.max(0, y | 0)) * CW + Math.min(CW - 1, Math.max(0, x | 0))) * 4;
    return [px[i], px[i + 1], px[i + 2]];
  };

  // signed distance to the cutout (negative inside) and the direction of its nearest edge
  const P = quad.map(([x, y]) => [x + CW / 2, y + CH / 2]);
  const area = P.reduce((a, [x, y], k) => { const [u, v] = P[(k + 1) % 4]; return a + x * v - u * y; }, 0);
  const near = (x, y) => {
    let best = Infinity, ang = 0, inside = true;
    for (let k = 0; k < 4; k++) {
      const [ax, ay] = P[k], [bx, by] = P[(k + 1) % 4];
      const ex2 = bx - ax, ey2 = by - ay, L2 = ex2 * ex2 + ey2 * ey2;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex2 + (y - ay) * ey2) / L2));
      const d = Math.hypot(x - ax - t * ex2, y - ay - t * ey2);
      if (d < best) { best = d; ang = Math.atan2(ey2, ex2); }
      if ((ex2 * (y - ay) - ey2 * (x - ax)) * area < 0) inside = false;
    }
    if (ang > Math.PI / 2) ang -= Math.PI; else if (ang < -Math.PI / 2) ang += Math.PI;
    return [inside ? -best : best, ang];
  };

  const NAME = worldName.toLowerCase().replace(/^the /, '').replace(/ /g, '');
  const LETTERS = 'mindscapes' + NAME;
  const FADE = EDGE_IW * .045;               // how far out the gradient runs
  // two passes, so the band is dense right at the edge and breaks into single letters further out
  for (const [step, size, reach] of [[5, 10, 1], [7, 7, .55]]) {
    ctx.font = `700 ${size}px ${EDGE_FONT}`;
    for (let y = step / 2; y < CH; y += step) {
      for (let x = step / 2; x < CW; x += step) {
        const jx = x + (rand() - .5) * step, jy = y + (rand() - .5) * step;
        const [d, ang] = near(jx, jy);
        if (d < -2 || d > FADE * reach) continue;
        const t = Math.max(0, d) / (FADE * reach);
        const keep = Math.pow(1 - t, 2.2);
        if (rand() > keep) continue;
        const [r, g, b] = colourAt(jx, jy);
        ctx.fillStyle = `rgba(${r},${g},${b},${(.95 * Math.pow(1 - t, 1.4)).toFixed(3)})`;
        ctx.setTransform(Math.cos(ang), Math.sin(ang), -Math.sin(ang), Math.cos(ang), jx, jy);
        ctx.fillText(LETTERS[(rand() * LETTERS.length) | 0], 0, 0);
      }
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return c;
}
