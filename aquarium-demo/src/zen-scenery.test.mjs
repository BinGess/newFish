import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { zenFraming, updateZenView } from './zen-scenery.js';
import { AquariumEnvironment } from './environment.js';

test('reference stone garden retains isotropic image scale and in-bounds framing', () => {
  for (const [w, h] of [[393,852], [852,393], [834,1194], [1194,834],
    [1366,1024], [600,1194], [375,1194], [2400,1000]]) {
    const f = zenFraming(w / h);
    assert.ok(Math.abs(w / (2048 * f.width) / (h / (1918 * f.height)) - 1) < 1e-12);
    assert.ok(f.centerX - f.width / 2 >= .0199);
    assert.ok(f.centerX + f.width / 2 <= .9801);
    assert.ok(f.centerY - f.height / 2 >= .0199);
    assert.ok(f.centerY + f.height / 2 <= .9801);
  }
});

test('tablet includes stone crown, bridge and pavilion while wide phone retains the architecture', () => {
  for (const aspect of [4/3, 1194/834, 852/393, 2.4]) {
    const f = zenFraming(aspect);
    const anchors = [[.55,.24], [.82,.55]];
    if (aspect < 1.6) anchors.push([.25,.78], [.43,.89]);
    for (const [x, y] of anchors) {
      assert.ok(x >= f.centerX - f.width/2 && x <= f.centerX + f.width/2);
      assert.ok(y >= f.centerY - f.height/2 && y <= f.centerY + f.height/2,
        `${aspect}: ${x},${y} cropped`);
    }
  }
});

test('stone garden reuses its dynamic resources and camera uniforms across scene switches', () => {
  const environment = new AquariumEnvironment(new THREE.Scene());
  environment.setScenery('zen');
  const group = environment.sceneries.get('zen');
  const uniforms = group.userData.opticalUniforms;
  const leaves = group.getObjectByName('zen-flexible-reeds');
  const bubbles = group.getObjectByName('zen-rising-bubbles');
  assert.equal(uniforms.uTime, environment.time);
  assert.equal(leaves.material.uniforms.uTime, environment.time);
  assert.equal(bubbles.material.uniforms.uTime, environment.time);
  assert.equal(environment.surface.visible, false);
  assert.equal(environment.bubbleInstances.visible, false);
  assert.ok(environment.lightShafts.every(o => !o.visible));
  assert.ok(leaves.geometry.attributes.position.array.every(Number.isFinite));
  const camera = new THREE.PerspectiveCamera(39, 1194/834, .1, 100);
  updateZenView(group, camera, .3, .08, .5, { height: 1668, clientHeight: 834 });
  assert.equal(uniforms.uPixelHeight.value, 1668);
  assert.equal(uniforms.uPixelRatio.value, 2);
  assert.equal(uniforms.uZoom.value, .5);
  assert.ok(uniforms.uPan.value.length() > 0);
  for (const id of ['reef','garden','zen','reef','zen']) environment.setScenery(id);
  assert.equal(environment.sceneries.get('zen'), group);
  assert.equal(group.getObjectByName('zen-flexible-reeds'), leaves);
  environment.setScenery('reef');
  assert.equal(environment.surface.visible, false);
  assert.equal(environment.bubbleInstances.visible, false);
  assert.ok(environment.lightShafts.every(o => !o.visible));
});
