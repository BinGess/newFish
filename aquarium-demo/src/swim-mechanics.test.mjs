import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SwimMotion } from './swim-motion.js';
import { SwimDrive } from './swim-drive.js';
import { WaterResistance } from './water-resistance.js';
import { bodyAngles, midline, BODY_COUNT } from './swim-kinematics.js';
import { swimSpecies, tailThrustPulse, strokeEfficiency } from './swim-species.js';
import { TankPhysics, fishContact } from './tank-physics.js';
import { AQUARIUM_PRESETS, createAquariumFish } from './species-fish.js';

const bounds = { x: 12 };
const openFish = (species = 'ryukin', id = 1) => {
  const fish = new SwimMotion({ x: -2, y: 1, z: 0 }, {
    id, phase: 0, random: () => .5, currentStrength: 0, speciesConfig: swimSpecies(species),
  });
  fish.collisionLimits = { x: 12, bottom: -3, top: 4, back: -8, front: 8 };
  fish.nextWander = Infinity;
  fish.target = { x: 10, y: 1, z: 0 };
  return fish;
};
const input = { age: 1, yawError: .15, pitchError: 0, mouthDistance: 3,
  wallFactor: 1, encounter: 0, crowd: 0, orbit: false, swallowing: false };

test('tail thrust peaks at centre crossing and vanishes with zero action', () => {
  for (const species of ['ryukin', 'angelfish', 'neon', 'koi']) {
    const config = swimSpecies(species);
    assert.equal(tailThrustPulse(config.waveLength, config), 1);
    assert.ok(Math.abs(tailThrustPulse(config.waveLength + Math.PI / 2, config) - .12) < 1e-12);
    assert.equal(strokeEfficiency(0, config.baseBeat, config), 0);
    assert.equal(strokeEfficiency(.8, 0, config), 0);
    assert.ok(strokeEfficiency(.8, config.baseBeat, config) > strokeEfficiency(.4, config.baseBeat, config));
  }
  const fish = openFish();
  fish.gliding = true; fish.gaitTime = 5; fish.stroke = 0; fish.strokeRate = 0;
  const before = fish.speed;
  fish.update(1 / 120, bounds);
  assert.equal(fish.effectiveThrust, 0);
  assert.ok(fish.speed < before, 'coasting dissipates rather than hiding a motor');
});

test('chest pivot stays fixed while nose recoils and turns use asymmetric muscle waves', () => {
  const config = swimSpecies('ryukin');
  const neutral = bodyAngles(1, .8, [], 0, config);
  const inward = bodyAngles(1, .8, [], 0, config, 1);
  const outward = bodyAngles(1, .8, [], 0, config, -1);
  assert.notEqual(neutral[0], 0);
  assert.notEqual(inward[BODY_COUNT - 1], outward[BODY_COUNT - 1]);
  const line = midline([...neutral, ...Array(8).fill(neutral.at(-1))]);
  assert.ok(Math.abs(line[2].z) < 1e-12);
  assert.ok(Math.abs(line[2].x - .36) < 1e-12);
});

test('species have different stroke/coast timing and restrained head recoil', t => {
  const results = [];
  for (const species of ['ryukin', 'angelfish', 'neon']) {
    const fish = openFish(species);
    fish.drive.nextDart = Infinity;
    let transitions = 0, roll = 0, head = 0, coast = 0;
    for (let i = 0; i < 120 * 18; i++) {
      const old = fish.gliding;
      fish.update(1 / 120, bounds);
      transitions += Number(old !== fish.gliding);
      coast += Number(fish.effectiveThrust === 0);
      roll = Math.max(roll, Math.abs(fish.roll)); head = Math.max(head, Math.abs(fish.poseAngles[0]));
    }
    results.push({ species, transitions, roll, head, coast });
  }
  assert.ok(results[2].transitions > results[0].transitions * 3);
  assert.ok(results[0].head > results[1].head * 3);
  assert.ok(results.every(f => f.roll < .11 && f.head < .015));
  assert.ok(results[2].coast > 120 * 5);
  t.diagnostic(JSON.stringify(results));
});

