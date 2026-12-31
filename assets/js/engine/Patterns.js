import { sphere } from './Physics.js';

const tau = Math.PI * 2;
const crown = [
  [-0.85, -0.46],
  [-1, 0.58],
  [-0.47, 0.1],
  [0, 0.94],
  [0.47, 0.1],
  [1, 0.58],
  [0.85, -0.46],
  [-0.85, -0.46],
  [-0.82, -0.66],
  [0.82, -0.66],
  [0.85, -0.46],
];
const star = Array.from({ length: 11 }, (_, i) => {
  const r = i % 2 ? 0.45 : 1,
    a = (i * Math.PI) / 5;
  return [Math.sin(a) * r, Math.cos(a) * r];
});

function outline(path, t) {
  const index = t * (path.length - 1),
    i = Math.floor(index),
    f = index - i;
  return [
    path[i][0] * (1 - f) + path[i + 1][0] * f,
    path[i][1] * (1 - f) + path[i + 1][1] * f,
    0.055 * Math.cos(t * tau * 4),
  ];
}

export function direction(pattern, i, n) {
  const t = i / n,
    a = t * tau,
    s = Math.sin(a),
    c = Math.cos(a);
  switch (pattern) {
    case 'sphere':
      return sphere(i, n);
    case 'heart':
    case 'brokenHeart': {
      const x = s ** 3,
        y = (13 * c - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2) / 16;
      const split = pattern === 'brokenHeart' ? (i < n / 2 ? 1 : -1) * (0.25 + 0.09 * y) : 0;
      return [x + split, y, 0.08 * Math.cos(a * 3)];
    }
    case 'crown':
      return outline(crown, t);
    case 'star':
    case 'multiStage':
      return outline(star, t);
    case 'spiral': {
      const angle = a * 2.3 + (i % 2) * Math.PI,
        radius = 0.17 + 0.87 * t;
      return [Math.cos(angle) * radius, Math.sin(angle) * radius, t - 0.5];
    }
    case 'doubleRing': {
      const q = i % 2 ? 1 : -1;
      return [0.86 * c - 0.24 * s * q, 0.43 * c * q + 0.5 * s, 0.77 * s * q];
    }
    case 'goldenRain': {
      const spread = 0.45 + 0.59 * Math.random();
      return [
        c * spread,
        0.17 + Math.sqrt(1 - spread * 0.83) * 0.62 + 0.16 * Math.random(),
        s * spread,
      ];
    }
    case 'helix':
      return [
        Math.cos(a * 2.1) * (i % 2 ? -0.71 : 0.71),
        t * 2 - 1,
        Math.sin(a * 2.1) * (i % 2 ? -0.65 : 0.65),
      ];
    default:
      throw new Error('Unknown pattern ' + pattern);
  }
}

// Yaw, pitch and roll around a shell's own center, plus rocket corkscrew radius.
export function rotation(pattern, sign) {
  switch (pattern) {
    case 'helix':
      return [sign * 5.2, 0.43, 0.17 * sign, 0];
    case 'spiral':
      return [0.65 * sign, 0.32, sign * 2.85, 0];
    case 'doubleRing':
      return [sign * 1.28, 0.92, sign * 0.64, 0];
    case 'multiStage':
    case 'star':
      return [0.44 * sign, -0.35, sign * 1.46, 0];
    case 'brokenHeart':
      return [0.51 * sign, 0.24, 0.08 * sign, 0];
    case 'heart':
    case 'crown':
      return [0.38 * sign, -0.16, 0.04 * sign, 0];
    default:
      return null;
  }
}

// Each row specifies time, pattern, offset in burst radii and relative force.
export const stages = [
  [[0.19, 'sphere', 0, 0, 0.45]],
  [
    [0.16, 'sphere', -0.84, 0.45, 0.69],
    [0.34, 'spiral', 0.85, 0.06, 0.82],
  ],
  [[0.18, 'heart', 0, 0, 0.61]],
  [
    [0.16, 'goldenRain', 0, 0.02, 0.95],
    [0.34, 'sphere', 0, 0.97, 0.22],
  ],
  [[0.17, 'goldenRain', 0, 0.3, 0.76]],
  [
    [0.38, 'sphere', -0.82, 0.38, 0.27],
    [0.4, 'sphere', 0.82, 0.38, 0.27],
  ],
  [
    [0.19, 'sphere', -0.96, 0.16, 0.65],
    [0.33, 'sphere', 0.96, 0.16, 0.65],
    [0.56, 'star', 0, 0.34, 0.92],
    [0.77, 'goldenRain', 0, 0, 1.5],
  ],
  [
    [0.22, 'doubleRing', 0, 0, 1.1],
    [0.44, 'star', -0.82, 0.36, 0.58],
    [0.56, 'star', 0.82, 0.36, 0.58],
    [0.72, 'sphere', 0, 0.1, 1.5],
  ],
  [
    [0.15, 'doubleRing', 0, 0, 1.26],
    [0.29, 'goldenRain', 0, 0, 1.04],
  ],
];
