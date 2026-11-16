import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Aquarium } from './aquarium.js';
import { AQUARIUM_PRESETS, createAquariumFish } from './species-fish.js';
import { PreparedFishPool } from './prepared-fish-pool.js';
import { TankPhysics, bodyLimits, fishContact } from './tank-physics.js';

function tank() {
  const aquarium = Object.create(Aquarium.prototype);
  Object.assign(aquarium, {
    fish: [], scene: new THREE.Scene(), physics: new TankPhysics(), elapsed: 8,
    bounds: { x: 5.3, activity: 1 }, callbacks: { onCountChange() {} },
  });
  aquarium.fishPool = new PreparedFishPool({
    create: id => createAquariumFish(AQUARIUM_PRESETS.find(p => p.id === id), new THREE.Vector3(0, .8, .3)),
    warm: async () => {}, yieldTask: async () => {},
  });
  return aquarium;
}
async function release(aquarium) {
  await aquarium.fishPool.dispose();
  aquarium.fish.forEach(f => f.dispose());
}

test('warming leaves the tank unchanged and confirmation reuses the exact prepared geometry and pose', async () => {
  const aquarium = tank(); let notifications = 0;
  aquarium.callbacks.onCountChange = () => notifications++;
  try {
    const fish = await aquarium.prepareFish('glasscatfish');
    const body = fish.body.geometry;
    assert.equal(aquarium.fish.length, 0); assert.equal(aquarium.scene.children.length, 0);
    assert.equal(notifications, 0);
    aquarium.bounds.x = 1.6; aquarium.bounds.activity = 0;
    assert.equal(await aquarium.addFishReady('glasscatfish'), true);
    assert.equal(aquarium.fish[0], fish); assert.equal(fish.body.geometry, body);
    assert.equal(notifications, 1);
    const limits = bodyLimits(fish.motion, aquarium.bounds), p = fish.motion.position;
    assert.ok(Math.abs(p.x) <= limits.x);
    assert.ok(p.y >= limits.bottom && p.y <= limits.top);
    assert.ok(p.z >= limits.back && p.z <= limits.front);
    assert.deepEqual(fish.group.position.toArray(), [p.x, p.y, p.z]);
  } finally { await release(aquarium); }
});

test('rapid additions keep the six-fish cap and create independent same-species swimmers', async () => {
  const aquarium = tank();
  try {
    const results = await Promise.all(Array.from({ length: 8 }, () => aquarium.addFishReady('neon')));
    assert.equal(results.filter(Boolean).length, 6);
    assert.equal(aquarium.fish.length, 6);
    assert.equal(new Set(aquarium.fish.map(f => f.id)).size, 6);
    assert.equal(new Set(aquarium.fish.map(f => f.motion.profile)).size, 6);
    for (let i = 0; i < 6; i++) for (let j = i+1; j < 6; j++)
      assert.ok(fishContact(aquarium.fish[i].motion, aquarium.fish[j].motion).gap > 0);
    assert.equal(await aquarium.prepareFish('koi'), null);
    assert.equal(await aquarium.addFishReady('invalid'), false);
  } finally { await release(aquarium); }
});