test('straight swimming stays upright through tail strokes and feeding; turns bank gently', t => {
  const results = [];
  for (const species of ['ryukin', 'vermilion', 'ink', 'angelfish', 'neon', 'koi', 'glasscatfish']) {
    const fish = openFish(species);
    fish.drive.nextDart = Infinity;
    fish.nextNoise = Infinity;
    fish.nextMood = Infinity;
    let roll = 0, head = 0, tailMin = Infinity, tailMax = -Infinity;
    const food = { mesh: { position: { x: 8, y: 1, z: 0 } }, eaten: false };
    for (let i = 0; i < 120 * 18; i++) {
      fish.update(1 / 120, bounds, [], i > 120 * 8 ? [food] : []);
      roll = Math.max(roll, Math.abs(fish.roll));
      head = Math.max(head, Math.abs(fish.poseAngles[0]));
      tailMin = Math.min(tailMin, fish.poseAngles[BODY_COUNT - 1]);
      tailMax = Math.max(tailMax, fish.poseAngles[BODY_COUNT - 1]);
    }
    assert.ok(roll < 1e-9, `${species}: tail strokes must not rock the body`);
    assert.ok(head < .015, `${species}: the nose remains steady`);
    assert.ok(tailMax - tailMin > .035, `${species}: propulsion still animates the tail`);
    fish.dinner = null;
    fish.drive.notice(null);
    fish.target.z = 8;
    let bank = 0, maxRollStep = 0;
    for (let i = 0; i < 120 * 6; i++) {
      const before = fish.roll;
      fish.update(1 / 120, bounds);
      bank = Math.max(bank, Math.abs(fish.roll));
      maxRollStep = Math.max(maxRollStep, Math.abs(fish.roll - before));
    }
    assert.ok(bank > .012 && bank <= .11, `${species}: turns have a restrained bank`);
    assert.ok(maxRollStep < .001, `${species}: bank settles continuously`);
    results.push({ species, roll, head, tailRange: tailMax - tailMin, bank, maxRollStep });
  }
  t.diagnostic(JSON.stringify(results));
});

test('world momentum retains sideslip and species drag dissipates it', t => {
  const remaining = [];
  const water = new WaterResistance();
  for (const species of ['ryukin', 'angelfish']) {
    let velocity = .2;
    for (let i = 0; i < 120; i++) velocity *= water.lateralDecay(velocity, 1 / 120, 1, swimSpecies(species).lateralDragMult);
    remaining.push(velocity);
  }
  assert.ok(remaining[1] < remaining[0] * .1);
  const fish = openFish();
  fish.inertialVelocity.z = .20;
  fish.update(1 / 120, bounds);
  assert.ok(fish.velocity.z > .18, 'first step preserves transverse inertia');
  for (let i = 0; i < 120; i++) fish.update(1 / 120, bounds);
  assert.ok(Math.abs(fish.inertialVelocity.z) < .03);
  t.diagnostic(JSON.stringify({ afterOneSecond: remaining }));
});

test('contact impulses dissipate full vector momentum and wall guard also stops sideways motion', () => {
  const a = openFish('ryukin', 1), b = openFish('ryukin', 2);
  a.position = { x: 0, y: 1, z: -.15 }; b.position = { x: 0, y: 1, z: .15 };
  a.velocity = a.inertialVelocity = { x: .2, y: 0, z: .15 };
  b.velocity = b.inertialVelocity = { x: .2, y: 0, z: -.15 };
  const energy = () => [a, b].reduce((e, f) => e + f.water.effectiveMass
    * (f.velocity.x ** 2 + f.velocity.y ** 2 + f.velocity.z ** 2), 0);
  const before = energy(), physics = new TankPhysics();
  const n = fishContact(a, b).normal;
  const tangent = { x: n.z, y: 0, z: -n.x };
  const tangential = f => f.velocity.x * tangent.x + f.velocity.z * tangent.z;
  const beforeTangent = tangential(a);
  physics.resolve(bounds, [a, b], true);
  assert.ok(energy() < before);
  assert.ok(fishContact(a, b).gap >= -.0001);
  assert.ok(Math.abs(tangential(a) - beforeTangent) < 1e-9,
    'momentum tangent to the curved contact surface is preserved');
  const fish = openFish();
  fish.position.z = fish.collisionLimits.front - .0001;
  fish.inertialVelocity.z = .6;
  fish.update(1 / 120, bounds);
  assert.ok(fish.position.z <= fish.collisionLimits.front);
  assert.ok(fish.velocity.z < .001);
});

