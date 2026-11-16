import test from 'node:test';
import assert from 'node:assert/strict';
import { aquariumViewport } from './adaptive-viewport.js';

test('phone landscape and narrow tablet windows keep the phone camera policy', () => {
  assert.equal(aquariumViewport(852, 393, 3).tablet, false);
  assert.equal(aquariumViewport(393, 852, 3).distance, 14.8);
  assert.equal(aquariumViewport(375, 1194, 2).tablet, false);
});

test('tablet portrait gives fish a closer frame, landscape opens the tank', () => {
  const portrait = aquariumViewport(834, 1194, 2);
  const landscape = aquariumViewport(1194, 834, 2);
  assert.equal(portrait.tablet, true);
  assert.ok(portrait.distance < 14.8);
  assert.equal(landscape.distance, 12.5);
  assert.ok(landscape.aspect * landscape.distance > portrait.aspect * portrait.distance);
});

test('only landscape windows increase roaming activity, including tablet split windows', () => {
  for (const [w, h] of [[393, 852], [834, 1194], [600, 1194], [1000, 1000]]) {
    assert.equal(aquariumViewport(w, h, 2).activity, 0);
  }
  assert.equal(aquariumViewport(852, 393, 2).activity, 1);
  assert.ok(aquariumViewport(1194, 834, 2).activity > .9);
  assert.ok(aquariumViewport(1001, 1000, 2).activity < .01);
});

test('large tablet rendering stays within the selected pixel budget after resize', () => {
  for (const [quality, budget] of [['smooth', 1_800_000], ['balanced', 3_000_000], ['detailed', 4_500_000]]) {
    for (const [width, height] of [[1032, 1376], [1376, 1032], [2048, 1536]]) {
      const viewport = aquariumViewport(width, height, 2, quality);
      assert.ok(width * height * viewport.pixelRatio ** 2 <= budget + .01);
    }
  }
  assert.equal(aquariumViewport(393, 852, 3).pixelRatio, 1.5);
});
