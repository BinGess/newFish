import * as THREE from 'three';
import { Goldfish, FISH_PRESETS, allocateFishId } from './fish.js';
import { FishRig } from './fish-rig.js';
import { tailCollisionProfile } from './tail-collision.js';
import { SwimMotion } from './swim-motion.js';
import { swimSpecies } from './swim-species.js';
import { noiseGLSL } from './graphics.js';
import { speciesBody, speciesFin, speciesProfile, speciesSurface, filamentGeometry } from './species-anatomy.js';
import { glassBodyMaterial, glassFinMaterial, glassBarbel, addGlassInterior, addGlassHead } from './glass-catfish.js';
import { discusBodyMaterial, discusFinMaterial, discusIrisMaterial } from './discus.js';

export const NEW_SPECIES_PRESETS = [
  { id: 'angelfish', name: '神仙鱼', description: '银鳞墨纹，长鳍如水中的帆', species: 0,
    size: .90, bodyHeight: 1.10, bodyWidth: .46, bodyHalfLength: .78, finHeight: 1.88,
    cruiseMultiplier: .84, speciesConfig: swimSpecies('angelfish'), fin: '#dcc08a', iris: '#c69343' },
  { id: 'neon', name: '霓虹灯鱼', description: '一线蓝光，掠过朱红的轻影', species: 1,
    size: .52, bodyHeight: .26, bodyWidth: .28, bodyHalfLength: .81, finHeight: .40,
    cruiseMultiplier: 2.1, speciesConfig: swimSpecies('neon'), fin: '#a3d4d0', iris: '#6cbab0' },
  { id: 'koi', name: '锦鲤', description: '红白落墨，修长身姿从容游弋', species: 2,
    size: 1.16, bodyHeight: .55, bodyWidth: .64, bodyHalfLength: .70, finHeight: .57,
    cruiseMultiplier: 1.05, speciesConfig: swimSpecies('koi'), fin: '#e3dfcc', iris: '#b3a16b' },
  { id: 'glasscatfish', name: '玻璃鲶', description: '通透银骨，细须轻探水中的微光', species: 3,
    size: .94, bodyHeight: .57, bodyWidth: .36, bodyHalfLength: .84, finHeight: 1.02,
    cruiseMultiplier: .92, speciesConfig: swimSpecies('glasscatfish'), fin: '#d0e6e9', iris: '#a3bfc6' },
  { id: 'discus', name: '蓝纹七彩', description: '碧蓝迷纹，圆盘身姿与朱红眼眸', species: 4,
    size: .88, bodyHeight: 1.79, bodyWidth: .47, bodyHalfLength: .92, finHeight: 1.53,
    cruiseMultiplier: .76, speciesConfig: swimSpecies('discus'), fin: '#bb9449', iris: '#d82126' },
];
export const AQUARIUM_PRESETS = [...FISH_PRESETS, ...NEW_SPECIES_PRESETS];
export function createAquariumFish(preset, position, phase) {
  return preset.species === undefined ? new Goldfish(preset, position, phase) : new SpeciesFish(preset, position, phase);
}

