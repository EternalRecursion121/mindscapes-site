// The worlds in viewfinders: Megan Walker's mindscapes4 prototype (mindscapes4/index.src.html), ported
// into the site. Loaded by worlds.ts only when WebGL is available.

import * as THREE from 'three';

// Version 4: every window is an upright 3:2 viewfinder. shift moves a window left or right (a
// share of the screen's width) so black shows beside it; zoom crops its picture tighter; anchor
// 'bottom' keeps the picture's bottom in view; tilt turns the window a few degrees; size scales it
// (a share of the standard width); gap adds black
// above it (a share of the screen's height), so the windows aren't evenly spaced; onImage and
// gain tune its letters.
// The first is the window above the title, not part of the eye's journey; lettersOnly draws it as its
// letter art alone, with no picture.
// title is shown in the viewfinder's corner, like a camera's readout (see placeLabels()).
const WORLDS = [
  { name: '03-the-lantern-observatory', title: 'The Lantern Observatory', tint: '#35d6b4', hero: true, lettersOnly: true, gain: 1.45 },
  { name: '02-library-archipelago',     title: 'Library Archipelago',     tint: '#6f78ff', shift: -.055, size: .86, anchor: 'bottom', zoom: 1.15, gain: 1.0 },
  { name: '07-stiltwater',              title: 'Stiltwater',              tint: '#ff6a32', shift: -.02, gap: .16, size: .72, onImage: .2, gain: 0.71 },
  { name: '04-orchard-ring',            title: 'Orchard Ring',            tint: '#e9c35c', shift: -.065, tilt: 2.5, gain: 1.3 },
  { name: '01-the-salt-pilgrimage',     title: 'The Salt Pilgrimage',     tint: '#e39a4c', shift: .07, gap: .3, tilt: 1.5, size: .9, gain: 1.0 },
  { name: '05-vitrine',                 title: 'Vitrine',                 tint: '#ff7a9c', shift: -.072, gap: .05, tilt: -3, gain: 0.69 },
  { name: '06-the-drowned-choir',       title: 'The Drowned Choir',       tint: '#a4e86e', shift: .055, gap: .22, size: .86, onImage: .2, gain: 0.62 },
];
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOTION = REDUCED ? 0.15 : 1;
// set when the layout changes or a window is still fading in; otherwise frame() only redraws on scroll
let needsRender = true;

const canvas = document.getElementById('stage');
const title = document.getElementById('title');
const sections = [...document.querySelectorAll('.world')];

const renderer = new THREE.WebGLRenderer({ canvas, antialias: innerWidth >= 1000, powerPreference: 'high-performance' });
// phones: 1.5 at most; the letters and grain hide the difference, and the letter sheets are the
// page's main per-pixel cost
renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 1000 ? 1.5 : 2));
renderer.setClearColor(0x000000, 1);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -5000, 5000);

// ---------- layout (1 world unit = 1 css px on the z=0 plane) ----------
const L = { W: 0, H: 0, pw: 0, ph: 0, panelX: 0, shapeX: 0, shapeY: 0, r: 20, tops: [], heights: [] };

