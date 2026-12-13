import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { applySwimming } from './apply.mjs';

const demo = fileURLToPath(new URL('../../../aquarium-demo/', import.meta.url));
const stage = mkdtempSync(resolve(tmpdir(), 'swim-check-'));
after(() => rmSync(stage, { recursive: true, force: true }));
for (const file of ['src', 'package.json']) {
  cpSync(resolve(demo, file), resolve(stage, file), { recursive: true });
}
symlinkSync(resolve(demo, 'node_modules'), resolve(stage, 'node_modules'), 'dir');
applySwimming(stage);
const load = name => import(pathToFileURL(resolve(stage, 'src', name)));
const { SwimMotion } = await load('swim-motion.js');
const { TankPhysics, fishContact } = await load('tank-physics.js');
const { posedTailCapsules } = await load('tail-collision.js');
const { AQUARIUM_PRESETS, createAquariumFish } = await load('species-fish.js');
const THREE = await load('../node_modules/three/build/three.module.js');
const model = createAquariumFish(AQUARIUM_PRESETS.find(f => f.id === 'ryukin'), new THREE.Vector3(), 0);
after(() => model.dispose());

function swimmer(id, x, z, phase) {
  const fish = new SwimMotion({ x, y: 1, z }, { id, phase, random: () => .5, currentStrength: 0 });
  fish.tailCollision = model.motion.tailCollision;
  fish.nextSocial = fish.nextWander = fish.nextNoise = fish.nextMood = fish.drive.nextDart = Infinity;
  fish.target = { x: x + 10 * Math.cos(phase), y: 1, z: z + 10 * Math.sin(phase) };
  return fish;
}

for (const [name, distance, width, offset] of [
  ['head-on', 1.6, 7, 0], ['offset', 1.6, 7, .22], ['portrait', .95, 1.75, 0],
  ['crossing', 1.25, 7, 0],
]) {
  test(name + ' pass leaves room for the moving tail', t => {
    const physics = new TankPhysics();
    const a = swimmer(1, -distance, 0, 0);
    const b = name === 'crossing' ? swimmer(2, 0, -distance, Math.PI / 2)
      : swimmer(2, distance, offset, Math.PI);
    let gap = Infinity, maxDelta = 0, passed = null;
    const pair = [a, b];
    for (let i = 0; i < 14 * 120; i++) {
      const before = pair.map(f => ({ ...f.velocity }));
      physics.update(1 / 120, { x: width }, pair);
      gap = Math.min(gap, fishContact(a, b).gap);
      if (a.position.x > b.position.x && passed === null) passed = (i + 1) / 120;
      pair.forEach((f, j) => {
        const v = before[j];
        maxDelta = Math.max(maxDelta,
          Math.hypot(f.velocity.x - v.x, f.velocity.y - v.y, f.velocity.z - v.z));
      });
    }
    assert.ok(passed !== null && passed < 11, 'swimmers must make progress');
    assert.ok(gap > .015, 'clear before contact resolution');
    assert.equal(physics.contacts, 0);
    assert.ok(maxDelta < .015, 'no sudden braking');
    t.diagnostic(JSON.stringify({ passed, gap, maxDelta }));
  });
}

test('a tail brush bends the owner away, regardless of update order', () => {
  for (const reverse of [false, true]) {
    const a = swimmer(1, 0, 0, 0);
    a.poseAngles.fill(0);
    const tail = posedTailCapsules(a)[0];
    const b = new SwimMotion({ x: (tail.a.x + tail.b.x) / 2, y: 1 + tail.a.y, z: .03 },
      { id: 2, scale: .26, bodyHalfLength: .30, bodyWidth: .28, bodyHeight: .26 });
    const pair = reverse ? [b, a] : [a, b];
    for (const fish of pair) {
      fish.velocity = { x: 0, y: 0, z: 0 };
      fish.step = () => {
        const contact = fish.encounters.get(fish === a ? b : a);
        assert.equal(contact.tailA, fish === a);
        assert.equal(contact.tailB, fish === b);
      };
    }
    new TankPhysics().update(1 / 120, { x: 8 }, pair);
    assert.ok(a.tailContact < 0);
    assert.equal(b.tailContact, 0);
  }
});

test('a U-turn builds angular acceleration gradually and curves the rear trunk', () => {
  const a = swimmer(1, 0, 0, 0);
  a.target = { x: -10, y: 1, z: 1 };
  const physics = new TankPhysics();
  let maxChange = 0, deepFrames = 0;
  for (let i = 0; i < 4 * 120; i++) {
    const before = a.yawAcceleration;
    physics.update(1 / 120, { x: 7 }, [a]);
    maxChange = Math.max(maxChange, Math.abs(a.yawAcceleration - before));
    if (Math.abs(a.turnBend) > .87) {
      deepFrames++;
      assert.ok(Math.abs(a.turnBend - a.turnAngles[8]) > .08);
    }
  }
  assert.ok(deepFrames > 30);
  assert.ok(maxChange < 1.2);
  assert.ok(Math.cos(a.yaw) < -.95);
});

test('a close neighbour slows the tail sweep and clearance restores it gradually', () => {
  const owner = swimmer(1, 0, 0, 0);
  owner.poseAngles.fill(0);
  const tail = posedTailCapsules(owner)[0];
  const neighbour = new SwimMotion({
    x: (tail.a.x + tail.b.x) / 2, y: 1 + tail.a.y, z: 0,
  }, { id: 2, scale: .26, bodyHalfLength: .30, bodyWidth: .28, bodyHeight: .26, random: () => .5 });
  // Position just outside the rendered lobes, including adjacent tail sections.
  let low = 0, high = 1;
  for (let i = 0; i < 14; i++) {
    neighbour.position.z = (low + high) / 2;
    if (fishContact(owner, neighbour).gap < .01) low = neighbour.position.z;
    else high = neighbour.position.z;
  }
  const physics = new TankPhysics();
  const near = fishContact(owner, neighbour);
  assert.ok(near.tailA && near.gap > 0 && near.gap < .02);
  const before = [...owner.poseAngles];
  physics.update(1 / 120, { x: 8 }, [owner, neighbour]);
  assert.ok(owner.tailRoom < .01);
  for (let i = 11; i < owner.poseAngles.length; i++) {
    assert.ok(Math.abs(owner.poseAngles[i] - before[i]) < .006);
  }
  physics.update(1 / 120, { x: 8 }, [owner]);
  assert.ok(owner.tailRoom > 0 && owner.tailRoom < .1);
  physics.update(1.5, { x: 8 }, [owner]);
  assert.ok(owner.tailRoom > .99);
});
