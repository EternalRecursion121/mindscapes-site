// The windows' shape (version 4): every window is an upright 3:2 viewfinder with rounded corners.
// The picture is drawn big enough to cover it (so a 16:9 picture loses a little at the sides), or
// bigger still for a world with zoom; anchor 'bottom' lines the picture's bottom up with the
// window's. The page has the same numbers (WH, RADIUS, fit()).
const fs = require('fs');
const path = require('path');
const page = fs.readFileSync(path.join(__dirname, '..', 'index.src.html'), 'utf8');
const WORLDS = eval(page.slice(page.indexOf('const WORLDS = [') + 'const WORLDS = '.length, page.indexOf('];', page.indexOf('const WORLDS = [')) + 1));

const WH = 2 / 3;              // window height / width
const PH = 816 / 1456;         // picture height / width
const RADIUS = .045;           // corner radius, as a share of the window's width

// how much wider than the window the picture is drawn (f), and how far up its centre sits (up, in
// picture widths)
function fit(w) {
  const f = Math.max(1, WH / PH) * (w.zoom || 1) * 1.3;    // 1.3: the page's ZOOM
  return { f, up: w.anchor === 'bottom' ? PH / 2 - (WH / 2) / f : 0 };
}
// the window's outline in window widths, y up, clockwise from the top-left
function outline(perCorner = 8) {
  const pts = [], hw = .5, hh = WH / 2, r = RADIUS;
  const corners = [[hw - r, hh - r, 0], [-(hw - r), hh - r, 1], [-(hw - r), -(hh - r), 2], [hw - r, -(hh - r), 3]];
  for (const [cx, cy, q] of corners) for (let k = 0; k <= perCorner; k++) {
    const a = (q + k / perCorner) * Math.PI / 2;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts.reverse();
}
// the outline in pixels of a 1600-wide picture, origin at the picture's centre, y down
function cutout(w) {
  const { f, up } = fit(w);
  return outline().map(([x, y]) => [x / f * 1600, -(y / f - up) * 1600]);
}
// where a point on the window (window widths, y up) lands on the picture: pixels of a 1600-wide
// picture from its top-left corner
function toImage(w) {
  const { f, up } = fit(w), ih = Math.round(1600 * PH);
  return (lx, ly) => [lx / f * 1600 + 800, -(ly / f - up) * 1600 + ih / 2];
}

module.exports = { WORLDS, WH, PH, RADIUS, fit, outline, cutout, toImage };