const pigmentGLSL = `
  uniform float uSpecies;
  float angelBands(vec3 p, float n) {
    float x=p.x+p.y*.06+(n-.5)*.022;
    float eye=exp(-pow(abs((x-.66)/.065),3.));
    float chest=exp(-pow(abs((x-.18)/.083),3.));
    float flank=exp(-pow(abs((x+.30)/.090),3.));
    float tail=exp(-pow(abs((x+.88)/.055),3.));
    return max(max(eye,chest),max(flank,tail));
  }
  vec3 speciesPigment(vec3 p) {
    float n=detailFbm(vec3(p.x*4.,p.y*7.,abs(p.z)*8.)+vec3(2.,1.,4.));
    if(uSpecies<.5) {
      vec3 silver=mix(vec3(.19,.21,.30),vec3(.44,.47,.55),smoothstep(-.53,.22,p.y));
      float gold=smoothstep(.39,.86,p.x)*(.32+.68*smoothstep(-.04,.19,p.y));
      silver=mix(silver,vec3(.45,.23,.048),gold*.88);
      silver=mix(silver,vec3(.40,.27,.09),smoothstep(.31,.63,p.y)*.30);
      return mix(silver,vec3(.018,.017,.023),angelBands(p,n)*.94);
    }
    if(uSpecies<1.5) {
      vec3 c=mix(vec3(.72,.76,.69),vec3(.06,.11,.09),smoothstep(-.12,.16,p.y));
      float blue=1.-smoothstep(.025,.049,abs(p.y-(.028+.018*sin(p.x*2.))));
      blue*=smoothstep(.045,.073,abs(p.z));
      float red=(1.-smoothstep(-.21,.02,p.x))*(1.-smoothstep(-.032,-.012,p.y));
      c=mix(c,vec3(.74,.009,.022),red);
      return mix(c,vec3(.009,.46,.82),blue);
    }
    float redNoise=detailFbm(vec3(p.x*3.7,p.y*6.1,abs(p.z)*7.)+vec3(4.2,1.3,5.1));
    float red=smoothstep(.47,.515,redNoise+p.y*.27);
    red=max(red,exp(-pow(abs((p.x-.63)/.17),4.))*smoothstep(-.09,.09,p.y)*.94);
    float ink=smoothstep(.58,.625,detailFbm(vec3(p.x*5.,p.y*7.,abs(p.z)*6.)+vec3(7.,8.,2.)));
    ink*=1.-smoothstep(.40,.72,p.x);
    vec3 c=mix(vec3(.86,.83,.73),vec3(.69,.031,.013),red);
    return mix(c,vec3(.012,.020,.023),ink*.98);
  }
`;

