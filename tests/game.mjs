import assert from 'node:assert/strict';
import { GameManager, newYear, countdownText } from '../assets/js/modules/GameManager.js';
import { cues, showDuration } from '../assets/js/data/autoShow.js';
const midnight = new Date(2032, 0, 1);
assert.equal(newYear(new Date(2031, 11, 31, 23, 59, 59)), +midnight);
assert.equal(newYear(midnight), +new Date(2033, 0, 1));
assert.equal(countdownText(86400001), '1d 00:00:01');
assert.equal(countdownText(-1), '00:00:00');
let fireworks = 0;
let finales = 0;
let guide = false;
let cameraTime = 0;
const shots = [];
const engine = {
  stage: {
    finale() {
      finales++;
    },
    seekShow(t) {
      cameraTime = t;
    },
  },
  clear() {},
  launch(x, y, id, charge, cue) {
    fireworks++;
    if (cue?.flight) shots.push(cue);
    return true;
  },
};
const sink = new Proxy(
  {
    guide(active) {
      guide = active;
    },
  },
  {
    get: (obj, prop) => obj[prop] || (() => {}),
  },
);
const store = {
  progress: { best: 0, selected: 0, total: 0, counts: Array(9).fill(0), shows: 0 },
  save() {},
  prefs: {},
};
const game = new GameManager(engine, store, sink, sink);
game.activate('countdown');
game.midnight = Date.now() - 500;
game.tick(0.03);
game.tick(0.03);
assert.equal(fireworks, 7);
assert.equal(game.mode, null);
assert.equal(finales, 1);
assert.equal(guide, false);
game.tick(5);
assert.equal(guide, true);
game.activate('auto');
for (let i = 0; i < (2 * showDuration + 1.25) * 4; i++) game.tick(0.25);
assert.equal(guide, false);
assert.equal(game.mode, 'auto');
assert.equal(cameraTime, 1.25);
assert.equal(finales, 3);
assert.equal(store.progress.shows, 2);
assert.equal(store.progress.total, 0);
assert.deepEqual(shots, [...cues, ...cues, ...cues.filter((c) => c.at <= 1.25)]);
assert.equal(new Set(shots.filter((c) => c.lead).map((c) => c.id)).size, 9);
assert.equal(cues.filter((c) => c.id === 8 && c.lead).length, 1);
assert.ok(shots.every((c) => c.x > 0 && c.x < 1 && c.from >= 0 && c.from <= 1 && c.flight < 1.2));
assert.ok(shots.every((c) => c.at + c.flight < showDuration));
assert.ok(shots.some((c) => c.depth > 10) && shots.some((c) => c.depth < -20));
assert.ok(!store.progress.secret);
shots.length = 0;
store.prefs.reduced = true;
game.activate('auto');
for (let i = 0; i < showDuration * 2 + 1; i++) game.tick(0.5);
assert.deepEqual(shots, [...cues.filter((c) => c.lead), cues[0]]);
assert.equal(store.progress.shows, 3);
assert.equal(game.mode, 'auto');
assert.ok(!store.progress.secret);
game.activate('auto');
game.stop();
const stoppedCount = fireworks;
game.tick(30);
assert.equal(fireworks, stoppedCount);
assert.equal(store.progress.shows, 3);
assert.equal(guide, true);
for (let i = 0; i < 10; i++) {
  game.fire({ x: 0.2, y: 0.2 });
  game.tick(0.25);
}
assert.equal(store.progress.secret, true);
assert.equal(store.progress.best, 10);
assert.equal(guide, false);
game.tick(1.85);
assert.equal(game.combo, 0);
assert.equal(guide, false);
game.tick(3);
assert.equal(guide, true);
game.home();
game.tick(50);
assert.equal(store.progress.shows, 3);
console.log('Countdown, looping Auto Show, idle guide and combo checks passed');