// Re-measures the page after any change in its height (fonts landing, text reflowing): pulls the
// first window up under the title with the intro between them, then records where sections sit.
function measure() {
  if (!L.W) return;
  // The page opens as if already scrolled most of the way past the top window: only its bottom
  // HERO_SHOWN is on the page, the rest sits above it, out of reach. Its section holds that part
  // plus HERO_GAP before the title.
  L.heroCenter = undefined;
  for (let i = FIRST; i < sections.length; i++) sections[i].style.height = Math.round(panels[i].ph) + 'px';
  measureSections();
  const hs = imageSpan(0, 0, L.W), shown = (hs.bottom - hs.top) * HERO_SHOWN;
  sections[0].style.height = Math.max(0, shown + HERO_GAP) + 'px';
  L.heroCenter = shown - (hs.bottom - L.centers[0]);   // puts the image's bottom at `shown`
  sections[FIRST].style.marginTop = '0px';
  measureSections();
  const titleBottom = title.getBoundingClientRect().bottom + scrollY;
  const want = titleBottom + TITLE_GAP + intro.offsetHeight + IMAGE_GAP;
  sections[FIRST].style.marginTop = (want - firstImageTop()) + 'px';
  for (let i = FIRST + 1; i < sections.length; i++) sections[i].style.marginTop = Math.round(L.H * (WORLDS[i].gap || 0)) + 'px';
  measureSections();
  placeIntro();
  // each paragraph sits centred in the gap between the image before it and its own image;
  // where that gap is too small, the image below is pushed down to make room
  const mainTop = intro.offsetParent.getBoundingClientRect().top + scrollY;
  for (let i = FIRST + 1; i < sections.length; i++) {
    const c = copies[i];
    if (!c) continue;
    const box = c.getBoundingClientRect(), need = c.offsetHeight + 2 * COPY_GAP;
    let above = imageSpan(i - 1, box.left, box.right).bottom, below = imageSpan(i, box.left, box.right).top;
    if (below - above < need) {
      sections[i].style.marginTop = (parseFloat(sections[i].style.marginTop) + need - (below - above)) + 'px';
      measureSections();
      above = imageSpan(i - 1, box.left, box.right).bottom; below = imageSpan(i, box.left, box.right).top;
    }
    c.style.top = ((above + below) / 2 - c.offsetHeight / 2 - mainTop) + 'px';
  }
  placeLabels(mainTop);
  needsRender = true;
}

// Each window's name, inside its bottom-left frame bracket, turned with the window.
const labels = sections.map(s => s.querySelector('.label'));
function placeLabels(mainTop) {
  for (let i = FIRST; i < sections.length; i++) {
    const el = labels[i];
    if (!el) continue;
    const a = (WORLDS[i].tilt || 0) * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
    const inset = panels[i].pw * .085;                                     // just inside the bracket (OUT_IN .06)
    const px = -panels[i].pw / 2 + inset, py = -panels[i].ph / 2 + inset;   // y up
    const x = L.W / 2 + L.W * (WORLDS[i].shift || 0) + px * c - py * sn;
    const y = L.centers[i] - (px * sn + py * c);
    el.style.left = x + 'px';
    el.style.top = (y - mainTop) + 'px';
    el.style.transform = `rotate(${-(WORLDS[i].tilt || 0)}deg) translateY(-100%)`;
  }
}
function layout() {
  const W = canvas.clientWidth, H = canvas.clientHeight;   // 100lvh: unmoved by the URL bar
  if (W === L.W && H === L.H) { measure(); return; }       // URL bar / keyboard: nothing to rebuild
  L.W = W; L.H = H;
  const mobile = MOBILE = isMobile();
  renderer.setSize(L.W, L.H, false);
  camera.left = -L.W / 2; camera.right = L.W / 2; camera.top = L.H / 2; camera.bottom = -L.H / 2;
  camera.position.set(0, 0, 2000);
  camera.updateProjectionMatrix();

  L.pw = mobile ? L.W * WIN_W : Math.min(L.W * .7, 900);   // the viewfinder, narrower than the screen
  L.ph = L.pw * WH;
  L.shapeX = -L.W * 0.31;
  L.shapeY = L.H * 0.12;
  L.r = THREE.MathUtils.clamp(L.W * 0.018, 14, 26);
  measure();
  panels.forEach(p => {
    p.pw = L.pw * (p.w.size || 1); p.ph = p.pw * WH;
    p.mesh.scale.set(p.pw, p.ph, 1);
    const cf = fit(p.w), sx = p.pw * cf.f;
    p.up = cf.up * sx;
    p.S.set(sx, sx * PH);
    p.front.uniforms.uS.value.copy(p.S);
    p.front.uniforms.uWin.value = p.pw;
    p.text.scale.set(p.S.x * p.textScale[0], p.S.y * p.textScale[1], 1);
  });
  buildShape();
}

function measureSections() {
  L.tops = sections.map(s => s.getBoundingClientRect().top + scrollY);
  L.heights = sections.map(s => s.offsetHeight);
  // each window sits at the middle of its section, except the top one (see measure())
  L.centers = L.tops.map((t, i) => t + L.heights[i] / 2);
  if (L.heroCenter !== undefined) L.centers[0] = L.tops[0] + L.heroCenter;
}