function bodyMaterial(preset) {
  if (preset.id === 'discus') return discusBodyMaterial();
  if (preset.id === 'glasscatfish') return glassBodyMaterial();
  const m = new THREE.MeshPhysicalMaterial({ color: 'white', roughness: .31, metalness: preset.id === 'angelfish' ? .24 : .11,
    clearcoat: .30, clearcoatRoughness: .23, specularIntensity: .65,
    iridescence: preset.id === 'neon' ? .30 : preset.id === 'angelfish' ? .38 : .12, iridescenceIOR: 1.30,
    iridescenceThicknessRange: preset.id === 'angelfish' ? [290, 420] : [140, 280] });
  m.onBeforeCompile = shader => {
    shader.uniforms.uSpecies = { value: preset.species };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `
      #include <common>
      varying vec3 vSpeciesPosition;
      varying vec2 vSpeciesUv;
    `).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vSpeciesPosition=position;
      vSpeciesUv=uv;
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      varying vec3 vSpeciesPosition;
      varying vec2 vSpeciesUv;
      ${noiseGLSL}
      ${pigmentGLSL}
      vec2 speciesScales(vec2 uv,vec3 p) {
        if(uSpecies<.5) {
          // Side-space keeps a fine overlapping diamond pattern across the
          // flattened flank instead of stretching round dimples around it.
          vec2 grid=p.xy*vec2(18.,23.);
          vec2 cell=fract(vec2(grid.x+mod(floor(grid.y),2.)*.5,grid.y))-.5;
          float d=pow(abs(cell.x),1.25)+pow(abs(cell.y)*.90,1.25);
          float aa=max(fwidth(d),.015);
          float rim=(1.-smoothstep(.43-aa,.43+aa,d))*smoothstep(.38-aa,.38+aa,d);
          return vec2(rim,1.-smoothstep(.06,.44,d));
        }
        vec2 grid=uv*vec2(uSpecies<1.5?48.:34.,32.);
        vec2 cell=vec2(fract(grid.x+mod(floor(grid.y),2.)*.5),fract(grid.y));
        float d=length((cell-vec2(.75,.5))*vec2(1.,1.25));
        float aa=max(fwidth(d),.014);
        float rim=(1.-smoothstep(.56-aa,.56+aa,d))*smoothstep(.50-aa,.50+aa,d);
        float envelope=sin(cell.x*3.141593)*sin(cell.y*3.141593);
        return vec2(rim*envelope,(1.-smoothstep(.20,.66,d))*envelope);
      }
    `).replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 pigment=speciesPigment(vSpeciesPosition);
      vec2 scales=speciesScales(vSpeciesUv,vSpeciesPosition);
      float mask=smoothstep(.08,.20,vSpeciesUv.x)*(1.-smoothstep(.69,.80,vSpeciesUv.x));
      pigment*=1.-scales.x*(uSpecies<.5?.26:.11)*mask;
      pigment+=vec3(.014,.016,.013)*scales.y*mask;
      pigment*=.975+.035*detailNoise(vSpeciesPosition*150.);
      diffuseColor.rgb*=pigment;
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      normal=detailBump(-vViewPosition,normal,(scales.y*.0012-scales.x*.0006)*mask*(uSpecies<.5?1.65:1.));
      if(uSpecies<.5) {
        float facing=abs(dot(normal,normalize(vViewPosition)));
        float sheen=.5+.5*sin(vSpeciesPosition.x*6.+vSpeciesPosition.y*8.+facing*9.);
        vec3 pearl=mix(vec3(.56,.87,1.),vec3(.90,.55,1.),sheen);
        float bars=angelBands(vSpeciesPosition,.5);
        float cheek=1.-smoothstep(.50,.83,vSpeciesPosition.x);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*pearl,
          (.48+.18*(1.-facing))*cheek*(1.-bars*.8));
      }
    `).replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      if(uSpecies>.5&&uSpecies<1.5) {
        float stripe=(1.-smoothstep(.025,.049,abs(vSpeciesPosition.y-(.028+.018*sin(vSpeciesPosition.x*2.)))))
          *smoothstep(.045,.073,abs(vSpeciesPosition.z));
        totalEmissiveRadiance+=vec3(.0,.075,.16)*stripe;
      }
    `);
  };
  m.customProgramCacheKey = () => `species-body-2-${preset.id}`;
  return m;
}

function finMaterial(preset, uniforms, kind, side = 1) {
  if (preset.id === 'discus') return discusFinMaterial(uniforms, kind, side);
  if (preset.id === 'glasscatfish') return glassFinMaterial(uniforms, kind, side);
  const paired = kind === 'pectoral' || kind === 'pelvic';
  const filament = kind === 'filament';
  const angel = preset.id === 'angelfish';
  const m = new THREE.MeshPhysicalMaterial({ color: preset.fin, transparent: !filament,
    opacity: filament ? 1 : preset.id === 'neon' ? .46 : angel ? .85 : .71,
    side: THREE.DoubleSide, roughness: .37, metalness: .03,
    depthWrite: true, specularIntensity: .45 });
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uPhase: uniforms.phase, uStroke: uniforms.stroke,
      uSpread: uniforms.spread, uPectoral: uniforms.pectoral, uSpecies: { value: preset.species },
      uWaveLength: uniforms.waveLength, uPectoralActivity: uniforms.activity,
      uFinPhase: uniforms.finPhase, uFinFlow: uniforms.finFlow, uTurnBend: uniforms.turnBend });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `
      #include <common>
      uniform float uPhase,uStroke,uSpread,uPectoral,uWaveLength,uPectoralActivity,uFinPhase,uFinFlow,uTurnBend;
      varying vec2 vMembraneUv;
      varying vec3 vMembranePosition;
    `).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vMembraneUv=uv; vMembranePosition=position;
      float flex=pow(uv.x,1.55);
      ${filament ? `
        float turn=clamp(uTurnBend/.72,-1.,1.);
        transformed.z+=sin(uFinPhase-uv.x*3.4+${(side * .55).toFixed(2)})*uv.x*uv.x*.105*(.42+uFinFlow);
        transformed.z-=turn*uv.x*uv.x*.18;
        transformed.x+=sin(uFinPhase*.73-uv.x*2.4+${(side * .3).toFixed(2)})*uv.x*uv.x*.032
          -uv.x*uv.x*(.045+.11*uFinFlow);
      ` : paired ? `
        float inside=clamp(uTurnBend/.68,-1.,1.)*${side.toFixed(1)};
        float paddle=uPectoral+${(side * .95).toFixed(2)}-uv.x*1.85-uv.y*.75;
        transformed.z+=${side.toFixed(1)}*flex*(sin(paddle)*.135*uPectoralActivity*(1.-inside*.30)
          +.054*clamp(uSpread-1.,0.,1.6)+max(0.,inside)*.065-inside*.020);
        transformed.x-=flex*clamp(uSpread-1.,0.,1.6)*.030;
        transformed.y+=sin(paddle-.45)*flex*.040*uPectoralActivity;
      ` : `
        float turn=clamp(uTurnBend/.75,-1.,1.);
        transformed.z+=sin(uPhase-uWaveLength-uv.x*2.3-uv.y*1.1)*flex*.042*(.18+uStroke);
        transformed.z+=sin(uFinPhase-uv.x*2.8+uv.y*1.3)*flex*${angel ? '.068' : '.024'}*(.32+uFinFlow);
        transformed.z-=turn*flex*${angel ? '.095' : '.048'};
        transformed.x-=flex*${angel ? '.032' : '.012'}*uFinFlow;
      `}
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      varying vec2 vMembraneUv;
      varying vec3 vMembranePosition;
      ${noiseGLSL}
      ${pigmentGLSL}
    `).replace('#include <color_fragment>', `
      #include <color_fragment>
      float ribs=vMembraneUv.y*${angel ? kind === 'tail' ? '28.' : paired ? '19.' : '32.' : kind === 'tail' ? '18.' : '14.'};
      float d=abs(fract(ribs)-.5), aa=max(fwidth(ribs),.02);
      float ray=1.-smoothstep(.035,.075+aa,d);
      float split=smoothstep(.38,.95,vMembraneUv.x)*.25;
      float branch=1.-smoothstep(.025,.065+aa,min(abs(fract(ribs+split)-.5),abs(fract(ribs-split)-.5)));
      float edge=1.-smoothstep(.97,1.,vMembraneUv.x)*.45;
      float root=1.-smoothstep(.0,.27,vMembraneUv.x);
      diffuseColor.rgb*=.94+ray*.065+branch*.025;
      ${!filament ? `
        diffuseColor.a*=mix(${angel ? '.52+ray*.22+branch*.09' : '.35+ray*.19+branch*.085'},1.,root)*edge;
        ${angel ? `
          float bars=angelBands(vMembranePosition,
            detailNoise(vMembranePosition*12.));
          float extension=1.-smoothstep(.82,1.42,abs(vMembranePosition.y));
          vec3 gold=mix(vec3(.32,.14,.025),vec3(.87,.46,.08),ray*.75+branch*.18);
          gold=mix(gold,vec3(.52,.53,.64),${paired ? '.68' : '.12'}*(1.-ray));
          diffuseColor.rgb=gold*(.92+.08*detailNoise(vMembranePosition*100.));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.049,.037),bars*extension*${paired ? '.12' : kind === 'tail' ? '.30' : '.68'});
          diffuseColor.a*=.83+ray*.17;
          diffuseColor.rgb=mix(diffuseColor.rgb,speciesPigment(vMembranePosition),root*.72);
        ` : `
          diffuseColor.rgb=mix(diffuseColor.rgb,speciesPigment(vMembranePosition),root*.65);
        `}
      ` : ''}
    `);
  };
  m.customProgramCacheKey = () => `species-fin-3-${preset.id}-${kind}-${side}`;
  return m;
}

