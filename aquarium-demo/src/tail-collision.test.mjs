import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AQUARIUM_PRESETS, createAquariumFish } from './species-fish.js';
import { SwimMotion } from './swim-motion.js';
import { SPINE_STATIONS, skinPoint } from './swim-kinematics.js';
import { posedTailCapsules } from './tail-collision.js';
import { fishContact, predictFishEncounter, TankPhysics, bodyLimits } from './tank-physics.js';

const makeFish = id => {
  const model = createAquariumFish(AQUARIUM_PRESETS.find(p => p.id === id),
    new THREE.Vector3(0, 1, 0), 0);
  const original = model.motion;
  model.motion = new SwimMotion(original.position, { ...original, phase: 0, random: () => .5 });
  model.motion.tailCollision = original.tailCollision;
  return model;
};
const probe = id => new SwimMotion({ x: 0, y: 1, z: 0 }, {
  id, scale: .26, bodyHalfLength: .30, bodyWidth: .28, bodyHeight: .26,
  currentStrength: 0, random: () => .5,
});

test('all eight rendered tails block a body crossing beyond the old body capsule', () => {
  for (const preset of AQUARIUM_PRESETS) {
    const model = makeFish(preset.id), fish = model.motion, other = probe(100);
    try {
      fish.poseAngles = Array(SPINE_STATIONS.length).fill(0);
      const parts = posedTailCapsules(fish);
      assert.equal(parts.length, 4, preset.id);
      const tail = parts[0];
      other.position = { x: (tail.a.x + tail.b.x) / 2, y: 1 + tail.a.y, z: .03 };
      const profile = fish.tailCollision;
      fish.tailCollision = null;
      assert.ok(fishContact(fish, other).gap > 0, `${preset.id}: old collision misses the tail`);
      fish.tailCollision = profile;
      const before = fishContact(fish, other);
      assert.ok(before.gap < 0 && before.tail, `${preset.id}: crossing tail is detected`);
      const reverse = fishContact(other, fish);
      assert.ok(Math.abs(before.gap - reverse.gap) < 1e-9);
      assert.ok(Math.hypot(before.normal.x + reverse.normal.x,
        before.normal.y + reverse.normal.y, before.normal.z + reverse.normal.z) < 1e-9);
      new TankPhysics().resolve({ x: 8 }, [fish, other], true);
      assert.ok(fishContact(fish, other).gap > -.0001, `${preset.id}: crossing is separated`);
      other.position.z = 1.5;
      assert.ok(fishContact(fish, other).gap > .5, `${preset.id}: clear depth remains open`);
    } finally { model.dispose(); }
  }
});

test('tail protection follows actual skinning through delayed bends, pitch, roll and yaw', () => {
  const model = makeFish('ryukin'), fish = model.motion;
  try {
    fish.poseAngles = SPINE_STATIONS.map((_, i) => Math.min(.82, i * .045));
    fish.yaw = .9; fish.pitch = .22; fish.roll = .04;
    model.syncAnimation(fish.age, 1);
    model.group.updateMatrixWorld(true);
    const parts = posedTailCapsules(fish);
    for (let i = 0; i < parts.length; i++) {
      for (const key of ['a', 'b']) {
        const local = skinPoint(fish.tailCollision[i][key], fish.poseAngles);
        const actual = model.group.localToWorld(new THREE.Vector3(local.x, local.y, local.z));
        const expected = new THREE.Vector3(parts[i][key].x + fish.position.x,
          parts[i][key].y + fish.position.y, parts[i][key].z + fish.position.z);
        assert.ok(actual.distanceTo(expected) < 1e-7);
      }
    }
    const old = parts[0].a.z;
    fish.poseAngles = Array(SPINE_STATIONS.length).fill(0);
    assert.ok(Math.abs(posedTailCapsules(fish)[0].a.z - old) > .2);
  } finally { model.dispose(); }
});

test('prediction catches crossing a tail before closest body centres and fins remain soft', () => {
  const model = makeFish('ryukin'), fish = model.motion, other = probe(100);
  try {
    fish.poseAngles = Array(SPINE_STATIONS.length).fill(0);
    fish.velocity = { x: 0, y: 0, z: 0 };
    const tail = posedTailCapsules(fish)[1];
    other.position = { x: (tail.a.x + tail.b.x) / 2, y: 1, z: .95 };
    other.velocity = { x: 0, y: 0, z: -.8 };
    const encounter = predictFishEncounter(fish, other);
    assert.ok(fishContact(fish, other).gap > 0);
    assert.ok(encounter.gap < 0 && encounter.tail && encounter.time > 0);
    const peer = makeFish('ryukin');
    try {
      peer.motion.poseAngles = Array(SPINE_STATIONS.length).fill(0);
      // Opposite noses point away; their long fin tips share the middle.
      fish.position.x = 1.5;
      peer.motion.position.x = -1.5; peer.motion.yaw = Math.PI;
      peer.motion.forward = { x: -1, y: 0, z: 0 };
      assert.ok(fishContact(fish, peer.motion).gap > 0, 'tail-to-tail overlap does not force bodies apart');
    } finally { peer.dispose(); }
  } finally { model.dispose(); }
});

