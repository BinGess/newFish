import test from 'node:test';
import assert from 'node:assert/strict';
import { SwimMotion } from './swim-motion.js';
import { SwimDrive } from './swim-drive.js';
import { TankPhysics, fishContact, bodyLimits } from './tank-physics.js';

const pellet = (x, y = .97, z = 0) => ({ mesh: { position: { x, y, z } }, eaten: false });
function swimmer(id = 1) {
  const fish = new SwimMotion({ x: -2, y: 1, z: 0 }, { phase: 0, random: () => .5, id, currentStrength: 0 });
  fish.collisionLimits = { x: 12, bottom: -3, top: 4, back: -8, front: 8 };
  fish.nextWander = Infinity;
  fish.target = { x: 10, y: 1, z: 0 };
  return fish;
}

test('food evokes a visible short acceleration, stronger tailbeats and a slow bite', t => {
  const fish = swimmer(), cruise = swimmer(), food = [pellet(1.5)];
  let peak = 0, cruisePeak = 0, peakBeat = 0, biteSpeed = null, maxVelocityStep = 0, previous = fish.speed;
  const states = new Set();
  for (let i = 0; i < 120 * 18; i++) {
    fish.update(1 / 120, { x: 12 }, [], food);
    cruise.update(1 / 120, { x: 12 });
    states.add(fish.drive.state);
    peak = Math.max(peak, fish.speed);
    cruisePeak = Math.max(cruisePeak, cruise.speed);
    peakBeat = Math.max(peakBeat, fish.beat);
    maxVelocityStep = Math.max(maxVelocityStep, Math.abs(fish.speed - previous));
    previous = fish.speed;
    if (fish.meals && biteSpeed === null) biteSpeed = fish.speed;
  }
  assert.ok(peak > cruisePeak * 1.6, `${peak} vs cruise ${cruisePeak}`);
  assert.ok(peakBeat > 8, `beat frequency ${peakBeat}`);
  assert.ok(food[0].eaten);
  assert.ok(biteSpeed < peak * .65, `${biteSpeed} vs peak ${peak}`);
  assert.ok(maxVelocityStep < .01);
  for (const state of ['notice_freeze', 'c_start_prep', 'burst', 'approach', 'swallow', 'cruise']) assert.ok(states.has(state), state);
  t.diagnostic(JSON.stringify({ peak, cruisePeak, peakBeat, biteSpeed, maxVelocityStep }));
});

test('burst requires alignment and clearance, and reaction times differ by fish', () => {
  const input = { age: 1, yawError: 0, pitchError: 0, mouthDistance: 2, wallFactor: 1, encounter: 0, crowd: 0, orbit: false, swallowing: false };
  const responseTimes = [];
  for (const id of [1, 2, 3]) {
    const drive = new SwimDrive(() => .5, id);
    drive.notice({});
    for (let i = 0; i < 120; i++) {
      drive.update(1 / 120, input);
      if (drive.state === 'burst') { responseTimes.push(i); break; }
    }
  }
  assert.equal(new Set(responseTimes).size, 3);
  for (const block of [{ yawError: 1.5 }, { wallFactor: .5 }, { encounter: .8 }, { mouthDistance: .3 }, { orbit: true }]) {
    const drive = new SwimDrive(() => .5, 1);
    drive.notice({});
    for (let i = 0; i < 240; i++) drive.update(1 / 120, { ...input, ...block });
    assert.equal(drive.effort, 0);
  }
});

test('lost food cancels the impulse and leaves no stale target', () => {
  const fish = swimmer(), food = [pellet(2)];
  for (let i = 0; i < 100; i++) fish.update(1 / 120, { x: 12 }, [], food);
  assert.ok(fish.drive.effort > .5);
  for (let i = 0; i < 240; i++) fish.update(1 / 120, { x: 12 });
  assert.equal(fish.dinner, null);
  assert.equal(fish.drive.state, 'cruise');
  assert.ok(fish.drive.effort < .001);
});

