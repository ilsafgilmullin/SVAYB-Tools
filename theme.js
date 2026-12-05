'use strict';
(() => {
  const root = document.documentElement;
  const button = document.getElementById('theme-toggle');
  let saved = null;
  try { saved = localStorage.getItem('svayb-theme'); } catch (_) {}
  const dark = saved === 'dark' || (saved !== 'light' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  function apply(value) {
    root.dataset.theme = value;
    button.textContent = value === 'dark' ? 'Светлая тема' : 'Тёмная тема';
  }
  apply(dark ? 'dark' : 'light');
  button.addEventListener('click', () => {
    const value = root.dataset.theme === 'dark' ? 'light' : 'dark';
    apply(value);
    try { localStorage.setItem('svayb-theme', value); } catch (_) {}
  });
})();
