/*
 * Sounds, für Hauptseite und Nein-Seite:
 * - Hintergrundmusik: Datei und Lautstärke stehen am ♪-Knopf (data-src, data-volume) und laufen in Schleife.
 *   Handys spielen erst nach einem Tippen Ton ab: Es wird gleich beim Laden versucht (klappt z. B. auf Android
 *   oft, wenn man von einer anderen Seite hier herkommt), sonst beim ersten Tippen irgendwo.
 *   Der ♪-Knopf schaltet aus und an; die Wahl gilt für alle Seiten und wird gemerkt.
 *   Mit data-start (Sekunden) beginnt die Musik später, auch nach jeder Wiederholung.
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

  const music = new Audio(btn.dataset.src);
  const START = Number(btn.dataset.start) || 0;
  music.loop = START === 0;          // mit Startpunkt selbst wiederholen, sonst finge sie wieder bei 0 an
  music.volume = Number(btn.dataset.volume) || 0.5;
  music.preload = 'auto';

  // An den Startpunkt springen, sobald das geht. Das iPhone lädt erst beim Abspielen und ignoriert
  // ein früheres Springen, deshalb beim Start der Wiedergabe noch einmal prüfen.
  let positioned = START === 0;
  function toStart() {
    if (positioned || music.readyState < 1) return;
    try {
      music.currentTime = START;
      positioned = true;
    } catch (e) { /* noch nicht möglich */ }
  }
  music.addEventListener('loadedmetadata', toStart);
  music.addEventListener('playing', toStart);
  music.addEventListener('ended', () => {
    positioned = false;
    toStart();
    play();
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

  function render() {
    btn.textContent = wanted ? '♪ on' : '♪ off';
    btn.setAttribute('aria-pressed', String(wanted));
    btn.setAttribute('aria-label', wanted ? 'music on' : 'music off');
  }

  function play() {
    if (!wanted || leaving || !music.paused) return;
    const p = music.play();
    if (p && p.catch) p.catch(() => {});   // noch nicht erlaubt: beim nächsten Tippen wieder versuchen
  }

  // Knopf erst zeigen, wenn es die Musik wirklich gibt
  music.addEventListener('canplay', () => btn.classList.add('ready'), { once: true });
  music.addEventListener('error', () => btn.remove());

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    wanted = !wanted;
    store.set(wanted ? 'on' : 'off');
    if (wanted) play();
    else music.pause();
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
