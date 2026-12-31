import assert from 'node:assert/strict';
import { direction, stages } from '../assets/js/engine/Patterns.js';
import { paputok } from '../assets/js/data/paputok.js';
const all = new Set([...paputok.map((p) => p.pattern), ...stages.flat().map((row) => row[1])]);
assert.equal(all.size, 10);
for (const name of all) {
  for (let i = 0; i < 181; i++) {
    const v = direction(name, i, 181);
    assert.ok(v.every(Number.isFinite) && Math.hypot(...v) < 2, name);
  }
}
console.log('All ten patterns passed');
