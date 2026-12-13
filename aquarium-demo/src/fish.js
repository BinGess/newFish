import * as THREE from 'three';
import { noiseGLSL } from './graphics.js';
import { SwimMotion } from './swim-motion.js';
import { tailGeometry, tailGLSL } from './tail-fin.js';
import { tailCollisionProfile } from './tail-collision.js';
import { FishRig } from './fish-rig.js';
import { swimSpecies } from './swim-species.js';
import { FACE, bodyGeometry, ryukinScaleGeometry, surfaceAtHeight, surfaceNormalAtHeight, gillGeometry, gillEdge, finGeometry, finRoot, finBodyAttributes } from './fish-anatomy.js';
import { mouthGeometry, mouthMaterial } from './fish-mouth.js';
import { loadGlassTissue, disposeGlassTissue } from './glass-catfish-optics.js';

export const FISH_PRESETS = [
  { id: 'ryukin', name: '琉金', description: '红白珠鳞，舒展如绢的双尾', orange: '#c91c08', pale: '#dbe2df', fin: '#f6f6ee', pattern: 0, size: 1, bodyHeight: 1, bodyWidth: 1, tailLength: 1.17 },
  { id: 'vermilion', name: '朱砂', description: '一抹暖橘，点亮水中的日常', orange: '#ce5613', pale: '#edaa47', fin: '#dea86b', pattern: 1, size: .82, bodyHeight: .90, bodyWidth: .94, tailLength: .95 },
  { id: 'ink', name: '墨金', description: '墨色落金，自有安静的美', orange: '#8f7342', pale: '#1c201d', fin: '#897953', pattern: 2, size: .88, bodyHeight: .94, bodyWidth: .91, tailLength: 1.02 },
];

const skinLibrary = new Map();
const fallbackSkin = new THREE.DataTexture(new Uint8Array([255, 255, 255, 128]), 1, 1);
fallbackSkin.needsUpdate = true;
export const fishSkin = id => skinLibrary.get(id) || fallbackSkin;

export async function loadFishSkins(artwork) {
  const loader = new THREE.TextureLoader();
  await loadGlassTissue();
  await Promise.all(Object.entries(artwork).map(async ([id, assets]) => {
    if (!assets.skin || skinLibrary.has(id)) return;
    const texture = await loader.loadAsync(assets.skin);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    skinLibrary.set(id, texture);
  }));
}

export function disposeFishSkins() {
  disposeGlassTissue();
  for (const texture of skinLibrary.values()) texture.dispose();
  skinLibrary.clear();
}

const UP = new THREE.Vector3(0, 1, 0);
const FORWARD = new THREE.Vector3(1, 0, 0);
const LOCAL_Z = new THREE.Vector3(0, 0, 1);
const pitchQuaternion = new THREE.Quaternion();
const rollQuaternion = new THREE.Quaternion();
let nextId = 0;
export const allocateFishId = () => ++nextId;

const swimGLSL = `
  uniform float uSwimTime;
  uniform float uStroke;
  uniform float uTurnBend;
  uniform float uWaveLength;
  uniform float uFinPhase,uFinFlow;
`;

function swimUniforms(uniforms) {
  return { uSwimTime: uniforms.time, uStroke: uniforms.stroke, uTurnBend: uniforms.turnBend,
    uWaveLength: uniforms.waveLength, uFinPhase: uniforms.finPhase, uFinFlow: uniforms.finFlow };
}

function pigmentUniforms(preset) {
  return {
    uOrange: { value: new THREE.Color(preset.orange) }, uPale: { value: new THREE.Color(preset.pale) },
    uPattern: { value: preset.pattern }, uSkinTex: { value: skinLibrary.get(preset.id) || fallbackSkin },
    uSkinAmount: { value: skinLibrary.has(preset.id) ? 1 : 0 },
  };
}

