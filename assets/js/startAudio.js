import { StorageManager } from './modules/StorageManager.js';
import { AudioManager } from './modules/AudioManager.js';

function scatterEmbers(container) {
  const colors = ['#ffab23', '#ff7041', '#6fd2ff', '#ff72bb'];
  const count = Math.min(96, Math.ceil(innerWidth / 12));
  for (let i = 0; i < count; i++) {
    const ember = document.createElement('i');
    const side = i % 2 ? 1 : -1;
    const x = 50 + side * (19 + Math.random() * 31);
    const life = 3.4 + 5 * Math.random();
    ember.style.left = x + '%';
    ember.style.color = colors[i % colors.length];
    ember.style.fontSize = 1.4 + 2.6 * Math.random() + 'px';
    ember.style.setProperty('--life', life + 's');
    ember.style.setProperty('--start', -Math.random() * life + 's');
    ember.style.setProperty('--rise', -(32 + Math.random() * 63) + 'vh');
    ember.style.setProperty('--wind', side * (19 * Math.random() - 11) + 'vw');
    container.append(ember);
  }
}

// This small module can run while Three.js is still downloading. A classic
// fallback bundle may follow it if the site can't serve the graphics modules.
function startAudio() {
  const boot = document.getElementById('boot');
  if (boot?.audioSession) return boot.audioSession;

  const store = new StorageManager();
  const audio = new AudioManager(store.prefs);
  const entry = document.getElementById('enter');
  const { prefs } = store;
  let finish;
  const entered = new Promise((resolve) => {
    finish = resolve;
  });
  const session = { store, audio, entered };
  if (boot) boot.audioSession = session;

  // A newly created context can be briefly suspended even with autoplay allowed.
  // Hold the home screen until it starts, or offer one full-screen gesture.
  let timer;
  const target = document.querySelector('#guide .target');
  const sparks = entry.querySelector('.entry-sparks');
  function openHome() {
    if (!finish) return;
    clearTimeout(timer);
    entry.hidden = true;
    if (entry.contains(target)) document.getElementById('guide').prepend(target);
    sparks.replaceChildren();
    document.removeEventListener('keydown', enterWithKey, true);
    finish();
    finish = null;
  }
  function enterNow() {
    // Resume on the actual click, before any asynchronous transition.
    audio.engage();
    openHome();
  }
  function enterWithKey(event) {
    if (entry.hidden || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'Escape'].includes(event.key)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    enterNow();
  }
  function checkEntry() {
    if (!finish || document.hidden || !entry.hidden) return;
    const audible = !prefs.muted && prefs.master && (prefs.effects || prefs.music);
    if (!audible || !audio.ctx || audio.ctx.state === 'running') return openHome();
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!finish || document.hidden) return;
      if (audio.ctx.state === 'running') return openHome();
      document.body.classList.toggle('reduced', prefs.reduced);
      if (!prefs.reduced) scatterEmbers(sparks);
      entry.querySelector('.entry-target').append(target);
      entry.hidden = false;
      document.getElementById('startup').hidden = true;
    }, 220);
  }
  entry.addEventListener('click', enterNow, { once: true });
  document.addEventListener('keydown', enterWithKey, true);

  audio.onReady = () => {
    if (!document.getElementById('welcome').hidden) {
      audio.sparkle({ x: 0.5, z: -12, preview: true }, true);
    }
  };

  // A browser may keep the context suspended until genuine input. Let the
  // same event reach the game and stop listening once audio is running.
  const events = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'];
  const input = (event) => {
    if (event.isTrusted && entry.hidden) audio.engage();
  };
  const listen = () => {
    for (const type of events) {
      document.addEventListener(type, input, { capture: true, passive: true });
    }
  };
  const detach = () => {
    for (const type of events) document.removeEventListener(type, input, true);
  };
  audio.onState = (running) => {
    if (running) {
      detach();
      openHome();
    } else listen();
  };
  const visibility = () => {
    if (document.hidden) audio.pause();
    else {
      audio.engage();
      checkEntry();
    }
  };
  document.addEventListener('visibilitychange', visibility);
  addEventListener('pageshow', (event) => {
    if (event.persisted) visibility();
  });
  addEventListener('pagehide', (event) => {
    audio.pause();
    if (!event.persisted) {
      audio.onState = null;
      detach();
      audio.dispose();
    }
  });
  listen();
  visibility();
  return session;
}

export const { store, audio, entered } = startAudio();
