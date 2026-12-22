/*
 * Kleiner Zähler unten auf der Yes-Seite: wie lange wir schon zusammen sind.
 * Zusammengekommen am 18.12.2026 um 23:39 deutscher Zeit (MEZ, UTC+1), fest mit
 * Zeitzone angegeben, damit es auf jedem Handy gleich zählt.
 */
(function () {
  'use strict';

  const SINCE = new Date('2026-12-18T23:39:00+01:00').getTime();
  const el = document.getElementById('together');
  if (!el) return;

  const pad = (n) => String(n).padStart(2, '0');

  function tick() {
    const s = Math.max(0, Math.floor((Date.now() - SINCE) / 1000));
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    const days = d === 1 ? '1 day' : `${d} days`;
    el.textContent = `together for ${days} ${pad(h)}h ${pad(m)}m ${pad(s % 60)}s`;
    // genau zum nächsten Sekundenwechsel weiterzählen
    setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
  }
  tick();
})();