// The intro sits as low as it can above the first image without touching it. The windows
// scroll with the page, so the image's outline can be worked out in page coordinates.
const intro = document.getElementById('intro');
// breathing room: title to intro, intro to first image, paragraphs to the images around them
const TITLE_GAP = 22, IMAGE_GAP = 34, COPY_GAP = 32, HERO_GAP = 102, HERO_SHOWN = -.02;
const FIRST = 1;   // the first window below the title
const copies = sections.map(s => s.querySelector('.copy'));
// the highest point of the first image's outline across the intro's width, in page pixels
// The highest and lowest points of image i's outline between page x0 and x1, in page pixels.
// The highest and lowest points of window i between page x0 and x1 (a tilted window reaches higher
// on one side than the other).
function imageSpan(i, x0, x1) {
  const docCenter = L.centers[i], cx = L.W / 2 + L.W * (WORLDS[i].shift || 0);
  const a = (WORLDS[i].tilt || 0) * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
  const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([sx, sy]) => {
    const px = sx * panels[i].pw / 2, py = sy * panels[i].ph / 2;
    return [cx + px * c - py * sn, docCenter - (px * sn + py * c)];
  });
  let top = Infinity, bottom = -Infinity;
  for (let k = 0; k <= 24; k++) {
    const x = x0 + (x1 - x0) * k / 24;
    for (let e = 0; e < 4; e++) {
      const [ax, ay] = corners[e], [bx, by] = corners[(e + 1) % 4];
      if ((x - ax) * (x - bx) > 0 || ax === bx) continue;
      const y = ay + (by - ay) * (x - ax) / (bx - ax);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
  }
  return { top: isFinite(top) ? top : docCenter - panels[i].ph / 2, bottom: isFinite(bottom) ? bottom : docCenter + panels[i].ph / 2 };
}
function firstImageTop() {
  const box = intro.getBoundingClientRect();
  return imageSpan(FIRST, box.left, box.right).top;
}
function placeIntro() {
  const mainTop = intro.offsetParent.getBoundingClientRect().top + scrollY;
  const titleBottom = title.getBoundingClientRect().bottom + scrollY;
  const y = Math.max(titleBottom + TITLE_GAP, firstImageTop() - IMAGE_GAP - intro.offsetHeight);
  intro.style.top = (y - mainTop) + 'px';
  placeShape();
}

// The shape stays put on screen. It is placed where it sits, at the top of the page, just
// left of the word "Worlds".
function placeShape() {
  const range = document.createRange();
  range.selectNodeContents(intro.querySelector('p'));
  const line = range.getClientRects()[0];
  if (!line) return;
  const lineY = line.top + scrollY + line.height / 2;         // page position = screen position at the top
  const size = L.r * 4, cx = line.left - 14 - L.r * 1.6;
  // recorded once per screen width (so only a rotation re-places it); CSS does the positioning
  if (L.starW !== L.W) {
    const st = starEl.style;
    st.setProperty('--star-s', size + 'px');
    st.setProperty('--star-x', (cx - size / 2) + 'px');
    st.setProperty('--star-y', (lineY - size / 2) + 'px');
    st.setProperty('--star-b', (innerHeight - lineY - size / 2) + 'px');
    L.starW = L.W;
  }
  L.shapeX = cx - L.W / 2;
  L.starBox = null;
  buildShape();
}
const starEl = document.getElementById('star');