test('exploratory darts are brief and infrequent during normal cruising', () => {
  const drive = new SwimDrive(() => .5, 2);
  let seconds = 0, starts = 0, previous = 'cruise';
  for (let i = 0; i < 120 * 90; i++) {
    drive.update(1 / 120, { age: i / 120, yawError: 0, pitchError: 0,
      mouthDistance: Infinity, wallFactor: 1, encounter: 0, crowd: 0, orbit: false, swallowing: false });
    if (drive.state === 'dart') {
      seconds += 1 / 120;
      if (previous !== 'dart') starts++;
    }
    previous = drive.state;
  }
  assert.ok(starts >= 3 && starts <= 5);
  assert.ok(seconds > 2 && seconds < 5);
  assert.ok(drive.effort <= .32);
});

test('feeding timing and tail pose agree at 30, 60 and 144 FPS', () => {
  const run = fps => {
    const fish = swimmer(), food = [pellet(2)];
    for (let i = 0; i < fps * 8; i++) fish.update(1 / fps, { x: 12 }, [], food);
    return [fish.speed, fish.position.x, fish.phase, fish.drive.effort, fish.meals, ...fish.poseAngles];
  };
  const reference = run(120);
  for (const fps of [30, 60, 144]) assert.ok(run(fps).every((v, i) => Math.abs(v - reference[i]) < 1e-10));
});

test('six fish handle repeated falling food with bounded poses and body separation', t => {
  const fish = Array.from({ length: 6 }, (_, i) => new SwimMotion(
    { x: (i % 3 - 1) * 2.6, y: .6 + Math.floor(i / 3) * 1.2, z: i % 2 ? -.6 : .8 },
    { id: i + 1, phase: i % 3 === 2 ? Math.PI : 0, random: () => .5 }));
  const physics = new TankPhysics(), bounds = { x: 5 }, food = [];
  physics.reconcile(bounds, fish);
  let minGap = Infinity, maxPoseStep = 0, maxEffort = 0;
  for (let i = 0; i < 120 * 60; i++) {
    if ([120, 1440, 2880].includes(i)) {
      for (let j = 0; j < 12; j++) {
        const p = pellet((j % 4 - 1.5) * .32, 2.65 + (j % 3) * .1, (Math.floor(j / 4) - 1) * .3);
        p.sinkSpeed = .12;
        food.push(p);
      }
    }
    const poses = fish.map(f => [...f.poseAngles]);
    physics.update(1 / 120, bounds, fish, food);
    for (const p of food) p.mesh.position.y -= p.sinkSpeed / 120;
    for (let j = food.length - 1; j >= 0; j--) if (food[j].eaten || food[j].mesh.position.y < -1) food.splice(j, 1);
    fish.forEach((f, j) => {
      const limits = bodyLimits(f, bounds);
      assert.ok(Math.abs(f.position.x) <= limits.x + 1e-5);
      assert.ok(f.position.y >= limits.bottom - 1e-5 && f.position.y <= limits.top + 1e-5);
      assert.ok(f.position.z >= limits.back - 1e-5 && f.position.z <= limits.front + 1e-5);
      assert.ok(f.poseAngles.every(Number.isFinite));
      maxPoseStep = Math.max(maxPoseStep, ...f.poseAngles.map((v, k) => Math.abs(v - poses[j][k])));
      maxEffort = Math.max(maxEffort, f.drive.effort);
      for (let k = j + 1; k < fish.length; k++) minGap = Math.min(minGap, fishContact(f, fish[k]).gap);
    });
  }
  const meals = fish.reduce((sum, f) => sum + f.meals, 0);
  assert.ok(meals >= 8, `eaten ${meals} / 36 pellets`);
  assert.ok(minGap > -.0015, `gap ${minGap}`);
  assert.ok(maxPoseStep < .08, `pose step ${maxPoseStep}`);
  assert.ok(maxEffort > .6);
  t.diagnostic(JSON.stringify({ meals, minGap, maxPoseStep, maxEffort }));
});
