import assert from 'node:assert/strict';
import { displacement, launchVelocity, positionAt, sphere } from '../assets/js/engine/Physics.js';
const start = { x: -38, y: -37, z: 14 },
  end = { x: 30, y: 29, z: -15 },
  duration = 0.91;
const v = launchVelocity(start, end, duration, 0.95, 31);
for (const fps of [24, 30, 60, 90, 144]) {
  let t = 0;
  while (t < duration) t = Math.min(duration, t + 1 / fps);
  for (const [i, k] of ['x', 'y', 'z'].entries())
    assert.ok(Math.abs(positionAt(start[k], v[i], i === 1 ? -31 : 0, 0.95, t) - end[k]) < 1e-8);
}
for (let i = 0; i < 200; i++) assert.ok(Math.abs(Math.hypot(...sphere(i, 200)) - 1) < 1e-6);
const destination = displacement({}, ...v, duration, 0.95, 31, [0, 0, 0, 1.68], 0, duration);
for (const key of ['x', 'y', 'z']) assert.ok(Math.abs(start[key] + destination[key] - end[key]) < 1e-7);
const yaw = displacement({}, 24, 0, 0, 0.7, 1.4, 0, [1.1, 0, 0, 0]);
assert.ok(yaw.z > 1 && Number.isFinite(yaw.x));
console.log('Launch and sphere checks passed');
