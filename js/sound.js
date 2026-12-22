/*
 * Sounds, für Hauptseite, Nein-Seite und Yes-Seite:
 * - Hintergrundmusik: Datei und Lautstärke stehen am ♪-Knopf (data-src, data-volume) und laufen in Schleife.
 *   Handys spielen erst nach einem Tippen Ton ab: Es wird gleich beim Laden versucht (klappt z. B. auf Android
 *   oft, wenn man von einer anderen Seite hier herkommt), sonst beim ersten Tippen irgendwo.
 *   Der ♪-Knopf schaltet aus und an; die Wahl gilt für alle Seiten und wird gemerkt.
 *   Mit data-start (Sekunden) beginnt die Musik später, auch nach jeder Wiederholung.
 *   Mit data-gap (Sekunden) kommt nach jedem Durchlauf eine Pause (Yes-Seite: Yippie alle paar Sekunden).
 *   Solange noch nichts läuft, steht am Knopf "♪ press for music" (oder der Text aus data-hint).
 * - Nur auf der Hauptseite: Yippie (sounds/yippie.wav, Stille vorn und hinten schon weggeschnitten) beim
 *   Tippen auf "Yes". Er läuft noch auf dieser Seite, weil das iPhone auf der neuen Seite keinen Ton von selbst
 *   abspielen würde. Danach öffnet sich die Yes-Seite.
 * Fehlt eine Datei, bleibt es einfach still: ohne Musik wird der ♪-Knopf gar nicht erst gezeigt.
 */
(function () {
  'use strict';

  const YIPPIE_MAX_MS = 2600;   // der Yippie dauert ~2 s; spätestens dann weiter, falls er hängt

  const btn = document.getElementById('music');
  const yes = document.getElementById('yes');
  if (!btn) return;

  const START = Number(btn.dataset.start) || 0;
  const GAP = Number(btn.dataset.gap) || 0;
  const HINT = btn.dataset.hint || 'press for music';
  // "#t=20" lässt den Browser selbst bei Sekunde 20 anfangen (Media Fragments, auch Safari)
  const music = new Audio(START ? `${btn.dataset.src}#t=${START}` : btn.dataset.src);
  // mit Startpunkt oder Pause selbst wiederholen, sonst finge sie sofort wieder bei 0 an
  music.loop = START === 0 && GAP === 0;
  music.volume = Number(btn.dataset.volume) || 0.5;
  music.preload = 'auto';

  // Absicherung, falls ein Browser den Startpunkt ignoriert (das iPhone verwirft frühes Springen
  // stillschweigend): solange die Musik noch vor dem Startpunkt steht, stumm schalten und hinspringen.
  // Nach 3 s Versuchen spielt sie notfalls trotzdem hörbar weiter.
  let reached = START === 0;
  let firstTry = null;
  function ensureStart() {
    if (reached) return;
    const now = performance.now();
    if (firstTry === null && !music.paused) firstTry = now;
    if (music.currentTime >= START - 0.5 || (firstTry !== null && now - firstTry > 3000)) {
      reached = true;
      music.muted = false;
      return;
    }
    music.muted = true;
    try { music.currentTime = START; } catch (e) { /* noch nicht möglich, beim nächsten Mal */ }
  }
  ['loadedmetadata', 'playing', 'timeupdate'].forEach((type) => music.addEventListener(type, ensureStart));
  let started = false;     // läuft schon (auch während der Pause zwischen zwei Durchläufen)
  let gapTimer = null;

  function again() {
    gapTimer = null;
    if (START) {
      // Am Ende steht currentTime hinter dem Startpunkt: erst zurückspringen, dann prüft ensureStart
      // beim Abspielen, ob der Sprung geklappt hat (sonst stumm nachspringen)
      try { music.currentTime = START; } catch (e) { /* dann eben über ensureStart */ }
      reached = false;
      firstTry = null;
    }
    play();
  }
  music.addEventListener('ended', () => {
    if (GAP) gapTimer = setTimeout(again, GAP * 1000);
    else again();
  });
  music.addEventListener('playing', () => {
    started = true;
    render();
  });

  const store = {
    get() {
      try { return localStorage.getItem('music'); } catch (e) { return null; }
    },
    set(v) {
      try { localStorage.setItem('music', v); } catch (e) { /* privater Modus */ }
    },
  };

  let wanted = store.get() !== 'off';
  let leaving = false;

  // Drei Zustände: läuft ("♪ on"), ausgeschaltet ("♪ off") oder wartet noch aufs erste Tippen
  function render() {
    const waiting = wanted && !started && !leaving;
    btn.textContent = waiting ? `♪ ${HINT}` : wanted ? '♪ on' : '♪ off';
    btn.classList.toggle('hint', waiting);
    btn.setAttribute('aria-pressed', String(wanted && started));
    btn.setAttribute('aria-label', waiting ? HINT : wanted ? 'music on' : 'music off');
  }

  function play() {
    if (!wanted || leaving || gapTimer || !music.paused) return;
    const p = music.play();
    if (p && p.catch) p.catch(() => {});   // noch nicht erlaubt: beim nächsten Tippen wieder versuchen
  }

  // ohne Musikdatei gibt es auch keinen Knopf
  music.addEventListener('error', () => btn.remove());

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (wanted && !started) {
      play();                    // wartet noch: jetzt starten
    } else {
      wanted = !wanted;
      store.set(wanted ? 'on' : 'off');
      if (wanted) {
        play();
      } else {
        clearTimeout(gapTimer);
        gapTimer = null;
        music.pause();
      }
    }
    render();
  });

  // Nur diese Ereignisse zählen beim Handy als "Tippen", das Ton erlaubt (touchstart/pointerdown nicht)
  ['touchend', 'pointerup', 'click', 'keydown'].forEach((type) => {
    document.addEventListener(type, (e) => {
      // Tippen auf den ♪-Knopf schaltet selbst; bei "Yes" kommt gleich der Yippie
      if (e.target === btn || (yes && yes.contains(e.target))) return;
      play();
    }, true);
  });

  // Zurück-Taste aus dem Cache: wieder spielbereit
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    leaving = false;
    if (yes) yes.classList.remove('chosen');
    play();
  });

  render();
  play();

  // ---------- Yippie beim Tippen auf "Yes" ----------

  if (!yes) return;

  const yippie = new Audio('sounds/yippie.wav');
  yippie.preload = 'auto';

  yes.addEventListener('click', (e) => {
    e.preventDefault();
    if (leaving) return;
    leaving = true;
    yes.classList.add('chosen');
    music.pause();

    let gone = false;
    const go = () => {
      if (gone) return;
      gone = true;
      yippie.pause();
      location.href = yes.href;
    };
    yippie.addEventListener('ended', go, { once: true });
    yippie.addEventListener('error', go, { once: true });
    setTimeout(go, YIPPIE_MAX_MS);
    if (yippie.error) {
      go();
      return;
    }
    try {
      yippie.currentTime = 0;
      const p = yippie.play();
      if (p && p.catch) p.catch(go);
    } catch (err) {
      go();
    }
  });
})();
