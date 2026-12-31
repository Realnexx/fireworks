import { gsap } from 'gsap';
import { awards, paputok, NEW_YEAR } from '../data/paputok.js';
import { direction } from '../engine/Patterns.js';
import { modes } from '../config.js';
import { mediaURL } from '../media.js';

const byId = (id) => document.getElementById(id);
const icon = (name) => '<i aria-hidden="true" data-icon="' + name + '"></i>';
const icons = [
  'rocket',
  'wand-magic-sparkles',
  'heart',
  'crown',
  'star',
  'heart-crack',
  'fire',
  'bolt',
  'star',
];
const labels = {
  awards: 'Achievements',
  settings: 'Settings',
  choose: 'Choose a paputok',
  modes: 'Game modes',
  help: 'How to Play',
  reset: 'Reset progress?',
};
const disc = (name, tint = '#ffcf43') =>
  '<span class="disc" style="--tint:' + tint + '">' + icon(name) + '</span>';
const row = (image, title, detail, action = '', extra = '') => {
  const el = action ? 'button' : 'div';
  return (
    '<' +
    el +
    ' class="row" ' +
    action +
    '>' +
    image +
    '<span><b>' +
    title +
    '</b><p>' +
    detail +
    '</p></span>' +
    extra +
    '</' +
    el +
    '>'
  );
};
const previews = paputok.map(({ pattern, colors }, id) => {
  if (id === NEW_YEAR)
    return `<svg aria-hidden="true" viewBox="0 0 100 74" class="wish-preview">
    <path stroke="#ffd132" stroke-linecap="round" stroke-width="2"
      d="M50 4v9m-9-6 4 7m14-7-4 7m-22 0 7 3m27-3-7 3M16 30l-7-3m7 7H6m78-4 7-3m-7 7h10"/>
    <g text-anchor="middle" font-family="Inter, sans-serif" font-weight="800">
      <text x="50" y="36" font-size="16" fill="#ffeb96">HAPPY</text>
      <text x="50" y="55" font-size="17" fill="#ffd33c">NEW YEAR!</text>
    </g>
    <path stroke="#fff5bb" stroke-dasharray="2 3" d="M20 64h60"/>
  </svg>`;
  let svg = '<svg aria-hidden="true" viewBox="-29 -25 58 50">';
  for (let i = 0; i < 108; i++) {
    const [x, y] = direction(pattern, i, 108);
    const c = colors[i % colors.length],
      dx = x * 20,
      dy = -y * 20;
    if (pattern === 'sphere' || pattern === 'spiral' || i % 4 === 0)
      svg +=
        '<path d="M' +
        dx * 0.3 +
        ' ' +
        dy * 0.3 +
        'L' +
        dx +
        ' ' +
        dy +
        '" stroke="' +
        c +
        '" stroke-width=".24" opacity=".64"/>';
    svg +=
      '<circle cx="' + dx + '" cy="' + dy + '" r="' + (i % 4 ? 0.51 : 0.83) + '" fill="' + c + '"/>';
  }
  return svg + '</svg>';
});

function setIcon(node, name) {
  node.dataset.icon = name;
  node.setAttribute('aria-hidden', 'true');
  const path = mediaURL('vendor/fontawesome/' + name + '.svg');
  node.style.setProperty('--icon', 'url("' + path + '")');
}
function paintIcons(parent) {
  for (const node of parent.querySelectorAll('i[data-icon]')) setIcon(node, node.dataset.icon);
}

