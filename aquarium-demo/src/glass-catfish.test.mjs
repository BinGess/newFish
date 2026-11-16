import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AQUARIUM_PRESETS, createAquariumFish } from './species-fish.js';
import { speciesProfile } from './species-anatomy.js';

test('glass catfish has internal bones, four tapered barbels and translucent skin without opaque shadows', () => {
  const preset = AQUARIUM_PRESETS.find(p => p.id === 'glasscatfish');
  const fish = createAquariumFish(preset, new THREE.Vector3(), 0);
  try {
    assert.equal(fish.body.material.transparent, true);
    assert.equal(fish.body.material.depthWrite, false);
    assert.equal(fish.body.castShadow, false);
    const skeleton = fish.group.getObjectByName('internal-skeleton');
    assert.ok(skeleton?.isSkinnedMesh);
    // Check the internal skeleton against the cross sections, including the
    // rear vertebrae where the transparent body becomes very thin.
    const positions = skeleton.geometry.attributes.position;
    for (let i = 0; i < positions.count; i += 13) {
      const x = positions.getX(i), [h, w, cy] = speciesProfile(preset.id, x);
      assert.ok(Math.abs(positions.getY(i) - cy) < h + .013, `bone y at ${x}`);
      assert.ok(Math.abs(positions.getZ(i)) < w, `bone z at ${x}`);
    }
    const barbels = fish.group.children.filter(m => m.name === 'barbel');
    assert.equal(barbels.length, 4);
    for (const barbel of barbels) {
      const p = barbel.geometry.attributes.position;
      const first = new THREE.Vector3().fromBufferAttribute(p, 0);
      const last = new THREE.Vector3().fromBufferAttribute(p, p.count - 7);
      assert.ok(first.distanceTo(last) > .65);
      assert.ok(Math.abs(last.y) + .05 < preset.finHeight);
      const radiusAt = row => new THREE.Vector3().fromBufferAttribute(p, row*7)
        .distanceTo(new THREE.Vector3().fromBufferAttribute(p, row*7+3)) / 2;
      assert.ok(radiusAt(36) < radiusAt(0)*.25, 'fine barbel tip');
    }
    const anal = fish.fins.find(f => f.name === 'anal');
    anal.geometry.computeBoundingBox();
    assert.ok(anal.geometry.boundingBox.max.x > .15 && anal.geometry.boundingBox.min.x < -.90,
      'continuous anal fringe runs to the peduncle');
    fish.rig.update(1.7, .85, .45);
    fish.group.updateMatrixWorld(true);
    const body = fish.body, bones = skeleton.geometry.attributes;
    for (let i = 0; i < bones.position.count; i += 139) {
      // A marker in the body rig must match every animated interior point.
      const marker = fish.rig.skin(new THREE.BufferGeometry().setAttribute('position',
        new THREE.Float32BufferAttribute(new THREE.Vector3().fromBufferAttribute(bones.position, i).toArray(), 3)),
      body.material);
      fish.group.add(marker); fish.group.updateMatrixWorld(true);
      assert.ok(marker.getVertexPosition(0, new THREE.Vector3())
        .distanceTo(skeleton.getVertexPosition(i, new THREE.Vector3())) < 1e-6);
      fish.group.remove(marker); marker.geometry.dispose();
    }
  } finally { fish.dispose(); }
});
