import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AQUARIUM_PRESETS, createAquariumFish } from './species-fish.js';
import { speciesProfile } from './species-anatomy.js';
import { TankPhysics, fishContact, bodyLimits } from './tank-physics.js';

test('discus has a broad thin disk, rounded sails, a fan tail, red eyes and two pelvic streamers', () => {
  const preset = AQUARIUM_PRESETS.find(p => p.id === 'discus');
  const fish = createAquariumFish(preset, new THREE.Vector3(), 0);
  try {
    const [h, w] = speciesProfile('discus', 0);
    assert.ok(h > .77 && h / w > 4.8);
    assert.equal(fish.fins.filter(f => f.name === 'tail').length, 1);
    assert.equal(fish.group.children.filter(f => f.name === 'pelvic-filament').length, 2);
    assert.equal(fish.group.children.filter(f => f.name === 'barbel').length, 0);
    for (const fin of fish.fins.filter(f => ['dorsal', 'anal'].includes(f.name))) {
      fin.geometry.computeBoundingBox();
      const box = fin.geometry.boundingBox;
      assert.ok(Math.max(Math.abs(box.min.y), box.max.y) > (fin.name === 'dorsal' ? 1.25 : 1.16));
      assert.ok(Math.max(Math.abs(box.min.y), box.max.y) < 1.34);
    }
    for (const mesh of fish.group.children.filter(f => f.isSkinnedMesh)) {
      const p = mesh.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) assert.ok(Math.abs(p.getY(i)) + .04 < preset.finHeight);
    }
    assert.equal(fish.group.children.filter(o => o.material?.userData.discusIris).length, 2);
  } finally { fish.dispose(); }
});

test('six fish including discus and glass catfish feed, separate, resize and freeze consistently', () => {
  const ids = ['discus', 'glasscatfish', 'angelfish', 'neon', 'koi', 'ryukin'];
  const fish = ids.map((id, i) => createAquariumFish({ ...AQUARIUM_PRESETS.find(p => p.id === id), random: () => .5 },
    new THREE.Vector3((i % 3 - 1) * 2.2, .6 + Math.floor(i / 3) * 1.0, i % 2 ? -.7 : .8), i * .6));
  const physics = new TankPhysics(), bounds = { x: 5.3, activity: 1 }, food = [];
  try {
    physics.reconcile(bounds, fish);
    let minGap = Infinity, maxRollStep = 0;
    for (let i = 0; i < 120 * 80; i++) {
      if (i === 2400) { bounds.x = 1.8; bounds.activity = 0; physics.reconcile(bounds, fish); }
      if (i === 4800) { bounds.x = 7; bounds.activity = 1; }
      if ([120, 2700, 5100].includes(i)) for (let j = 0; j < 12; j++)
        food.push({ mesh: { position: { x: (j % 4 - 1.5) * .28, y: 1.1, z: (Math.floor(j / 4) - 1) * .25 } }, eaten: false });
      const oldRoll = fish[0].motion.roll;
      physics.update(1 / 120, bounds, fish, food);
      maxRollStep = Math.max(maxRollStep, Math.abs(fish[0].motion.roll - oldRoll));
      fish.forEach((f, j) => {
        const limits = bodyLimits(f.motion, bounds), p = f.motion.position;
        assert.ok(Math.abs(p.x) <= limits.x + 1e-5);
        assert.ok(p.y >= limits.bottom - 1e-5 && p.y <= limits.top + 1e-5);
        for (let k = j + 1; k < fish.length; k++) minGap = Math.min(minGap, fishContact(f.motion, fish[k].motion).gap);
      });
    }
    assert.ok(fish.some(f => f.motion.meals > 0), 'mixed fish actually reach and eat food');
    assert.ok(minGap > -.0015, `gap ${minGap}`);
    assert.ok(maxRollStep < .002);
    const snapshot = fish.map(f => structuredClone(f.motion.renderSample(1)));
    for (let i = 0; i < 120; i++) physics.update(0, bounds, fish, food);
    assert.deepEqual(fish.map(f => f.motion.renderSample(1)), snapshot);
  } finally { fish.forEach(f => f.dispose()); }
});

test('discus reaches and swallows food without competing fish', () => {
  const preset = { ...AQUARIUM_PRESETS.find(p => p.id === 'discus'), random: () => .5 };
  const fish = createAquariumFish(preset, new THREE.Vector3(0, 1.1, 0), 0);
  const physics = new TankPhysics(), bounds = { x: 3.3, activity: 0 };
  const food = [.5, .7, .9].map(x => ({
    mesh: { position: { x, y: 1.1, z: 0 } }, eaten: false,
  }));
  try {
    for (let i = 0; i < 120 * 60 && !fish.motion.meals; i++)
      physics.update(1 / 120, bounds, [fish], food);
    assert.ok(fish.motion.meals > 0, 'discus actually reaches and swallows food');
    assert.ok(food.some(pellet => pellet.eaten));
  } finally { fish.dispose(); }
});
