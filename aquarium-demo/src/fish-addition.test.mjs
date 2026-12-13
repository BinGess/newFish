import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Aquarium } from './aquarium.js';
import { AQUARIUM_PRESETS, createAquariumFish } from './species-fish.js';
import { PreparedFishPool } from './prepared-fish-pool.js';
import { FishRoster } from './fish-roster.js';
import { TankPhysics, bodyLimits, fishContact } from './tank-physics.js';

function tank(storage = { getItem: () => '[]', setItem() {} }) {
  const aquarium = Object.create(Aquarium.prototype);
  Object.assign(aquarium, {
    fish: [], scene: new THREE.Scene(), physics: new TankPhysics(), elapsed: 8,
    roster: new FishRoster(AQUARIUM_PRESETS.map(p => p.id), null, storage),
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

test('removing one twin frees one slot and an empty tank survives a reload', async () => {
  let saved = null;
  const store = { getItem: () => saved, setItem: (_, value) => { saved = value; } };
  const a = tank(store);
  a.syncResidents();
  try {
    for (const species of ['ink', 'ink', 'ryukin']) assert.ok(await a.addFishReady(species));
    const target = a.fish[3], survivor = a.fish[2];
    const geometry = survivor.body.geometry;
    let disposed = 0;
    target.body.geometry.addEventListener('dispose', () => disposed++);
    a.setNight(true); a.setPaused(true); a.setView('close');
    assert.equal(a.removeFish(target.residentId), true);
    assert.equal(a.removeFish(target.residentId), false);
    assert.equal(disposed, 1);
    assert.equal(a.scene.children.includes(target.group), false);
    assert.ok(a.fish.includes(survivor));
    assert.equal(survivor.body.geometry, geometry);
    assert.ok(a.night && a.paused && a.closeView && a.elapsed === 8);
    assert.ok(await a.addFishReady('vermilion'));
    const b = tank(store);
    b.syncResidents();
    try {
      assert.deepEqual(b.residents, a.residents);
      for (const { id } of b.residents) assert.ok(b.removeFish(id));
      b.physics.update(1/60, b.bounds, b.fish);
      const empty = tank(store);
      empty.syncResidents();
      assert.deepEqual(empty.residents, []);
      assert.ok(await empty.addFishReady('ryukin'));
      await release(empty);
    } finally { await release(b); }
  } finally { await release(a); }
});

test('pending native entitlements do not erase a saved paid resident', async () => {
  let saved = JSON.stringify([{ id: 8, species: 'discus' }, { id: 3, species: 'ink' }]);
  const a = tank({getItem: () => saved, setItem: (_, value) => { saved = value; }});
  try {
    a.syncResidents(s => s === 'ink');
    assert.deepEqual(a.residents.map(f => f.id), [3]);
    assert.ok(a.removeFish(3));
    assert.deepEqual(JSON.parse(saved), [{ id: 8, species: 'discus' }]);
    a.syncResidents(() => true, true);
    assert.deepEqual(a.residents, [{ id: 8, species: 'discus' }]);
    a.syncResidents(() => false, true);
    assert.deepEqual(JSON.parse(saved), []);
  } finally { await release(a); }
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
