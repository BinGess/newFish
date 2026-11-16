import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TurnFollow } from './turn-follow.js';
import { Goldfish, FISH_PRESETS } from './fish.js';
import { SwimMotion } from './swim-motion.js';
import { BODY_COUNT } from './swim-kinematics.js';

test('turns propagate down the body in the correct world direction and settle after release', () => {
  for (const sign of [-1, 1]) {
    const follow = new TurnFollow(0);
    let yaw = 0;
    for (let frame = 0; frame < 360; frame++) {
      yaw += sign * .45 / 120;
      const angles = follow.update(yaw, .18, .82, 1 / 120);
      for (let i = 1; i < BODY_COUNT; i++) {
        assert.ok(sign * angles[i] >= sign * angles[i - 1]);
        assert.ok(Math.abs(angles[i]) <= .52);
      }
    }
    assert.ok(sign * follow.angles[BODY_COUNT - 1] > .30, 'tail shows a visible delayed heading');
    assert.ok(sign * follow.angles[2] < .16, 'front body stays restrained');
    const fish = new Goldfish(FISH_PRESETS[0], new THREE.Vector3(), 0);
    fish.group.rotation.y = -yaw;
    fish.rig.update(0, 0, follow.angles[BODY_COUNT - 1], follow.angles);
    fish.group.updateMatrixWorld(true);
    const nose = new THREE.Vector3(1, 0, 0).applyQuaternion(fish.rig.bones[0].getWorldQuaternion(new THREE.Quaternion()));
    const tail = new THREE.Vector3(1, 0, 0).applyQuaternion(fish.rig.bones[BODY_COUNT - 1].getWorldQuaternion(new THREE.Quaternion()));
    assert.ok(sign * (Math.atan2(nose.z, nose.x) - Math.atan2(tail.z, tail.x)) > .30,
      'tail stays behind the nose heading instead of leading it');
    fish.dispose();
    for (let frame = 0; frame < 600; frame++) follow.update(yaw, .18, .82, 1 / 120);
    assert.ok(follow.angles.every(a => Math.abs(a) < .0001), 'body straightens after the turn');
  }
});

test('crossing pi and reversing steering never snaps the backbone', () => {
  const follow = new TurnFollow(3.1);
  let yaw = 3.1, previous = [...follow.angles], maxStep = 0;
  for (let i = 0; i < 1200; i++) {
    yaw += (i < 600 ? .48 : -.48) / 120;
    const wrapped = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    const angles = follow.update(wrapped, .14, .82, 1 / 120);
    maxStep = Math.max(maxStep, ...angles.map((a, j) => Math.abs(a - previous[j])));
    previous = [...angles];
  }
  assert.ok(maxStep < .009, `max station jump ${maxStep}`);
  assert.ok(follow.angles[BODY_COUNT - 1] < -.30);
});

test('real steering and delayed bend match at 30, 60 and 120 render frames per second', () => {
  const run = fps => {
    const motion = new SwimMotion({ x: 0, y: 1, z: 0 }, { random: () => .5, currentStrength: 0 });
    motion.collisionLimits = { x: 20, bottom: -8, top: 8, back: -20, front: 20 };
    motion.nextWander = Infinity;
    motion.target = { x: -10, y: 1, z: 10 };
    for (let i = 0; i < fps * 6; i++) motion.update(1 / fps, { x: 20 });
    return [motion.yaw, ...motion.turnAngles, motion.position.x, motion.position.z];
  };
  const reference = run(120);
  for (const fps of [30, 60]) assert.ok(run(fps).every((a, i) => Math.abs(a - reference[i]) < 1e-10));
});
