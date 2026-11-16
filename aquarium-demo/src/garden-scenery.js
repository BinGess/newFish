import * as THREE from 'three';
import { gardenCurrentGLSL } from './garden-current.js';
import { createGardenPlants } from './garden-plants.js';

let artwork = null;

// Entry points preload the embedded image before the first aquarium frame.
// Keeping asset imports out of this module also lets scene tests run in Node.
export async function loadGardenArtwork(source) {
  if (artwork) return artwork;
  artwork = await new THREE.TextureLoader().loadAsync(source);
  artwork.colorSpace = THREE.SRGBColorSpace;
  artwork.minFilter = THREE.LinearMipmapLinearFilter;
  artwork.magFilter = THREE.LinearFilter;
  artwork.generateMipmaps = true;
  return artwork;
}

export function disposeGardenArtwork() {
  artwork?.dispose();
  artwork = null;
}

// Depth envelopes for the main left stone, right stone, and the foreground.
// These masks move material features together while retaining fine photo detail.
export const gardenDepthGLSL = `
  float oval(vec2 p,vec2 center,vec2 radius){
    return 1.-smoothstep(.70,1.05,length((p-center)/radius));
  }
  float gardenDepth(vec2 p){
    float left=oval(p,vec2(.245,.51),vec2(.165,.27));
    float right=oval(p,vec2(.80,.37),vec2(.16,.22));
    float near=1.-smoothstep(.12,.38,p.y);
    return max(max(left*.64,right*.53),near*.87);
  }
`;

export const GARDEN_ARTWORK_ASPECT = 2048 / 1918;

export function gardenFraming(aspect, sourceAspect = GARDEN_ARTWORK_ASPECT) {
  // Cover the viewport with an isotropic image scale. UV width / height must
  // account for the source image dimensions, not just the screen dimensions.
  const ratio = Math.max(.01, aspect) / sourceAspect;
  const width = .96 * Math.min(1, ratio);
  const height = .96 * Math.min(1, 1 / ratio);
  // A wide viewport crops the floor rather than the waterline. The small inset
  // also reserves enough photo detail for camera parallax and surface ripples.
  const wide = THREE.MathUtils.smoothstep(aspect, sourceAspect, 2.1);
  return { width, height, centerX: .5, centerY: .5 + .12 * wide };
}

export function createGardenScenery(time, daylight) {
  const group = new THREE.Group();
  group.name = 'scenery-garden';
  const uniforms = {
    tGarden: { value: artwork },
    uTime: time, uDay: daylight,
    uFraming: { value: new THREE.Vector2(1, 1) },
    uCenter: { value: new THREE.Vector2(.5, .5) },
    uPan: { value: new THREE.Vector2() },
    uZoom: { value: 0 },
    uDepth: { value: 22 }, uNear: { value: .1 }, uFar: { value: 100 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, depthWrite: true, depthTest: true,
    vertexShader: `
      varying vec2 vUv;
      void main(){
        vUv=uv;
        // Clip-space photo relief covers every viewport, independent of tank x
        // compression. Fragment depth keeps the scenery behind the real fish.
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D tGarden;
      uniform float uTime,uDay,uZoom,uDepth,uNear,uFar;
      uniform vec2 uFraming,uCenter,uPan;
      ${gardenDepthGLSL}
      ${gardenCurrentGLSL}
      void main(){
        vec2 uv=(vUv-.5)*uFraming*(1.-uZoom*.13)+uCenter;
        float depth=gardenDepth(uv);
        uv+=uPan*(.35+depth*.65);
        // Surface waves bend the reflected canopy. Submerged stones retain
        // their photographed lighting without animated bands or highlights.
        float surface=smoothstep(.77,.94,uv.y);
        float flow=gardenCurrent(uv,uTime);
        vec2 ripple=vec2(sin(uv.y*46.-uTime*1.05+flow),
          cos(uv.x*34.+uv.y*17.-uTime*.78));
        uv+=ripple*surface*vec2(.008,.0045);
        vec3 base=texture2D(tGarden,clamp(uv,.002,.998)).rgb;
        float green=smoothstep(.015,.075,base.g-max(base.r,base.b)*1.12);
        float rise=smoothstep(.43,.77,uv.y);
        float grasses=green*rise*(1.-smoothstep(.78,.85,uv.y))
          *(1.-smoothstep(.22,.48,depth));
        uv.x-=flow*.013*grasses;
        uv.y+=abs(flow)*.002*grasses;
        vec3 c=texture2D(tGarden,clamp(uv,.002,.998)).rgb;
        // The image is already photographed through water. Compensate its
        // extra optical-pass attenuation instead of applying absorption twice.
        float path=clamp(uDepth-8.,0.,18.);
        c*=exp(vec3(.038,.015,.012)*path)*1.07;
        vec3 moon=c*vec3(.20,.36,.62)+vec3(.003,.006,.014);
        c=mix(moon,c,uDay);
        gl_FragColor=vec4(c,1.);
        float distance=uDepth-depth*3.;
        gl_FragDepth=uFar/(uFar-uNear)-uFar*uNear/((uFar-uNear)*distance);
        // Tone mapping happens once in WaterOptics.
      }`,
  });
  const relief = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  relief.frustumCulled = false;
  relief.name = 'garden-photographic-relief';
  group.add(relief);
  group.add(createGardenPlants(uniforms, gardenDepthGLSL));
  group.userData.opticalUniforms = uniforms;
  return { group, sand: null };
}

export function updateGardenView(group, camera, yaw, pitch, zoom) {
  const uniforms = group.userData.opticalUniforms;
  const image = artwork?.image;
  const sourceAspect = image?.width && image?.height ? image.width / image.height : GARDEN_ARTWORK_ASPECT;
  const framing = gardenFraming(camera.aspect, sourceAspect);
  uniforms.uFraming.value.set(framing.width, framing.height);
  uniforms.uCenter.value.set(framing.centerX, framing.centerY);
  uniforms.uPan.value.set(yaw * .035, (pitch - .035) * .08);
  uniforms.uZoom.value = THREE.MathUtils.clamp(zoom, 0, 1);
  uniforms.uNear.value = camera.near;
  uniforms.uFar.value = camera.far;
}
