// Runs in <head> before first paint: sets light/dark, the colour palette, the post text width,
// and marks JS as available.
(function () {
  var root = document.documentElement;
  var stored = null;
  var palette = null;
  var width = null;
  try {
    stored = localStorage.getItem('theme-preference');
    palette = localStorage.getItem('palette-preference');
    width = localStorage.getItem('post-width-preference');
  } catch (e) {
    // Storage blocked (private mode, disabled cookies): fall back to the OS setting.
  }
  var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  root.setAttribute('data-theme', stored === 'dark' || stored === 'light' ? stored : (prefersDark ? 'dark' : 'light'));
  // Mint is the default palette (no attribute); the others are opt-in.
  var palettes = ['rose', 'sky', 'slate', 'lavender', 'graphite', 'mauve'];
  if (palettes.indexOf(palette) !== -1) root.setAttribute('data-palette', palette);
  // Medium is the default text width for posts (no attribute); narrow and wide are opt-in.
  if (width === 'narrow' || width === 'wide') root.setAttribute('data-post-width', width);
  root.classList.add('js');
})();