// Which edge of the window stays still when the address bar moves? The bar's side grows, so the
// star holds to the other side. First guess: Android browsers put the bar at the top, others
// (iPhone Safari) at the bottom. Then check for real: a touch knows both where the finger is on
// the physical screen and where it is in the window, so if the gap between those changes when
// the window changes height, its top edge moved.
starEl.className = /Android/i.test(navigator.userAgent) ? 'from-bottom' : 'from-top';
{
  let gap = null, before = null, lastH = innerHeight, lastW = innerWidth;
  addEventListener('touchmove', e => {
    const t = e.touches[0];
    if (!t) return;
    const g = t.screenY - t.clientY;
    if (before) {
      const dH = innerHeight - before.h, dGap = g - before.gap;
      if (Math.abs(dH) > 20) starEl.className = Math.abs(dGap) > Math.abs(dH) / 2 ? 'from-bottom' : 'from-top';
      before = null;
    }
    gap = g;
  }, { passive: true });
  const onResize = () => {
    if (innerWidth !== lastW) { lastW = innerWidth; lastH = innerHeight; return; }
    if (innerHeight !== lastH && gap !== null) before = before || { h: lastH, gap };
    lastH = innerHeight;
  };
  (window.visualViewport || window).addEventListener('resize', onResize);
}
// Where the browser has put the star this frame (screen pixels), for the occlusion maths.
function readStar() {
  const r = starEl.getBoundingClientRect();
  if (L.starBox && r.top === L.starBox.top && r.left === L.starBox.left) return;
  L.starBox = { top: r.top, left: r.left };
  L.shapeY = L.H / 2 - (r.top + r.height / 2);
  shape.position.set(L.shapeX, L.shapeY, 0);
}

// ---------- windows ----------
// Each window is the image, flat, with the letters on a larger sheet just in front of it,
// added as light, so they run off its edges.
const TEXT_OPACITY = .6;
// size of the image inside the text layer, as rendered by tools/text-art.js
const ART_IW = 1600, ART_IH = Math.round(ART_IW * 816 / 1456);

const planeGeo = new THREE.PlaneGeometry(1, 1);
// The phone layout is used up to 1000px wide (the desktop one isn't designed yet), and follows the
// width if it changes.
const isMobile = () => innerWidth < 1000;
let MOBILE = isMobile();
// 1x1 stand-ins so every material has a map from frame one: swapping in the real texture then
// never triggers a shader recompile mid-scroll.
const px = (r, g, b, a) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };
const BLACK = px(0, 0, 0, 255), CLEAR = px(0, 0, 0, 0);
// Decodes off the main thread (createImageBitmap); TextureLoader decodes synchronously inside texImage2D.
const loader = new THREE.ImageBitmapLoader();
loader.setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
// ---------- the viewfinder ----------
// Every window is an upright 3:2 viewfinder with rounded corners, like looking through a camera's
// eyepiece: the picture inside it, with a slight film grain, chopped off at a short blurred edge
// with black beyond; slightly out-of-focus white frame lines (outer corner brackets, a centre
// square of bracket corners, and a small plus) over it. The letters sit over all of it and spill past the edge into the dark.
const WH = 2 / 3, PH = 816 / 1456, RADIUS = .045;     // same as tools/cutout.cjs
const WIN_W = 1.1;                                    // the window's width, as a share of the screen's: wider than it
const ZOOM = 1.3;                                     // the picture, zoomed in inside its viewfinder (leaves room to pan)
const PAN = .9;                                       // how much of that room the pan uses as the window crosses the screen
const TEXT_PAN = -.55;                                 // the letters pan this much of the picture's pan: the opposite way, like glare sliding across a lens
// how much wider than the window the picture is drawn, and how far up its centre sits (in picture
// widths): same as tools/cutout.cjs
function fit(w) {
  const f = Math.max(1, WH / PH) * (w.zoom || 1) * ZOOM;
  return { f, up: w.anchor === 'bottom' ? PH / 2 - (WH / 2) / f : 0 };
}
// shared GLSL: signed distance (window widths, negative inside) from a point on the window's
// surface (0..1 each way) to its rounded outline, and how dark the vignette is there (0..1)
const RECT_GLSL = `
  #define WH ${WH.toFixed(5)}
  #define RADIUS ${RADIUS.toFixed(4)}
  float sdWindow(vec2 uv) {
    vec2 p = (uv - 0.5) * vec2(1.0, WH);
    vec2 q = abs(p) - (vec2(0.5, WH * 0.5) - RADIUS);
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - RADIUS;
  }
  float vignetteDark(float sd) {
    float e = clamp(-sd / VIG_W, 0.0, 1.0);
    return pow(1.0 - e, 1.7);
  }`;
const VIG_W = .1;                                     // how far in the letters' edge band reaches (the picture itself has no vignette)
const EDGE_SOFT = .011;                               // the blur of the window's edge, in window widths

