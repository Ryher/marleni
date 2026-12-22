/*
 * Nein-Seite: sitzende Text-Katze im japanischen Stil im Regen und "Frech". Die Schwanzspitze wackelt,
 * ab und zu zuckt ein Ohr, im Hintergrund fällt ASCII-Regen. Der Button führt zurück zur Frage.
 *
 * Debug: ?at=MS zeigt den Zustand nach MS ms als Standbild.
 */
(function () {
  'use strict';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const params = new URLSearchParams(location.search);
  const at = params.has('at') ? Number(params.get('at')) : null;

  // ---------- Katze ----------

  // Sitzende Katze im Stil der klassischen japanischen Text-Katze (ミ＿xノ).
  // Die Zeichen sind unterschiedlich breit und jede Schrift setzt sie anders. Deshalb bekommt jedes
  // Zeichen eine feste Position, dann passt die Katze auf jedem Handy zusammen.
  // Einträge: [Zeile, x, Zeichen]; x in Pixeln der Vorlage, 43 px = 1 em.
  const UNIT = 43, X0 = 40, ROW = 1.25;
  const GLYPHS = [
    [0, 300, '＿'], [0, 343, '＿'],
    [1, 228, '／'], [1, 264, '＞'], [1, 408, 'フ', 'ear'],
    [2, 232, '|'], [2, 318, '_'], [2, 392, '_'], [2, 440, 'l'],
    [3, 195, '／'], [3, 238, '`'], [3, 262, 'ミ'], [3, 300, '＿'], [3, 352, 'x'], [3, 376, 'ノ'],
    [4, 160, '/'], [4, 392, '|'],
    [5, 142, '/'], [5, 226, 'ヽ'], [5, 372, 'ﾉ'],
    [6, 122, '│'], [6, 240, '|'], [6, 298, '|'], [6, 358, '|'],
    [7, 45, '／'], [7, 86, '￣'], [7, 130, '|'], [7, 256, '|'], [7, 314, '|'], [7, 374, '|'],
    [8, 45, '|'], [8, 66, '('], [8, 86, '￣'], [8, 128, 'ヽ'], [8, 170, '＿'], [8, 212, '_'],
    [8, 236, 'ヽ'], [8, 272, '_'], [8, 298, ')'], [8, 312, '_'], [8, 334, '＿'], [8, 380, ')'],
    [9, 45, '＼'], [9, 86, '二'], [9, 128, 'つ', 'tail'],
  ];
  const catEl = document.getElementById('cat');
  const parts = {};
  GLYPHS.forEach(([row, x, ch, name]) => {
    const el = document.createElement('span');
    el.textContent = ch;
    el.style.left = `${((x - X0) / UNIT).toFixed(3)}em`;
    el.style.top = `${(row * ROW).toFixed(3)}em`;
    if (name) parts[name] = el;
    catEl.appendChild(el);
  });

  function drawCat(t) {
    // Schwanzspitze wackelt, ab und zu zuckt ein Ohr
    parts.tail.textContent = Math.floor(t / 600) % 2 ? 'っ' : 'つ';
    parts.ear.textContent = t % 4200 > 3950 ? 'ﾌ' : 'フ';
  }

  // ---------- Regen ----------

  const pre = document.getElementById('art');
  let cols = 0, rows = 0, drops = [];

  function layout() {
    const probe = document.createElement('span');
    probe.textContent = 'M'.repeat(20);
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font-size:100px';
    pre.textContent = '';
    pre.appendChild(probe);
    const charW = probe.getBoundingClientRect().width / 20 / 100;
    pre.removeChild(probe);

    const size = 14;
    pre.style.fontSize = `${size}px`;
    cols = Math.max(1, Math.floor(window.innerWidth / (size * charW)));
    rows = Math.max(1, Math.floor(window.innerHeight / size));
    drops = Array.from({ length: Math.round(cols * 0.6) }, () => ({
      x: Math.floor(Math.random() * cols),
      y: Math.random() * rows * 1.5,
      speed: 14 + Math.random() * 14,          // Zeilen pro Sekunde
      bright: Math.random() < 0.35,
    }));
  }

  function drawRain(t) {
    const sec = t / 1000;
    const grid = Array.from({ length: rows }, () => new Array(cols).fill(' '));
    const cls = Array.from({ length: rows }, () => new Array(cols).fill(null));
    const span = rows * 1.5;                   // Tropfen sind auch mal eine Weile oberhalb des Bildschirms
    drops.forEach((d) => {
      const y = Math.floor((d.y + sec * d.speed) % span) - Math.floor(rows * 0.5);
      if (y >= rows - 1) {
        // unten aufkommen und kurz spritzen
        grid[rows - 1][d.x] = '.';
        cls[rows - 1][d.x] = 'splash';
        return;
      }
      for (let k = 0; k < 2; k++) {
        const yy = y - k;
        if (yy < 0 || yy >= rows) continue;
        grid[yy][d.x] = '|';
        cls[yy][d.x] = d.bright && k === 0 ? 'drop-1' : null;
      }
    });
    pre.innerHTML = grid
      .map((row, y) => {
        let html = '', open = null;
        row.forEach((ch, x) => {
          const c = cls[y][x];
          if (c !== open) {
            if (open) html += '</span>';
            if (c) html += `<span class="${c}">`;
            open = c;
          }
          html += ch;
        });
        return open ? `${html}</span>` : html;
      })
      .join('\n');
  }

  // ---------- Ablauf ----------

  function draw(t) {
    t = Math.max(0, t);   // rAF-Zeitstempel kann knapp vor dem Start liegen
    drawCat(t);
    drawRain(t);
  }

  layout();
  window.addEventListener('resize', () => {
    layout();
    draw(performance.now());
  });

  if (at !== null && isFinite(at)) {
    draw(at);
    return;
  }
  draw(0);
  if (reduced) return;

  const start = performance.now();
  let last = -Infinity;
  function frame(now) {
    if (now - last >= 1000 / 20) {
      last = now;
      draw(now - start);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
