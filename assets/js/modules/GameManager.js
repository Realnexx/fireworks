import { paputok, awards, NEW_YEAR, wish } from '../data/paputok.js';
import { ShowLoop, showDuration } from '../data/autoShow.js';

export function newYear(now = new Date()) {
  return new Date(now.getFullYear() + 1, 0, 1).getTime();
}
export function countdownText(ms) {
  const secs = Math.max(0, Math.ceil(ms / 1000));
  const pad = (n) => String(n).padStart(2, '0');
  return (
    (secs >= 86400 ? Math.floor(secs / 86400) + 'd ' : '') +
    [Math.floor(secs / 3600) % 24, Math.floor(secs / 60) % 60, secs % 60].map(pad).join(':')
  );
}

export class GameManager {
  constructor(engine, store, audio, ui) {
    Object.assign(this, { engine, store, audio, ui });
    this.p = store.progress;
    this.combo = 0;
    this.playing = false;
    this.time = 0;
    this.mode = null;
    this.logos = 0;
    this.lastLine = -10;
    this.lastShot = -10;
    this.guideAt = Infinity;
    this.show = new ShowLoop(
      (cue) => engine.launch(cue.x, cue.y, cue.id, 0, cue),
      () => {
        this.slowed = false;
        this.p.shows++;
        this.store.save();
        if (this.p.shows === 1) this.ui.toast('Achievement · Final Boss Defeated');
      },
    );
    engine.onLaunch = (...args) => audio.launch(...args);
    engine.onBlast = (id, power, spot, lead) => {
      audio.boom(id, power, spot);
      if (spot.preview) return;
      if (lead && this.mode === 'auto') this.ui.mode('auto', paputok[id].name);
      this.engine.stage.impact?.(id, power);
      if (
        id !== NEW_YEAR &&
        this.playing &&
        this.time - this.lastLine > 5 &&
        (!this.mode || this.mode === 'boss')
      ) {
        this.lastLine = this.time;
        const line = this.mode === 'boss' ? paputok[3].line : paputok[id].line;
        this.ui.toast(line);
        audio.announce(line, id === 1);
      }
    };
    engine.onPop = (...args) => audio.pop(...args);
    engine.onSparkle = (...args) => audio.sparkle(...args);
    engine.onWriting = (active) => {
      this.ui.writing(active, 'Happy New Year! ' + wish);
      if (active && this.playing) {
        this.deferGuide();
        this.lastLine = this.time;
      }
    };
  }
  start() {
    if (this.playing) return;
    this.playing = true;
    // Let the opening display finish as the controls slide in.
    this.engine.intro = false;
    this.engine.endWriting?.();
    this.ui.screen(true);
    this.ui.selected(this.p.selected);
    this.ui.score(0);
    this.guideAt = Infinity;
    this.ui.guide(true);
  }
  deferGuide() {
    this.ui.guide(false);
    this.guideAt = this.time + 4.5;
  }
  home() {
    this.stop();
    this.engine.clear();
    this.playing = false;
    this.engine.intro = true;
    this.combo = 0;
    this.lastShot = -10;
    this.lastLine = -10;
    this.ui.meter(0);
    this.ui.screen(false);
    this.audio.silenceVoice();
  }
  choose(id) {
    if (id === 7 && !this.p.secret) return this.ui.toast('Reach a 10× combo to unlock Lintik Mode.');
    this.start();
    this.p.selected = id;
    this.store.save();
    this.ui.selected(id);
  }
  random() {
    const id = Math.floor(Math.random() * (paputok.length - (this.p.secret ? 0 : 1)));
    return !this.p.secret && id >= 7 ? id + 1 : id;
  }
  fire(point, charge = 0, double = false, id = this.p.selected) {
    const boss = this.mode === 'boss';
    const x = point.x,
      y = Math.min(point.y, 0.825);
    const ok = this.engine.launch(x, y, id, charge, { gold: boss });
    if (!ok) return;
    if (double) {
      for (const dx of [-0.13, 0.13])
        this.engine.launch(x + dx, y - 0.05, id, 0, { pattern: 'star', power: 0.6, gold: boss });
    }
    if (!this.playing) return;
    this.deferGuide();
    this.combo = this.time - this.lastShot < 1.8 ? this.combo + 1 : 1;
    this.lastShot = this.time;
    const before = awards.map(([, , test]) => test(this.p));
    this.p.total++;
    this.p.counts[id]++;
    this.p.best = Math.max(this.combo, this.p.best);
    if (id === 3 && charge >= 0.99) this.p.crowned = true;
    this.ui.score(this.combo);
    if (this.combo % 5 === 0) this.audio.combo(this.combo);
    const award = awards.find(([, , test], i) => !before[i] && test(this.p));
    if (award) this.ui.toast('Achievement · ' + award[0], 2600);
    if (this.combo === 10) {
      this.unlock();
      this.surprise();
    }
    this.store.save();
  }
  unlock() {
    this.p.secret = true;
    this.store.save();
    this.ui.banner('LINTIK! Unlocked');
  }
  surprise() {
    this.deferGuide();
    for (let i = 0; i < 3; i++)
      this.engine.launch(0.24 + i * 0.26, 0.32 - Math.sin(i * 1.6) * 0.18, 7, 0.21);
  }
  secret(id) {
    this.start();
    if (id === 7) {
      this.stop();
      this.unlock();
      this.choose(7);
      this.surprise();
    } else {
      this.choose(3);
      this.activate('boss');
    }
  }
  logo() {
    if (++this.logos === 5) {
      this.unlock();
      this.logos = 0;
    }
  }
  stop() {
    if (this.mode === 'auto') this.engine.endWriting?.();
    if (this.mode) this.deferGuide();
    this.mode = null;
    this.engine.stage.show?.(false);
    this.clockText = '';
    this.ui.mode(null);
    this.ui.counter(null);
  }
  activate(mode) {
    this.start();
    this.stop();
    this.mode = mode;
    this.deferGuide();
    this.ui.mode(mode);
    this.modeTime = this.time;
    this.next = 0;
    if (mode === 'auto') {
      this.engine.clear();
      this.engine.stage.show?.(true);
      this.show.reset();
      this.slowed = false;
      this.playShow(0);
    }
    if (mode === 'boss') {
      this.ui.banner('Bossing Mode!');
      this.engine.launch(0.5, 0.36, 3, 0.4, { gold: true });
    }
    if (mode === 'countdown') {
      this.midnight = newYear();
      this.tickCountdown();
    }
  }
  tickCountdown() {
    const remaining = this.midnight - Date.now();
    if (remaining <= 0) {
      this.stop();
      this.finale();
    } else {
      const text = countdownText(remaining);
      if (text !== this.clockText) {
        this.clockText = text;
        this.ui.counter(text, this.midnight);
      }
    }
  }
  finale() {
    for (let i = 0; i < 7; i++) {
      const wave = Math.sin((i * Math.PI) / 6);
      this.engine.launch(0.09 + i * 0.137, 0.48 - 0.29 * wave, [3, 0, 2, NEW_YEAR, 2, 0, 3][i], 0.36);
    }
    this.engine.stage.finale?.();
  }
  playShow(dt) {
    this.show.advance(dt, this.store.prefs.reduced);
    this.engine.stage.seekShow?.(this.show.elapsed);
    if (this.show.elapsed >= showDuration - 2 && !this.slowed) {
      this.slowed = true;
      this.engine.stage.finale?.(true);
    }
  }
  tick(dt) {
    this.time += dt;
    if (this.combo) {
      const left = 1 - (this.time - this.lastShot) / 1.8;
      this.ui.meter(Math.max(0, left));
      if (left <= 0) {
        this.combo = 0;
        this.ui.score(0);
      }
    }
    if (
      this.playing &&
      (!this.mode || this.mode === 'boss') &&
      !this.engine.writing?.active &&
      this.time >= this.guideAt
    ) {
      this.guideAt = Infinity;
      this.ui.guide(true);
    }
    if (!this.mode) return;
    const elapsed = this.time - this.modeTime;
    if (this.mode === 'countdown') return this.tickCountdown();
    if (this.mode === 'party' && elapsed >= this.next) {
      this.next = elapsed + (this.store.prefs.reduced ? 1.6 : 0.53);
      this.engine.launch(
        0.1 + Math.random() * 0.8,
        0.15 + Math.random() * 0.42,
        this.random(),
        Math.random() * 0.4,
      );
    }
    if (this.mode === 'auto') this.playShow(dt);
  }
  reset() {
    this.stop();
    this.store.reset();
    this.logos = 0;
    this.combo = 0;
    this.lastShot = -10;
    this.engine.clear();
    this.ui.selected(0);
    this.ui.score(0);
    this.ui.meter(0);
    this.ui.toast('Progress reset.');
  }
}