test('braking raises the chest fins and pitch; hovering gains height with a level body', () => {
  const fish = openFish();
  fish.speed = .7; fish.inertialVelocity.x = .7;
  fish.gliding = true; fish.gaitTime = 10;
  for (let i = 0; i < 90; i++) fish.update(1 / 120, bounds);
  assert.ok(fish.finSpread > 1.2);
  assert.ok(fish.brakePitchOffset > .01 && fish.pitch > .005);
  const hover = openFish('angelfish');
  hover.target.y += .15;
  hover.speed = .07; hover.inertialVelocity.x = .07;
  hover.gliding = true; hover.gaitTime = 10;
  for (let i = 0; i < 120; i++) hover.update(1 / 120, bounds);
  assert.ok(hover.position.y > 1);
  assert.ok(Math.abs(hover.pitch) < .025);
});

test('feeding follows freeze, C preparation, burst, and interrupts safely without clock drift', () => {
  const drive = new SwimDrive(() => .5, 1), target = {};
  drive.notice(target);
  const states = [], preparations = [];
  for (let i = 0; i < 120; i++) {
    drive.update(1 / 120, input);
    if (states.at(-1) !== drive.state) states.push(drive.state);
    if (drive.state === 'notice_freeze' || drive.state === 'c_start_prep') assert.equal(drive.effort, 0);
    preparations.push(drive.preparation);
  }
  assert.deepEqual(states.slice(0, 3), ['notice_freeze', 'c_start_prep', 'burst']);
  assert.ok(Math.max(...preparations) > .9);
  const paused = JSON.stringify(drive);
  drive.update(0, input);
  assert.equal(JSON.stringify(drive), paused);
  const cooldown = drive.cooldown;
  drive.notice({});
  assert.equal(drive.cooldown, cooldown, 'changing target does not grant another free kick');
  drive.notice(null);
  for (let i = 0; i < 240; i++) drive.update(1 / 120, { ...input, age: 2 });
  assert.equal(drive.preparation, 0); assert.equal(drive.remaining, 0);
  assert.ok(drive.effort < .001);
  for (const obstruction of [{ wallFactor: .4 }, { encounter: .8 }, { crowd: .8 }, { orbit: true }]) {
    const blocked = new SwimDrive(() => .5, 1);
    blocked.notice(target);
    for (let i = 0; i < 120; i++) blocked.update(1 / 120, { ...input, ...obstruction });
    assert.equal(blocked.effort, 0);
    assert.notEqual(blocked.state, 'burst');
  }
});

test('actual mouth positions follow every catalog model through recoil, pitch, roll and yaw', () => {
  for (const preset of AQUARIUM_PRESETS) {
    const fish = createAquariumFish(preset, new THREE.Vector3(2, .8, -.3), 1.3);
    try {
      for (let i = 0; i < 90; i++) {
        fish.motion.update(1 / 120, { x: 6 });
        fish.motion.pitch = .20; fish.motion.roll = .08;
        fish.syncAnimation(fish.motion.age, 1);
        fish.group.updateMatrixWorld(true);
        const actual = fish.mouth.getWorldPosition(new THREE.Vector3());
        const expected = fish.motion.mouthPosition();
        assert.ok(actual.distanceTo(new THREE.Vector3(expected.x, expected.y, expected.z)) < 1e-6, preset.id);
      }
    } finally { fish.dispose(); }
  }
});

test('3D vertical spine curvature arches smoothly during climbs and preserves 3D arc length', () => {
  const fish = openFish('koi');
  fish.target = { x: 4, y: 3.2, z: 0 };
  let maxPitchBend = 0;
  for (let i = 0; i < 120 * 2; i++) {
    fish.update(1 / 120, bounds);
    maxPitchBend = Math.max(maxPitchBend, Math.abs(fish.pitchBend));
  }
  assert.ok(maxPitchBend > .03, `climb develops vertical spine arch (${maxPitchBend})`);
  const points = midline(fish.poseAngles, fish.pitchBend);
  assert.ok(points.some(p => Math.abs(p.y) > .01), '3D midline curves vertically');
  for (let i = 1; i < points.length; i++) {
    const d = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y, points[i].z - points[i - 1].z);
    assert.ok(Math.abs(d - .14) < 1e-12, '3D spine arc length is preserved');
  }
});

