import test from 'node:test';
import assert from 'node:assert/strict';
import { SwimMotion } from './swim-motion.js';
import { SwimKinematics, BODY_COUNT } from './swim-kinematics.js';
import { TankPhysics, predictFishEncounter, fishContact } from './tank-physics.js';
import { profileAt } from './fish-anatomy.js';
import { FISH_PRESETS } from './fish.js';
import * as THREE from 'three';
import { AQUARIUM_PRESETS, createAquariumFish } from './species-fish.js';

const fish = (id, x, z) => new SwimMotion({x, y:1, z}, {
  id, phase:0, random:()=>.5, currentStrength:0,
});

test('each fish senses pair geometry before any neighbour integrates', () => {
  const a=fish(1,-1,0), b=fish(2,1,0);
  const expected=predictFishEncounter(a,b);
  const readings=[];
  for(const f of [a,b]) f.step=function() {
    const peer=this===a?b:a;
    readings.push(this.encounters.get(peer));
    this.position.x+=.5;
  };
  new TankPhysics().update(1/120,{x:8},[a,b]);
  assert.equal(readings[0].gap,expected.gap);
  assert.equal(readings[1].gap,expected.gap);
  assert.equal(readings[1].normal.x,-readings[0].normal.x);
  assert.equal(a.encounters,null);
});

test('stationary overlap supplies pressure, without adding momentum', () => {
  const a=fish(1,0,-.12), b=fish(2,0,.12);
  a.velocity={x:0,y:0,z:0}; b.velocity={x:0,y:0,z:0};
  a.inertialVelocity={...a.velocity}; b.inertialVelocity={...b.velocity};
  new TankPhysics().resolve({x:8},[a,b],true);
  assert.ok(a.contactPressure>=.18 && b.contactPressure>=.18);
  assert.deepEqual(a.velocity,{x:0,y:0,z:0});
  assert.ok(fishContact(a,b).gap>-.0001);
});

test('contact flexes the free tail while preserving head and body; release settles', () => {
  const free=new SwimKinematics(), touched=new SwimKinematics();
  let a,b;
  for(let i=0;i<120;i++){
    a=free.update(1/120,0,.2,.82,0,0,[]);
    b=touched.update(1/120,0,.2,.82,0,0,[],0,0,.3);
  }
  assert.deepEqual(a.slice(0,BODY_COUNT),b.slice(0,BODY_COUNT));
  assert.ok(Math.abs(a.at(-1)-b.at(-1))>.25);
  assert.ok(Math.abs(a[BODY_COUNT]-b[BODY_COUNT])<.02);
  for(let i=0;i<240;i++) b=touched.update(1/120,0,.2,.82,0,0,[]);
  assert.ok(Math.abs(b.at(-1))<.0001);
  const paused=[...b];
  assert.deepEqual(touched.update(0,0,.2,.82,0,0,[],0,0,.3),paused);
});

test('small goldfish scale their cheek with the body and retain mouth/tail seams', () => {
  const full={...FISH_PRESETS[1],bodyHeight:1,bodyWidth:1};
  for(const p of FISH_PRESETS){
    const cheek=profileAt(.62,p);
    assert.ok(cheek[0]>profileAt(.75,p)[0]);
    assert.ok(profileAt(.34,p)[0]>cheek[0]);
    assert.deepEqual(profileAt(-.94,p).slice(0,2).map(v=>+v.toFixed(3)),
      [+( .04*p.bodyHeight).toFixed(3),+(.047*p.bodyWidth).toFixed(3)]);
    assert.ok(Math.abs(profileAt(.92,p)[0]-.038)<1e-10);
    if(p.id!=='ryukin'){
      assert.ok(Math.abs(cheek[0]/profileAt(.62,full)[0]-p.bodyHeight)<1e-10);
      assert.ok(Math.abs(cheek[1]/profileAt(.62,full)[1]-p.bodyWidth)<1e-10);
    }
  }
});