const pigmentGLSL = `
  uniform vec3 uOrange,uPale;
  uniform float uPattern,uSkinAmount;
  uniform sampler2D uSkinTex;
  vec2 ryukinScaleGrid(vec2 uv) {
    return uv*vec2(22.,32.);
  }
  vec3 fishPigment(vec3 p,vec2 uv) {
    if(uPattern<.5) {
      // Broad red dorsal saddle, irregular islands below it, and a pale face.
      // Keep the old photographic atlas out of this reference-specific pattern:
      // its baked lighting otherwise washes red into peach and breaks the saddle.
      float edgeNoise=detailFbm(vec3(p.x*8.,p.y*13.,abs(p.z)*9.)+vec3(3.,7.,1.))-.5;
      float border=.17+.055*sin(p.x*5.2)+edgeNoise*.10;
      float saddle=smoothstep(border-.008,border+.008,p.y);
      saddle*=1.-smoothstep(.76,.88,p.x);
      float crown=smoothstep(.42,.59,p.x)*smoothstep(.08,.17,p.y)
        *(1.-smoothstep(.82,.92,p.x));
      vec2 patchPoint=vec2(p.x,p.y)+vec2(edgeNoise,
        detailNoise(vec3(p.y*19.,p.x*17.,abs(p.z)*13.))-.5)*.11;
      float patchA=length((patchPoint-vec2(-.22,-.10))/vec2(.17,.31));
      float patchB=length((patchPoint-vec2(.13,.04))/vec2(.11,.25));
      float patchC=length((patchPoint-vec2(-.64,.13))/vec2(.15,.18));
      float islands=1.-smoothstep(.93,1.00,min(patchA,min(patchB,patchC))+edgeNoise*.26);
      float red=max(max(saddle,crown),islands);
      red=max(red,(1.-smoothstep(-.76,-.57,p.x))*.94);
      vec3 silver=uPale*mix(vec3(.90,.94,.95),vec3(1.),smoothstep(-.57,.12,p.y));
      vec3 vermilion=uOrange*mix(vec3(.60,.62,.64),vec3(.96,.87,.79),
        detailNoise(vec3(p.x*4.,p.y*5.,abs(p.z)*4.)));
      vec3 color=mix(silver,vermilion,red);
      float face=smoothstep(.67,.87,p.x)*(1.-smoothstep(.10,.22,p.y));
      return mix(color,uPale*vec3(1.,.83,.67),face*.38);
    }
    vec3 pigmentPoint=vec3(p.x*1.8,p.y*2.3,abs(p.z)*1.8)+vec3(.3,1.7,2.6);
    float pigment=detailNoise(pigmentPoint)*.76+detailFbm(pigmentPoint*2.1)*.24;
    float orangeAmount=smoothstep(.40,.53,pigment+p.y*.13);
    orangeAmount *= smoothstep(-.48,-.26,p.y);
    orangeAmount *= 1.-smoothstep(.48,.77,p.x);
    orangeAmount=max(orangeAmount,smoothstep(.03,.20,p.y)*smoothstep(.45,.82,p.x)*.72);
    if(uPattern>0.5 && uPattern<1.5) orangeAmount=.72+smoothstep(-.36,.22,p.y)*.28;
    if(uPattern>1.5) orangeAmount=smoothstep(.27,.60,-p.y+pigment*.40)*.78;
    vec3 color=mix(uPale,uOrange,orangeAmount);
    float mask=smoothstep(.12,.24,uv.x)*(1.-smoothstep(.87,.97,uv.x))*uSkinAmount;
    return mix(color,texture2D(uSkinTex,uv,4.).rgb,mask*.50);
  }
`;

