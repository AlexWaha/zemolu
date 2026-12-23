// node tests/lens.ts - the sideways shift of a ray through the rim of a Glass lens
import assert from 'node:assert/strict';
import { reach, refraction } from '../src/views/lens.ts';

assert.equal(refraction(1, 20, 26), 0, 'the flat middle does not bend');
assert.ok(Number.isFinite(refraction(0, 20, 26)), 'finite at the very edge');

let last = refraction(0.05, 20, 26);
assert.ok(last > 10, 'the rim bends strongly');
for (let t = 0.1; t <= 1.0001; t += 0.05) {
  const shift = refraction(Math.min(t, 1), 20, 26);
  assert.ok(shift < last, `falls toward the middle, t = ${t.toFixed(2)}`);
  last = shift;
}

// the shift of a pixel `d` inside the rim never goes past the far side of the pane: nothing to sample there, and red,
// which bends furthest, would drop out first
for (const [bezel, depth, across] of [[24, 46, 46], [24, 40, 46], [18, 30, 40], [12, 30, 24]]) {
  for (let d = 0; d < bezel; d += 0.5) {
    const shift = reach(d, bezel, depth, across);
    assert.ok(shift >= 0 && d + shift <= across - 3, `stays inside: bezel ${bezel}, pane ${across}, d = ${d}`);
  }
}
assert.equal(reach(4, 18, 30, 200), refraction(4 / 18, 18, 30), 'a pane with room bends as before');
assert.equal(reach(-0.5, 18, 30, 200), refraction(0, 18, 30), 'outside the edge as on it');
assert.equal(reach(18, 18, 30, 200), 0, 'the flat middle does not bend');

console.log('lens tests passed');
