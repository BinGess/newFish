import test from 'node:test';
import assert from 'node:assert/strict';
import { SwimMotion } from './swim-motion.js';
import { TankPhysics, bodyLimits, fishContact } from './tank-physics.js';
import { AQUARIUM_PRESETS } from './species-fish.js';
import { chooseOpenWater, visualDistance } from './swim-space.js';

const random = seed => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
function swimmers(seed = 719, count = 3) {
  const presets = count === 3
    ? ['ryukin', 'angelfish', 'neon'].map(id => AQUARIUM_PRESETS.find(p => p.id === id))
    : AQUARIUM_PRESETS.slice(0, count);
  return presets.map((preset, i) => new SwimMotion(
    { x: [-1.4, 2.5, .5][i % 3], y: [.9, 1.35, .15][i % 3], z: [1.4, -.8, -.1][i % 3] },
    { ...preset, id: i + 1, phase: [2.6, .35, 3.25][i % 3], scale: preset.size * .82, random: random(seed + i * 137) },
  ));
}
const span = fish => Math.max(...fish.map(f => f.position.x)) - Math.min(...fish.map(f => f.position.x));

test('three fish use both sides of tablet and wide tanks over multiple random runs', t => {
  for (const x of [3.3, 5.3, 7]) {
    let average = 0, compact = 0, samples = 0;
    for (const seed of [17, 719, 4301]) {
      const fish = swimmers(seed), physics = new TankPhysics(), bounds = { x };
      physics.reconcile(bounds, fish);
      for (let i = 0; i < 120 * 120; i++) {
        physics.update(1 / 120, bounds, fish);
        if (i >= 120 * 20 && i % 120 === 0) {
          average += span(fish) / (2 * x);
          compact += +(span(fish) < x * .55);
          samples++;
        }
      }
    }
    assert.ok(average / samples > .57, `width ${x}: ${average / samples}`);
    assert.ok(compact / samples < .08, `clustered ${compact / samples}`);
    t.diagnostic(JSON.stringify({ halfWidth: x, meanSpan: average / samples, compactFraction: compact / samples }));
  }
});

test('new fish use visually empty water even when occupied fish differ in depth', () => {
  const fish = swimmers(), bounds = { x: 6 };
  Object.assign(fish[0].position, { x: -4, y: 1, z: -1 });
  Object.assign(fish[1].position, { x: -3.5, y: 1, z: 1.4 });
  const newcomer = fish[2], before = fish.slice(0, 2).map(f => ({ ...f.position }));
  const p = chooseOpenWater(newcomer, bodyLimits(newcomer, bounds), fish.slice(0, 2), true);
  assert.ok(p.x > 1.5);
  assert.ok(Math.min(...fish.slice(0, 2).map(f => visualDistance(p, f.position))) > 4);
  assert.deepEqual(fish.slice(0, 2).map(f => f.position), before);
});

test('expanding a narrow tank spreads fish through swimming at bounded speed', () => {
  const fish = swimmers(), physics = new TankPhysics(), bounds = { x: 1.8 };
  physics.reconcile(bounds, fish);
  for (let i = 0; i < 120 * 12; i++) physics.update(1 / 120, bounds, fish);
  bounds.x = 7;
  for (const f of fish) { f.cruiseGoal = null; f.nextWander = 0; }
  let maxStep = 0;
  for (let i = 0; i < 120 * 60; i++) {
    const before = fish.map(f => ({ ...f.position }));
    physics.update(1 / 120, bounds, fish);
    fish.forEach((f, j) => {
      maxStep = Math.max(maxStep, Math.hypot(f.position.x - before[j].x, f.position.y - before[j].y, f.position.z - before[j].z));
      assert.ok(Math.abs(f.position.x) <= bodyLimits(f, bounds).x + 1e-5);
    });
  }
  assert.ok(maxStep < .02, `position step ${maxStep}`);
  assert.ok(span(fish) > 7, `expanded span ${span(fish)}`);
});

test('feeding takes priority over open-water goals and fish disperse after it', t => {
  const fish = swimmers(), physics = new TankPhysics(), bounds = { x: 5.3 };
  physics.reconcile(bounds, fish);
  for (let i = 0; i < 120 * 35; i++) physics.update(1 / 120, bounds, fish);
  const food = Array.from({ length: 12 }, (_, i) => ({
    mesh: { position: { x: (i % 4 - 1.5) * .28, y: 1.1 + (i % 3) * .1, z: (Math.floor(i / 4) - 1) * .25 } },
    eaten: false,
  }));
  let closest = Infinity;
  for (let i = 0; i < 120 * 40; i++) {
    physics.update(1 / 120, bounds, fish, food);
    closest = Math.min(closest, fish.reduce((n, f) => n + Math.abs(f.position.x), 0) / fish.length);
    for (const f of fish) if (f.dinner) assert.equal(f.cruiseGoal, null);
  }
  assert.ok(closest < 1.6, `feeding mean distance ${closest}`);
  assert.ok(fish.reduce((n, f) => n + f.meals, 0) >= 4);
  for (let i = 0; i < 120 * 65; i++) physics.update(1 / 120, bounds, fish);
  assert.ok(span(fish) > bounds.x, `post-feeding span ${span(fish)}`);
  assert.ok(fish.every(f => !f.dinner && f.cruiseGoal));
  t.diagnostic(JSON.stringify({ closest, meals: fish.map(f => f.meals), dispersedSpan: span(fish) }));
});

test('six distributed fish remain separated in narrow and wide tanks', () => {
  const fish = swimmers(37, 6), physics = new TankPhysics(), bounds = { x: 7 };
  physics.reconcile(bounds, fish);
  for (let i = 0; i < 120 * 60; i++) {
    if (i === 120 * 30) {
      bounds.x = 1.6;
      fish.forEach(f => { f.cruiseGoal = null; f.nextWander = 0; });
      physics.reconcile(bounds, fish);
    }
    physics.update(1 / 120, bounds, fish);
    for (let j = 0; j < fish.length; j++) {
      const f = fish[j], limits = bodyLimits(f, bounds);
      assert.ok(Math.abs(f.position.x) <= limits.x + 1e-5);
      assert.ok(f.position.y >= limits.bottom - 1e-5 && f.position.y <= limits.top + 1e-5);
      for (let k = j + 1; k < fish.length; k++) assert.ok(fishContact(f, fish[k]).gap > -.0015);
    }
  }
});

test('open-water reservations and swimming agree at 30, 60 and 144 FPS', () => {
  const run = fps => {
    const fish = swimmers(), physics = new TankPhysics(), bounds = { x: 5.3 };
    physics.reconcile(bounds, fish);
    for (let i = 0; i < fps * 24; i++) physics.update(1 / fps, bounds, fish);
    return fish.map(f => [f.position, f.target, f.cruiseGoal, f.phase]);
  };
  const reference = run(120);
  for (const fps of [30, 60, 144]) assert.deepEqual(run(fps), reference);
});
