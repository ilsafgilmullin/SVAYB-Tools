'use strict';
(function () {
  const ID = 114868810;
  const KEY = 'svayb-analytics-consent-v1';
  const allow = document.getElementById('analytics-allow');
  const deny = document.getElementById('analytics-deny');
  const status = document.getElementById('analytics-status');
  const settings = document.getElementById('analytics-settings');
  if (!allow || !deny || !status || !settings) return;
  let loaded = false;
  function read() { try { return sessionStorage.getItem(KEY); } catch (_) { return null; } }
  function write(value) { try { sessionStorage.setItem(KEY, value); return read() === value; } catch (_) { return false; } }
  function show(value) {
    allow.setAttribute('aria-pressed', String(value === 'yes'));
    deny.setAttribute('aria-pressed', String(value === 'no'));
    status.textContent = value === 'yes' ? 'Статистика разрешена.' : value === 'no' ? 'Статистика отключена.' : 'Статистика выключена до вашего разрешения.';
  }
  function start() {
    if (loaded || read() !== 'yes' || location.hostname !== 'svayb-tools.sourcecraft.site') return;
    loaded = true;
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = Date.now();
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://mc.yandex.ru/metrika/tag.js';
    script.onerror = function () { status.textContent = 'Счётчик недоступен. Инструменты продолжают работать.'; };
    window.ym(ID, 'init', {webvisor:false, clickmap:false, trackLinks:false, accurateTrackBounce:false, ecommerce:false, sendTitle:false, defer:false});
    document.head.appendChild(script);
  }
  allow.addEventListener('click', function () {
    if (!write('yes')) { status.textContent = 'Не удалось сохранить выбор. Статистика не включена.'; return; }
    show('yes'); start();
  });
  deny.addEventListener('click', function () {
    if (!write('no')) {
      try { sessionStorage.removeItem(KEY); } catch (_) {}
      if (loaded) { try { window.ym(ID, 'destruct'); } catch (_) {} }
      status.textContent = 'Не удалось сохранить отказ. Закройте вкладку, чтобы завершить текущую сессию.';
      return;
    }
    show('no');
    if (loaded) {
      try { window.ym(ID, 'destruct'); } catch (_) {}
      location.reload();
    }
  });
  const choice = read();
  show(choice);
  if (choice === 'yes') start();
  if (choice === 'yes' || choice === 'no') settings.open = false;
  document.querySelectorAll('a[href="./trip/"]').forEach(function (link) {
    link.addEventListener('click', function () {
      if (loaded && read() === 'yes' && typeof window.ym === 'function') window.ym(ID, 'reachGoal', 'open_trip');
    });
  });
})();