// The letters: over the picture they stand in for it where the vignette dims it; past the edge
// they spill on and fade.
function letterMaterial(boost) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: CLEAR }, uOpacity: { value: 0 }, uBoost: { value: boost }, uGain: { value: 1 }, uToWindow: { value: new THREE.Matrix3() } },
    vertexShader: `varying vec2 vS, vUv;
      void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vS = w.xy; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D map; uniform float uOpacity, uBoost, uGain; uniform mat3 uToWindow; varying vec2 vS, vUv;
      ${RECT_GLSL}
      void main() {
        vec4 c = texture2D(map, vUv);
        if (c.a < 0.004) discard;                           // most of the sheet is empty
        vec2 wuv = (uToWindow * vec3(vS, 1.0)).xy;        // this point's place on the window's surface
        float sd = sdWindow(wuv);
        float on = 1.0 - step(0.0, sd);
        // Over the picture the letters take over where the vignette dims it: faint in the middle,
        // full strength at the edge (tools/text-art.js renders them so). Past the edge they carry on
        // at that level and only fade, to FAR of it by FADE_OUT (window widths) out, as well as
        // thinning out: no gap, no second peak.
        float inside = mix(ON_PICTURE, 1.0, vignetteDark(sd));
        float outside = mix(OUT_START, FAR, smoothstep(0.0, FADE_OUT, max(sd, 0.0)));
        float m = mix(outside, inside, on) * uGain;
        float a = min(1.0, c.a * m);
        gl_FragColor = vec4(c.rgb * (c.a * m / max(a, 1e-4)), a * uOpacity);
        #include <colorspace_fragment>
      }`,
    defines: { VIG_W: VIG_W.toFixed(3), ON_PICTURE: '1.0', FAR: '0.0', FADE_OUT: '0.34', OUT_START: '0.85' },
    transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
  });
}

// The picture seen through the viewfinder, with the frame lines over it.
function viewfinderMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      map: { value: BLACK }, uC: { value: new THREE.Vector2() }, uS: { value: new THREE.Vector2(1, 1) }, uWin: { value: 1 }, uReveal: { value: 0 }, uTime: { value: 0 },
    },
    vertexShader: `varying vec2 vS, vUv;
      // vS: this point in the window's own frame (its centre at 0, unrotated), so the picture turns with it
      void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vS = w.xy; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D map; uniform vec2 uC, uS; uniform float uWin, uReveal, uTime;
      varying vec2 vS, vUv;
      ${RECT_GLSL}
      // signed distance to a rounded rectangle of half-size b and corner radius r, centred at 0
      // a bracket in the corner of a rectangle of half-size b (for a point ap in the positive
      // quadrant): two soft lines, arms arm long, fading out at their ends
      float bracket(vec2 ap, vec2 b, float arm) {
        float v = exp(-(ap.x - b.x) * (ap.x - b.x) / (LW * LW)) * smoothstep(b.y - arm - LW, b.y - arm + LW, ap.y) * smoothstep(b.y + LW, b.y - LW, ap.y);
        float h = exp(-(ap.y - b.y) * (ap.y - b.y) / (LW * LW)) * smoothstep(b.x - arm - LW, b.x - arm + LW, ap.x) * smoothstep(b.x + LW, b.x - LW, ap.x);
        return max(v, h);
      }
      void main() {
        float sd = sdWindow(vUv);
        if (sd > EDGE_SOFT) discard;
        float alpha = 1.0 - smoothstep(-EDGE_SOFT, EDGE_SOFT, sd);     // the picture is chopped off, blurred over a few pixels
        // the window's surface (in window widths, centred) -> the window's frame in px -> into the picture
        vec3 col = texture2D(map, ((vUv - 0.5) * vec2(1.0, WH) * uWin - uC) / uS + 0.5).rgb;
        // a slight film grain, fixed to the picture (it scrolls with it), strongest in the midtones
        vec2 gcell = floor(vUv * vec2(GRAIN_N, GRAIN_N * WH));
        float g = fract(sin(dot(gcell, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        col += g * GRAIN * (0.5 + 0.5 * (1.0 - abs(lum * 2.0 - 1.0)));
        col *= DARKEN;                                                  // every picture a touch darker

        // The frame lines, in white, slightly out of focus (each line a soft band across its width,
        // its ends fading out the same way): corner brackets near the window's outer edge, a centre
        // square of four bracket corners, and a small plus in the middle.
        vec2 p = (vUv - 0.5) * vec2(1.0, WH);
        vec2 ap = abs(p);
        float outer = bracket(ap, vec2(0.5 - OUT_IN, WH * 0.5 - OUT_IN), OUT_ARM);
        float inner = bracket(ap, vec2(IN_HALF), IN_ARM);
        float plusV = exp(-p.x * p.x / (LW * LW)) * smoothstep(PLUS + LW, PLUS - LW, ap.y);
        float plusH = exp(-p.y * p.y / (LW * LW)) * smoothstep(PLUS + LW, PLUS - LW, ap.x);
        float lines = clamp(outer + inner + plusV + plusH, 0.0, 1.0);
        col = mix(col, vec3(0.96), lines * 0.9);

        gl_FragColor = vec4(col * uReveal, alpha);
        #include <colorspace_fragment>
      }`,
    defines: {
      VIG_W: VIG_W.toFixed(3), EDGE_SOFT: EDGE_SOFT.toFixed(4), GRAIN: '0.085', DARKEN: '0.88', GRAIN_N: (Math.round(innerWidth * 1.1 * Math.min(devicePixelRatio, 2))).toFixed(1),
      LW: '0.0032',
      OUT_IN: '0.06', OUT_ARM: '0.075',       // outer brackets: inset from the edge, and arm length
      IN_HALF: '0.1', IN_ARM: '0.05',         // the centre square: half-size, and its corners' arm length
      PLUS: '0.028',                           // the plus: half-length of its arms
    },
    transparent: true, depthWrite: false,
  });
}