function bodyMaterial(preset, scales = false) {
  const ryukin = preset.id === 'ryukin';
  const material = new THREE.MeshPhysicalMaterial({
    color: 'white', roughness: ryukin ? .38 : .33, metalness: ryukin ? .13 : .045,
    clearcoat: ryukin ? .12 : .24, clearcoatRoughness: .27,
    specularIntensity: ryukin ? .52 : .64, sheen: .13, sheenRoughness: .58,
    sheenColor: new THREE.Color(ryukin ? '#e5eeed' : '#ead9b5'),
    iridescence: ryukin ? .12 : 0, iridescenceIOR: 1.30,
    iridescenceThicknessRange: [180, 270],
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, pigmentUniforms(preset));
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `
      #include <common>
      varying vec2 vFishUv;
      varying vec3 vFishPosition;
      ${scales ? 'attribute vec3 scaleCenter; attribute vec2 scaleBodyUv;' : ''}
    `).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vFishUv = ${scales ? 'scaleBodyUv' : 'uv'};
      vFishPosition = ${scales ? 'scaleCenter' : 'position'};
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      varying vec2 vFishUv;
      varying vec3 vFishPosition;
      ${noiseGLSL}
      ${pigmentGLSL}
      vec3 fishScale(vec2 uv) {
        if(uPattern<.5) {
          return vec3(0.);
        }
        // Staggered crescents point back toward the tail. Their shallow relief
        // catches real scene lights; there is no baked white crack texture.
        vec2 grid=uv*(uPattern<.5 ? vec2(26.,28.) : vec2(32.,36.));
        float row=floor(grid.y);
        vec2 cell=vec2(fract(grid.x+mod(row,2.)*.5),fract(grid.y));
        float d=length((cell-vec2(.72,.5))*vec2(.91,1.2));
        float aa=max(fwidth(d),.012);
        float rim=(1.-smoothstep(.56-aa,.56+aa,d))*smoothstep(.51-aa,.51+aa,d);
        float envelope=pow(max(0.,sin(cell.x*3.141593)*sin(cell.y*3.141593)),.7);
        float dome=(1.-smoothstep(.20,.67,d))*envelope;
        float glint=(1.-smoothstep(.51-aa,.51+aa,d))*smoothstep(.46-aa,.46+aa,d);
        return vec3(dome,rim*envelope,glint*envelope);
      }
    `).replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 p = vFishPosition;
      vec3 bodyColor=fishPigment(p,vFishUv);
      vec3 scaleDetail=fishScale(vFishUv);
      float scaleMask=smoothstep(.10,.19,vFishUv.x)*(1.-smoothstep(.67,.75,vFishUv.x));
      bodyColor *= 1.-scaleDetail.y*(uPattern<.5 ? .12 : .070)*scaleMask;
      bodyColor += (uPattern<.5 ? vec3(.010,.012,.011) : vec3(.032,.029,.022))*scaleDetail.z*scaleMask;
      bodyColor *= .97+filteredDetailNoise(p*145.)*.045;
      if(uPattern<.5) {
        vec2 grid=ryukinScaleGrid(vFishUv);
        float individual=detailHash(vec3(floor(grid.x),floor(grid.y+mod(floor(grid.x),2.)*.5),4.));
        bodyColor*=1.+(individual-.5)*${scales ? '.07' : '0.'}*scaleMask;
      }
      float underside=1.-smoothstep(-.48,-.18,p.y);
      bodyColor=mix(bodyColor,bodyColor*vec3(1.035,1.01,.97),underside*.30);
      float eyeSocket=exp(-pow((p.x-.655)*19.,2.)-pow((p.y-.11)*21.,2.));
      bodyColor *= 1.-eyeSocket*.10;
      diffuseColor.rgb *= bodyColor;
    `).replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      vec3 sr=fishScale(vFishUv);
      roughnessFactor=clamp(roughnessFactor+sr.y*.06*scaleMask-sr.x*.045*scaleMask,.25,.48);
      if(uPattern<.5) {
        float scaleVariation=detailHash(vec3(floor(ryukinScaleGrid(vFishUv)),2.));
        float redScale=smoothstep(.08,.25,bodyColor.r-bodyColor.g);
        roughnessFactor=mix(.29+scaleVariation*.13,.40,redScale)+sr.y*.045*scaleMask;
      }
    `).replace('#include <metalnessmap_fragment>', `
      #include <metalnessmap_fragment>
      if(uPattern<.5) metalnessFactor=mix(.24,.035,
        smoothstep(.08,.25,bodyColor.r-bodyColor.g))*scaleMask;
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      vec3 scales=fishScale(vFishUv);
      float scaleHeight=(scales.x*(uPattern<.5 ? .0032 : .0014)
        -scales.y*(uPattern<.5 ? .00045 : .00055))*scaleMask;
      scaleHeight+=(filteredDetailNoise(vFishPosition*170.)-.5)*.00010;
      normal=detailBump(-vViewPosition,normal,scaleHeight);
    `).replace('#include <lights_fragment_end>', `
      #include <lights_fragment_end>
      float wrapLight=pow(1.-abs(dot(normal,geometryViewDir)),2.);
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*wrapLight*.045;
      if(uPattern<.5) {
        float redSurface=smoothstep(.08,.25,bodyColor.r-bodyColor.g);
        reflectedLight.directSpecular*=1.-redSurface*.38;
        reflectedLight.indirectSpecular*=1.-redSurface*.28;
      }
    `);
  };
  material.customProgramCacheKey = () => `goldfish-body-v10-${preset.pattern}-${scales}`;
  return material;
}

function gillMaterial(preset, uniforms) {
  const material = bodyMaterial(preset);
  const compileBody = material.onBeforeCompile;
  material.onBeforeCompile = shader => {
    compileBody(shader);
    shader.uniforms.uBreath = uniforms.breath;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `
      #include <common>
      uniform float uBreath;
      attribute float gillFlex;
    `).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      transformed += normal * gillFlex * uBreath * .004;
    `);
  };
  material.customProgramCacheKey = () => `goldfish-operculum-v4-${preset.pattern}`;
  return material;
}

