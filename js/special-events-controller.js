/* --------------------------------------------------------------------------
   SPECIAL DAYS - CONTROLLER
   -------------------------------------------------------------------------- */

const SpecialEventsController = (function () {
  'use strict';

  const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
  // Everything behind the overlay: not focusable or clickable while it is open
  const BACKGROUND_SELECTORS = ['#main-content', '#floating-utilities-dock'];
  const BURST_SPREAD = { x: 0.9, y: 0.3 };
  // When the birthday candle is blown out: a few fireworks over the top of the screen
  const CANDLE_FIREWORKS = { count: 7, delay: 500, every: 420 };
  const HELD_CLASS = 'se-held';
  // Extra time once the event's own time is up, if she touched, dragged or scrolled the card meanwhile
  const GRACE_CLOSE_MS = 10000;
  const PAGE_OPEN_CLASS = 'special-event-open';
  const ROOT_ID = 'special-event';
  // The special-day photos, kept apart so a normal day never downloads them
  const SPECIAL_DATA_SRC = './js/encrypted-special-data.js';

  const BURSTS = {
    fireworks: (x, y, colors) => FireworksEngine.createBurst(x, y, colors),
    hearts: (x, y, colors) => FireworksEngine.createHeartBurst(x, y, colors)
  };

  let occurrence = null;
  let preparedPhotos = [];
  let preparedFeature = null;
  let hasStarted = false;
  let session = null; // non-null only while the experience is on screen

  /**
   * Detects today's event and starts loading its photos: the data file that holds them
   * (downloaded only now, on a special day) and then each photo decrypted.
   * @returns {Promise<void>[]} the work the loading screen waits for, each settled once done or failed
   *   (none on a normal day)
   */
  function init() {
    const tasks = [];
    try {
      occurrence = SpecialEventsDetector.detect();
      if (occurrence) {
        const { images = [], farImages = [], feature } = occurrence.event;

        // Photos not already in the main data file come from the special-days file
        const keys = SpecialEventsRenderer.photoKeys([feature, ...images, ...farImages]);
        if (keys.some(key => !ImageProvider.has(key))) {
          tasks.push(ImageProvider.loadData(SPECIAL_DATA_SRC).catch(err => console.warn(err.message)));
        }

        preparedFeature = feature ? SpecialEventsRenderer.prepareImages([feature])[0] || null : null;
        preparedPhotos = SpecialEventsRenderer.prepareImages(images, { skip: feature });
        tasks.push(Promise.all([preparedFeature, ...preparedPhotos].filter(Boolean).map(photo => photo.ready)));
      }
    } catch (err) {
      // A typo in the hand-edited config must never keep the letter from opening
      console.error('[SpecialEvents] Skipped today: please check js/special-events-data.js', err);
      occurrence = null;
      preparedFeature = null;
      preparedPhotos = [];
    }
    return tasks;
  }

  /**
   * @param {Function} onComplete runs once the page is back to normal (or right away on a normal day)
   */
  function start(onComplete) {
    const done = typeof onComplete === 'function' ? onComplete : () => {};
    if (!occurrence || hasStarted) {
      done();
      return;
    }
    hasStarted = true;

    try {
      begin(done);
    } catch (err) {
      console.error('[SpecialEvents] Could not show today\'s special day, continuing to the letter:', err);
      const s = session;
      session = null;
      if (s) {
        teardown(s);
      } else {
        const root = document.getElementById(ROOT_ID);
        if (root) root.remove();
        unlockPage();
      }
      done();
    }
  }

  function begin(done) {
    const { event } = occurrence;
    const reducedMotion = window.matchMedia(REDUCED_MOTION_QUERY).matches;
    const view = SpecialEventsRenderer.render(occurrence, preparedPhotos, preparedFeature);
    preparedPhotos = [];
    preparedFeature = null;

    const galaxy = createCenterpiece(event, view, reducedMotion);
    const isJourney = Boolean(galaxy && galaxy.atOnce);

    const s = {
      event,
      view,
      reducedMotion,
      onComplete: done,
      listeners: new AbortController(),
      effect: reducedMotion || isJourney ? null   // the journey fills the screen: nothing falls in front of its photos
        : SpecialEventsEffects.create(view.canvas, event.particles),
      galaxy,
      sequence: null,
      exitSequence: null,
      isOpened: false,
      autoEnd: true,           // false once she has touched the card: it then gets GRACE_CLOSE_MS extra
      lastActivityAt: 0,       // her last touch
      isTimeUp: false,         // the event's own time ran out
      graceFrom: null,         // when the event's own time ran out, if she had touched the card by then
      graceTimer: null,
      isExiting: false
    };
    session = s;

    lockPage();
    bindListeners(s);
    if (s.effect) s.effect.start();
    s.sequence = SpecialEventsAnimation.playGate(view, { reducedMotion });
    view.root.focus({ preventScroll: true });
  }

  // The scene in the galaxy panel: the particle heart with its photos, or the event's own centerpiece
  // ('tree' = the Christmas tree, 'bouquet' = flowers, 'journey' = a full-screen flight through the photos).
  // All have the same { start, destroy } shape. A journey that cannot run here leaves the heart in its place.
  function createCenterpiece(event, view, reducedMotion) {
    if (!view.galaxy) return null;
    if (event.centerpiece === 'journey') {
      const journey = createJourney(event, view, reducedMotion);
      if (journey) return journey;
    }
    const scene = { tree: SpecialEventsTree, bouquet: SpecialEventsBouquet }[event.centerpiece];
    if (scene) return scene.create(view.galaxy, { canvas: view.galaxyCanvas, reducedMotion, theme: event.theme });
    return SpecialEventsHeart.create(view.galaxy, { canvas: view.galaxyCanvas, moons: view.moons, hero: view.hero, heroFocus: view.heroFocus, reducedMotion });
  }

  function createJourney(event, view, reducedMotion) {
    try {
      return SpecialEventsJourney.create(view.root, {
        photos: view.photos.filter(photo => !photo.failed),
        thumbs: SpecialEventsRenderer.farPhotos(event.farImages),
        before: view.canvas,
        wish: event.content.wish,
        onBlow: () => celebrate(view.root, event.burst),
        theme: event.theme,
        finale: event.finale,
        reducedMotion
      });
    } catch (err) {
      console.error('[SpecialEvents] The journey could not be built, showing the heart instead:', err);
      view.root.classList.remove('se-journey');
      view.root.querySelectorAll('.se-journey-canvas, .se-journey-hint').forEach(element => element.remove());
      return null;
    }
  }

  // The seal tap is a real user gesture, so the special music may start here
  function open() {
    const s = session;
    if (!s || s.isOpened || s.isExiting) return;
    s.isOpened = true;

    const { event, view } = s;
    if (event.music) AudioEngine.playSpecialMusic(event.music);
    AudioEngine.unlockAudio(); // no-op if already unlocked; otherwise starts the track just chosen

    try {
      if (s.galaxy && s.galaxy.atOnce) s.galaxy.start();
      s.sequence.kill();
      s.sequence = SpecialEventsAnimation.playReveal(view, {
        reducedMotion: s.reducedMotion,
        duration: event.duration ? event.duration / 1000 : null,
        onBurst: anchor => fireBurst(event.burst, anchor, view.root),
        onGalaxyStart: () => { if (s.galaxy) s.galaxy.start(); },
        onAutoEnd: () => onTimeUp(s)
      });
      view.root.focus({ preventScroll: true });
    } catch (err) {
      console.error('[SpecialEvents] The reveal failed, moving on to the letter:', err);
      exit();
    }
  }

  function exit() {
    const s = session;
    if (!s || s.isExiting) return;
    s.isExiting = true;

    AudioEngine.stopSpecialMusic();
    try {
      s.sequence.kill();
      s.exitSequence = SpecialEventsAnimation.playExit(s.view, { reducedMotion: s.reducedMotion }, () => destroy(s));
    } catch (err) {
      console.error('[SpecialEvents] The exit animation failed:', err);
      destroy(s);
    }
  }

  function destroy(s) {
    if (session !== s) return;
    session = null;
    teardown(s);
    s.onComplete();
  }

  // Every step on its own: one failing must never leave the page locked behind a dead overlay
  function teardown(s) {
    [
      () => s.listeners.abort(),
      () => clearTimeout(s.graceTimer),
      () => s.sequence && s.sequence.kill(),
      () => s.exitSequence && s.exitSequence.kill(),
      () => s.effect && s.effect.destroy(),
      () => s.galaxy && s.galaxy.destroy(),
      () => s.view.root.remove()
    ].forEach(step => {
      try {
        step();
      } catch (err) {
        console.error('[SpecialEvents] Cleanup step failed:', err);
      }
    });
    unlockPage();
  }

  // ── Listeners (all removed at once through the AbortController) ─────────

  function bindListeners(s) {
    const { signal } = s.listeners;
    const { view } = s;

    view.gate.addEventListener('click', open, { signal });
    view.skip.addEventListener('click', exit, { signal });
    view.action.addEventListener('click', exit, { signal });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        exit();
      }
    }, { signal });

    // Paused with the tab hidden, so nothing plays out (or auto-closes) unseen
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        s.sequence.pause();
      } else {
        s.sequence.resume();
      }
      onVisibilityChange(s);
    }, { signal });

    // Touching, dragging or scrolling the card means she is reading: the event still plays for its
    // full length, but when that is up it stays GRACE_CLOSE_MS longer before closing (see onTimeUp)
    const touched = () => noteTouch(s);
    view.stage.addEventListener('pointerdown', touched, { signal });
    view.stage.addEventListener('pointerup', touched, { signal });
    view.stage.addEventListener('pointermove', (e) => { if (e.buttons) noteTouch(s); }, { signal, passive: true });
    view.stage.addEventListener('wheel', touched, { signal, passive: true });
    // Keys count too (arrow keys scroll the card), but only once the card is on screen
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' && getComputedStyle(view.stage).visibility === 'visible') noteTouch(s);
    }, { signal });
  }

  function noteTouch(s) {
    if (!s.isOpened || s.isExiting) return;
    s.autoEnd = false;
    s.lastActivityAt = performance.now();
  }

  // The event's own time is up. Untouched, it closes now. Touched, she gets GRACE_CLOSE_MS more
  // (counted again from her last touch if she is still scrolling), then it closes too.
  // An event without a duration never gets here: it waits for her to press a button.
  function onTimeUp(s) {
    if (session !== s || s.isExiting) return;
    s.isTimeUp = true;
    // A journey running late still gets to show its words
    const wait = s.galaxy && s.galaxy.timeLeft ? s.galaxy.timeLeft() : 0;
    if (wait > 0) {
      clearTimeout(s.graceTimer);
      s.graceTimer = document.hidden ? null : setTimeout(() => {
        s.graceTimer = null;
        onTimeUp(s);
      }, wait * 1000);
      return;
    }
    if (s.autoEnd) {
      exit();
      return;
    }
    s.view.root.classList.add(HELD_CLASS); // the progress bar has nothing left to show
    s.graceFrom = performance.now();
    armGraceClose(s);
  }

  // One timer, re-armed for the time that is left, instead of restarted on every pointer move
  function armGraceClose(s) {
    if (s.graceFrom === null || s.graceTimer !== null || document.hidden) return;
    const idleFor = () => performance.now() - Math.max(s.graceFrom, s.lastActivityAt);
    s.graceTimer = setTimeout(() => {
      s.graceTimer = null;
      if (session !== s || s.isExiting) return;
      if (idleFor() >= GRACE_CLOSE_MS) {
        exit();
      } else {
        armGraceClose(s);
      }
    }, Math.max(0, GRACE_CLOSE_MS - idleFor()));
  }

  // A hidden tab pauses the event and must not eat into her extra time: she gets it in full when back
  function onVisibilityChange(s) {
    if (document.hidden) {
      clearTimeout(s.graceTimer);
      s.graceTimer = null;
    } else if (s.graceFrom !== null) {
      s.graceFrom = performance.now();
      armGraceClose(s);
    } else if (s.isTimeUp) {
      onTimeUp(s);
    }
  }

  // ── Page state ──────────────────────────────────────────────────────────

  function lockPage() {
    SmoothScrollEngine.lock();
    setBackgroundInert(true);
    document.body.classList.add(PAGE_OPEN_CLASS);
  }

  function unlockPage() {
    document.body.classList.remove(PAGE_OPEN_CLASS);
    setBackgroundInert(false);
    SmoothScrollEngine.unlock();
  }

  function setBackgroundInert(isInert) {
    BACKGROUND_SELECTORS.forEach(selector => {
      const element = document.querySelector(selector);
      if (element) element.inert = isInert;
    });
  }

  // The breaking seal bursts on the site's fireworks canvas (it already sits above every overlay)
  // The burst wears the day's own colours (the same --se-particles as the falling shapes)
  function fireBurst(kind, anchor, root) {
    const burst = BURSTS[kind];
    if (!burst || !anchor) return;
    const rect = anchor.getBoundingClientRect();
    const x = rect.left + rect.width / 2 + (Math.random() - 0.5) * rect.width * BURST_SPREAD.x;
    const y = rect.top + rect.height * (BURST_SPREAD.y - Math.random() * BURST_SPREAD.y);
    burst(x, y, themeColors(root));
  }

  function themeColors(root) {
    const colors = getComputedStyle(root).getPropertyValue('--se-particles').split(',').map(c => c.trim()).filter(Boolean);
    return colors.length ? colors : undefined;
  }

  // Spread over a few seconds; stops by itself if she leaves meanwhile
  function celebrate(root, kind) {
    const burst = BURSTS[kind] || BURSTS.fireworks;
    const colors = themeColors(root);
    for (let i = 0; i < CANDLE_FIREWORKS.count; i++) {
      setTimeout(() => {
        if (!session || session.view.root !== root || session.isExiting) return;
        burst(window.innerWidth * (0.12 + Math.random() * 0.76), window.innerHeight * (0.1 + Math.random() * 0.28), colors);
      }, CANDLE_FIREWORKS.delay + i * CANDLE_FIREWORKS.every);
    }
  }

  return { init, start };
})();
