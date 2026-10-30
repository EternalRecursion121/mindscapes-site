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