function irisMaterial(preset) {
  const material = new THREE.MeshPhysicalMaterial({
    color: preset.pattern === 2 ? '#a08a57' : preset.id === 'ryukin' ? '#797c52' : '#caba79',
    roughness: .29, metalness: .18, clearcoat: .42, clearcoatRoughness: .16,
  });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>',
      '#include <common>\nvarying vec2 vIris;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vIris=position.xy/${preset.id === 'ryukin' ? '.0726' : '.055'};`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>',
      '#include <common>\nvarying vec2 vIris;')
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        float angle=atan(vIris.y,vIris.x);
        float radius=length(vIris);
        float fibres=sin(angle*86.+sin(angle*21.)*2.+radius*12.);
        float limbus=smoothstep(.81,.98,radius);
        diffuseColor.rgb*=.82+fibres*.13-limbus*.46;
      `);
  };
  material.customProgramCacheKey = () => `goldfish-iris-v2-${preset.id}`;
  return material;
}

function finMaterial(preset, uniforms, kind, side = 1) {
  const material = new THREE.MeshPhysicalMaterial({
    color: preset.fin, transparent: true, opacity: preset.id === 'ryukin' ? .88 : (kind === 0 ? .73 : .72),
    side: kind === 0 ? THREE.DoubleSide : THREE.FrontSide, roughness: .36, metalness: .0,
    // Thin fins use alpha translucency and double-sided lighting. Volume transmission is
    // reserved for the water surface; crossing zero-thickness fin sheets can
    // create invalid refraction samples during a turn.
    transmission: 0, thickness: 0, ior: 1.36,
    // Transparent fins also contribute their own depth so close-view focus
    // follows the membrane instead of blurring it at the tank's back wall.
    specularIntensity: .40, clearcoat: .0, depthWrite: true,
    sheen: .14, sheenRoughness: .70, sheenColor: new THREE.Color(preset.fin),
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      ...pigmentUniforms(preset),
      ...swimUniforms(uniforms), uPectoralPhase: uniforms.pectoral, uFinSpread: uniforms.finSpread,
      uPectoralActivity: uniforms.pectoralActivity,
      uSide: { value: side }, uFinKind: { value: kind },
      uFinPigment: { value: new THREE.Color(preset.orange) },
      uTailLength: { value: preset.tailLength },
      uTailFlowing: { value: preset.id === 'ryukin' ? 1 : 0 },
      uFinRoot: { value: new THREE.Vector3(...(kind > 1 ? finRoot(preset, kind, side) : [0, 0, 0])) },
    });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `
      #include <common>
      ${swimGLSL}
      uniform float uPectoralPhase;
      uniform float uPectoralActivity;
      uniform float uFinSpread;
      uniform float uSide;
      uniform float uFinKind;
      uniform vec3 uFinRoot;
      varying vec2 vFinUv;
      attribute vec3 finBodyPosition;
      attribute vec2 finBodyUv;
      varying vec3 vFinBodyPosition;
      varying vec2 vFinBodyUv;
      ${tailGLSL}
      float pectoralSweep(vec2 finUv) {
        float turning=clamp(uTurnBend/.68,-1.,1.);
        float inside=turning*uSide;
        // Chordwise feathering: the leading ray pulls first while trailing membrane cups behind.
        // Inner pectoral flares open as a pivot anchor; outer pectoral sweeps a deeper driving arc.
        float feather=finUv.y*.75+finUv.x*1.02;
        float scull=uPectoralPhase+uSide*1.570796+inside*.42-feather;
        float amp=(.090+.30*uPectoralActivity)*(1.-inside*.28);
        return sin(scull)*amp
          -clamp(uFinSpread-1.,0.,1.6)*.15-max(0.,inside)*.28-inside*.09;
      }
    `).replace('#include <beginnormal_vertex>', `
      #include <beginnormal_vertex>
      if(uFinKind<.5) {
        objectNormal=tailNormal(uv);
      } else if(uFinKind>1.5 && uFinKind<2.5) {
        float sweep=pectoralSweep(uv)*smoothstep(.04,.32,uv.x);
        objectNormal=vec3(cos(sweep)*objectNormal.x-sin(sweep)*objectNormal.z*uSide,
          objectNormal.y,sin(sweep)*objectNormal.x*uSide+cos(sweep)*objectNormal.z);
      }
      objectNormal=normalize(objectNormal);
    `).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vFinUv=uv;
      vFinBodyPosition=finBodyPosition;
      vFinBodyUv=finBodyUv;
      float r=uv.x;
      float rootFlex=smoothstep(.04,.32,r);
      if(uFinKind<0.5) {
        transformed=tailPosition(uv);
      } else if(uFinKind<1.5) {
        transformed.z += sin(uSwimTime+position.x*2.9-r*1.25)*r*.044*uStroke*rootFlex;
        transformed.z += sin(uFinPhase-r*2.7+uv.y*1.1)*r*r*.036*(.35+uFinFlow);
        transformed.z -= uTurnBend*r*r*.075*rootFlex;
        transformed.y += (clamp(uFinSpread-1.,0.,1.5)*.024-uFinFlow*.014)*r*rootFlex;
      } else if(uFinKind<2.5) {
        vec3 pivot=uFinRoot;
        vec3 paddle=position-pivot;
        // Feathered 3D rowing and asymmetric inner-fin pivot flare; root stays pinned.
        float sweep=pectoralSweep(uv)*rootFlex;
        transformed.x=pivot.x+cos(sweep)*paddle.x-sin(sweep)*paddle.z*uSide;
        transformed.z=pivot.z+sin(sweep)*paddle.x*uSide+cos(sweep)*paddle.z;
        transformed.y += sin(uPectoralPhase+uSide*1.570796-uv.x*1.2-uv.y*.65)*r*.052*rootFlex*uPectoralActivity;
      } else {
        transformed.z += sin(uFinPhase-r*2.4+uv.y*.8+uSide*.45)*r*.048*rootFlex*(.38+uFinFlow);
        transformed.z -= uTurnBend*r*r*.055*rootFlex;
        transformed.z += uSide*clamp(uFinSpread-1.,0.,1.5)*r*.026*rootFlex;
      }
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      varying vec2 vFinUv;
      varying vec3 vFinBodyPosition;
      varying vec2 vFinBodyUv;
      uniform float uFinKind;
      uniform vec3 uFinPigment;
      ${noiseGLSL}
      ${pigmentGLSL}
    `).replace('#include <color_fragment>', `
      #include <color_fragment>
      float ribs=vFinUv.y*(uFinKind<.5 ? (uPattern<.5 ? 40. : 18.)
        : (uFinKind<1.5 ? (uPattern<.5 ? 26. : 16.) : (uPattern<.5 ? 22. : 12.)))
        +sin(vFinUv.x*3.+vFinUv.y*6.)*.08*vFinUv.x;
      if(uPattern<.5) ribs+=sin(vFinUv.y*19.+vFinUv.x*2.4)*.12*vFinUv.x;
      float aa=max(fwidth(ribs),.025);
      float ray=1.-smoothstep(.025,.055+aa,abs(fract(ribs)-.5));
      ray*=smoothstep(.08,.34,vFinUv.x);
      // Daughter rays split from the primary ray rather than appearing midway
      // between rays. Fine joints soften the uniform comb-like highlights.
      float split=smoothstep(.42,.90,vFinUv.x)*.27;
      float branchDistance=min(abs(fract(ribs+split)-.5),abs(fract(ribs-split)-.5));
      float branches=(1.-smoothstep(.020,.045+aa,branchDistance))
        *smoothstep(.42,.68,vFinUv.x)*.48;
      float joints=.88+.12*smoothstep(.10,.28,abs(fract(vFinUv.x*24.)-.5));
      ray*=joints;
      float membrane=sin(ribs*6.283185)*.5+.5;
      float pigment=1.-smoothstep(.15,.8,vFinUv.x);
      float rootPigment=(1.-smoothstep(.03,.53,vFinUv.x))*.54;
      if(uPattern<.5) {
        float redEdge=.13+.025*sin(vFinUv.y*24.)+.018*sin(vFinUv.y*57.);
        rootPigment=(1.-smoothstep(redEdge-.025,redEdge+.060,vFinUv.x))*.66;
      }
      diffuseColor.rgb=mix(diffuseColor.rgb,uFinPigment,rootPigment);
      if(uFinKind<.5) {
        diffuseColor.rgb*=.94+ray*.035+branches*.025;
        float edge=1.-smoothstep(.985,1.,vFinUv.x)*.48;
        diffuseColor.a*=(.36+pigment*.36+ray*.15+branches*.09+membrane*.035)*edge;
      } else {
        diffuseColor.rgb*=.95+ray*.03+branches*.02;
        diffuseColor.a*=(.34+pigment*.34+ray*.18+branches*.11)
          *(1.-smoothstep(.985,1.,vFinUv.x)*.56);
      }
      float tissue=1.-smoothstep(.02,.32,vFinUv.x);
      diffuseColor.rgb=mix(diffuseColor.rgb,fishPigment(vFinBodyPosition,vFinBodyUv),tissue);
      diffuseColor.a=mix(diffuseColor.a,1.,tissue);
      if(uPattern<.5) {
        float silk=smoothstep(.23,.55,vFinUv.x);
        float fold=sin(vFinUv.y*18.849556+vFinUv.x*2.1);
        float pearl=.94+.035*fold+filteredDetailNoise(vec3(vFinUv*180.,3.))*.025;
        diffuseColor.rgb=mix(diffuseColor.rgb,uPale*(pearl+ray*.025+branches*.015),silk*.72);
        float foldedTissue=.52+.10*pow(fold,2.)+ray*.035+branches*.025;
        float edgeFade=1.-smoothstep(.987,1.,vFinUv.x)*.36;
        diffuseColor.a=mix(diffuseColor.a,foldedTissue*edgeFade,silk);
      }
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      float finHeight=(ray*(uPattern<.5 ? .00016 : .00035)
        +branches*.00012+membrane*.00008)
        *smoothstep(.03,.2,vFinUv.x);
      normal=detailBump(-vViewPosition,normal,finHeight);
    `).replace('#include <lights_fragment_end>', `
      #include <lights_fragment_end>
      if(uPattern<.5) {
        float silkScatter=pow(1.-abs(dot(normal,geometryViewDir)),1.5);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*(.13+.23*silkScatter)
          *smoothstep(.20,.55,vFinUv.x);
      }
    `);
  };
  material.customProgramCacheKey = () => `goldfish-fin-v14-${preset.pattern}-${kind}-${side}`;
  return material;
}

