import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { reefFraming, updateReefView } from './reef-scenery.js';
import { AquariumEnvironment } from './environment.js';

test('sand lantern reference has isotropic in-bounds framing across phone and tablet windows', () => {
  for (const [w,h] of [[393,852],[852,393],[834,1194],[1194,834],
    [1366,1024],[600,1194],[375,1194],[2400,1000]]) {
    const f = reefFraming(w/h);
    assert.ok(Math.abs(w/(2048*f.width)/(h/(1918*f.height))-1) < 1e-12);
    for (const [center,extent] of [[f.centerX,f.width],[f.centerY,f.height]]) {
      assert.ok(center-extent/2 >= .0199);
      assert.ok(center+extent/2 <= .9801);
    }
  }
});

test('wide lantern framing retains the tree, lantern and rear rock; tablets also retain the surface', () => {
  const portrait = reefFraming(393/852);
  assert.ok(.28 > portrait.centerX-portrait.width/2);
  assert.ok(.415 < portrait.centerX+portrait.width/2);
  for (const aspect of [4/3,1194/834,852/393,2.4]) {
    const f = reefFraming(aspect);
    const anchors = [[.28,.75],[.415,.48],[.71,.50]];
    if (aspect < 1.6) anchors.push([.5,.85]);
    for (const [x,y] of anchors) {
      assert.ok(x >= f.centerX-f.width/2 && x <= f.centerX+f.width/2);
      assert.ok(y >= f.centerY-f.height/2 && y <= f.centerY+f.height/2,
        `${aspect}: ${x},${y} cropped`);
    }
  }
});

test('lantern motion, camera and depth resources survive repeated scene switches without artificial beams', () => {
  const environment = new AquariumEnvironment(new THREE.Scene());
  environment.setScenery('reef');
  const group = environment.sceneries.get('reef');
  const uniforms = group.userData.opticalUniforms;
  const relief = group.getObjectByName('reef-photographic-relief');
  const bubbles = group.getObjectByName('reef-rising-bubbles');
  assert.equal(relief.material.uniforms.uTime, environment.time);
  assert.equal(bubbles.material.uniforms.uTime, environment.time);
  assert.ok(bubbles.geometry.attributes.position.array.every(Number.isFinite));
  const camera = new THREE.PerspectiveCamera(39,1194/834,.1,100);
  updateReefView(group,camera,.3,.08,.5,{height:1668,clientHeight:834});
  assert.equal(uniforms.uPixelHeight.value,1668);
  assert.equal(uniforms.uPixelRatio.value,2);
  assert.equal(uniforms.uZoom.value,.5);
  assert.ok(uniforms.uPan.value.length() > 0);
  for (const id of ['zen','garden','reef','garden','reef']) environment.setScenery(id);
  assert.equal(environment.sceneries.get('reef'),group);
  assert.equal(group.getObjectByName('reef-rising-bubbles'),bubbles);
  assert.equal(environment.surface.visible,false);
  assert.equal(environment.bubbleInstances.visible,false);
  assert.ok(environment.lightShafts.every(o => !o.visible));
});
