import test from 'node:test';
import assert from 'node:assert/strict';
import { createSwimIndividual } from './swim-individual.js';
import { SwimMotion } from './swim-motion.js';
import { parallelRoutePenalty } from './swim-space.js';

test('route random draws cannot synchronize or advance another behavior channel', () => {
  const a = createSwimIndividual(7, .5), b = createSwimIndividual(7, .5);
  for (let i = 0; i < 1000; i++) a.route();
  for (let i = 0; i < 80; i++) {
    assert.equal(a.gait(), b.gait());
    assert.equal(a.mood(), b.mood());
    assert.equal(a.drive(), b.drive());
    assert.equal(a.social(), b.social());
  }
  assert.deepEqual(a.profile, b.profile);
});

test('identical species, heading and random inputs do not produce copied paths or gaits', t => {
  // Independent tanks remove walls/peers as a source of artificial differences.
  // Odd identities also share the same original behind-target turn preference.
  const fish = [1, 3, 5].map(id => new SwimMotion({ x: 0, y: 1, z: 0 },
    { id, phase: .2, random: () => .5, currentStrength: 0 }));
  const squared = [0, 0, 0], gaitMatches = [0, 0, 0];
  let samples = 0;
  for (let i = 0; i < 120 * 90; i++) {
    fish.forEach(f => f.update(1 / 120, { x: 5.3 }));
    if (i < 120 * 12 || i % 24) continue;
    let pair = 0;
    for (let a = 0; a < fish.length; a++) for (let b = a + 1; b < fish.length; b++) {
      const p = fish[a].position, q = fish[b].position;
      squared[pair] += (p.x - q.x) ** 2 + (p.z - q.z) ** 2;
      gaitMatches[pair] += +(fish[a].gliding === fish[b].gliding);
      pair++;
    }
    samples++;
  }
  const rms = squared.map(v => Math.sqrt(v / samples));
  const gaitAgreement = gaitMatches.map(v => v / samples);
  assert.ok(rms.every(v => v > 1), JSON.stringify(rms));
  assert.ok(gaitAgreement.every(v => v < .80), JSON.stringify(gaitAgreement));
  assert.equal(new Set(fish.map(f => f.profile.turnResponse)).size, 3);
  t.diagnostic(JSON.stringify({ rms, gaitAgreement }));
});

test('long shared travel biases future routes while brief alignment and feeding remain natural', () => {
  const fish = new SwimMotion({ x: -2, y: 1, z: 0 }, { id: 1, random: () => .5 });
  const peer = new SwimMotion({ x: -2, y: 2, z: 0 }, { id: 2, random: () => .5 });
  const straight = { x: 2, y: 1, z: 0 }, alternate = { x: -3, y: 1, z: 1 };
  fish.forward = peer.forward = { x: 1, y: 0, z: 0 };
  fish.speed = fish.cruiseSpeed; peer.speed = peer.cruiseSpeed;
  for (let i = 0; i < 120; i++) fish.updateCoTravel(1 / 120, [peer]);
  assert.equal(parallelRoutePenalty(fish, straight, [peer]), 0);
  for (let i = 0; i < 120 * 10; i++) fish.updateCoTravel(1 / 120, [peer]);
  assert.ok(parallelRoutePenalty(fish, straight, [peer]) > .9);
  assert.equal(parallelRoutePenalty(fish, alternate, [peer]), 0);
  fish.dinner = {};
  assert.equal(parallelRoutePenalty(fish, straight, [peer]), 0);
  fish.updateCoTravel(1 / 120, []);
  assert.equal(fish.coTravel.size, 0);
});