function makeFin(rig, preset, uniforms, kind, side) {
  const geometry = finGeometry(preset, kind, side);
  // Bind the flexible membrane to its attachment, not to the longitudinal
  // position of its free edge. The local fin wave runs before skinning.
  const anchor = i => geometry.attributes.finAnchor.getX(i);
  return rig.skin(geometry, finMaterial(preset, uniforms, kind, side), anchor);
}

function tube(rig, points, radius, material) {
  return rig.skin(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, radius, 6, false), material);
}

export class Goldfish {
  constructor(preset, position, phase = 0) {
    this.id = allocateFishId();
    this.preset = preset;
    this.group = new THREE.Group();
    this.group.name = `goldfish-${this.id}`;
    this.group.position.copy(position);
    this.phase = phase;
    this.scale = preset.size * .82;
    this.motion = new SwimMotion(this.group.position, {
      phase, scale: this.scale, id: this.id, bodyHeight: preset.bodyHeight, bodyWidth: preset.bodyWidth,
      speciesConfig: swimSpecies(preset.id),
    });
    this.velocity = new THREE.Vector3().copy(this.motion.velocity);
    this.target = this.motion.target;
    this.group.scale.setScalar(this.scale);
    this.uniforms = {
      time: { value: phase }, stroke: { value: this.motion.stroke },
      turnBend: { value: 0 }, pectoral: { value: this.motion.pectoralPhase },
      finSpread: { value: this.motion.finSpread },
      pectoralActivity: { value: this.motion.pectoralActivity },
      finPhase: { value: this.motion.finPhase }, finFlow: { value: this.motion.finFlow },
      breath: { value: 0 },
      waveLength: { value: this.motion.speciesConfig.waveLength },
    };
    this.updatePose();
    this.rig = new FishRig(this.group, this.motion.speciesConfig);
    this.body = this.rig.skin(bodyGeometry(preset), bodyMaterial(preset));
    this.body.castShadow = true;
    this.body.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    this.group.add(this.body);
    if (preset.id === 'ryukin') {
      this.scales = this.rig.skin(ryukinScaleGeometry(preset), bodyMaterial(preset, true));
      this.scales.name = 'ryukin-overlapping-scales';
      this.group.add(this.scales);
    }
    this.fins = [];

    // Close the body's open end behind the paired fin roots, including rear views.
    const peduncleGeometry = new THREE.SphereGeometry(1, 24, 16);
    peduncleGeometry.scale(.034, .040 * preset.bodyHeight, .047 * preset.bodyWidth);
    peduncleGeometry.translate(-.94, -.016, 0);
    const peduncleMaterial = new THREE.MeshPhysicalMaterial({
      color: preset.pattern === 2 ? preset.pale : preset.orange,
      roughness: .44, metalness: .04, specularIntensity: .55,
    });
    this.group.add(this.rig.skin(peduncleGeometry, peduncleMaterial));

    const tailGeometries = [];
    for (const side of [-1, 1]) {
      const tail = this.rig.skin(
        finBodyAttributes(tailGeometry(preset.tailLength, side, preset.id === 'ryukin' ? 1 : 0), preset, 0, side),
        finMaterial(preset, this.uniforms, 0, side),
      );
      tailGeometries.push(tail.geometry);
      this.group.add(tail);
      this.fins.push(tail);
    }
    this.motion.tailCollision = tailCollisionProfile(tailGeometries);
    this.group.add(makeFin(this.rig, preset, this.uniforms, 1, 1));
    for (const side of [-1, 1]) {
      const pectoral = makeFin(this.rig, preset, this.uniforms, 2, side);
      this.group.add(pectoral);
      this.fins.push(pectoral);
      this.group.add(makeFin(this.rig, preset, this.uniforms, 3, side));
      this.group.add(makeFin(this.rig, preset, this.uniforms, 4, side));
    }

    const eyeMaterial = new THREE.MeshPhysicalMaterial({
      color: '#040705', roughness: .115, clearcoat: 1, clearcoatRoughness: .045,
      specularIntensity: 1,
    });
    const iris = irisMaterial(preset);
    const detailMaterial = new THREE.MeshStandardMaterial({
      color: preset.pattern === 2 ? '#29271e' : '#98624a', roughness: .58,
    });
    const gillBorderMaterial = new THREE.MeshStandardMaterial({
      color: preset.pattern === 2 ? '#39362a' : '#b8906b',
      roughness: .52, transparent: true, opacity: .42, depthWrite: false,
    });
    const breathingGillMaterial = gillMaterial(preset, this.uniforms);
    this.gills = [];
    for (const side of [-1, 1]) {
      const eyePoint = surfaceAtHeight(FACE.eyeX, FACE.eyeY, preset, side);
      const eyeNormal = surfaceNormalAtHeight(FACE.eyeX, FACE.eyeY, preset, side);
      const eyeRotation = new THREE.Quaternion().setFromUnitVectors(LOCAL_Z, eyeNormal);
      const eyeSize = preset.id === 'ryukin' ? 1.32 : 1;
      const eyeIris = new THREE.Mesh(new THREE.SphereGeometry(.055 * eyeSize, 40, 24), iris);
      eyeIris.position.fromArray(eyePoint).addScaledVector(eyeNormal, .006);
      eyeIris.quaternion.copy(eyeRotation);
      eyeIris.scale.set(1, .96, .40);
      if (preset.id === 'ryukin') {
        const eyelid = new THREE.Mesh(new THREE.TorusGeometry(.055 * eyeSize, .0045, 8, 40),
          new THREE.MeshPhysicalMaterial({ color: '#922515', roughness: .42, clearcoat: .12 }));
        eyelid.position.fromArray(eyePoint).addScaledVector(eyeNormal, .009);
        eyelid.quaternion.copy(eyeRotation);
        eyelid.scale.y = .96;
        this.rig.attachHead(eyelid);
      }
      const eye = new THREE.Mesh(new THREE.SphereGeometry(.036 * eyeSize, 40, 24), eyeMaterial);
      eye.position.fromArray(eyePoint).addScaledVector(eyeNormal, .026);
      eye.quaternion.copy(eyeRotation);
      eye.scale.set(1, .98, .48);
      this.rig.attachHead(eyeIris, eye);
      const nosePoint = surfaceAtHeight(FACE.noseX, FACE.noseY, preset, side);
      const nostril = new THREE.Mesh(new THREE.SphereGeometry(.006, 16, 12), detailMaterial);
      nostril.position.set(nosePoint[0], nosePoint[1], nosePoint[2] + side * .003);
      nostril.scale.z = .45;
      this.rig.attachHead(nostril);
      const gill = this.rig.skin(gillGeometry(preset, side), breathingGillMaterial);
      const border = tube(this.rig, gillEdge(preset, side), .0018, gillBorderMaterial);
      this.gills.push(gill);
      this.group.add(gill, border);
    }
    this.mouth = new THREE.Group();
    this.mouth.position.set(FACE.mouthX, FACE.mouthY, 0);
    this.oralSurface = this.rig.skin(mouthGeometry(preset), mouthMaterial(bodyMaterial, preset));
    this.oralSurface.name = 'integrated-mouth';
    this.group.add(this.oralSurface);
    this.rig.attachHead(this.mouth);
    this.syncAnimation(0);
  }