const UP = new THREE.Vector3(0, 1, 0), FORWARD = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const pitchQ = new THREE.Quaternion(), rollQ = new THREE.Quaternion();

export class SpeciesFish {
  constructor(preset, position, phase = 0) {
    this.id = allocateFishId();
    this.preset = preset;
    this.phase = phase;
    this.scale = preset.size * .82;
    this.group = new THREE.Group();
    this.group.name = `${preset.id}-${this.id}`;
    this.group.position.copy(position);
    this.group.scale.setScalar(this.scale);
    this.motion = new SwimMotion(position, { ...preset, phase, scale: this.scale, id: this.id,
      mouthLocal: { x: .924, y: speciesProfile(preset.id, .924)[2], z: 0 } });
    this.velocity = new THREE.Vector3().copy(this.motion.velocity);
    this.target = this.motion.target;
    this.uniforms = { phase: { value: phase }, stroke: { value: .8 }, spread: { value: 1 }, pectoral: { value: 0 },
      waveLength: { value: this.motion.speciesConfig.waveLength }, activity: { value: this.motion.pectoralActivity },
      finPhase: { value: this.motion.finPhase }, finFlow: { value: this.motion.finFlow }, turnBend: { value: 0 } };
    this.updatePose(this.motion);
    this.rig = new FishRig(this.group, this.motion.speciesConfig);
    const skin = bodyMaterial(preset);
    this.body = this.rig.skin(speciesBody(preset.id), skin);
    this.body.castShadow = preset.id !== 'glasscatfish';
    this.body.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    this.group.add(this.body);
    this.fins = [];
    for (const kind of ['tail', 'dorsal', 'anal', 'pectoral', 'pelvic']) {
      if (kind === 'pelvic' && ['angelfish', 'discus'].includes(preset.id)) continue;
      for (const side of (kind === 'pectoral' || kind === 'pelvic' ? [-1, 1] : [1])) {
        const geometry = speciesFin(preset.id, kind, side);
        if (kind === 'tail') this.motion.tailCollision = tailCollisionProfile([geometry],
          preset.id === 'angelfish' ? .11 : .06);
        const fin = this.rig.skin(geometry, finMaterial(preset, this.uniforms, kind, side),
          i => geometry.attributes.finAnchor.getX(i));
        fin.name = kind;
        this.group.add(fin); this.fins.push(fin);
      }
    }
    if (preset.id === 'glasscatfish') {
      addGlassInterior(this);
      addGlassHead(this);
      for (const side of [-1, 1]) for (const lower of [false, true]) {
        const barbel = this.rig.skin(glassBarbel(side, lower),
          finMaterial(preset, this.uniforms, 'filament', side), () => .89);
        barbel.name = 'barbel';
        this.group.add(barbel);
      }
    }
    if (preset.id !== 'neon' && preset.id !== 'glasscatfish') for (const side of [-1, 1]) {
      const geometry = filamentGeometry(preset.id, side);
      const filament = this.rig.skin(geometry, finMaterial(preset, this.uniforms, 'filament', side),
        () => preset.id === 'angelfish' ? .23 : preset.id === 'discus' ? .32 : .86);
      filament.name = ['angelfish', 'discus'].includes(preset.id) ? 'pelvic-filament' : 'barbel';
      this.group.add(filament);
    }
    const iris = preset.id === 'discus' ? discusIrisMaterial()
      : new THREE.MeshPhysicalMaterial({ color: preset.iris, roughness: .28, metalness: .30, clearcoat: .6 });
    const pupil = new THREE.MeshPhysicalMaterial({ color: '#020706', roughness: .10, clearcoat: 1 });
    const edge = new THREE.MeshStandardMaterial({ color: preset.id === 'koi' ? '#776f59' : '#364a46',
      roughness: .55, transparent: true, opacity: .45 });
    const eyeX = preset.id === 'neon' ? .70 : preset.id === 'discus' ? .615 : .67;
    const eyeY = preset.id === 'discus' ? .013 : preset.id === 'angelfish' ? .078 : .047;
    const radius = preset.id === 'discus' ? .087 : preset.id === 'neon' ? .048 : preset.id === 'angelfish' ? .069 : preset.id === 'glasscatfish' ? .065 : .052;
    const [h, w, cy] = speciesProfile(preset.id, eyeX);
    for (const side of preset.id === 'glasscatfish' ? [] : [-1, 1]) {
      const angle = Math.asin((eyeY - cy) / h);
      const point = new THREE.Vector3(...speciesSurface(preset.id, eyeX, angle)); point.z *= side;
      const normal = new THREE.Vector3(.25, (eyeY-cy)/h*.25, side).normalize();
      for (const [mat, r, offset] of [[iris, radius, .005], [pupil, radius*(preset.id === 'glasscatfish' ? .78 : preset.id === 'angelfish' ? .70 : preset.id === 'discus' ? .56 : .61), .017]]) {
        const glassRing = preset.id === 'glasscatfish' && mat === iris;
        const discusRing = preset.id === 'discus' && mat === iris;
        const eye = new THREE.Mesh(discusRing
          ? new THREE.SphereGeometry(r, 40, 24) : glassRing
          ? new THREE.TorusGeometry(r*.88, r*.12, 10, 32)
          : new THREE.SphereGeometry(r, 28, 18), mat);
        eye.position.copy(point).addScaledVector(normal, offset);
        eye.quaternion.setFromUnitVectors(Z, normal);
        eye.scale.set(1, 1, discusRing ? .18 : glassRing ? 1 : preset.id === 'glasscatfish' ? .60 : .35);
        this.rig.attachHead(eye);
      }
      const points = Array.from({ length: 19 }, (_, i) => {
        const a = -.95 + i / 18 * 1.94, x = .38 + .10 * (a*a);
        const p = new THREE.Vector3(...speciesSurface(preset.id, x, a));
        p.z = side * (p.z + .0018);
        return p;
      });
      this.group.add(this.rig.skin(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, .0019, 5), edge));
    }
    // A recessed oral opening keeps the pointed snout closed from all angles.
    this.mouth = new THREE.Group();
    this.mouth.position.set(.924, speciesProfile(preset.id, .924)[2], 0);
    const mouthRadius = preset.id === 'discus' ? .030 : .024;
    const opening = new THREE.Mesh(new THREE.SphereGeometry(mouthRadius, 24, 16), pupil);
    opening.scale.set(.24, .82, 1);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(mouthRadius, .0035, 8, 28),
      new THREE.MeshStandardMaterial({ color: preset.id === 'discus' ? '#a27637' : preset.id === 'neon' ? '#889c90' : '#b8aa8b', roughness: .43 }));
    lip.rotation.y = Math.PI / 2;
    lip.scale.y = .82;
    this.mouth.add(opening, lip);
    this.rig.attachHead(this.mouth);
    this.syncAnimation(0);
  }

  get nextWander() { return this.motion.nextWander; }
  set nextWander(v) { this.motion.nextWander = v; }
  updatePose(pose) {
    this.group.position.copy(pose.position);
    this.group.quaternion.setFromAxisAngle(UP, -pose.yaw);
    pitchQ.setFromAxisAngle(Z, pose.pitch); rollQ.setFromAxisAngle(FORWARD, pose.roll);
    this.group.quaternion.multiply(pitchQ).multiply(rollQ);
  }
  syncAnimation(elapsed, alpha = 1) {
    const pose = this.motion.renderSample(alpha);
    this.velocity.copy(this.motion.velocity);
    this.updatePose(pose);
    this.uniforms.phase.value = pose.phase; this.uniforms.stroke.value = pose.stroke;
    this.uniforms.spread.value = pose.finSpread; this.uniforms.pectoral.value = pose.pectoralPhase;
    this.uniforms.activity.value = pose.pectoralActivity;
    this.uniforms.finPhase.value = pose.finPhase; this.uniforms.finFlow.value = pose.finFlow;
    this.uniforms.turnBend.value = pose.turnBend;
    this.rig.update(pose.phase, pose.stroke, pose.turnBend, null, pose.poseAngles, pose.pitchBend);
    this.mouth.scale.y = .85 + .12 * pose.breath + pose.bite*.55;
  }
  dispose() {
    this.rig.dispose();
    const materials = new Set();
    this.group.traverse(object => {
      object.geometry?.dispose(); object.customDepthMaterial?.dispose();
      if (object.material) materials.add(object.material);
    });
    materials.forEach(m => m.dispose());
  }
}
