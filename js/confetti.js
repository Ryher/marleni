/*
 * Selbstgebautes Konfetti für die Yes-Seite, ohne externe Bibliothek.
 *
 * Ein einziges <canvas> über der Szene. Die Schnipsel (Streifen, Punkte und kleine Herzen
 * in Lila, Violett, Weiß und Rosa) fliegen in ein paar Salven hoch, werden von Luftwiderstand
 * gebremst und trudeln dann flatternd herunter. Damit die Seite auf dem Handy flüssig bleibt:
 * wenige Schnipsel, Pixeldichte auf 1,5 begrenzt, keine Schatten, und sobald alles gelandet
 * ist, hört die Schleife auf und das Canvas wird entfernt.
 *
 * Debug: ?at=MS rechnet bis MS ms vor und zeigt das als Standbild.
 */
(function () {
  'use strict';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const params = new URLSearchParams(location.search);
  const at = params.has('at') ? Number(params.get('at')) : null;

  const COLORS = ['#c39bf5', '#8f5fd6', '#5b3a99', '#a57ad8', '#ffffff', '#ff8fb8'];
  const HEART_COLORS = ['#ff8fb8', '#c39bf5', '#ffffff'];
  const GRAVITY = 700;      // px/s²
  const DRAG = 3.2;         // 1/s, Luftwiderstand
  const LIFE = 6;           // s, danach blendet ein Schnipsel aus

  // Salven: Zeitpunkt (s), Ursprung (Anteil der Bildschirmgröße), Richtung und Streuung (Grad)
  const BURSTS = reduced
    ? [{ t: 0, x: 0.5, y: 0.6, angle: 90, spread: 70, count: 35, power: 0.9 }]
    : [
      { t: 0.0, x: 0.5, y: 0.65, angle: 90, spread: 80, count: 70, power: 1.1 },
      { t: 0.7, x: 0.0, y: 0.8, angle: 60, spread: 50, count: 35, power: 1.15 },
      { t: 0.7, x: 1.0, y: 0.8, angle: 120, spread: 50, count: 35, power: 1.15 },
      { t: 1.5, x: 0.5, y: 0.55, angle: 90, spread: 120, count: 55, power: 0.9 },
      { t: 2.4, x: 0.0, y: 0.65, angle: 60, spread: 60, count: 25, power: 1.0 },
      { t: 2.4, x: 1.0, y: 0.65, angle: 120, spread: 60, count: 25, power: 1.0 },
    ];

  // kleines Herz, etwa 1 Einheit groß und um (0, 0) zentriert
  let HEART = null;
  if (typeof Path2D === 'function') {
    HEART = new Path2D();
    HEART.moveTo(0, 0.4);
    HEART.bezierCurveTo(-0.55, 0.02, -0.55, -0.5, -0.26, -0.5);
    HEART.bezierCurveTo(-0.1, -0.5, 0, -0.36, 0, -0.24);
    HEART.bezierCurveTo(0, -0.36, 0.1, -0.5, 0.26, -0.5);
    HEART.bezierCurveTo(0.55, -0.5, 0.55, 0.02, 0, 0.4);
    HEART.closePath();
  }

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText =
    'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:2';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let w = 0, h = 0, dpr = 1;
  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  resize();
  // Größe ändern leert das Canvas, deshalb gleich neu zeichnen (wichtig fürs Standbild)
  const onResize = () => {
    resize();
    render();
  };
  window.addEventListener('resize', onResize);

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  let parts = [];
  let time = 0;
  let nextBurst = 0;

  function spawn(b) {
    // Geschwindigkeit an die Bildschirmhöhe anpassen, damit es auf jedem Handy gleich hoch fliegt
    const base = Math.max(500, h * 1.6) * b.power;
    const unit = Math.max(6, Math.min(11, w / 45));      // Schnipselgröße in px
    for (let i = 0; i < b.count; i++) {
      const a = ((b.angle + rand(-b.spread / 2, b.spread / 2)) * Math.PI) / 180;
      const v = base * rand(0.55, 1);
      const r = Math.random();
      const shape = r < 0.14 && HEART ? 'heart' : r < 0.3 ? 'dot' : 'strip';
      parts.push({
        x: b.x * w,
        y: b.y * h,
        vx: Math.cos(a) * v,
        vy: -Math.sin(a) * v,
        shape,
        color: shape === 'heart' ? pick(HEART_COLORS) : pick(COLORS),
        sw: shape === 'strip' ? unit * rand(0.5, 0.75) : unit * rand(0.55, 0.8),
        sh: shape === 'strip' ? unit * rand(1.0, 1.5) : 0,
        size: unit * rand(1.1, 1.5),
        rot: rand(0, Math.PI * 2),
        spin: rand(-6, 6),
        flip: rand(0, Math.PI * 2),
        flipSpeed: rand(5, 11),
        sway: rand(20, 55),
        swaySpeed: rand(2, 4),
        age: 0,
      });
    }
  }

  function update(dt) {
    time += dt;
    while (nextBurst < BURSTS.length && BURSTS[nextBurst].t <= time) spawn(BURSTS[nextBurst++]);

    const k = Math.exp(-DRAG * dt);
    for (const p of parts) {
      p.age += dt;
      p.vy += GRAVITY * dt;
      p.vx *= k;
      p.vy *= k;
      // seitliches Flattern beim Herunterfallen
      p.x += (p.vx + Math.sin(p.age * p.swaySpeed + p.flip) * p.sway) * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      p.flip += p.flipSpeed * dt;
    }
    parts = parts.filter((p) => p.age < LIFE && p.y < h + 30);
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of parts) {
      const cos = Math.cos(p.rot), sin = Math.sin(p.rot);
      const sy = Math.cos(p.flip);              // Kippen um die eigene Achse, sieht aus wie Drehen in 3D
      ctx.globalAlpha = p.age > LIFE - 1 ? Math.max(0, LIFE - p.age) : 1;
      ctx.fillStyle = p.color;
      if (p.shape === 'heart') {
        const s = p.size * dpr;
        const sh = 0.55 + 0.45 * Math.abs(sy);  // Herzen kippen nur halb, damit man sie erkennt
        ctx.setTransform(s * cos, s * sin, -s * sin * sh, s * cos * sh, p.x * dpr, p.y * dpr);
        ctx.fill(HEART);
      } else {
        ctx.setTransform(dpr * cos, dpr * sin, -dpr * sin * sy, dpr * cos * sy, p.x * dpr, p.y * dpr);
        if (p.shape === 'dot') {
          ctx.beginPath();
          ctx.arc(0, 0, p.sw / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.sw / 2, -p.sh / 2, p.sw, p.sh);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  const finished = () => nextBurst >= BURSTS.length && parts.length === 0;

  function stop() {
    window.removeEventListener('resize', onResize);
    canvas.remove();
  }

  if (at !== null && isFinite(at)) {
    // Standbild: in festen Schritten bis zum gewünschten Zeitpunkt vorrechnen
    while (time < at / 1000) update(1 / 60);
    if (finished()) stop();
    else render();
    return;
  }

  let last = null;
  function frame(now) {
    // nach einem Hänger oder im Hintergrund nicht springen
    const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    if (finished()) {
      stop();
      return;
    }
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
