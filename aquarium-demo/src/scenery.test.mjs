import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AquariumEnvironment } from './environment.js';
import { createScenery } from './scenery.js';
import { Aquarium } from './aquarium.js';

test('new scenery keeps all tall geometry behind the swimming corridor', () => {
  for (const id of ['zen', 'reef']) {
    const group = createScenery(id, { value: 0 }, { value: 1 });
    group.updateMatrixWorld(true);
    for (const object of group.children) {
      if (!['rear-stone', 'sea-fan', 'staghorn-coral', 'table-coral'].includes(object.name)) continue;
      const box = new THREE.Box3().setFromObject(object);
      assert.ok(box.max.z < -2.25, `${id}/${object.name}: ${box.max.z} enters fish corridor`);
      const normals = object.geometry.attributes.normal.array;
      assert.ok(normals.every(Number.isFinite));
    }
  }
});

test('repeated scene switching reuses geometry and preserves water time and shared objects', () => {
  globalThis.devicePixelRatio = 1;
  const scene = new THREE.Scene(), environment = new AquariumEnvironment(scene);
  const surface = environment.surface, bubbles = environment.bubbleInstances, glass = environment.glass;
  environment.update(0, 17.5, .23);
  for (const id of ['zen', 'reef', 'garden']) assert.equal(environment.setScenery(id), true);
  const originalResources = new Set();
  environment.group.traverse(o => { if (o.geometry) originalResources.add(o.geometry); });
  for (let i = 0; i < 24; i++) {
    const id = ['garden', 'zen', 'reef'][i % 3];
    environment.setScenery(id);
    assert.deepEqual([...environment.sceneries].filter(([, g]) => g.visible).map(([key]) => key), [id]);
    assert.equal(environment.time.value, 17.5);
    assert.equal(environment.daylight.value, .23);
  }
  const finalResources = new Set();
  environment.group.traverse(o => { if (o.geometry) finalResources.add(o.geometry); });
  assert.deepEqual(finalResources, originalResources);
  assert.equal(environment.sceneries.size, 3);
  assert.equal(environment.surface, surface);
  assert.equal(environment.bubbleInstances, bubbles);
  assert.equal(environment.glass, glass);
  assert.equal(environment.setScenery('__proto__'), false);
  assert.equal(environment.scenery, 'reef');
});

test('switching scenery leaves fish, food, physics, pause and camera untouched', () => {
  const scene = new THREE.Scene();
  const tank = Object.create(Aquarium.prototype);
  Object.assign(tank, {
    environment: new AquariumEnvironment(scene),
    optics: { setScenery(id) { this.scenery = id; } },
    fish: [{ identity: 1 }], food: [{ age: .8 }], physics: { accumulator: .004 },
    paused: true, night: true, feeding: true, elapsed: 8.3,
    yaw: .32, targetYaw: -.4, closeView: true,
  });
  const before = { ...tank };
  for (const id of ['reef', 'zen', 'garden']) {
    assert.equal(tank.setScenery(id), true);
    for (const key of ['fish', 'food', 'physics', 'paused', 'night', 'feeding', 'elapsed', 'yaw', 'targetYaw', 'closeView']) {
      assert.equal(tank[key], before[key], `${key} changed during switch`);
    }
    assert.equal(tank.optics.scenery, id);
  }
  assert.equal(tank.setScenery('invalid'), false);
  assert.equal(tank.optics.scenery, 'garden');
});
