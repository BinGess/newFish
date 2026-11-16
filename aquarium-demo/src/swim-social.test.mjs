import test from 'node:test';
import assert from 'node:assert/strict';
import { SwimMotion } from './swim-motion.js';
import { TankPhysics, fishContact, bodyLimits } from './tank-physics.js';
import { AQUARIUM_PRESETS } from './species-fish.js';
import { SwimSocial } from './swim-social.js';
import { landscapeActivity } from './swim-space.js';

const random = seed => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
function swimmers(seed, count = 3) {
  const presets = count === 3 ? ['ryukin', 'angelfish', 'neon'].map(id => AQUARIUM_PRESETS.find(p => p.id === id)) : AQUARIUM_PRESETS.slice(0, count);
  return presets.map((p, i) => new SwimMotion(
    { x: [-4.2, 4.06, .28][i % 3], y: [.65, 1.4, .15][i % 3], z: [.8, -.5, .2][i % 3] },
    { ...p, id: i + 1, scale: p.size * .82, phase: [.15, 3, 3.25][i % 3], random: random(seed + i * 137) }));
}

test('landscape activity follows explicit viewport state rather than world width', () => {
  assert.equal(landscapeActivity({ x: 7, activity: 0 }), 0);
  assert.equal(landscapeActivity({ x: 7, activity: 1 }), 1);
  assert.equal(landscapeActivity({ x: 7 }), 0);
});

test('each landscape fish travels beyond its local patch while retaining distinct paths', t => {
  let travelBefore = 0, travelAfter = 0, smallestRange = Infinity;
  for (const seed of [17, 719, 4301]) {
    for (const activity of [0, 1]) {
      const fish = swimmers(seed), physics = new TankPhysics(), bounds = { x: 7, activity };
      const metrics = fish.map(() => ({ min: Infinity, max: -Infinity, travel: 0 }));
      physics.reconcile(bounds, fish);
      for (let i = 0; i < 120 * 180; i++) {
        const before = fish.map(f => f.position.x);
        physics.update(1 / 120, bounds, fish);
        fish.forEach((f, j) => {
          const m = metrics[j];
          m.min = Math.min(m.min, f.position.x); m.max = Math.max(m.max, f.position.x);
          m.travel += Math.abs(f.position.x - before[j]);
        });
      }
      if (activity) {
        assert.ok(metrics.every(m => m.max - m.min > 5.5), JSON.stringify(metrics));
        smallestRange = Math.min(smallestRange, ...metrics.map(m => m.max - m.min));
        assert.equal(new Set(fish.map(f => f.profile.routeTime)).size, 3);
        travelAfter += metrics.reduce((s, m) => s + m.travel, 0);
      } else travelBefore += metrics.reduce((s, m) => s + m.travel, 0);
    }
  }
  assert.ok(travelAfter > travelBefore * 1.65);
  t.diagnostic(JSON.stringify({ smallestRange, horizontalTravelMultiplier: travelAfter / travelBefore }));
});

test('short chases occur occasionally, separate safely and leave ample independent cruising', t => {
  let totalStarts = 0, totalPairSeconds = 0, minGap = Infinity, maxStep = 0;
  for (const seed of [17, 719, 4301]) {
    const fish = swimmers(seed, 6), physics = new TankPhysics(), bounds = { x: 7, activity: 1 };
    physics.reconcile(bounds, fish);
    let previous = null, starts = 0, pairSeconds = 0, compact = 0, samples = 0;
    for (let i = 0; i < 120 * 180; i++) {
      const before = fish.map(f => ({ ...f.position }));
      physics.update(1 / 120, bounds, fish);
      const pair = physics.social.pair;
      if (pair) { pairSeconds += 1 / 120; if (pair !== previous) starts++; }
      if (previous && !pair) {
        assert.ok(!previous.chaser.socialIntent && !previous.runner.socialIntent);
        assert.ok(previous.chaser.nextSocial - previous.chaser.age > 37);
        assert.ok(previous.runner.nextSocial - previous.runner.age > 37);
      }
      previous = pair;
      assert.ok(fish.filter(f => f.socialIntent).length <= 2);
      fish.forEach((f, j) => {
        const p = f.position, b = before[j], limits = bodyLimits(f, bounds);
        maxStep = Math.max(maxStep, Math.hypot(p.x - b.x, p.y - b.y, p.z - b.z));
        assert.ok(Math.abs(p.x) <= limits.x + 1e-5);
        assert.ok(p.y >= limits.bottom - 1e-5 && p.y <= limits.top + 1e-5);
        assert.ok(p.z >= limits.back - 1e-5 && p.z <= limits.front + 1e-5);
        for (let k = j + 1; k < fish.length; k++) minGap = Math.min(minGap, fishContact(f, fish[k]).gap);
      });
      if (i > 120 * 20 && i % 120 === 0) {
        samples++;
        compact += +(Math.max(...fish.map(f => f.position.x)) - Math.min(...fish.map(f => f.position.x)) < 4);
      }
    }
    assert.ok(starts >= 1 && starts <= 8, `seed ${seed}, starts ${starts}`);
    assert.ok(pairSeconds > 2 && pairSeconds < 27, `chase duration ${pairSeconds}`);
    assert.ok(compact / samples < .12, `clustered fraction ${compact / samples}`);
    totalStarts += starts; totalPairSeconds += pairSeconds;
  }
  assert.ok(minGap > -.0015);
  assert.ok(maxStep < .035);
  t.diagnostic(JSON.stringify({ totalStarts, totalPairSeconds, minGap, maxStep }));
});

