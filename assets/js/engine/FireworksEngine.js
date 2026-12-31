import { ParticlePool } from './Particle.js';
import { launchVelocity, displacement } from './Physics.js';
import { direction, stages, rotation } from './Patterns.js';
import { paputok, NEW_YEAR } from '../data/paputok.js';
import { Skywriting } from './Skywriting.js';
import { ShowLoop } from '../data/autoShow.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
const gold = ['#ff982b', '#ffbd36', '#ffe387'];
const intro = [
  ['#ff8628', '#ffb536', '#ffd96d'],
  ['#ff2263', '#ff378e', '#ff75b7'],
  ['#289aff', '#38daff', '#8defff'],
  ['#975aff', '#bd70ff', '#f783ff'],
  ['#ffbd42', '#ff7c26', '#ffdb64'],
];

export class FireworksEngine {
  constructor(stage, prefs) {
    this.stage = stage;
    this.prefs = prefs;
    this.now = 0;
    this.events = [];
    this.offset = { x: 0, y: 0, z: 0 };
    this.rockets = new ParticlePool(stage.scene, 48, 165);
    this.bursts = new ParticlePool(stage.scene, 4400, 64);
    this.dust = new ParticlePool(stage.scene, 8400, 1);
    this.pools = [this.rockets, this.bursts, this.dust];
    this.level = 2;
    this.intro = true;
    this.preview = new ShowLoop((cue) => this.previewShot(cue));
    this.opening = true;
    this.side = 1;
    this.resetQuality();
  }
  resetQuality() {
    const mobile = innerWidth < 740 || matchMedia('(pointer: coarse)').matches;
    const low = navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 2;
    this.level = this.stage.fallback
      ? 0
      : ({ low: 0, medium: 1, high: 2, auto: low ? 0 : mobile ? 1 : 2 }[this.prefs.quality] ?? 1);
    this.resize();
  }
  resize() {
    const mobile = innerWidth < 740;
    const budget = [1500000, 2400000, 3700000][this.level];
    const ratio = Math.min(
      devicePixelRatio,
      [1, 1.4, 2][this.level],
      mobile ? 1.5 : 2,
      Math.sqrt(budget / (innerWidth * innerHeight)),
    );
    this.stage.resize(ratio);
    this.ratio = ratio;
    this.detail = this.stage.fallback ? 0.38 : [0.63, 0.83, 1][this.level];
    this.bursts.limit = [1100, 2400, 4400][this.level];
    this.dust.limit = [1600, 4200, 8400][this.level];
    this.stage.configure?.(this.level, this.prefs);
  }
  get density() {
    return this.detail * this.prefs.density * (this.prefs.reduced ? 0.7 : 1);
  }
  get unit() {
    return clamp((this.stage.width / this.stage.height) * 1.1, 0.49, 1);
  }
  launch(x, y, id = 0, charge = 0, opt = {}) {
    if (this.rockets.count >= this.rockets.limit || this.events.length > 190) return false;
    const { stage } = this,
      type = paputok[id];
    const show = opt.flight !== undefined;
    // Use the extra vertical space on portrait screens for the side shells.
    if (show && !opt.ambient && !opt.lead && stage.width < stage.height) {
      const portrait = 1 - stage.width / stage.height;
      y += Math.min(0.11, portrait * 0.19) * Math.min(1, Math.abs(x - 0.5) * 4);
      x = 0.5 + (x - 0.5) * (1 - 0.21 * portrait);
    }
    const z = opt.depth ?? rand(-15, 12);
    const from = opt.from ?? clamp(x + rand(-0.13, 0.13), 0.02, 0.98);
    const target = stage.project(clamp(x, 0.012, 0.988), clamp(y, 0.035, 0.835), z);
    const origin = stage.project(from, 0.876, opt.from == null ? z + rand(7, 19) : rand(11, 25));
    const duration =
      opt.flight ?? ((0.4 + (0.87 - y) * 0.58) * rand(0.91, 1.06)) / Math.sqrt(type.strength);
    const v = launchVelocity(origin, target, duration, 1.25, 26);
    const colors = opt.gold ? gold : opt.colors || type.colors;
    const power = (opt.power ?? type.strength) * (1 + charge * 0.62) * (opt.gold ? 1.25 : 1);
    const birth = this.now - (opt.age === undefined ? 0 : duration + opt.age);
    const sign = x < 0.5 ? 1 : -1;
    const curl = this.prefs.reduced ? 0 : sign * this.unit * ([1, 4, 7].includes(id) ? 1.68 : 0.28);
    const motion = [0, 0, 0, curl];
    this.rockets.add(origin, v, birth, duration, 12.5, '#fffbd8', colors[0], 1.25, 26, 0.59, 1, motion);
    // Shed independently falling embers at past positions on the flight path.
    const jets = Math.round((opt.lead ? 60 : 37) * this.density);
    for (let i = 0; i < jets; i++) {
      const t = (duration * (i + Math.random())) / jets;
      if (birth + t + 0.72 < this.now) continue;
      const at = displacement(this.offset, ...v, t, 1.25, 26, motion, 0, duration);
      at.x += origin.x;
      at.y += origin.y;
      at.z += origin.z;
      this.dust.add(
        at,
        [rand(-1.7, 1.7), rand(-2, 3), rand(-1.7, 1.7)],
        birth + t,
        rand(0.26, 0.72),
        rand(2.3, 5),
        '#ffde86',
        '#fe5c24',
        1.3,
        10,
        0,
        4,
      );
    }
    const spot = { x, y, from, z, preview: !!opt.ambient };
    this.events.push({
      at: birth + duration,
      p: target,
      id,
      power,
      colors,
      spot,
      sign,
      pattern: opt.pattern || type.pattern,
      main: true,
      ambient: !!opt.ambient,
      prefilled: opt.age !== undefined,
      show,
      write: id === NEW_YEAR && !opt.pattern,
      lead: opt.lead,
    });
    if (opt.age === undefined) this.onLaunch?.(id, duration, spot, power);
    return true;
  }

