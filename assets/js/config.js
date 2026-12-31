import { paputok } from './data/paputok.js';
export const defaults = {
  master: 0.66,
  effects: 0.83,
  music: 0,
  muted: false,
  quality: 'auto',
  bloom: 0.57,
  density: 1,
  brightness: 0.91,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  shake: true,
  slow: true,
  voice: true,
};
export const fresh = () => ({
  total: 0,
  best: 0,
  counts: Array(paputok.length).fill(0),
  secret: false,
  crowned: false,
  shows: 0,
  selected: 0,
});
export const modes = {
  auto: [
    'Auto Show',
    'Watch all nine paputok on repeat, including the New Year skywriting.',
    'wand-magic-sparkles',
  ],
  party: ['Party Mode', 'An endless mix of random paputok.', 'music'],
  boss: ['Bossing Mode', 'Launch bigger, brighter golden bursts.', 'crown'],
  countdown: ['Countdown', 'Welcome the New Year at local midnight.', 'clock'],
};
