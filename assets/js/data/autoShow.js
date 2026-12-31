// Launches use seconds on the show clock. Positive depth is closer to the audience.
// A lead is always played, even in reduced motion. The rest are accompanying shells.
import { NEW_YEAR } from './paputok.js';
export const showDuration = 32;
export const cues = [];

function shot(at, id, x, y, depth, from, power, flight, lead = false) {
  cues.push({ at, id, x, y, depth, from, power, flight, lead });
}

function pair(at, id, x, y, depth, from, power, flight, stagger = 0) {
  shot(at, id, x, y, depth, from, power, flight);
  shot(at + stagger, id, 1 - x, y, depth, 1 - from, power, flight);
}

// An opening chrysanthemum and a pair of crossed comets.
shot(0, 0, 0.5, 0.32, 8, 0.43, 1.03, 0.84, true);
pair(0.57, 0, 0.19, 0.43, -21, 0.53, 0.94, 0.83, 0.13);

// Leave the center of the sky clear while the message forms.
shot(1.94, NEW_YEAR, 0.5, 0.36, 6, 0.5, 0.84, 0.92, true);
pair(3.31, 0, 0.106, 0.34, -22, 0.23, 0.8, 0.84, 0.17);
pair(4.76, 3, 0.157, 0.62, -12, 0.08, 0.63, 0.68, 0.12);
pair(6.12, 1, 0.105, 0.26, -18, 0.18, 0.68, 0.85, 0.14);
pair(7.61, 0, 0.18, 0.5, 2, 0.1, 0.84, 0.71, 0.11);

// A chase across the bay.
for (let i = 0; i < 5; i++) {
  shot(
    9.04 + i * 0.31,
    1,
    0.14 + i * 0.18,
    0.5 - 0.26 * Math.sin((i * Math.PI) / 4),
    -22 + i * 9,
    0.13 + i * 0.17,
    i === 2 ? 0.92 : 0.59,
    0.66,
    i === 2,
  );
}
// A pair of pink hearts frame a nearer double heart which breaks apart on the next beat.
pair(11.23, 2, 0.21, 0.37, -24, 0.35, 0.83, 0.84);
shot(11.57, 2, 0.5, 0.34, 16, 0.5, 1.06, 0.86, true);
shot(13.45, 5, 0.5, 0.32, 10, 0.61, 1.12, 0.8, true);
pair(13.91, 5, 0.21, 0.43, -17, 0.45, 0.68, 0.79, 0.18);
// A crown above a low fan of gold, then interlaced green and gold rings.
shot(15.64, 3, 0.5, 0.27, -8, 0.5, 1.19, 1.02, true);
pair(16.3, 3, 0.19, 0.5, 10, 0.3, 0.7, 0.66, 0.14);
pair(17.82, 4, 0.24, 0.37, -18, 0.7, 0.93, 1.05);
shot(18.48, 4, 0.5, 0.29, 18, 0.45, 0.98, 0.91, true);
pair(19.38, 1, 0.17, 0.48, 6, 0.34, 0.56, 0.62, 0.25);
// Receding spheres lead into two waves of stars.
pair(20.58, 0, 0.31, 0.32, -32, 0.13, 1.04, 0.78, 0.19);
shot(21.54, 6, 0.5, 0.32, 1, 0.5, 1.04, 0.95, true);
pair(22.29, 6, 0.18, 0.43, -19, 0.41, 0.6, 0.86, 0.2);
// The secret helix plays in the show without changing the player's unlocks.
shot(24.06, 7, 0.5, 0.33, 9, 0.5, 1.05, 1.09, true);
pair(24.94, 7, 0.2, 0.38, -25, 0.34, 0.67, 0.84, 0.25);
// Send a rising wave from the far shore toward the viewer.
for (let i = 0; i < 7; i++) {
  shot(
    26.53 + i * 0.22,
    [0, 1, 2, 3, 2, 1, 0][i],
    0.11 + i * 0.13,
    0.47 - 0.23 * Math.sin((i * Math.PI) / 6),
    -32 + i * 6,
    0.14 + i * 0.12,
    0.69,
    0.7,
    i === 3,
  );
}
pair(28.5, 4, 0.24, 0.38, -3, 0.73, 0.84, 0.92);
shot(28.94, 6, 0.5, 0.27, -17, 0.5, 1.13, 1.02, true);
pair(29.49, 0, 0.15, 0.44, 5, 0.31, 0.87, 0.79);
shot(29.92, 7, 0.5, 0.36, 13, 0.5, 1.04, 0.92, true);

cues.sort((a, b) => a.at - b.at);

// Keep the fraction of a frame left at the end of each pass so the launch
// times stay in sync with the camera, even at low frame rates.
export class ShowLoop {
  constructor(launch, onComplete) {
    this.launch = launch;
    this.onComplete = onComplete;
    this.reset();
  }
  reset() {
    this.elapsed = 0;
    this.next = 0;
  }
  advance(dt, reduced) {
    this.elapsed += dt;
    for (;;) {
      while (this.next < cues.length && cues[this.next].at <= this.elapsed) {
        const cue = cues[this.next++];
        if (!reduced || cue.lead) this.launch(cue);
      }
      if (this.elapsed < showDuration) break;
      this.elapsed -= showDuration;
      this.next = 0;
      this.onComplete?.();
    }
  }
}