export class UIManager {
  constructor(store) {
    this.store = store;
    this.prefs = store.prefs;
    this.panel = byId('panel');
    this.content = byId('content');
    this.bar = document.querySelector('.meter div');
    this.panel.addEventListener('click', (e) => {
      if (e.target === this.panel) {
        const r = this.panel.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
          this.close();
      }
    });
    paintIcons(document);
    this.apply();
  }
  welcome() {
    if (!this.prefs.reduced) {
      gsap.from('#logo', {
        duration: 0.68,
        scale: 0.75,
        opacity: 0.15,
        ease: 'back.out(1.8)',
        clearProps: 'all',
      });
      gsap.from('#welcome h2,.tag,#actions', {
        duration: 0.46,
        opacity: 0,
        y: 12,
        stagger: 0.075,
        clearProps: 'all',
      });
    }
  }
  apply() {
    const p = this.prefs;
    document.body.classList.toggle('reduced', p.reduced);
    setIcon(byId('mute').firstElementChild, p.muted ? 'volume-xmark' : 'volume-high');
    const label = p.muted ? 'Unmute sound' : 'Mute sound';
    byId('mute').title = label + ' (M)';
    byId('mute').setAttribute('aria-label', label);
  }
  screen(on) {
    for (const id of ['home', 'capture', 'game']) byId(id).hidden = !on;
    byId('welcome').hidden = on;
    byId('awards').querySelector('span').hidden = on;
    byId('awards').classList.toggle('playing', on);
    byId('toast').hidden = true;
    byId('banner').hidden = true;
    const target = on ? '#dock' : '#actions';
    if (!this.prefs.reduced)
      gsap.fromTo(
        target,
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0, duration: 0.4, overwrite: true, clearProps: 'all' },
      );
  }
  selected(id) {
    const span = byId('selectedIcon');
    span.style.setProperty('--tint', paputok[id].colors[1]);
    span.innerHTML = icon(icons[id]);
    paintIcons(span);
    byId('selected').textContent = paputok[id].name;
  }
  score(value) {
    byId('combo').textContent = value + '×';
    if (value && !this.prefs.reduced)
      gsap.fromTo('#combo', { scale: 1.3 }, { scale: 1, duration: 0.24, overwrite: true });
  }
  meter(left) {
    this.bar.style.transform = 'scaleX(' + left + ')';
  }
  guide(active) {
    byId('guide').hidden = !active;
  }
  writing(active, message) {
    byId('welcome').classList.toggle('writing', active);
    byId('logo').inert = active;
    byId('skyMessage').textContent = active ? message : '';
  }
  mode(key, act) {
    byId('modeStatus').hidden = !key;
    if (key)
      byId('modeStatus').firstElementChild.textContent = modes[key][0] + (act ? ' · ' + act : '');
    byId('auto').lastElementChild.textContent = key === 'auto' ? 'Stop Show' : 'Auto Show';
    setIcon(byId('auto').firstElementChild, key === 'auto' ? 'stop' : 'play');
  }
  counter(value, midnight) {
    const node = byId('counter');
    node.hidden = !value;
    if (value) {
      const year = new Date(midnight).getFullYear();
      node.innerHTML = value + '<small>Until ' + year + ' · Local time</small>';
    }
  }
  toast(text, duration = 2050) {
    const el = byId('toast');
    if (this.toastingAward && !text.startsWith('Achievement')) return;
    this.toastingAward = text.startsWith('Achievement');
    el.hidden = false;
    el.textContent = text;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      el.hidden = true;
      this.toastingAward = false;
    }, duration);
  }
  banner(text, duration = 2300) {
    const node = byId('banner');
    node.textContent = text;
    node.hidden = false;
    if (!this.prefs.reduced)
      gsap.fromTo(
        node,
        { scale: 0.65, opacity: 0.35 },
        { scale: 1, opacity: 1, duration: 0.38, overwrite: true, ease: 'back.out(1.6)' },
      );
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => (node.hidden = true), duration);
  }
  open(page) {
    this.panel.dataset.page = page;
    byId('panelTitle').textContent = labels[page];
    this.content.innerHTML = this[page]();
    paintIcons(this.content);
    if (!this.panel.open) this.panel.showModal();
    this.panel.scrollTop = 0;
    byId('close').focus({ preventScroll: true });
  }
  close() {
    this.panel.close();
  }
  help() {
    return (
      row(
        disc('hand-pointer'),
        'Aim and launch',
        'Click or tap the sky. Hold for a second to charge a bigger burst.',
      ) +
      row(
        disc('fire', '#ff8663'),
        'Light up the sky',
        'Drag for a trail, double-tap for bonus stars or use several fingers at once.',
      ) +
      row(
        disc('bolt'),
        'Chain your launches',
        'Keep launches under 1.8 seconds apart. Reach a 10× combo to unlock the secret paputok.',
      ) +
      row(
        disc('keyboard', '#80beff'),
        'Keyboard shortcuts',
        'Space launches. R fires a random paputok. Use 1–9 to select, P for the collection, A for Auto Show, C for a screenshot, M to mute and H for help. Esc stops a mode or returns home.',
      ) +
      '<button class="primary wide" data-action="play">Let’s play!</button>'
    );
  }
  awards() {
    const p = this.store.progress;
    const got = awards.filter((a) => a[2](p)).length;
    return (
      '<div class="stats">' +
      [
        [p.total, 'Launched'],
        [p.best + '×', 'Best combo'],
        [got + '/' + awards.length, 'Awards'],
      ]
        .map(([v, t]) => '<div><b>' + v + '</b><small>' + t + '</small></div>')
        .join('') +
      '</div>' +
      awards
        .map(([title, info, test]) =>
          row(
            test(p) ? disc('trophy') : disc('lock', '#8d9dc7'),
            title,
            info,
            '',
            test(p) ? icon('circle-check') : '',
          ),
        )
        .join('') +
      (!this.store.available
        ? '<p>Browser storage is unavailable. Progress lasts for this session.</p>'
        : '')
    );
  }
  choose() {
    const p = this.store.progress;
    return (
      '<div class="collection">' +
      paputok
        .map((type, id) => {
          const locked = id === 7 && !p.secret;
          return (
            '<button class="card" style="--tint:' +
            type.colors[1] +
            '" data-id="' +
            id +
            '" aria-pressed="' +
            (p.selected === id) +
            '" ' +
            (locked ? 'disabled' : '') +
            '><span class="key">' +
            (id + 1) +
            '</span>' +
            (locked ? disc('lock', '#99addc') : previews[id]) +
            '<small>' +
            type.rarity +
            '</small><b>' +
            (locked ? '???' : type.name) +
            '</b><p>' +
            (locked ? 'Reach a 10× combo to unlock.' : type.description) +
            '</p></button>'
          );
        })
        .join('') +
      '</div><button class="glass wide" data-action="random">' +
      icon('shuffle') +
      ' Mystery paputok</button>'
    );
  }
  modes() {
    return Object.entries(modes)
      .map(([key, [title, text, name]]) =>
        row(disc(name), title, text, 'data-mode="' + key + '"', icon('play')),
      )
      .join('');
  }
  settings() {
    const p = this.prefs;
    const slider = (key, title, min = 0, max = 1) =>
      '<label>' +
      title +
      '<input type="range" aria-label="' +
      title +
      '" min="' +
      min +
      '" max="' +
      max +
      '" step=".05" data-pref="' +
      key +
      '" value="' +
      p[key] +
      '"><output>' +
      Math.round(p[key] * 100) +
      '%</output></label>';
    const toggle = (key, title) =>
      '<label>' +
      title +
      '<input type="checkbox" data-pref="' +
      key +
      '" ' +
      (p[key] ? 'checked' : '') +
      '></label>';
    return (
      '<h3>Sound</h3>' +
      slider('master', 'Master volume') +
      slider('effects', 'Sound effects') +
      slider('music', 'Background music') +
      toggle('voice', 'Voice announcements') +
      '<h3>Display</h3><label>Fireworks quality<select data-pref="quality">' +
      ['auto', 'high', 'medium', 'low']
        .map(
          (k) =>
            '<option value="' +
            k +
            '" ' +
            (p.quality === k ? 'selected' : '') +
            '>' +
            k[0].toUpperCase() +
            k.slice(1) +
            '</option>',
        )
        .join('') +
      '</select></label>' +
      slider('density', 'Particle density', 0.35, 1.4) +
      slider('bloom', 'Bloom', 0, 1.2) +
      slider('brightness', 'Sky brightness', 0.35, 1.35) +
      '<p id="qualityInfo"></p><h3>Motion</h3>' +
      toggle('reduced', 'Reduced motion') +
      toggle('shake', 'Screen shake') +
      toggle('slow', 'Slow-motion finale') +
      '<button class="danger wide" data-action="reset">' +
      icon('rotate-left') +
      ' Reset progress</button>'
    );
  }
  qualityInfo(engine) {
    if (!byId('qualityInfo')) return;
    byId('qualityInfo').textContent = engine.stage.fallback
      ? 'Lite mode is active because WebGL 2 is unavailable.'
      : 'Current quality · ' +
        ['Low', 'Medium', 'High'][engine.level] +
        (engine.stage.composer ? ' · Bloom on' : ' · Bloom off');
    for (const key of ['shake', 'slow'])
      document.querySelector('[data-pref="' + key + '"]').disabled = this.prefs.reduced;
    document.querySelector('[data-pref=bloom]').disabled = engine.stage.fallback || engine.level === 0;
  }
  reset() {
    return (
      '<p>Clear your launches, achievements, best combo and unlocked paputok on this device? Your settings will stay the same.</p>' +
      '<button class="danger wide" data-action="confirm">Clear progress</button><button class="glass wide" data-action="cancel">Cancel</button>'
    );
  }
}