function readyPair() {
  const fish = [0, 1].map((i) => new SwimMotion({ x: -2 + i * 2.4, y: 1, z: 0 },
    { id: i + 1, phase: 0, random: () => .5 }));
  for (const f of fish) { f.age = 30; f.nextSocial = 0; }
  return fish;
}

test('feeding, portrait rotation, a removed partner and crowding end chase attention', () => {
  for (const stop of ['food', 'portrait', 'removed', 'crowd']) {
    const fish = readyPair(), social = new SwimSocial(), bounds = { x: 7, activity: 1 };
    social.update(1 / 120, bounds, fish, []);
    assert.ok(social.pair, stop);
    const food = stop === 'food' ? [{ eaten: false, mesh: { position: { x: 0, y: 1, z: 0 } } }] : [];
    if (stop === 'portrait') bounds.activity = 0;
    if (stop === 'crowd') fish[0].socialBlocked = true;
    social.update(1 / 120, bounds, stop === 'removed' ? [fish[0]] : fish, food);
    assert.equal(social.pair, null);
    assert.ok(fish.every(f => !f.socialIntent));
    if (stop === 'food') {
      const physics = new TankPhysics();
      physics.update(1 / 120, bounds, fish, food);
      assert.ok(fish.every(f => f.dinner === food[0] && f.drive.state === 'notice_freeze'));
    }
  }
});

test('chase decisions, movement and pose agree at different display frame rates and pause', () => {
  const run = fps => {
    const fish = readyPair(), physics = new TankPhysics(), bounds = { x: 7, activity: 1 };
    for (let i = 0; i < fps * 8; i++) physics.update(1 / fps, bounds, fish);
    const snapshot = () => fish.map(f => [f.position, f.phase, f.nextSocial, f.drive.state, f.drive.effort, f.poseAngles]);
    const before = structuredClone(snapshot());
    for (let i = 0; i < 60; i++) physics.update(0, bounds, fish);
    assert.deepEqual(snapshot(), before);
    return snapshot();
  };
  const reference = run(120);
  for (const fps of [24, 30, 60, 144]) assert.deepEqual(run(fps), reference);
});

test('faster landscape cruising still transitions into feeding and disperses afterwards', t => {
  const fish = swimmers(719), physics = new TankPhysics(), bounds = { x: 7, activity: 1 };
  physics.reconcile(bounds, fish);
  for (let i = 0; i < 120 * 40; i++) physics.update(1 / 120, bounds, fish);
  const food = Array.from({ length: 12 }, (_, i) => ({
    mesh: { position: { x: (i % 4 - 1.5) * .28, y: 1.1 + (i % 3) * .1, z: (Math.floor(i / 4) - 1) * .25 } }, eaten: false,
  }));
  let closest = Infinity;
  for (let i = 0; i < 120 * 40; i++) {
    physics.update(1 / 120, bounds, fish, food);
    if (food.some(p => !p.eaten)) assert.equal(physics.social.pair, null);
    closest = Math.min(closest, fish.reduce((n, f) => n + Math.abs(f.position.x), 0) / fish.length);
  }
  const meals = fish.reduce((n, f) => n + f.meals, 0);
  assert.ok(meals >= 4, `meals ${meals}`);
  assert.ok(closest < 1.6, `feeding mean distance ${closest}`);
  const min = fish.map(f => f.position.x), max = [...min];
  for (let i = 0; i < 120 * 90; i++) {
    physics.update(1 / 120, bounds, fish);
    fish.forEach((f, j) => { min[j] = Math.min(min[j], f.position.x); max[j] = Math.max(max[j], f.position.x); });
  }
  assert.ok(fish.every((f, j) => !f.dinner && max[j] - min[j] > 3));
  t.diagnostic(JSON.stringify({ meals, closest, postFeedingRanges: max.map((v, j) => v - min[j]) }));
});