// a point on the window's edge, `along` 0..1 round it clockwise from the top-left, as a place on
// its surface (0..1 each way) with the outward direction
function rimUV(along) {
  let d = along * 2 * (1 + WH);
  if (d < 1) return { x: d, y: 1, nx: 0, ny: 1 };
  d -= 1;
  if (d < WH) return { x: 1, y: 1 - d / WH, nx: 1, ny: 0 };
  d -= WH;
  if (d < 1) return { x: 1 - d, y: 0, nx: 0, ny: -1 };
  d -= 1;
  return { x: 0, y: d / WH, nx: -1, ny: 0 };
}

const panels = WORLDS.map((w, i) => {
  const tint = new THREE.Color(w.tint);
  const group = new THREE.Group();
  const front = viewfinderMaterial();
  const mesh = new THREE.Mesh(planeGeo, front);
  mesh.renderOrder = 1;                                // every picture, then (renderOrder 2) every letter sheet
  group.add(mesh);
  const text = new THREE.Mesh(planeGeo, letterMaterial(w.lettersOnly ? 1 : 1 / (w.onImage || .4)));
  text.material.uniforms.uGain.value = w.gain || 1;   // evens out the letters' edge brightness between worlds
  text.renderOrder = 2 + i * 0;                        // over all the pictures
  group.add(text);                                     // in the window's frame: it turns and pans with it

  scene.add(group);
  return { w, tint, group, mesh, front, text, S: new THREE.Vector2(1, 1), pw: 1, ph: 1, up: 0, order: i - WORLDS.slice(0, i).filter(v => v.hero).length, textScale: [1, 1], reveal: 0, textReveal: 0, ready: false, textReady: false };
});

