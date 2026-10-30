// Starts the persona scene (scene.js, which pulls in three.js) when the browser has WebGL;
// without it the post reads alone, as the homepage does without its viewfinders.
const hasWebGL = (() => {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
})();

if (hasWebGL) import('./scene.js');
else document.documentElement.classList.add('static');

// backdrops: the layer named by the beat in the middle of the screen fades in
const layers = new Map([...document.querySelectorAll<HTMLElement>('#geo-bg .bg')].map((l) => [l.dataset.key, l]));
let shown = '';
const show = (k?: string) => {
  if (!k || k === shown || !layers.has(k)) return;
  shown = k;
  layers.forEach((l, key) => l.classList.toggle('on', key === k));
};
const bgio = new IntersectionObserver((es) => {
  for (const e of es) if (e.isIntersecting) show((e.target as HTMLElement).dataset.bg);
}, { rootMargin: '-45% 0px -45% 0px' });
document.querySelectorAll<HTMLElement>('.beat[data-bg]').forEach((b) => bgio.observe(b));
show('01-title');

// the depth gauge marks the section in the middle of the screen
const marks = new Map([...document.querySelectorAll<HTMLElement>('.gauge a')].map((a) => [a.dataset.for, a]));
const gio = new IntersectionObserver((es) => {
  for (const e of es) if (e.isIntersecting) marks.forEach((a, id) => a.classList.toggle('on', id === e.target.id));
}, { rootMargin: '-40% 0px -55% 0px' });
document.querySelectorAll<HTMLElement>('#top, .geo-section, #explore').forEach((el) => gio.observe(el));