  get nextWander() { return this.motion.nextWander; }
  set nextWander(value) { this.motion.nextWander = value; }

  updatePose(pose = this.motion) {
    this.group.position.copy(pose.position);
    this.group.quaternion.setFromAxisAngle(UP, -pose.yaw);
    pitchQuaternion.setFromAxisAngle(LOCAL_Z, pose.pitch);
    rollQuaternion.setFromAxisAngle(FORWARD, pose.roll);
    this.group.quaternion.multiply(pitchQuaternion).multiply(rollQuaternion);
  }

  update(dt, elapsed, bounds, neighbours, food) {
    this.motion.update(dt, bounds, neighbours, food);
    this.syncAnimation(elapsed, this.motion.stepAccumulator * 120);
  }

  syncAnimation(elapsed, alpha = 1) {
    const pose = this.motion.renderSample(alpha);
    this.velocity.copy(this.motion.velocity);
    this.updatePose(pose);
    this.uniforms.time.value = pose.phase;
    this.uniforms.stroke.value = pose.stroke;
    this.uniforms.turnBend.value = pose.turnBend;
    this.uniforms.pectoral.value = pose.pectoralPhase;
    this.uniforms.finSpread.value = pose.finSpread;
    this.uniforms.pectoralActivity.value = pose.pectoralActivity;
    this.uniforms.finPhase.value = pose.finPhase;
    this.uniforms.finFlow.value = pose.finFlow;
    this.rig.update(pose.phase, pose.stroke, pose.turnBend, null, pose.poseAngles, pose.pitchBend);
    const breath = .5 + .5 * pose.breath;
    this.oralSurface.morphTargetInfluences[0] = Math.min(1, breath * breath * .75 + pose.bite * .65);
    this.uniforms.breath.value = pose.breath;
  }

  dispose() {
    this.rig.dispose();
    this.group.traverse((object) => {
      object.geometry?.dispose();
      object.customDepthMaterial?.dispose();
      if (object.material) object.material.dispose();
    });
  }
}