// ---------- the flat shape ----------
// The eye beside "Worlds": always the same eye, always on top of the windows. Each time it passes a
// world its pupil glides to look somewhere new (these directions, in turn: x, y as shares of the
// room the pupil has to move in).
const GAZE = [[0, 0], [.75, -.35], [-.7, .3], [.55, .55], [-.8, -.25], [.2, -.7], [-.4, .6], [.8, .15]];
const SHOW_EYE = false;                  // the eye beside "Worlds" is off for now; its code is kept
const shape = new THREE.Object3D();      // where the eye is, in scene units (it is drawn as SVG)
if (!SHOW_EYE) document.getElementById('star').hidden = true;   // an attribute: the address-bar code rewrites className
const shapeEye = document.getElementById('shape-eye'), shapePupil = document.getElementById('shape-pupil');
let current = -1;
const pupil = { x: 0, y: 0, tx: 0, ty: 0 };
function buildShape() {
  // an almond eye outline, woodcut-plain, centred in the star box; the pupil is a solid disc
  const R = L.r * 1.25, cx = L.r * 2, cy = L.r * 2;
  shapeEye.setAttribute('d',
    `M${cx - R},${cy} Q${cx},${cy - R * 1.05} ${cx + R},${cy} Q${cx},${cy + R * 1.05} ${cx - R},${cy}Z ` +
    `M${cx - R * .78},${cy} Q${cx},${cy - R * .72} ${cx + R * .78},${cy} Q${cx},${cy + R * .72} ${cx - R * .78},${cy}Z`);
  shapePupil.setAttribute('r', (R * .3).toFixed(2));
  const [gx, gy] = GAZE[(current + 1) % GAZE.length];
  pupil.tx = gx * R * .4; pupil.ty = gy * R * .2;
}
// Tapping the eye: it closes, stays shut for 2 seconds, opens, blinks once, then stays open.
const eyeEl = document.getElementById('eye');
let blinking = null;
function blink() {
  if (blinking) return;
  const T = 2600;   // ms in all
  const at = ms => ms / T;
  blinking = eyeEl.animate([
    { transform: 'scaleY(1)', offset: 0 },
    { transform: 'scaleY(.06)', offset: at(140) },     // closes
    { transform: 'scaleY(.06)', offset: at(2140) },    // shut for 2 seconds
    { transform: 'scaleY(1)', offset: at(2300) },      // opens
    { transform: 'scaleY(.06)', offset: at(2400) },    // blinks
    { transform: 'scaleY(1)', offset: 1 },             // and stays open
  ], { duration: T, easing: 'ease-in-out' });
  blinking.onfinish = blinking.oncancel = () => { blinking = null; };
}
eyeEl.addEventListener('click', blink);
eyeEl.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); blink(); } });
// glides the pupil towards where it is looking; called every frame
function movePupil(dt) {
  const k = 1 - Math.exp(-dt * 5);
  pupil.x += (pupil.tx - pupil.x) * k; pupil.y += (pupil.ty - pupil.y) * k;
  shapePupil.setAttribute('cx', (L.r * 2 + pupil.x).toFixed(2));
  shapePupil.setAttribute('cy', (L.r * 2 + pupil.y).toFixed(2));
}