test('six real goldfish leave prolonged shared-point contacts without jumps', t => {
  const models=Array.from({length:6},(_,i)=>{
    const angle=i*Math.PI/3;
    const model=createAquariumFish(FISH_PRESETS[0],new THREE.Vector3(0,1,0),0);
    const original=model.motion;
    model.motion=new SwimMotion({x:Math.cos(angle)*2.4,y:1,z:Math.sin(angle)*2.1},{
      ...FISH_PRESETS[0],scale:original.scale,speciesConfig:original.speciesConfig,
      mouthLocal:original.mouthLocal,id:i+1,phase:angle+Math.PI,random:()=>.5,currentStrength:0,
    });
    const f=model.motion;
    f.tailCollision=original.tailCollision;
    f.velocity={x:0,y:0,z:0}; f.inertialVelocity={...f.velocity};
    f.target={x:0,y:1,z:0}; f.nextWander=Infinity; f.nextSocial=Infinity;
    return model;
  });
  const motions=models.map(m=>m.motion), physics=new TankPhysics(), bounds={x:4.8,activity:0};
  const runs=new Map(); let longest=0,maxMove=0,yields=0;
  const resolve=physics.resolve.bind(physics);
  physics.resolve=(bounds,fish,impulses,...args)=>{
    if(impulses)for(let i=0;i<fish.length;i++)for(let j=i+1;j<fish.length;j++){
      const key=`${i}:${j}`;
      const count=fishContact(fish[i],fish[j]).gap<0?(runs.get(key)||0)+1:0;
      runs.set(key,count); longest=Math.max(longest,count);
    }
    return resolve(bounds,fish,impulses,...args);
  };
  try{
    physics.reconcile(bounds,motions);
    for(let tick=0;tick<2160;tick++){
      const before=motions.map(f=>({...f.position}));
      physics.update(1/120,bounds,motions);
      motions.forEach((f,i)=>{
        maxMove=Math.max(maxMove,Math.hypot(...['x','y','z'].map(k=>f.position[k]-before[i][k])));
        yields+=+(f.yieldRoute && f.age<f.yieldUntil);
        assert.ok(Math.abs(f.poseAngles[0])<.015);
      });
    }
    assert.ok(yields>120);
    assert.ok(longest/120<7,`long contact ${longest/120}s`);
    assert.ok(maxMove<.02,`step ${maxMove}`);
    t.diagnostic(JSON.stringify({longestSeconds:longest/120,maxMove}));
  }finally{models.forEach(m=>m.dispose());}
});

test('six fish in a narrow portrait tank soften stroke amplitude, layer in 3D, and glide without collision bounces', t => {
  const ids = ['ryukin', 'vermilion', 'ink', 'angelfish', 'koi', 'discus'];
  const measure = (halfWidth, activity) => {
    const models = ids.map((id, i) => createAquariumFish(
      AQUARIUM_PRESETS.find(p => p.id === id),
      new THREE.Vector3(halfWidth > 4 ? (i - 2.5) * 2.0 : (i % 2 ? .7 : -.7), .3 + i * .35, (i % 3 - 1) * .8),
      i * 1.05,
    ));
    const motions = models.map(m => m.motion), physics = new TankPhysics();
    const bounds = { x: halfWidth, activity };
    let sumStroke = 0, maxBend = 0, velFlips = 0, maxStep = 0;
    const prevDisp = motions.map(() => ({ x: 0, y: 0, z: 0 }));
    try {
      physics.reconcile(bounds, motions);
      for (let step = 0; step < 120 * 16; step++) {
        const before = motions.map(m => ({ ...m.position }));
        physics.update(1 / 120, bounds, motions);
        motions.forEach((m, i) => {
          const dx = m.position.x - before[i].x, dy = m.position.y - before[i].y, dz = m.position.z - before[i].z;
          const mag = Math.hypot(dx, dy, dz);
          maxStep = Math.max(maxStep, mag);
          const prev = prevDisp[i], pMag = Math.hypot(prev.x, prev.y, prev.z);
          if (mag > .001 && pMag > .001 && (dx * prev.x + dy * prev.y + dz * prev.z) / (mag * pMag) < .15) velFlips++;
          prevDisp[i] = { x: dx, y: dy, z: dz };
          sumStroke += m.stroke;
          maxBend = Math.max(maxBend, Math.abs(m.turnBend));
        });
      }
      return {
        avgStroke: sumStroke / (120 * 16 * motions.length),
        maxBend,
        velFlips,
        maxStep,
        contactsPerSec: physics.contacts / 16,
      };
    } finally { models.forEach(m => m.dispose()); }
  };
  const portrait = measure(1.75, 0);
  const wide = measure(6.4, 1);
  assert.ok(portrait.avgStroke < wide.avgStroke * .72, `portrait softens tail stroke (${portrait.avgStroke} vs ${wide.avgStroke})`);
  assert.ok(portrait.maxBend < .76, `portrait restrains wide C-hooks (${portrait.maxBend})`);
  assert.ok(portrait.velFlips <= 3, `no rigid bounce jitter (${portrait.velFlips})`);
  assert.ok(portrait.maxStep < .018, `bounded step (${portrait.maxStep})`);
  assert.ok(portrait.contactsPerSec < 45, `calm collision rate (${portrait.contactsPerSec}/s)`);
  t.diagnostic(JSON.stringify({ portrait, wide }));
});