test('agile turning initiates active steering flexion and carves turns responsively across species', () => {
  for (const species of ['ryukin', 'koi', 'neon', 'angelfish', 'discus', 'butterfly', 'anthias']) {
    const fish = openFish(species);
    fish.target = { x: -2, y: 1, z: 6 }; // 90-degree turn
    let quarterTurnTime = Infinity, maxTurnBend = 0;
    for (let i = 0; i < 120 * 3; i++) {
      fish.update(1 / 120, bounds);
      maxTurnBend = Math.max(maxTurnBend, Math.abs(fish.poseAngles[BODY_COUNT - 1]));
      if (fish.yaw >= .85 && quarterTurnTime === Infinity) quarterTurnTime = (i + 1) / 120;
    }
    assert.ok(quarterTurnTime < 1.6, `${species} turns nimbly (${quarterTurnTime}s)`);
    assert.ok(maxTurnBend > .18, `${species} bends its spine into the turn (${maxTurnBend})`);
  }
  assert.ok(swimSpecies('anthias').baseBeat < 12 && swimSpecies('butterfly').pectoralDrive > .5);
});

test('deep U-turns form a continuous crescent arc, bell-shaped yaw whip, and anchored posterior pivot', () => {
  for (const species of ['ryukin', 'koi', 'angelfish', 'neon']) {
    const fish = openFish(species);
    fish.drive.nextDart = Infinity;
    fish.position = { x: 0, y: 1, z: 0 };
    for (let i = 0; i < 60; i++) fish.update(1 / 120, bounds);
    const zStart = fish.position.z;
    fish.target = { x: -8, y: 1, z: 1.5 }; // ~169° U-turn toward +z (positive yaw)
    let peakYawRate = 0, peakBodyBend = 0, peakTailBend = 0, maxTailBend = 0, peakUncoil = 0;
    let peakPose = null, minPeduncleZ = Infinity;
    const rates = [];
    for (let i = 0; i < 120 * 2.5; i++) {
      fish.update(1 / 120, bounds);
      rates.push(Math.abs(fish.yawRate));
      peakYawRate = Math.max(peakYawRate, Math.abs(fish.yawRate));
      peakUncoil = Math.max(peakUncoil, fish.uncoilBoost);
      const bodyEnd = Math.abs(fish.poseAngles[BODY_COUNT - 1]);
      const tailTip = Math.abs(fish.poseAngles.at(-1));
      maxTailBend = Math.max(maxTailBend, tailTip);
      if (bodyEnd > peakBodyBend) {
        peakBodyBend = bodyEnd;
        peakTailBend = tailTip;
        peakPose = [...fish.poseAngles];
      }
      const line = midline(fish.poseAngles, fish.pitchBend);
      const ped = line[11];
      const worldPedZ = fish.position.z + (ped.x * Math.sin(fish.yaw) + ped.z * Math.cos(fish.yaw)) * fish.scale;
      minPeduncleZ = Math.min(minPeduncleZ, worldPedZ - zStart);
    }
    assert.ok(peakBodyBend > .55, `${species}: deep U-turn exceeds old 0.52 rad hinge cap (${peakBodyBend})`);
    assert.ok(peakTailBend > peakBodyBend + .02 && maxTailBend > peakBodyBend + .04,
      `${species}: crescent arc continues smoothly into tail (${peakBodyBend} -> ${peakTailBend}, peak ${maxTailBend})`);
    assert.ok(Math.abs(peakPose[4]) > .12 && Math.abs(peakPose[8]) > Math.abs(peakPose[4]) + .12,
      `${species}: trunk bends progressively from behind head rather than hinging at belly`);
    const meanActiveRate = rates.filter(r => r > .25).reduce((a, b) => a + b, 0) / Math.max(1, rates.filter(r => r > .25).length);
    assert.ok(peakYawRate > meanActiveRate * 1.28, `${species}: bell-shaped yaw whip avoids flat turntable speed (${peakYawRate} vs ${meanActiveRate})`);
    assert.ok(minPeduncleZ > -.62 * fish.scale, `${species}: posterior pivot prevents outward baseball-bat tail swing (${minPeduncleZ})`);
    assert.ok(peakUncoil > .03, `${species}: straightening crescent releases uncoil recovery boost (${peakUncoil})`);
  }
});
