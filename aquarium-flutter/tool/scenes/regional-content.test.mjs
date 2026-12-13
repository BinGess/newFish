import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, symlinkSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { regionalContent } from './regional-content.mjs';

test('Regional fish geometry, shaders, free access and scenery construct offline', async () => {
 const stage=mkdtempSync(resolve(tmpdir(),'regional-check-'));
 try {
  const demo=resolve('../aquarium-demo');
  cpSync(resolve(demo,'src'),resolve(stage,'src'),{recursive:true});
  symlinkSync(resolve(demo,'node_modules'),resolve(stage,'node_modules'),'dir');
  writeFileSync(resolve(stage,'package.json'),'{"type":"module"}');
  regionalContent(stage);
  const module = name=>import(pathToFileURL(resolve(stage,'src',name)).href);
  const {AQUARIUM_PRESETS,createAquariumFish}=await module('species-fish.js');
  const {createAccess}=await module('purchase-access.js');
  const {createScenery,SCENERIES,SCENERY_LIGHT}=await module('scenery.js');
  const access=createAccess(); access.replace({fish:[],scenery:[]});
  const THREE=await import(pathToFileURL(resolve(demo,'node_modules/three/build/three.module.js')).href);
  for(const id of ['butterfly','anthias']) {
   assert.ok(access.canUseFish(id));
   const preset=AQUARIUM_PRESETS.find(p=>p.id===id);
   const fish=createAquariumFish(preset,new THREE.Vector3(0,0,0),0);
   let meshes=0;
   fish.group.traverse(mesh=>{if(!mesh.isMesh)return; meshes++; const position=mesh.geometry.attributes.position; assert.ok(Array.from(position.array).every(Number.isFinite));});
   assert.ok(meshes>3);
   const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>'};
   fish.body.material.onBeforeCompile(shader);
   assert.equal(shader.uniforms.uRegional.value,preset.regional);
   fish.dispose();
  }
  for(const id of ['redSea','oasis']) {
   assert.ok(access.canUseScenery(id));
   assert.ok(SCENERIES.some(s=>s.id===id)); assert.equal(Object.keys(SCENERY_LIGHT[id]).length,8);
   const group=createScenery(id,{value:0},{value:1}); assert.ok(group.children.length>3);
   group.traverse(mesh=>{if(mesh.geometry)assert.ok(Array.from(mesh.geometry.attributes.position.array).every(Number.isFinite));});
  }
 } finally {rmSync(stage,{recursive:true,force:true});}
});
