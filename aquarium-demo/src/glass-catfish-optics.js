import * as THREE from 'three';
import { noiseGLSL } from './graphics.js';
import { GLASS_TISSUE, GLASS_FINS } from './glass-catfish-artwork.js';

const tissue = new THREE.Texture();
tissue.colorSpace = THREE.SRGBColorSpace;
tissue.anisotropy = 4;
const finTissue = new THREE.Texture();
finTissue.colorSpace = THREE.SRGBColorSpace;
finTissue.anisotropy = 4;
let loading;
export function loadGlassTissue() {
  if (!loading) loading = Promise.all([[GLASS_TISSUE,tissue],[GLASS_FINS,finTissue]].map(([uri,target]) =>
    new THREE.TextureLoader().loadAsync(uri).then(loaded => {
      target.image = loaded.image; target.needsUpdate = true; loaded.dispose();
    })));
  return loading;
}
export function disposeGlassTissue() { tissue.dispose(); finTissue.dispose(); }

// Clear tissue with a milky edge, a pearlescent head and filtered microscopic
// sparkle. Alpha preserves the actual scenery and bones on native WebViews.
export function glassBodyMaterial() {
  const material = new THREE.MeshPhysicalMaterial({
    color: '#d8e6df', transparent: true, opacity: 1, depthWrite: false,
    roughness: .22, metalness: .04, clearcoat: .65, clearcoatRoughness: .14,
    iridescence: .90, iridescenceIOR: 1.23, iridescenceThicknessRange: [240, 470],
    specularIntensity: .50,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.uGlassTissue = { value: tissue };
    shader.vertexShader = shader.vertexShader.replace('#include <common>',
      '#include <common>\nvarying vec3 vGlassPosition;\nvarying vec2 vGlassTissueUv;')
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vGlassPosition=position;
        vGlassTissueUv=vec2((.935-position.x)/1.895,(position.y+.30282)/.65560);
      `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>',
      `#include <common>\nvarying vec3 vGlassPosition;\nvarying vec2 vGlassTissueUv;
       uniform sampler2D uGlassTissue;\n${noiseGLSL}`)
      .replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        float grain=filteredDetailNoise(vGlassPosition*140.);
        normal=detailBump(-vViewPosition,normal,(grain-.5)*.00012);
        float facing=abs(dot(normal,normalize(vViewPosition)));
        float rim=pow(1.-facing,1.65);
        float head=smoothstep(.39,.79,vGlassPosition.x);
        float belly=(1.-smoothstep(-.25,-.09,vGlassPosition.y))*(1.-smoothstep(.56,.79,vGlassPosition.x));
        float phase=vGlassPosition.x*8.+vGlassPosition.y*15.+facing*6.
          +detailNoise(vGlassPosition*24.)*3.;
        vec3 pearl=.64+.36*cos(vec3(.3,2.35,4.45)+phase);
        vec3 silver=mix(vec3(.73,.84,.81),vec3(.96,.89,.78),head*.55);
        vec4 reference=texture2D(uGlassTissue,vGlassTissueUv);
        float referenceLuma=dot(reference.rgb,vec3(.2126,.7152,.0722));
        reference.rgb=max(vec3(0.),mix(vec3(referenceLuma),reference.rgb,1.45));
        float flank=pow(facing,.5);
        diffuseColor.rgb*=mix(mix(silver,pearl,.20+rim*.44),reference.rgb,
          reference.a*flank*.88);
        diffuseColor.a=.035+rim*.40+head*.14+belly*.025+reference.a*flank*.44;
        float glint=pow(grain,10.)*detailCoverage(vGlassPosition*140.);
      `).replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=pearl*(rim*.20+glint*.42+head*.028)
          +reference.rgb*reference.a*flank*(.20+smoothstep(.42,.78,referenceLuma)*.36);
      `).replace('#include <opaque_fragment>', `
        outgoingLight=mix(outgoingLight,reference.rgb*1.65,reference.a*flank*.94);
        #include <opaque_fragment>
      `);
  };
  material.customProgramCacheKey = () => 'glass-tissue-2';
  return material;
}

export function glassFinMaterial(uniforms, kind, side) {
  const barbel = kind === 'filament';
  const paired = kind === 'pectoral' || kind === 'pelvic';
  const material = new THREE.MeshPhysicalMaterial({
    color: barbel ? '#dfd8ba' : '#bdcfc9', transparent: true, opacity: barbel ? .70 : .58,
    depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    roughness: .28, metalness: .05, clearcoat: .38, specularIntensity: .40,
    iridescence: .90, iridescenceIOR: 1.23, iridescenceThicknessRange: [240, 470],
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.uGlassFinPhoto = { value: finTissue };
    Object.assign(shader.uniforms, { uFinPhase: uniforms.finPhase, uFinFlow: uniforms.finFlow,
      uPectoral: uniforms.pectoral, uActivity: uniforms.activity,
      uPhase: uniforms.phase, uStroke: uniforms.stroke, uTurnBend: uniforms.turnBend, uSpread: uniforms.spread });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `
      #include <common>
      uniform float uFinPhase,uFinFlow,uPectoral,uActivity,uPhase,uStroke,uTurnBend,uSpread;
      varying vec2 vGlassFinUv;
      varying vec3 vGlassFinPosition;
    `).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vGlassFinUv=uv; vGlassFinPosition=position;
      float flex=pow(uv.x,1.65);
      ${barbel ? `
        float turn=clamp(uTurnBend/.72,-1.,1.);
        transformed.z+=sin(uFinPhase*.85-uv.x*3.1+${side.toFixed(1)})*flex*.042*(.45+uFinFlow);
        transformed.z-=turn*flex*.11;
        transformed.y+=sin(uFinPhase*.55-uv.x*3.4)*flex*.018-flex*uFinFlow*.025;
      ` : paired ? `
        float inside=clamp(uTurnBend/.68,-1.,1.)*${side.toFixed(1)};
        float paddle=uPectoral+${(side*.8).toFixed(1)}-uv.x*1.9-uv.y*.68;
        transformed.z+=${side.toFixed(1)}*flex*(sin(paddle)*.085*uActivity*(1.-inside*.26)
          +clamp(uSpread-1.,0.,1.5)*.048+max(0.,inside)*.052);
        transformed.y+=sin(paddle-.4)*flex*.024*uActivity;
      ` : `
        float turn=clamp(uTurnBend/.72,-1.,1.);
        transformed.z+=sin(uPhase-4.35-uv.y*${kind === 'anal' ? '8.5' : '3.2'}-uv.x*2.4)*flex*.030*(.22+uStroke);
        transformed.z+=sin(uFinPhase-uv.y*5.6-uv.x*2.6)*flex*.024*(.32+uFinFlow);
        transformed.z-=turn*flex*.058;
      `}
    `);
    if (!barbel) shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      varying vec2 vGlassFinUv;
      varying vec3 vGlassFinPosition;
      uniform sampler2D uGlassFinPhoto;
      ${noiseGLSL}
    `).replace('#include <color_fragment>', `
      #include <color_fragment>
      float rays=vGlassFinUv.y*${kind === 'anal' ? '52.' : kind === 'tail' ? '30.' : paired ? '17.' : '16.'};
      float aa=max(fwidth(rays),.01), d=abs(fract(rays)-.5);
      float ray=1.-smoothstep(.027-aa*.5,.027+aa*.5,d);
      float branch=1.-smoothstep(.017-aa*.5,.017+aa*.5,
        abs(fract(rays+smoothstep(.55,1.,vGlassFinUv.x)*.21)-.5));
      float edge=smoothstep(.965,1.,vGlassFinUv.x);
      float root=1.-smoothstep(.0,.35,vGlassFinUv.x);
      float grain=filteredDetailNoise(vGlassFinPosition*150.);
      vec3 pearl=.62+.38*cos(vec3(.2,2.3,4.4)+vGlassFinPosition.x*10.
        +vGlassFinPosition.y*15.+vGlassFinUv.x*3.+grain*.8);
      vec4 finPhoto=texture2D(uGlassFinPhoto,vec2((.935-vGlassFinPosition.x)/2.4507,
        (vGlassFinPosition.y+.60876)/1.34259));
      float photoCoverage=smoothstep(.02,.20,finPhoto.a);
      ray*=1.-photoCoverage; branch*=1.-photoCoverage;
      float finLuma=dot(finPhoto.rgb,vec3(.2126,.7152,.0722));
      finPhoto.rgb=max(vec3(0.),mix(vec3(finLuma),finPhoto.rgb,1.35));
      diffuseColor.rgb*=mix(mix(vec3(.78+ray*.20),pearl,.30+edge*.30),finPhoto.rgb,finPhoto.a*.90);
      diffuseColor.a*=.14+ray*.18+branch*.04+edge*.18+root*.10;
      diffuseColor.a+=finPhoto.a*${paired ? '.23' : '.46'};
    `).replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=pearl*(ray*.055+edge*.16+pow(grain,12.)*.30)*vGlassFinUv.x
        +finPhoto.rgb*finPhoto.a*.55;
    `);
  };
  material.customProgramCacheKey = () => `glass-membrane-2-${kind}-${side}`;
  return material;
}
