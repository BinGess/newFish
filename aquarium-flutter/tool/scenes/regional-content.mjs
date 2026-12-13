import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
// Apply only to the build staging directory; shared renderer sources stay intact.
export function regionalContent(stage) {
 const edit = (name, fn) => { const p=resolve(stage,'src',name); writeFileSync(p,fn(readFileSync(p,'utf8'))); };
 edit('species-fish.js', s => s.replace('export const AQUARIUM_PRESETS =', `NEW_SPECIES_PRESETS.push(
 { ...NEW_SPECIES_PRESETS[0], id:'butterfly', name:'红海蝶鱼', size:.82, bodyHeight:1.25, finHeight:1.18, bodyHalfLength:.85, speciesConfig:swimSpecies('butterfly'), fin:'#e9bd36', iris:'#30251b', regional:1 },
 { ...NEW_SPECIES_PRESETS[1], id:'anthias', name:'琴尾花鲈', size:.78, bodyHeight:.40, finHeight:.58, cruiseMultiplier:1.45, speciesConfig:swimSpecies('anthias'), fin:'#e88747', iris:'#8c448a', regional:2 }
);
export const AQUARIUM_PRESETS =`).replace('uniform float uSpecies;', 'uniform float uSpecies; uniform float uRegional;').replace('vec3 speciesPigment(vec3 p) {', `vec3 speciesPigment(vec3 p) {
 if(uRegional>.5 && uRegional<1.5) {
  vec3 gold=mix(vec3(.98,.52,.035),vec3(1.,.88,.27),smoothstep(-.6,.4,p.y));
  float band=1.-smoothstep(.18,.35,abs(sin((p.x+p.y*.7)*19.)));
  gold=mix(gold,vec3(.18,.13,.045),band*.72);
  float mask=exp(-pow((p.x-.63)/.10,4.));
  return mix(gold,vec3(.025,.022,.025),mask);
 }
 if(uRegional>1.5) {
  vec3 orange=mix(vec3(1.,.55,.13),vec3(.83,.19,.055),smoothstep(-.25,.25,p.y));
  float stripe=exp(-pow((p.y-p.x*.16+.02)/.035,2.));
  return mix(orange,vec3(.61,.20,.66),stripe*.7);
 }`).replaceAll('shader.uniforms.uSpecies =', 'shader.uniforms.uRegional = { value: preset.regional || 0 };\n    shader.uniforms.uSpecies =').replace('uSpread: uniforms.spread,', 'uRegional: { value: preset.regional || 0 }, uSpread: uniforms.spread,'));
 edit('species-anatomy.js', s=>s.replace('export function speciesProfile', `PROFILES.butterfly = PROFILES.angelfish.map(([x,h,w,y])=>[x,h*.92,w*1.1,y]);
PROFILES.anthias = PROFILES.neon.map(([x,h,w,y])=>[x,h*1.35,w*1.1,y]);
export function speciesProfile`).replace('export function speciesFin(species, kind, side = 1) {', `export function speciesFin(species, kind, side = 1) {
 species = species === 'butterfly' ? 'discus' : species === 'anthias' ? 'neon' : species;`));
 edit('species-fish.js', s=>s.replace("if (preset.id !== 'neon' && preset.id !== 'glasscatfish')", "if (!preset.regional && preset.id !== 'neon' && preset.id !== 'glasscatfish')"));
 edit('purchase-access.js', s=>s.replace("['ryukin', 'vermilion', 'ink']","['ryukin', 'vermilion', 'ink', 'butterfly', 'anthias']").replace("['garden']","['garden', 'redSea', 'oasis']"));
 edit('scenery.js', s=>s.replace("export const SCENERIES = Object.freeze([",`export const SCENERIES = Object.freeze([
 {id:'redSea',name:'红海珊瑚'}, {id:'oasis',name:'沙漠绿洲'},`).replace('export const SCENERY_LIGHT = {',`export const SCENERY_LIGHT = {
 redSea: {fog:'#377d91',nightFog:'#101e38',sky:'#d1f2f3',ground:'#7e8990',sun:'#fff1d6',rim:'#87e9ed',fill:'#def8ff',water:'#9ddbdd'},
 oasis: {fog:'#658777',nightFog:'#152c2a',sky:'#f5edce',ground:'#9b7955',sun:'#ffe0a1',rim:'#b7e4cb',fill:'#f8ebd7',water:'#a9d9ba'},`).replace("if (!['zen', 'reef'].includes(id))", "if (!['zen', 'reef', 'redSea', 'oasis'].includes(id))").replace("const reef = id === 'reef';","const reef = id === 'reef' || id === 'redSea';").replace("if (id === 'zen') {", "if (id === 'oasis') {\n    const rock = texturedMaterial('#c49b69', 'stone', time, daylight);\n    for (let i=0;i<7;i++) {\n      const x=-7+i*2.25;\n      stone(group,rock,x,-6.6,1.3,.55+(i%3)*.5,.55,.04,i+30);\n    }\n    const leaf=new THREE.MeshStandardMaterial({color:'#477e58',roughness:.85,side:THREE.DoubleSide});\n    for(let i=0;i<24;i++){\n      const h=.8+(i%5)*.32;\n      const reed=new THREE.Mesh(new THREE.ConeGeometry(.09,h,5),leaf);\n      reed.position.set(-7.4+(i%8)*.19,-2+h/2,-6.0-Math.floor(i/8)*.22);\n      reed.rotation.z=Math.sin(i)*.16; group.add(reed);\n    }\n  } else if (id === 'zen') {"));
}
