import test from 'node:test';
import assert from 'node:assert/strict';
import { midline, bodyAngles, spineWeights, SPINE_STATIONS, SwimKinematics, BODY_COUNT, softAngle } from './swim-kinematics.js';
import { swimSpecies } from './swim-species.js';
import { SwimMotion } from './swim-motion.js';
import { TankPhysics, fishContact } from './tank-physics.js';

test('midline preserves arc length through extreme swimming and turning', () => {
  for (let phase = 0; phase < 7; phase += .07) {
    const angles = bodyAngles(phase, 1.2, [], .52);
    while (angles.length < SPINE_STATIONS.length) angles.push(.8);
    const points = midline(angles);
    for (let i = 1; i < points.length; i++) {
      assert.ok(Math.abs(Math.hypot(points[i].x - points[i - 1].x,
        points[i].z - points[i - 1].z) - .14) < 1e-12);
    }
  }
});

test('four-influence skinning has continuous derivatives at internal stations', () => {
  const vector = x => {
    const values = Array(SPINE_STATIONS.length).fill(0), b = spineWeights(x);
    b.indices.forEach((j, i) => { values[j] += b.weights[i]; });
    return values;
  };
  const h = 1e-5;
  for (const x of SPINE_STATIONS.slice(1, -1)) {
    const a = vector(x - h), b = vector(x), c = vector(x + h);
    assert.ok(b.every((v, i) => Math.abs((v - a[i]) / h - (c[i] - v) / h) < .003));
  }
});

function motion(id = 0) {
  return new SwimMotion({ x: (id - 2.5) * 1.5, y: .5 + (id % 2), z: 0 },
    { id, phase: id * .8, random: () => .5, currentStrength: 0 });
}

test('physics, gait and passive tail match at 30, 60, 144 and irregular FPS', () => {
  const run = frames => {
    const m = motion();
    for (const dt of frames) m.update(dt, { x: 7 });
    return [m.position.x, m.position.z, m.yaw, m.phase, m.stroke, ...m.poseAngles];
  };
  const reference = run(Array(120 * 12).fill(1 / 120));
  for (const fps of [30, 60, 144]) {
    assert.ok(run(Array(fps * 12).fill(1 / fps)).every((v, i) => Math.abs(v - reference[i]) < 1e-10));
  }
  const jitter = Array.from({ length: 720 }, (_, i) => i % 2 ? .024 : (1 / 30 - .024));
  assert.ok(run(jitter).every((v, i) => Math.abs(v - reference[i]) < 1e-10));
});

test('render interpolation is continuous, read-only and separate from simulation', () => {
  const m = motion();
  m.update(1 / 120, { x: 7 });
  const before = JSON.stringify(m.captureRender());
  const a = m.renderSample(0), b = m.renderSample(1), half = m.renderSample(.5);
  assert.equal(half.position.x, (a.position.x + b.position.x) / 2);
  assert.notEqual(half.position, m.position);
  assert.equal(JSON.stringify(m.captureRender()), before);
  m.position.x = 2;
  m.resetInterpolation();
  assert.equal(m.renderSample(0).position.x, 2);
});

test('all six species carry a visible wave to the tail tip while keeping the head steady', () => {
  for (const species of ['ryukin', 'vermilion', 'ink', 'angelfish', 'neon', 'koi']) {
    const config = swimSpecies(species), rig = new SwimKinematics(0, config);
    let rootEnergy = 0, tipEnergy = 0, head = 0;
    for (let i = 0; i < 1200; i++) {
      const pose = rig.update(1 / 120, 0, .24, .82,
        i / 120 * config.baseBeat, .8 * config.undulation, []);
      if (i < 240) continue;
      rootEnergy += pose[BODY_COUNT - 1] ** 2;
      tipEnergy += pose.at(-1) ** 2;
      head = Math.max(head, Math.abs(pose[0]));
    }
    assert.ok(tipEnergy > rootEnergy * .45, `${species}: the free tail remains alive`);
    assert.ok(tipEnergy < rootEnergy * 4, `${species}: tail energy remains bounded`);
    assert.ok(head < .01, `${species}: the head remains steady`);
  }
});

test('released tail retains a continuous elastic motion and settles during a long glide', () => {
  for (const species of ['ryukin', 'angelfish', 'neon', 'koi']) {
    const config = swimSpecies(species), rig = new SwimKinematics(0, config);
    for (let i = 0; i < 240; i++) rig.update(1 / 120, 0, .24, .82,
      i / 120 * config.baseBeat, .8 * config.undulation, []);
    const before = [...rig.angles], rateBefore = [...rig.rates];
    const paused = JSON.stringify(rig);
    rig.update(0, 0, .24, .82, 0, 0, []);
    assert.equal(JSON.stringify(rig), paused);
    rig.update(1 / 120, 0, .24, .82, 0, 0, []);
    assert.ok(rig.angles.slice(BODY_COUNT).some(a => Math.abs(a) > .001), species);
    assert.ok(rig.angles.slice(BODY_COUNT).every((a, i) =>
      Math.abs(a - before[BODY_COUNT + i]) < .04), `${species}: no release snap`);
    assert.ok(rateBefore.some(r => Math.abs(r) > .001));
    for (let i = 0; i < 600; i++) rig.update(1 / 120, 0, .24, .82, 0, 0, []);
    assert.ok(rig.angles.every(a => Math.abs(a) < .0001), `${species}: settles in flow`);
  }
});

