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

// the depth gauge marks the section whose heading was last passed (follows scrolling and jumps alike)
const marks = new Map([...document.querySelectorAll<HTMLElement>('.gauge a')].map((a) => [a.dataset.for, a]));
const anchors = [...document.querySelectorAll<HTMLElement>('#tldr, .geo-section, #explore, #cite')];
let gaugeQueued = false;
const markGauge = () => {
  gaugeQueued = false;
  const line = innerHeight * 0.45;
  let id = 'tldr';
  for (const el of anchors) if (el.getBoundingClientRect().top <= line) id = el.id;
  marks.forEach((a, k) => a.classList.toggle('on', k === id));
};
addEventListener('scroll', () => { if (!gaugeQueued) { gaugeQueued = true; requestAnimationFrame(markGauge); } }, { passive: true });
markGauge();

// phones: the word cloud sits behind the text, so it fades out once the reader is past the title
const narrow = matchMedia('(max-width: 900px)');
let readQueued = false;
const markReading = () => {
  readQueued = false;
  document.documentElement.classList.toggle('reading', narrow.matches && scrollY > innerHeight * 0.55);
};
addEventListener('scroll', () => { if (!readQueued) { readQueued = true; requestAnimationFrame(markReading); } }, { passive: true });
markReading();

// copy the citation
document.querySelectorAll<HTMLButtonElement>('.bib-copy').forEach((b) => b.addEventListener('click', async () => {
  const text = b.parentElement?.querySelector('code')?.textContent || '';
  try { await navigator.clipboard.writeText(text); b.textContent = '[ copied ]'; }
  catch { b.textContent = '[ select and copy ]'; }
  setTimeout(() => { b.textContent = '[ copy ]'; }, 1800);
}));
