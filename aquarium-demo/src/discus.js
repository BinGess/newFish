import * as THREE from 'three';
import { fishSkin } from './fish.js';
import { noiseGLSL } from './graphics.js';

// Both flanks and unpaired fins sample the same reference coordinates. The UV
// projection uses the rest shape, so the reference detail follows the skeleton.
const atlasGLSL = `
  uniform sampler2D uDiscusAtlas;
  vec2 discusAtlasUv(vec3 p) {
    return vec2(1120.+p.x*650.,1020.-p.y*650.)/2048.;
  }
`;

export function discusIrisMaterial() {
  const material = new THREE.MeshPhysicalMaterial({
    color: 'white', roughness: .33, metalness: .04, clearcoat: .25,
    clearcoatRoughness: .26, specularIntensity: .28,
  });
  material.userData.discusIris = true;
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `
      #include <common>
      varying vec3 vIrisPosition;
    `).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vIrisPosition=position;
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      varying vec3 vIrisPosition;
    `).replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 eye=vIrisPosition.xy/.087;
      float r=length(eye), a=atan(eye.y,eye.x);
      float fibres=.5+.5*sin(a*91.+r*20.);
      fibres=mix(.5,fibres,1.-smoothstep(.5,1.5,fwidth(a*91.)));
      vec3 red=mix(vec3(.050,.001,.008),vec3(.28,.003,.009),fibres);
      red*=.65+.35*smoothstep(-.7,.4,-eye.y);
      red=mix(vec3(.005,.006,.010),red,smoothstep(.47,.59,r));
      red=mix(red,vec3(.011,.021,.029),smoothstep(.83,.99,r));
      diffuseColor.rgb*=red;
    `);
  };
  material.customProgramCacheKey = () => 'discus-reference-iris-1';
  return material;
}

export function discusBodyMaterial() {
  const material = new THREE.MeshPhysicalMaterial({
    color: 'white', roughness: .44, metalness: .06, clearcoat: .10,
    clearcoatRoughness: .32, specularIntensity: .25,
    iridescence: .10, iridescenceIOR: 1.28, iridescenceThicknessRange: [230, 350],
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.uDiscusAtlas = { value: fishSkin('discus') };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `
      #include <common>
      varying vec3 vDiscusPosition;
    `).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vDiscusPosition=position;
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      varying vec3 vDiscusPosition;
      ${noiseGLSL}
      ${atlasGLSL}
    `).replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 reference=texture2D(uDiscusAtlas,discusAtlasUv(vDiscusPosition)).rgb;
      // The photograph's fine scale variation supplies the relief, without a
      // uniform dot grid that competes with the large, irregular blue markings.
      float micro=dot(reference,vec3(.22,.57,.21));
      diffuseColor.rgb*=reference*.48;
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      normal=detailBump(-vViewPosition,normal,micro*.0010);
    `);
  };
  material.customProgramCacheKey = () => 'discus-reference-body-2';
  return material;
}

export function discusFinMaterial(uniforms, kind, side) {
  const filament = kind === 'filament', paired = kind === 'pectoral', tail = kind === 'tail';
  const material = new THREE.MeshPhysicalMaterial({
    color: 'white', transparent: !filament, opacity: filament ? 1 : paired ? .30 : tail ? .76 : .94,
    side: THREE.DoubleSide, depthWrite: !paired, roughness: .42,
    metalness: .03, specularIntensity: .22,
  });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      uDiscusAtlas: { value: fishSkin('discus') },
      uFinPhase: uniforms.finPhase, uFinFlow: uniforms.finFlow,
      uPectoral: uniforms.pectoral, uActivity: uniforms.activity,
      uPhase: uniforms.phase, uStroke: uniforms.stroke,
      uSpread: uniforms.spread, uTurnBend: uniforms.turnBend,
    });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `
      #include <common>
      uniform float uFinPhase,uFinFlow,uPectoral,uActivity,uPhase,uStroke,uSpread,uTurnBend;
      varying vec3 vDiscusPosition;
      varying vec2 vDiscusFinUv;
    `).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vDiscusPosition=position; vDiscusFinUv=uv;
      float flex=pow(uv.x,1.65);
      ${filament ? `
        float turn=clamp(uTurnBend/.70,-1.,1.);
        transformed.z+=sin(uFinPhase-uv.x*3.2+${side.toFixed(1)})*flex*.072*(.42+uFinFlow);
        transformed.z-=turn*flex*.16;
        transformed.x+=sin(uFinPhase*.7-uv.x*2.1)*flex*.022-flex*(.04+.09*uFinFlow);
      ` : paired ? `
        float paddle=uPectoral+${(side*.9).toFixed(1)}-uv.x*1.9-uv.y*.78;
        float inside=clamp(uTurnBend/.65,-1.,1.)*${side.toFixed(1)};
        transformed.z+=${side.toFixed(1)}*sin(paddle)*flex*.115*uActivity*(1.-inside*.28);
        transformed.z+=${side.toFixed(1)}*flex*(clamp(uSpread-1.,0.,1.6)*.12+max(0.,inside)*.090+inside*.032);
        transformed.x-=flex*clamp(uSpread-1.,0.,1.6)*.042;
        transformed.y+=sin(paddle-.45)*flex*.030*uActivity;
      ` : `
        float turn=clamp(uTurnBend/.70,-1.,1.);
        transformed.z+=sin(uFinPhase-uv.x*2.7+uv.y*7.2)*flex*.052*(.32+uFinFlow);
        transformed.z+=sin(uPhase-3.25-uv.x*2.2-uv.y*1.4)*flex*.028*(.2+uStroke);
        transformed.z-=turn*flex*.072;
      `}
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      varying vec3 vDiscusPosition;
      varying vec2 vDiscusFinUv;
      ${atlasGLSL}
    `).replace('#include <color_fragment>', `
      #include <color_fragment>
      float rim=smoothstep(.85,1.,vDiscusFinUv.x);
      ${filament ? `
        diffuseColor.rgb=mix(vec3(.24,.085,.014),vec3(.008,.29,.45),
          .5+.5*sin(vDiscusFinUv.x*8.));
      ` : paired ? `
        float ribs=vDiscusFinUv.y*29.;
        float ray=1.-smoothstep(.012,.04+fwidth(ribs),abs(fract(ribs)-.5));
        diffuseColor.rgb=mix(vec3(.035,.065,.060),vec3(.27,.19,.09),ray);
        diffuseColor.a*=.18+ray*.57;
      ` : `
        vec4 reference=texture2D(uDiscusAtlas,discusAtlasUv(vDiscusPosition));
        diffuseColor.rgb=reference.rgb*${tail ? '.65' : '.48'};
        diffuseColor.a*=reference.a*(1.-rim*${tail ? '.22' : '.28'});
        ${tail ? 'diffuseColor.a*=.47+.48*dot(reference.rgb,vec3(.24,.58,.18));' : ''}
      `}
    `);
  };
  material.customProgramCacheKey = () => `discus-reference-fin-2-${kind}-${side}`;
  return material;
}