test('tail attachment carries turns without a hinge while the free tip remains elastic', () => {
  for (const species of ['ryukin', 'vermilion', 'ink', 'angelfish', 'neon', 'koi', 'glasscatfish', 'discus']) {
    const config = swimSpecies(species), rig = new SwimKinematics(0, config);
    let maximumJoin = 0, elasticLag = 0;
    for (let i = 0; i < 120 * 20; i++) {
      const t = i / 120, yaw = .7 * Math.sin(t * .7);
      const turn = Array.from({ length: BODY_COUNT }, (_, j) =>
        .52 * Math.sin(t * .7) * (j / (BODY_COUNT - 1)) ** 2);
      const pose = rig.update(1 / 120, yaw, .24, .82,
        t * config.baseBeat, .85 * config.undulation, turn);
      if (i < 240) continue;
      maximumJoin = Math.max(maximumJoin, Math.abs(pose[BODY_COUNT] - pose[BODY_COUNT - 1]));
      elasticLag = Math.max(elasticLag, Math.abs(rig.rates.at(-1)));
    }
    assert.ok(maximumJoin < (species === 'neon' ? .08 : .055),
      `${species}: tail attachment angle gap ${maximumJoin}`);
    assert.ok(elasticLag > .1, `${species}: free edge must keep moving independently`);
  }
});

test('strong bends encounter smooth resistance instead of a flat angular stop', () => {
  const h = 1e-5;
  for (const [start, limit] of [[.38, .52], [.60, .78], [.70, .95], [.82, 1.05]]) {
    for (const sign of [-1, 1]) {
      const at = softAngle(sign * start, start, limit);
      const left = (at - softAngle(sign * start - h, start, limit)) / h;
      const right = (softAngle(sign * start + h, start, limit) - at) / h;
      assert.ok(Math.abs(left - right) < 1e-6, 'no velocity kink at tissue resistance');
      const slope = (softAngle(sign * limit + h, start, limit)
        - softAngle(sign * limit - h, start, limit)) / (2 * h);
      assert.ok(slope > .1 && slope < 1, 'joint continues moving through strong bends');
      assert.ok(Math.abs(softAngle(sign * limit * 3, start, limit)) <= limit);
    }
  }
});

test('independent fin rhythm freezes on pause and interpolates consistently across display rates', () => {
  const run = fps => {
    const m = new SwimMotion({ x: 0, y: 1, z: 0 }, {
      random: () => .5, speciesConfig: swimSpecies('neon'), currentStrength: 0,
    });
    for (let i = 0; i < fps * 8; i++) m.update(1 / fps, { x: 7 });
    const before = m.captureRender();
    m.update(0, { x: 7 });
    assert.deepEqual(m.captureRender(), before);
    const a = m.renderSample(0), b = m.renderSample(1), half = m.renderSample(.5);
    assert.equal(half.finPhase, (a.finPhase + b.finPhase) / 2);
    assert.ok(b.finPhase - a.finPhase < b.phase - a.phase,
      'thin fins keep a slower water rhythm than fast tailbeats');
    return [m.finPhase, m.finFlow, m.pectoralPhase, ...m.poseAngles];
  };
  const reference = run(120);
  for (const fps of [30, 60, 144]) assert.ok(run(fps).every((v, i) => Math.abs(v - reference[i]) < 1e-10));
});

test('six fish remain finite, separated and smooth through three minutes', () => {
  const fish = Array.from({ length: 6 }, (_, i) => motion(i));
  const physics = new TankPhysics(), bounds = { x: 7 };
  physics.reconcile(bounds, fish);
  let maxTailStep = 0, maxStrokeStep = 0, minGap = Infinity, transitions = 0;
  for (let step = 0; step < 120 * 180; step++) {
    const old = fish.map(m => ({ angles: [...m.poseAngles], stroke: m.stroke, gliding: m.gliding }));
    physics.update(1 / 120, bounds, fish);
    for (let i = 0; i < fish.length; i++) {
      const m = fish[i];
      assert.ok([m.yaw, m.speed, m.position.x, m.position.y, m.position.z, ...m.poseAngles].every(Number.isFinite));
      maxTailStep = Math.max(maxTailStep, ...m.poseAngles.map((v, j) => Math.abs(v - old[i].angles[j])));
      maxStrokeStep = Math.max(maxStrokeStep, Math.abs(m.stroke - old[i].stroke));
      transitions += Number(m.gliding !== old[i].gliding);
      for (let j = i + 1; j < fish.length; j++) minGap = Math.min(minGap, fishContact(m, fish[j]).gap);
    }
  }
  assert.ok(transitions > 100);
  assert.ok(maxTailStep < .05, `tail step ${maxTailStep}`);
  assert.ok(maxStrokeStep < .025, `muscle step ${maxStrokeStep}`);
  assert.ok(minGap > -.0015, `minimum gap ${minGap}`);
});
