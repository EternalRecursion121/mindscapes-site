// Starts the viewfinder scroll (viewfinders.js, which pulls in three.js) when the browser has WebGL.
// Without it, each world is shown as a plain picture in its section instead.

const hasWebGL = (() => {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
})();

if (hasWebGL) {
  import('./viewfinders.js');
} else {
  document.documentElement.classList.add('static');
  document.querySelectorAll<HTMLElement>('.world[data-world]').forEach((section) => {
    const img = document.createElement('img');
    img.src = `/worlds/${section.dataset.world}.webp`;
    img.alt = '';
    img.loading = 'lazy';
    section.prepend(img);
  });
}
