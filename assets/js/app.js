import { Stage } from './engine/Stage.js';
import { LiteStage } from './engine/LiteStage.js';
import { FireworksEngine } from './engine/FireworksEngine.js';
import { store, audio, entered } from './startAudio.js';
import { GameManager } from './modules/GameManager.js';
import { UIManager } from './modules/UIManager.js';
import { Controls } from './modules/Controls.js';
import { gsap } from 'gsap';

const get = (id) => document.getElementById(id);
const prefs = store.prefs;
const ui = new UIManager(store);
let canvas = get('sky'),
  stage;
try {
  stage = new Stage(canvas);
} catch (error) {
  console.warn('Switching to Lite mode.', error);
  const fresh = canvas.cloneNode(false);
  canvas.replaceWith(fresh);
  canvas = fresh;
  stage = new LiteStage(canvas);
  get('lite').hidden = false;
}
const engine = new FireworksEngine(stage, prefs);
const game = new GameManager(engine, store, audio, ui);
let enteredSite = false;
const toggleAuto = () => (game.mode === 'auto' ? game.stop() : game.activate('auto'));
const randomPoint = () => ({ x: 0.16 + Math.random() * 0.68, y: 0.13 + Math.random() * 0.42 });
const controls = new Controls(canvas, {
  blocked: () => !enteredSite || ui.panel.open,
  parallax: (point) => stage.parallax?.(point),
  fire: (...args) => game.fire(...args),
  secret: (id) => game.secret(id),
  key: (key) => {
    if (key === 'escape') {
      if (game.mode) game.stop();
      else if (game.playing) game.home();
    } else if (key === 'm') mute();
    else if (key === 'h') openPanel('help');
    else if (key === 'p') {
      game.start();
      openPanel('choose');
    } else if (key === 'a') toggleAuto();
    else if (key === 'c') capture();
    else if (key === ' ' || key === 'r') {
      game.start();
      game.fire(randomPoint(), 0, false, key === 'r' ? game.random() : store.progress.selected);
    } else if (/^[1-9]$/.test(key)) game.choose(Number(key) - 1);
  },
});

function openPanel(page) {
  controls.cancel();
  ui.open(page);
  ui.qualityInfo(engine);
}
function mute() {
  prefs.muted = !prefs.muted;
  if (!prefs.muted) audio.engage();
  audio.apply();
  ui.apply();
  store.save();
}
function capture() {
  // Read the current frame before WebGL releases its drawing buffer.
  stage.draw(engine.now, engine.pools);
  const image = document.createElement('canvas');
  image.width = canvas.width;
  image.height = canvas.height;
  const ctx = image.getContext('2d');
  ctx.drawImage(canvas, 0, 0);
  const size = Math.max(14, Math.round(image.height * 0.026));
  ctx.fillStyle = '#ffe06b';
  ctx.shadowColor = '#000';
  ctx.shadowBlur = 7;
  ctx.font = 'italic 800 ' + size + 'px Inter, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('LINTIK!', image.width - size, image.height - size);
  image.toBlob((blob) => {
    if (!blob) return ui.toast('Couldn’t capture the sky.');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'Lintik-' + Date.now() + '.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 15000);
  }, 'image/png');
}

document.addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!enteredSite || !button || button.id === 'enter' || button.disabled) return;
  if (button.id !== 'mute') audio.click();
  if (e.detail > 0) button.blur();
  const { id, mode, action } = button.dataset;
  if (id !== undefined || mode || action) {
    if (action === 'reset') return openPanel('reset');
    if (action === 'cancel') return openPanel('settings');
    ui.close();
    if (id !== undefined) game.choose(Number(id));
    if (mode) game.activate(mode);
    if (action === 'random') {
      const mystery = game.random();
      game.choose(mystery);
      game.fire(randomPoint());
    }
    if (action === 'play') game.start();
    if (action === 'confirm') game.reset();
    return;
  }
  switch (button.id) {
    case 'settings':
    case 'awards':
    case 'choose':
    case 'modes':
    case 'help':
      openPanel(button.id);
      break;
    case 'logo':
      game.logo();
      break;
    case 'start':
      game.start();
      break;
    case 'close':
      ui.close();
      break;
    case 'home':
      game.home();
      break;
    case 'mute':
      mute();
      break;
    case 'auto':
      toggleAuto();
      break;
    case 'endMode':
      game.stop();
      break;
    case 'capture':
      capture();
      break;
  }
});
ui.content.addEventListener('input', (e) => {
  const input = e.target,
    key = input.dataset.pref;
  if (!key) return;
  const value =
    input.type === 'checkbox'
      ? input.checked
      : input.type === 'range'
        ? Number(input.value)
        : input.value;
  prefs[key] = value;
  if (input.type === 'range') input.nextElementSibling.value = Math.round(value * 100) + '%';
  if (['master', 'effects', 'music', 'voice'].includes(key)) {
    if (value && key !== 'voice') prefs.muted = false;
    if (!prefs.muted) audio.engage();
    audio.apply();
  }
  if (key === 'quality') engine.resetQuality();
  else if (key === 'bloom' || key === 'reduced') {
    stage.configure(engine.level, prefs);
    if (!prefs.reduced && game.mode === 'auto') stage.show?.(true);
  }
  ui.qualityInfo(engine);
  ui.apply();
  store.save();
});

let raf,
  elapsed = 0,
  frames = 0,
  slowWindows = 0,
  paused = false;
function animate() {
  if (document.hidden || paused) return;
  const seconds = stage.clock.getDelta();
  if (!enteredSite) {
    // Keep the bay and its stars alive, with the first salvo held until entry.
    stage.draw(stage.clock.elapsedTime, engine.pools);
    raf = requestAnimationFrame(animate);
    return;
  }
  // Show and combo timers follow elapsed wall time. Limit a physics jump after a long stall.
  game.tick(seconds);
  controls.update();
  engine.step(seconds > 0.75 ? 0.25 : seconds);
  frames++;
  elapsed += seconds;
  if (elapsed >= 2) {
    slowWindows = frames / elapsed < 31 ? slowWindows + 1 : 0;
    if (slowWindows >= 2 && engine.level > 0) {
      engine.level--;
      engine.resize();
      ui.qualityInfo(engine);
      slowWindows = 0;
    }
    elapsed = frames = 0;
  }
  raf = requestAnimationFrame(animate);
}
function pause() {
  cancelAnimationFrame(raf);
  stage.clock.stop();
  controls.cancel();
  gsap.globalTimeline.pause();
}
function resume() {
  if (document.hidden || paused) return;
  cancelAnimationFrame(raf);
  stage.clock.start();
  gsap.globalTimeline.resume();
  animate();
}
document.addEventListener('visibilitychange', () => (document.hidden ? pause() : resume()));
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  paused = true;
  audio.pause();
  pause();
  ui.toast('Graphics interrupted. Restoring the sky…', 6000);
});
canvas.addEventListener('webglcontextrestored', () => {
  paused = false;
  stage.freeComposer();
  engine.resize();
  audio.engage();
  resume();
});
addEventListener('resize', () => {
  engine.resize();
  if (engine.intro) engine.clear();
});
addEventListener('pagehide', (e) => {
  pause();
  if (!e.persisted) {
    engine.dispose();
  }
});
addEventListener('pageshow', (e) => {
  if (e.persisted) resume();
});
const main = document.querySelector('main');
main.inert = false;
entered.then(() => {
  enteredSite = true;
  main.hidden = false;
  ui.welcome();
  resume();
});
resume();