test('tail-aware physics remains identical at different display frame rates', () => {
  const run = fps => {
    const models = ['ryukin', 'neon'].map(makeFish), physics = new TankPhysics();
    try {
      models.forEach((model, i) => {
        const original = model.motion;
        const motion = new SwimMotion({ x: i ? -1.6 : 0, y: 1, z: i ? -.8 : 0 }, {
          ...AQUARIUM_PRESETS.find(p => p.id === model.preset.id),
          scale: original.scale, mouthLocal: original.mouthLocal,
          id: i + 1, phase: i ? Math.PI / 2 : 0, random: () => .5,
        });
        motion.tailCollision = original.tailCollision;
        model.motion = motion;
      });
      for (let i = 0; i < fps * 6; i++) physics.update(1 / fps, { x: 3.3 }, models);
      return models.flatMap(f => [f.motion.position.x, f.motion.position.y,
        f.motion.position.z, f.motion.yaw, ...f.motion.poseAngles]);
    } finally { models.forEach(f => f.dispose()); }
  };
  const reference = run(120);
  for (const fps of [30, 60, 144]) {
    assert.ok(run(fps).every((v, i) => Math.abs(v - reference[i]) < 1e-9), `${fps} FPS`);
  }
});

test('six rendered fish keep tail clearance during feeding, tight turns and viewport changes', t => {
  const models = ['ryukin', 'vermilion', 'ink', 'angelfish', 'neon', 'koi'].map(makeFish);
  const fish = models.map(f => f.motion), physics = new TankPhysics();
  const bounds = { x: 5.3 }, food = [];
  let minimum = Infinity, maxStep = 0;
  try {
    fish.forEach((f, i) => {
      f.position = { x: (i % 3 - 1) * 2.8, y: .5 + Math.floor(i / 3) * 1.1, z: i % 2 ? -.8 : .9 };
      f.resetInterpolation();
    });
    physics.reconcile(bounds, fish);
    for (let step = 0; step < 120 * 24; step++) {
      if (step === 120 * 8 || step === 120 * 16) {
        bounds.x = step === 120 * 8 ? 1.6 : 6.4;
        physics.reconcile(bounds, fish);
      }
      if (step === 120 || step === 120 * 12) {
        for (let j = 0; j < 12; j++) food.push({
          mesh: { position: { x: (j % 4 - 1.5) * .4, y: 2.5, z: (Math.floor(j / 4) - 1) * .4 } },
          eaten: false,
        });
      }
      const positions = fish.map(f => ({ ...f.position }));
      physics.update(1 / 120, bounds, fish, food);
      for (const p of food) p.mesh.position.y -= .12 / 120;
      for (let j = food.length - 1; j >= 0; j--) if (food[j].eaten || food[j].mesh.position.y < -1) food.splice(j, 1);
      for (let i = 0; i < fish.length; i++) {
        const f = fish[i], limits = bodyLimits(f, bounds);
        assert.ok(f.poseAngles.every(Number.isFinite));
        assert.ok(Math.abs(f.position.x) <= limits.x + 1e-5);
        maxStep = Math.max(maxStep, Math.hypot(f.position.x - positions[i].x,
          f.position.y - positions[i].y, f.position.z - positions[i].z));
        for (let j = i + 1; j < fish.length; j++) minimum = Math.min(minimum, fishContact(f, fish[j]).gap);
      }
    }
    assert.ok(minimum > -.002, `tail clearance ${minimum}`);
    assert.ok(maxStep < .04, `swimming correction ${maxStep}`);
    const frozen = JSON.stringify(fish.map(f => f.captureRender()));
    physics.update(0, bounds, fish, food);
    assert.equal(JSON.stringify(fish.map(f => f.captureRender())), frozen);
    t.diagnostic(JSON.stringify({ minimum, maxStep, contacts: physics.contacts }));
  } finally { models.forEach(f => f.dispose()); }
});