  // Create a delayed fork where a burning star will actually be, so there
  // is no jump between its hot head and the little fizzing shower behind it.
  split(p, v, at, drag, g, motion, color, size, rain) {
    const t = rain ? rand(0.68, 1.27) : rand(0.34, 0.88);
    const branch = displacement(this.offset, ...v, t, drag, g, motion);
    branch.x += p.x;
    branch.y += p.y;
    branch.z += p.z;
    const carry = Math.exp(-drag * t) * 0.61;
    const spread = rain ? 1.7 : 3.5;
    const fragments = rain ? 6 : 4;
    for (let j = 0; j < fragments; j++) {
      this.dust.add(
        branch,
        [
          v[0] * carry + rand(-spread, spread),
          v[1] * carry - g * t * 0.52 + rand(-spread, spread),
          v[2] * carry + rand(-spread, spread),
        ],
        at + t,
        rand(0.43, 1.28),
        rand(2.8, 5.7) * size,
        j % 3 ? color : '#fff0b4',
        rain ? '#ff772b' : '#ffa141',
        1.71,
        g * 0.84,
        0,
        4,
      );
    }
  }

  explode(event) {
    const { at, p, id, power, colors, pattern, main, ambient, sign, spot, lead } = event;
    const force = power * this.unit;
    const rain = pattern === 'goldenRain',
      ball = pattern === 'sphere';
    const g = rain ? 18 : ball ? rand(8, 11) : 4;
    const life = rain ? 3.1 : ball ? 2.17 : 2.06;
    const tint = pick(colors);
    const size = clamp(Math.sqrt(force), 0.8, 1.18);
    const spin = this.prefs.reduced ? null : rotation(pattern, sign);
    // Reserve capacity for the next principal shape during dense combinations.
    const supporting = event.show && !(lead && main);
    const density = supporting ? Math.min(this.density, [0.41, 0.83, 1.4][this.level]) : this.density;
    const ideal = (ball ? 172 : rain ? 96 : 166) * density * clamp(power, 0.54, 1.45);
    const n = Math.min(this.bursts.limit - this.bursts.count, Math.max(24, Math.round(ideal)));
    // Hot center and a second, dimmer envelope of smoke moving with the wind.
    if (main) {
      this.dust.add(p, [0, 0, 0], at, 0.41, 165 * size, '#ffebba', tint, 1, 0, 0, 3);
      this.stage.illuminate?.(p, tint, power, at);
    }
    for (let i = 0; i < (main ? 3 : 1) * (this.level + 1); i++) {
      this.dust.add(
        p,
        [rand(-8, 15), rand(-7, 13), rand(-5, 5)],
        at,
        rand(2, 3.24),
        rand(106, 209) * size,
        tint,
        '#7b829c',
        1.08,
        -1,
        0,
        2,
      );
    }
    for (let i = 0; i < n; i++) {
      const v = direction(pattern, i, n);
      const plume = ball && i % 9 === 0;
      const speed = force * (rain ? 42 : ball ? rand(34, 43) : 34) * rand(0.985, 1.015);
      for (let d = 0; d < 3; d++) v[d] *= speed;
      const color = rain ? pick(gold) : pattern === 'doubleRing' ? colors[i % 2 ? 0 : 2] : pick(colors);
      const fade = rain || plume ? '#ff8a28' : ball ? pick(colors) : colors[0];
      const trail = rain ? rand(0.86, 1.38) : ball ? rand(0.5, 1.14) : rand(0.08, 0.24);
      const duration = life * rand(0.76, 1.15);
      const drag = ball ? rand(1.23, 1.52) : rain ? 1.29 : 1.4;
      const gravity = ball ? g * rand(0.79, 1.28) : g;
      const tailSize = (plume ? rand(8, 10) : rand(4.6, 7.8)) * size;
      this.bursts.add(p, v, at, duration, tailSize, color, fade, drag, gravity, trail, 0, spin);
      if (ball || rain) {
        for (let j = 0; j < 2; j++) {
          const k = rand(0.42, 1.08);
          this.dust.add(
            p,
            v.map((co) => co * k + rand(-1.1, 1.1)),
            at,
            rand(0.53, 1.1) * duration,
            rand(2, 4.5) * size,
            color,
            fade,
            drag,
            gravity + rand(-1, 3),
            0,
          );
        }
      }
      if ((rain && i % 2 === 0) || (ball && i % 4 === 0) || (!ball && !rain && i % 8 === 0)) {
        this.split(p, v, at, drag, gravity, spin, color, size, rain);
      }
    }
    for (let i = 0; i < Math.round(47 * this.density); i++) {
      this.dust.add(
        p,
        [rand(-21, 21), rand(-17, 19), rand(-19, 19)],
        at,
        rand(0.24, 0.91),
        rand(3.4, 7.5),
        '#ffe9ba',
        tint,
        2.45,
        7,
        0,
      );
    }
    if (main) {
      if (event.write && !this.writing?.active && (!ambient || this.intro)) {
        this.writing ??= new Skywriting(this.stage);
        this.writing.start(event);
        this.onWriting?.(true);
      }
      if (!ambient || (this.intro && !event.prefilled)) this.onBlast?.(id, power, spot, lead);
      const opening = ambient && !event.show;
      const next = opening ? [[0.13, 'sphere', 0, 0, 0.41]] : stages[id];
      for (const [delay, shape, x, y, f] of next) {
        const r = force * 18;
        const child = { x: p.x + x * r, y: p.y + y * r, z: p.z + rand(-4, 4) };
        this.events.push({
          at: at + delay,
          p: child,
          id,
          power: power * f,
          sign: -sign,
          show: event.show,
          spot: {
            x: clamp(spot.x + (x * r) / ((100 * this.stage.width) / this.stage.height), 0, 1),
            z: child.z,
            preview: ambient,
          },
          colors: opening ? [colors[1], colors[2]] : colors,
          pattern: shape,
          main: false,
          ambient,
          prefilled: event.prefilled,
        });
      }
    } else if (!ambient || (!event.prefilled && this.intro)) this.onPop?.(id, spot, power);
  }
  // Fill the first frame while the first rockets are still rising.
  welcome() {
    this.opening = false;
    const phone = this.stage.width / this.stage.height < 0.93;
    const positions = phone
      ? [
          [0.15, 0.175, 0.92],
          [0.88, 0.2, 1.04],
          [0.07, 0.615, 0.8],
          [0.94, 0.58, 0.8],
          [0.7, 0.72, 0.56],
        ]
      : [
          [0.165, 0.305, 1.19],
          [0.838, 0.275, 1.08],
          [0.245, 0.6, 0.67],
          [0.79, 0.575, 0.78],
          [0.935, 0.55, 0.45],
        ];
    const ages = [0.82, 0.64, 0.57, 0.79, 0.41];
    for (let i = 0; i < positions.length; i++) {
      const [x, y, power] = positions[i];
      this.launch(x, y, 0, 0, {
        ambient: true,
        age: ages[i],
        colors: intro[i],
        pattern: 'sphere',
        power: power * rand(0.94, 1.04),
      });
    }
  }
  previewShot(cue) {
    // Alternate featured shells around the logo. Keep their original depth,
    // flight time and secondary bursts, with the smaller volleys down by the bay.
    const phone = this.stage.width / this.stage.height < 0.93;
    if (cue.id === NEW_YEAR || (cue.at > 3 && cue.at < 9)) {
      const y = phone && !cue.lead ? (cue.y < 0.4 ? 0.15 : 0.68) : cue.y;
      return this.launch(cue.x, y, cue.id, 0, {
        ...cue,
        ambient: true,
        power: cue.power * (phone ? 0.73 : 1),
      });
    }
    if (cue.lead) this.side *= -1;
    const side = cue.lead ? this.side : Math.sign(cue.x - 0.5);
    const distance = Math.abs(0.5 - cue.x);
    const inset = cue.lead
      ? phone
        ? 0.22
        : 0.16
      : phone
        ? 0.05 + distance * 0.15
        : 0.1 + distance * 0.29;
    const x = side < 0 ? inset : 1 - inset;
    const y = cue.lead ? (phone ? 0.18 : cue.y) : (phone ? 0.59 : 0.51) + (cue.y - 0.4) * 0.85;
    const from = 0.5 + side * (0.24 + Math.abs(cue.from - 0.5) * 0.5);
    this.launch(x, y, cue.id, 0, {
      ...cue,
      ambient: true,
      from,
      power: cue.power * (phone ? 0.7 : cue.lead ? 0.91 : 0.8),
    });
    if (cue.lead && !this.prefs.reduced) {
      this.launch(1 - x, y + 0.045, 0, 0, {
        ambient: true,
        from: 1 - from,
        colors: pick(intro),
        power: phone ? 0.69 : 0.91,
      });
    }
  }
  step(delta) {
    const dt = delta * (this.intro ? 1 : (this.stage.timescale ?? 1));
    this.now += dt;
    if (this.intro) {
      if (this.opening) this.welcome();
      this.preview.advance(dt, this.prefs.reduced);
    }
    for (let i = 0; i < this.events.length; ) {
      if (this.events[i].at > this.now) {
        i++;
        continue;
      }
      const event = this.events[i];
      this.events[i] = this.events[this.events.length - 1];
      this.events.pop();
      this.explode(event);
    }
    if (
      this.writing?.active &&
      !this.writing.update(this.now, this.intro, this.prefs.reduced, this.ratio, this.onSparkle)
    ) {
      this.endWriting();
    }
    const scale = clamp(this.stage.height / 850, 0.78, 1.42) * this.ratio;
    for (const pool of this.pools)
      pool.update(
        this.now,
        scale,
        this.level === 0 ? 0.65 : this.level === 1 ? 0.82 : 1,
        this.stage.height * this.ratio,
      );
    this.stage.draw(this.now, this.pools);
  }
  endWriting() {
    for (const event of this.events) event.write = false;
    if (!this.writing?.active) return;
    this.writing.stop();
    this.onWriting?.(false);
  }
  clear() {
    this.endWriting();
    this.events.length = 0;
    this.preview.reset();
    this.opening = true;
    this.side = 1;
    for (const pool of this.pools) pool.clear();
    this.stage.reset?.();
  }
  dispose() {
    this.clear();
    this.stage.dispose();
    if (this.stage.fallback)
      for (const pool of this.pools) {
        pool.geometry.dispose();
        pool.points.material.dispose();
      }
  }
}
