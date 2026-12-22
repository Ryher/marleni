/*
 * Nein-Seite: weinende ASCII-Katze im Regen. Die Tränen laufen abwechselnd aus beiden Augen
 * herunter, im Hintergrund fällt ASCII-Regen. Der Button führt zurück zur Frage.
 *
 * Debug: ?at=MS zeigt den Zustand nach MS ms als Standbild.
 */
(function () {
  'use strict';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const params = new URLSearchParams(location.search);
  const at = params.has('at') ? Number(params.get('at')) : null;

  // ---------- Katze ----------

  const CAT = [
    '   /\\_____/\\   ',
    '  /  T   T  \\  ',
    ' ( ==  ^  == ) ',
    '  )   /-\\   (  ',
    ' (           ) ',
    ' (  |     |  ) ',
    '(___|_____|___)',
  ];
  const EYES = [5, 9];          // Spalten der Augen
  const TEAR_ROWS = [2, 3, 4, 5];  // dort laufen die Tränen herunter (an den Spalten ist überall frei)
  const TEAR_MS = 260;
  const catEl = document.getElementById('cat');

  function drawCat(t) {
    const step = Math.floor(t / TEAR_MS);
    const cells = CAT.map((line) => [...line]);
    const tears = new Set();
    EYES.forEach((col, k) => {
      // rechtes Auge versetzt, damit nicht beide gleichzeitig tropfen
      const pos = (step + k * 2) % (TEAR_ROWS.length + 1);
      if (pos < TEAR_ROWS.length) {
        const row = TEAR_ROWS[pos];
        cells[row][col] = pos === 0 ? "'" : pos === TEAR_ROWS.length - 1 ? '.' : ':';
        tears.add(`${row},${col}`);
      }
    });
    catEl.innerHTML = cells
      .map((row, y) => row.map((ch, x) => (tears.has(`${y},${x}`) ? `<span class="tear">${ch}</span>` : ch)).join(''))
      .join('\n');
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
