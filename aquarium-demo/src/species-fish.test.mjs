import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AQUARIUM_PRESETS, NEW_SPECIES_PRESETS, createAquariumFish } from './species-fish.js';
import { speciesProfile } from './species-anatomy.js';
import { SwimMotion } from './swim-motion.js';
import { TankPhysics, bodyLimits, fishContact } from './tank-physics.js';

test('new species have distinct silhouettes and correct single tails / pelvic filaments', () => {
  const measurements = [];
  const ids = new Set();
  for (const preset of AQUARIUM_PRESETS) {
    const fish = createAquariumFish(preset, new THREE.Vector3(2, .8, -1), .8);
    ids.add(fish.id);
    try {
      if (preset.species === undefined) continue;
      const [h, w] = speciesProfile(preset.id, 0);
      measurements.push(h / w);
      assert.equal(fish.fins.filter(f => f.name === 'tail').length, 1);
      assert.equal(fish.group.children.filter(f => f.name === 'pelvic-filament').length, ['angelfish', 'discus'].includes(preset.id) ? 2 : 0);
      assert.equal(fish.group.children.filter(f => f.name === 'barbel').length,
        preset.id === 'glasscatfish' ? 4 : preset.id === 'koi' ? 2 : 0);
      fish.rig.update(0, 0); fish.group.updateMatrixWorld(true);
      for (const mesh of fish.group.children.filter(f => f.isSkinnedMesh)) {
        const positions = mesh.geometry.attributes.position;
        for (let i = 0; i < positions.count; i += 7) {
          const rest = new THREE.Vector3().fromBufferAttribute(positions, i);
          const posed = mesh.getVertexPosition(i, new THREE.Vector3());
          assert.ok(posed.distanceTo(rest) < 1e-6, `${preset.id} rest shape`);
        }
      }
      for (let i = 0; i < 20; i++) {
        fish.rig.update(i*.4, .9, Math.sin(i*.4)*.6); fish.group.updateMatrixWorld(true);
        for (const mesh of fish.group.children.filter(f => f.isSkinnedMesh)) {
          for (let j = 0; j < mesh.geometry.attributes.position.count; j += 23) {
            const vertex = mesh.getVertexPosition(j,new THREE.Vector3());
            assert.ok(vertex.toArray().every(Number.isFinite));
            assert.ok(mesh.boundingSphere.containsPoint(vertex), `${preset.id} moving bounds`);
          }
        }
      }
    } finally { fish.dispose(); }
  }
  assert.equal(ids.size, AQUARIUM_PRESETS.length);
  assert.ok(measurements[0] > 3.8 && measurements[1] < 1.6 && measurements[2] < 1.5);
});

test('new fin roots follow their attachment bones during a full turn', () => {
  for (const preset of NEW_SPECIES_PRESETS) {
    const fish = createAquariumFish(preset, new THREE.Vector3(1, .8, -.5), .6);
    try {
      fish.rig.update(2.1, .9, .6); fish.group.updateMatrixWorld(true);
      for (const fin of fish.fins) {
        // The first radial row is the embedded attachment, shared with a body marker.
        for (const i of [0, 10, 20, 30, 40]) {
          const root = new THREE.Vector3().fromBufferAttribute(fin.geometry.attributes.position, i);
          const marker = fish.rig.skin(new THREE.BufferGeometry().setAttribute('position',
            new THREE.Float32BufferAttribute(root.toArray(),3)),fish.body.material);
          fish.group.add(marker); fish.group.updateMatrixWorld(true);
          assert.ok(fin.getVertexPosition(i,new THREE.Vector3()).distanceTo(marker.getVertexPosition(0,new THREE.Vector3())) < 1e-6);
          fish.group.remove(marker); marker.geometry.dispose();
        }
      }
    } finally { fish.dispose(); }
  }
});

