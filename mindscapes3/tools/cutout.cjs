// The windows' cutout shapes (version 2), shared by the renderers. Reads each world's tilt from
// index.src.html, so re-render after changing one.
const fs = require('fs');
const path = require('path');
const page = fs.readFileSync(path.join(__dirname, '..', 'index.src.html'), 'utf8');
const WORLDS = eval(page.slice(page.indexOf('const WORLDS = [') + 'const WORLDS = '.length, page.indexOf('];', page.indexOf('const WORLDS = [')) + 1));
// A window's outline on its own surface, in units of its width (y up): its rectangle, or for a world
// with a shape { crop, bulge } the rectangle with top and bottom cut in by crop (a share of its
// height) and bowed gently outward by bulge. The page has the same function (halfH / outline).
const H = 816 / 1456;
const halfH = (w, u) => { const s = w.shape; if (!s) return .5; const c = 2 * u - 1; return .5 * (1 - s.crop + s.bulge * (1 - c * c)); };
function outline(w) {
  if (!w.shape) return [[-.5, H / 2], [.5, H / 2], [.5, -H / 2], [-.5, -H / 2]];
  const N = 16, top = [], bottom = [];
  for (let k = 0; k <= N; k++) { const u = k / N; top.push([u - .5, halfH(w, u) * H]); bottom.unshift([u - .5, -halfH(w, u) * H]); }
  return [...top, ...bottom];
}

// The tilted unit-wide window, seen face on (orthographic), scaled so the upright image just
// covers it. Same maths as the page's coverFactor(). Euler order XYZ: v' = Rx Ry Rz v.
function cutout([rx, ry, rz], anchor, zoom = 1, w = {}) {
  const h = 816 / 1456;
  const rot = ([x, y, z]) => {
    [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
    [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
    [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
    return [x, y];
  };
  const pts = [[-.5, h / 2], [.5, h / 2], [.5, -h / 2], [-.5, -h / 2]].map(([x, y]) => rot([x, y, 0]));
  const bx = Math.max(...pts.map(p => Math.abs(p[0]))), by = Math.max(...pts.map(p => Math.abs(p[1])));
  const f = Math.max(2 * bx, 2 * by / h) * zoom;   // zoom: the picture cropped tighter (see the page)
  const up = anchor === 'bottom' ? h / 2 - by / f : 0;           // picture shifted up (see the page)
  return outline(w).map(([x, y]) => rot([x, y, 0])).map(([x, y]) => [x / f * 1600, -(y / f - up) * 1600]);   // image pixels, y down
}

// Where a point on the (unit-wide) window lands on the upright picture, in pixels of a 1600-wide
// image measured from its top-left corner. The same sums as cutout().
function toImage([rx, ry, rz], anchor, zoom = 1) {
  const h = 816 / 1456, ih = Math.round(1600 * h);
  const rot = ([x, y, z]) => {
    [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
    [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
    [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
    return [x, y];
  };
  const pts = [[-.5, h / 2], [.5, h / 2], [.5, -h / 2], [-.5, -h / 2]].map(([x, y]) => rot([x, y, 0]));
  const bx = Math.max(...pts.map(p => Math.abs(p[0]))), by = Math.max(...pts.map(p => Math.abs(p[1])));
  const f = Math.max(2 * bx, 2 * by / h) * zoom;   // zoom: the picture cropped tighter (see the page)
  const up = anchor === 'bottom' ? h / 2 - by / f : 0;
  return (lx, ly) => { const [x, y] = rot([lx, ly, 0]); return [x / f * 1600 + 800, -(y / f - up) * 1600 + ih / 2]; };
}

module.exports = { WORLDS, cutout, toImage, halfH };
