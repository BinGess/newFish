import test from 'node:test';
import assert from 'node:assert/strict';
import { gardenFraming, GARDEN_ARTWORK_ASPECT } from './garden-scenery.js';

test('photographic garden has equal horizontal and vertical pixel scale in every window', () => {
  for (const [w, h] of [
    [393, 852], [852, 393], [834, 1194], [1194, 834],
    [1366, 1024], [600, 1194], [375, 1194], [2048, 1024],
  ]) {
    const f = gardenFraming(w / h);
    const xScale = w / (2048 * f.width);
    const yScale = h / (1918 * f.height);
    assert.ok(Math.abs(xScale / yScale - 1) < 1e-12, `${w}x${h} stretched the scenery`);
    assert.ok(Math.abs(Math.max(f.width, f.height) - .96) < 1e-12);
    assert.ok(f.centerX - f.width / 2 >= .0199);
    assert.ok(f.centerX + f.width / 2 <= .9801);
    assert.ok(f.centerY - f.height / 2 >= .0199);
    assert.ok(f.centerY + f.height / 2 <= .9801);
  }
});

test('wide framing retains waterline and both main stone crowns without widening them', () => {
  for (const aspect of [4 / 3, 1194 / 834, 852 / 393, 2.4]) {
    const f = gardenFraming(aspect);
    const top = f.centerY + f.height / 2;
    const bottom = f.centerY - f.height / 2;
    assert.ok(top > .82, `waterline lost at ${aspect}`);
    assert.ok(bottom < .44, `rear sand path lost at ${aspect}`);
    for (const [x, y] of [[.245, .74], [.80, .61]]) {
      assert.ok(x > f.centerX - f.width / 2 && x < f.centerX + f.width / 2);
      assert.ok(y > bottom && y < top);
    }
  }
  // A different source shape follows the same cover rule.
  const f = gardenFraming(1.6, 1.8);
  assert.ok(Math.abs(f.width / f.height - 1.6 / 1.8) < 1e-12);
  assert.equal(gardenFraming(GARDEN_ARTWORK_ASPECT).centerY, .5);
});