test('angelfish long sails and both streamer tips fit the declared tank clearance', () => {
  const preset = NEW_SPECIES_PRESETS.find(p => p.id === 'angelfish');
  const fish = createAquariumFish(preset, new THREE.Vector3(), 0);
  try {
    const streamers = fish.group.children.filter(m => m.name === 'pelvic-filament');
    const ends = streamers.map(m => {
      const p = m.geometry.attributes.position;
      return new THREE.Vector3().fromBufferAttribute(p, p.count - 7);
    });
    assert.ok(ends[0].distanceTo(ends[1]) > .2, 'paired streamers remain separate');
    for (const mesh of fish.group.children.filter(m => m.isSkinnedMesh)) {
      const p = mesh.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        assert.ok(Math.abs(p.getY(i)) + .04 < preset.finHeight,
          `${mesh.name || 'body'} retains membrane and pitching clearance`);
      }
    }
    const top = fish.fins.find(m => m.name === 'dorsal').geometry;
    const bottom = fish.fins.find(m => m.name === 'anal').geometry;
    top.computeBoundingBox(); bottom.computeBoundingBox();
    assert.ok(top.boundingBox.max.y > 1.5 && bottom.boundingBox.min.y < -1.4);
  } finally { fish.dispose(); }
});

test('species preserve their feeding response and have distinct tailbeat frequencies', t => {
  const result = [];
  for (const preset of NEW_SPECIES_PRESETS) {
    const fish = new SwimMotion({x:-2,y:1,z:0}, {...preset,scale:preset.size*.82,id:1,phase:0,random:()=>.5,currentStrength:0});
    fish.collisionLimits={x:10,bottom:-2,top:4,back:-4,front:4};
    fish.nextWander=Infinity; fish.target={x:8,y:1,z:0};
    const food=[{mesh:{position:{x:1.4,y:.97,z:0}},eaten:false}];
    let peak=0,beat=0; const states=new Set();
    for(let i=0;i<120*24;i++) {
      fish.update(1/120,{x:10},[],food); states.add(fish.drive.state);
      peak=Math.max(peak,fish.speed); beat=Math.max(beat,fish.beat);
    }
    assert.ok(food[0].eaten,`${preset.id} ate food`);
    assert.ok(states.has('burst')&&states.has('swallow'),preset.id);
    result.push({species:preset.id,peak,beat});
  }
  assert.ok(result[1].beat > result[0].beat*1.6);
  t.diagnostic(JSON.stringify(result));
});

test('six-species mixed tank stays separated through feeding and portrait resize', t => {
  const presets = ['ryukin', 'angelfish', 'neon', 'koi', 'glasscatfish', 'discus']
    .map(id => AQUARIUM_PRESETS.find(p => p.id === id));
  const fish = presets.map((preset,i) => new SwimMotion(
    {x:(i%3-1)*2.6,y:.55+Math.floor(i/3)*1.1,z:i%2?-.7:.9},
    {...preset,scale:preset.size*.82,id:i+1,phase:i%2?Math.PI:0,random:()=>.5}));
  const physics=new TankPhysics(), bounds={x:5}, food=[];
  physics.reconcile(bounds,fish);
  let minGap=Infinity, maxStep=0;
  for(let i=0;i<120*60;i++) {
    if(i===2400) {bounds.x=2.1; physics.reconcile(bounds,fish);}
    if([120,1800,3600].includes(i)) for(let j=0;j<12;j++)
      food.push({mesh:{position:{x:(j%4-1.5)*.3,y:2.6,z:(Math.floor(j/4)-1)*.3}},eaten:false});
    const before=fish.map(f=>[...f.poseAngles]);
    physics.update(1/120,bounds,fish,food);
    for(const p of food) p.mesh.position.y-=.12/120;
    for(let j=food.length-1;j>=0;j--) if(food[j].eaten||food[j].mesh.position.y< -1) food.splice(j,1);
    fish.forEach((f,j)=>{
      const limits=bodyLimits(f,bounds);
      assert.ok(Math.abs(f.position.x)<=limits.x+1e-5);
      assert.ok(f.position.y>=limits.bottom-1e-5&&f.position.y<=limits.top+1e-5);
      assert.ok(f.position.z>=limits.back-1e-5&&f.position.z<=limits.front+1e-5);
      assert.ok(f.poseAngles.every(Number.isFinite));
      maxStep=Math.max(maxStep,...f.poseAngles.map((v,k)=>Math.abs(v-before[j][k])));
      for(let k=j+1;k<fish.length;k++) minGap=Math.min(minGap,fishContact(f,fish[k]).gap);
    });
  }
  assert.ok(minGap>-.0015,`gap ${minGap}`);
  assert.ok(maxStep<.08,`pose step ${maxStep}`);
  assert.ok(fish.reduce((n,f)=>n+f.meals,0)>0);
  t.diagnostic(JSON.stringify({minGap,maxStep,meals:fish.map(f=>f.meals)}));
});
