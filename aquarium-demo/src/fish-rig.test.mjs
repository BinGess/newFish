import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Goldfish, FISH_PRESETS } from './fish.js';
import { SPINE_STATIONS, spineWeights } from './fish-rig.js';
import { BODY_COUNT } from './swim-kinematics.js';

const vector = new THREE.Vector3();
const meshesOf = fish => fish.group.children.filter(child => child.isSkinnedMesh);
const pose = (fish, phase, stroke, bend = 0, turnAngles = null) => {
  fish.rig.update(phase, stroke, bend, turnAngles);
  fish.group.updateMatrixWorld(true);
};
function volume(mesh) {
  const index = mesh.geometry.index;
  const points = [];
  for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
    points.push(mesh.getVertexPosition(i, new THREE.Vector3()));
  }
  let result = 0;
  const cross = new THREE.Vector3();
  for (let i = 0; i < index.count; i += 3) {
    const a = points[index.getX(i)], b = points[index.getX(i + 1)], c = points[index.getX(i + 2)];
    result += a.dot(cross.crossVectors(b, c)) / 6;
  }
  return Math.abs(result);
}

test('weights stay normalized and continuous through each spine station', () => {
  for (let x = -3; x < 2; x += .001) {
    const { indices, weights } = spineWeights(x);
    assert.ok(indices.every(i => i >= 0 && i < SPINE_STATIONS.length));
    assert.ok(weights.every(w => w >= 0) && Math.abs(weights.reduce((a, b) => a + b) - 1) < 1e-12);
  }
  for (const station of SPINE_STATIONS) {
    const combined = x => {
      const blend = spineWeights(x);
      const weights = Array(SPINE_STATIONS.length).fill(0);
      blend.indices.forEach((j, k) => { weights[j] += blend.weights[k]; });
      return weights;
    };
    const before = combined(station - 1e-5), after = combined(station + 1e-5);
    assert.ok(before.every((value, i) => Math.abs(value - after[i]) < .00008));
  }
});

for (const preset of FISH_PRESETS) {
  test(`${preset.id}: rest shape and attachments survive translation, rotation and scaling`, () => {
    const fish = new Goldfish(preset, new THREE.Vector3(3, 1, -2), .7);
    try {
      fish.oralSurface.morphTargetInfluences[0] = 0;
      pose(fish, 0, 0);
      for (const mesh of meshesOf(fish)) {
        const positions = mesh.geometry.attributes.position;
        for (let i = 0; i < positions.count; i++) {
          mesh.getVertexPosition(i, vector);
          assert.ok(vector.distanceTo(new THREE.Vector3().fromBufferAttribute(positions, i)) < 1e-6);
        }
      }
      fish.group.position.set(-2, .7, 1);
      fish.group.rotation.set(.12, -1.2, .04);
      fish.group.scale.setScalar(.61);
      pose(fish, 2.1, .9, .05);
      // A head marker skinned at the mouth and the attached mouth must coincide.
      const marker = fish.rig.skin(new THREE.BufferGeometry().setAttribute('position',
        new THREE.Float32BufferAttribute([.914, -.038, 0], 3)), fish.body.material);
      fish.group.add(marker);
      fish.group.updateMatrixWorld(true);
      const mouthWorld = fish.mouth.getWorldPosition(new THREE.Vector3());
      marker.getVertexPosition(0, vector).applyMatrix4(marker.matrixWorld);
      assert.ok(vector.distanceTo(mouthWorld) < 1e-6, 'mouth remains on the head');
      const tail = fish.fins[0];
      const rootIndex = 24; // r=0, middle of the two-lobed membrane.
      const rootRest = new THREE.Vector3().fromBufferAttribute(tail.geometry.attributes.position, rootIndex);
      const rootMarker = fish.rig.skin(new THREE.BufferGeometry().setAttribute('position',
        new THREE.Float32BufferAttribute(rootRest.toArray(), 3)), fish.body.material);
      fish.group.add(rootMarker);
      fish.group.updateMatrixWorld(true);
      const root = tail.getVertexPosition(rootIndex, new THREE.Vector3());
      rootMarker.getVertexPosition(0, vector);
      assert.ok(root.distanceTo(vector) < 1e-6, 'tail and body share the root transform');
    } finally { fish.dispose(); }
  });

  test(`${preset.id}: active and gliding poses retain body volume and valid bounds`, () => {
    const fish = new Goldfish(preset, new THREE.Vector3(), 0);
    try {
      pose(fish, 0, 0);
      const restVolume = volume(fish.body);
      let activeRange = 0, glideRange = 0;
      for (const strength of [.9, .15]) {
        for (let frame = 0; frame < 24; frame++) {
          const sign = frame < 12 ? 1 : -1;
          pose(fish, frame / 24 * Math.PI * 2, strength, sign * .52,
            Array.from({ length: BODY_COUNT }, (_, i) => Math.max(0, (i - 2) / (BODY_COUNT - 3)) ** 2 * .52 * sign));
          const ratio = volume(fish.body) / restVolume;
          assert.ok(ratio > .97 && ratio < 1.03, `body volume ratio ${ratio}`);
          for (const mesh of meshesOf(fish)) {
            for (let i = 0; i < mesh.geometry.attributes.position.count; i += 13) {
              mesh.getVertexPosition(i, vector);
              assert.ok(vector.toArray().every(Number.isFinite));
              assert.ok(mesh.boundingBox.containsPoint(vector));
              assert.ok(mesh.boundingSphere.containsPoint(vector));
            }
          }
          // Measure straight-ahead stroke amplitude separately from steering,
          // since a gliding fish still needs a rear-body curve while turning.
          pose(fish, frame / 24 * Math.PI * 2, strength, 0);
          const angle = Math.abs(fish.rig.bones.slice(0, 4).reduce((sum, bone) => sum + bone.rotation.y, 0));
          if (strength > .5) activeRange = Math.max(activeRange, angle);
          else glideRange = Math.max(glideRange, angle);
          const headAngle = Math.abs(fish.rig.bones[0].rotation.y);
          assert.ok(headAngle <= fish.motion.speciesConfig.headRecoil * strength
            * fish.motion.undulation + 1e-12, 'recoil remains within species envelope');
        }
      }
      assert.ok(glideRange < activeRange * .4, 'gliding relaxes the trunk');
    } finally { fish.dispose(); }
  });
}