// ---------- the worlds ----------
// The images are the originals; the letter layers are rendered ahead of time
// (tools/render.cjs) and stored in art/. Loaded in page order.
const ANISO = Math.min(MOBILE ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
function loadTexture(url) {
  return new Promise((resolve, reject) => loader.load(url, bitmap => {
    const tex = new THREE.Texture(bitmap);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = ANISO;
    tex.needsUpdate = true;
    // Upload and build mipmaps now, while the image is fresh, instead of on the first frame the
    // window scrolls into view.
    renderer.initTexture(tex);
    resolve(tex);
  }, undefined, reject));
}
// Full-resolution letter layers are 2944 wide (the picture plus a margin 0.42 of its width each side);
// phones get a half-size copy (see build/deploy).
const ART_FULL_W = 2944;
const artUrl = name => `/art/${name}.text${MOBILE ? '.m' : ''}.webp`;

async function loadWorlds() {
  for (const p of panels) {
    try {
      if (p.w.lettersOnly) p.mesh.visible = false;
      else p.front.uniforms.map.value = await loadTexture(`/worlds/${p.w.name}.webp`);
      p.ready = true;                       // frame() fades it up from black
      const tex = await loadTexture(artUrl(p.w.name));
      tex.anisotropy = 1;                   // the sheets are upright and face-on: anisotropy only costs here
      const k = tex.image.width / ART_FULL_W; // 1 for the full layer, .5 for the phone copy
      p.textScale = [tex.image.width / (ART_IW * k), tex.image.height / (ART_IH * k)];
      p.text.scale.set(p.S.x * p.textScale[0], p.S.y * p.textScale[1], 1);
      p.text.material.uniforms.map.value = tex;
      p.textReady = true;                   // frame() fades opacity 0 -> TEXT_OPACITY
    } catch (e) {
      console.warn('Could not load world', p.w.name, e);
    }
  }
}

// ---------- frame loop ----------
const clock = new THREE.Clock();
const W00 = new THREE.Vector3(), W10 = new THREE.Vector3(), W01 = new THREE.Vector3();
let prevScroll = -1;

function frame() {
  const dt = Math.min(clock.getDelta(), .05);
  const t = clock.elapsedTime * MOTION;
  const sy = scrollY;
  // Nothing moves between scrolls (the grain is fixed to the picture), so skip idle frames.
  const fading = panels.some(p => p.group.visible && ((p.ready && p.reveal < 1) || (p.textReady && p.textReveal < 1)));
  if (sy === prevScroll && !needsRender && !fading) { requestAnimationFrame(frame); return; }
  needsRender = false;
  // Pin the canvas to the scroll position this frame is rendered for. The compositor then applies
  // the real scroll offset to canvas and text alike, so they stay aligned even when a frame is late.
  if (sy !== prevScroll) { canvas.style.transform = `translate3d(0,${sy}px,0)`; prevScroll = sy; }

  readStar();
  let passed = 0;
  panels.forEach((p, i) => {
    const y = -(L.centers[i] - sy - L.H / 2);
    const x = L.W * (p.w.shift || 0);
    p.group.position.set(x, y, 0);
    p.group.rotation.z = (p.w.tilt || 0) * Math.PI / 180;
    p.group.updateMatrixWorld();
    // The picture is centred on the window (shifted up for an anchored one) and pans as the window
    // crosses the screen, as if scrolling down the page were the camera tilting down over the scene:
    // a window arriving at the bottom of the screen shows the top of its picture, and by the time it
    // leaves at the top you are looking at the bottom. The letters pan the opposite way, more slowly,
    // so they slide across the picture like glare on the lens.
    const prog = Math.max(-1, Math.min(1, y / (L.H / 2 + p.ph / 2)));   // -1 at the bottom of the screen, 1 at the top
    const roomY = (p.S.y - p.ph) / 2;
    // the picture's centre moves up the window as prog rises, so the window shows lower in it;
    // up and down only, along the window's own vertical (uC and the letters are in the window's frame)
    const panY = prog * roomY * PAN;
    p.front.uniforms.uC.value.set(0, p.up + panY);
    p.text.position.set(0, p.up + panY * TEXT_PAN, 0);
    // screen position -> place on the window's surface, for the letters
    const o = W00.set(-.5, -.5, 0).applyMatrix4(p.mesh.matrixWorld);
    const ex = W10.set(.5, -.5, 0).applyMatrix4(p.mesh.matrixWorld).sub(o), ey = W01.set(-.5, .5, 0).applyMatrix4(p.mesh.matrixWorld).sub(o);
    p.text.material.uniforms.uToWindow.value.set(ex.x, ey.x, o.x, ex.y, ey.y, o.y, 0, 0, 1).invert();
    // the eye looks somewhere new each time a window's centre passes it
    if (!p.w.hero && y > shape.position.y) passed++;

    const visible = Math.abs(y) < L.H / 2 + p.ph * 1.6;   // the window plus its letters' reach
    p.group.visible = p.text.visible = visible;
    if (p.w.lettersOnly) p.mesh.visible = false;
    if (!visible) return;
    // Nothing pops: the picture fades up from black, the letters from nothing.
    if (p.ready && p.reveal < 1) { p.reveal = Math.min(1, p.reveal + dt / .6); p.front.uniforms.uReveal.value = p.reveal; }
    p.front.uniforms.uTime.value = t;
    if (p.textReady && p.textReveal < 1) { p.textReveal = Math.min(1, p.textReveal + dt / .8); p.text.material.uniforms.uOpacity.value = TEXT_OPACITY * p.textReveal; }
  });
  const target = passed - 1;
  if (target !== current) { current = target; buildShape(); }
  movePupil(dt);

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// The canvas only changes size on rotation or a real window resize; main changes height when
// fonts land or text reflows. Neither fires for the URL bar.
new ResizeObserver(layout).observe(canvas);
new ResizeObserver(measure).observe(document.querySelector('main'));
document.fonts.ready.then(() => measure());
layout();
requestAnimationFrame(frame);
loadWorlds();
