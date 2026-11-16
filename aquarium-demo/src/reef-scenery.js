import * as THREE from 'three';
import { gardenCurrentGLSL } from './garden-current.js';

let artwork = null;
export async function loadReefArtwork(source) {
  if (artwork) return artwork;
  artwork = await new THREE.TextureLoader().loadAsync(source);
  artwork.colorSpace = THREE.SRGBColorSpace;
  artwork.minFilter = THREE.LinearMipmapLinearFilter;
  artwork.magFilter = THREE.LinearFilter;
  artwork.generateMipmaps = true;
  return artwork;
}

export function disposeReefArtwork() {
  artwork?.dispose();
  artwork = null;
}

export const REEF_ARTWORK_ASPECT = 2048 / 1918;
export function reefFraming(aspect, sourceAspect = REEF_ARTWORK_ASPECT) {
  const ratio = Math.max(.01, aspect) / sourceAspect;
  const width = .96 * Math.min(1, ratio);
  const height = .96 * Math.min(1, 1 / ratio);
  const wide = THREE.MathUtils.smoothstep(aspect, sourceAspect, 2.1);
  const centerX = .43 + .07 * THREE.MathUtils.smoothstep(aspect, .50, sourceAspect);
  // Keep the water and lantern together on tablets; center wide phones on the
  // tree, lantern and rear stones without stretching their silhouettes.
  return { width, height, centerX, centerY: .5 + .12 * wide };
}

export const reefDepthGLSL = `
  float oval(vec2 p,vec2 c,vec2 r){
    return 1.-smoothstep(.72,1.02,length((p-c)/r));
  }
  float reefDepth(vec2 p){
    float lantern=oval(p,vec2(.415,.55),vec2(.085,.14));
    float left=oval(p,vec2(.20,.36),vec2(.145,.15));
    float middle=oval(p,vec2(.46,.34),vec2(.16,.075));
    float rear=oval(p,vec2(.71,.47),vec2(.145,.12));
    float front=oval(p,vec2(.78,.15),vec2(.19,.11));
    float sand=1.-smoothstep(.05,.28,p.y);
    return max(max(lantern*.70,left*.82),
      max(max(middle*.88,rear*.55),max(front*.95,sand*.92)));
  }
`;

function createReefBubbles(uniforms) {
  const positions = [], phases = [];
  for (let i = 0; i < 32; i++) {
    positions.push(.655 + Math.sin(i * 2.4) * .009, .54 + i / 32 * .36, 0);
    phases.push(i * 2.39996, .001 + (i % 6) * .00028);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aBubble', new THREE.Float32BufferAttribute(phases, 2));
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: true,
    vertexShader: `
      uniform float uTime,uZoom,uPixelHeight,uPixelRatio;
      uniform vec2 uFraming,uCenter,uPan;
      attribute vec2 aBubble;
      varying float vAlpha;
      void main(){
        vec2 p=position.xy;
        p.y=.54+mod(position.y-.54+uTime*(.027+.005*sin(aBubble.x)),.36);
        p.x+=sin(uTime*1.4+aBubble.x+p.y*7.)*.0035;
        p-=uPan*.36;
        vec2 screen=(p-uCenter)/(uFraming*(1.-uZoom*.13))+.5;
        gl_Position=vec4(screen*2.-1.,0.,1.);
        gl_PointSize=clamp(aBubble.y*2.*uPixelHeight/uFraming.y,2.*uPixelRatio,8.*uPixelRatio);
        vAlpha=smoothstep(.54,.59,p.y)*(1.-smoothstep(.83,.90,p.y));
      }`,
    fragmentShader: `
      uniform float uDay,uDepth,uNear,uFar;
      varying float vAlpha;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float r=length(p)*2.;
        if(r>1.)discard;
        float rim=exp(-pow((r-.76)*10.,2.));
        float glint=exp(-dot(p-vec2(-.16,.17),p-vec2(-.16,.17))*100.);
        gl_FragColor=vec4(mix(vec3(.34,.49,.65),vec3(.84,.95,.93),uDay),
          (rim*.27+glint*.47)*vAlpha*(.55+.45*uDay));
        float distance=uDepth-.6;
        gl_FragDepth=uFar/(uFar-uNear)-uFar*uNear/((uFar-uNear)*distance);
      }`,
  });
  const bubbles = new THREE.Points(geometry, material);
  bubbles.name = 'reef-rising-bubbles';
  bubbles.frustumCulled = false;
  bubbles.renderOrder = -1;
  return bubbles;
}

export function createReefScenery(time, daylight) {
  const group = new THREE.Group();
  group.name = 'scenery-reef';
  const uniforms = {
    tReef: { value: artwork }, uTime: time, uDay: daylight,
    uFraming: { value: new THREE.Vector2(1, 1) },
    uCenter: { value: new THREE.Vector2(.5, .5) },
    uPan: { value: new THREE.Vector2() }, uZoom: { value: 0 },
    uDepth: { value: 22 }, uNear: { value: .1 }, uFar: { value: 100 },
    uPixelHeight: { value: 1 }, uPixelRatio: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, depthWrite: true, depthTest: true,
    vertexShader: `
      varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D tReef;
      uniform float uTime,uDay,uZoom,uDepth,uNear,uFar;
      uniform vec2 uFraming,uCenter,uPan;
      ${reefDepthGLSL}
      ${gardenCurrentGLSL}
      void main(){
        vec2 uv=(vUv-.5)*uFraming*(1.-uZoom*.13)+uCenter;
        float depth=reefDepth(uv);
        uv+=uPan*(.35+depth*.65);
        float flow=gardenCurrent(uv,uTime);
        // Refract the photographed surface itself; no synthetic light bands.
        float surface=smoothstep(.78,.96,uv.y);
        uv+=surface*vec2(sin(uv.y*36.-uTime*.73+flow)*.0038,
          cos(uv.x*27.+uv.y*11.-uTime*.57)*.0021);
        vec3 pigment=texture2D(tReef,clamp(uv,.002,.998)).rgb;
        float green=smoothstep(.005,.032,pigment.g-max(pigment.r,pigment.b)*1.06);
        float rigid=smoothstep(.16,.36,depth);
        // Bend the photographed fine foliage, retaining every needle and the
        // anchored stem. Branches respond with different phases along the tree.
        float tree=oval(uv,vec2(.28,.64),vec2(.125,.155));
        float height=smoothstep(.46,.77,uv.y);
        float branch=sin(uv.y*67.-uTime*1.12+uv.x*24.)*.0014;
        float bend=flow*.0055*height*height+branch*height;
        uv.x-=tree*green*(1.-rigid)*bend;
        uv.y+=tree*green*(1.-rigid)*abs(flow)*height*.0007;
        float rearPlants=max(oval(uv,vec2(.73,.67),vec2(.17,.20)),
          oval(uv,vec2(.97,.62),vec2(.09,.26)));
        rearPlants=max(rearPlants,oval(uv,vec2(.06,.52),vec2(.08,.17)));
        uv.x-=rearPlants*green*(1.-rigid)*flow*.004;
        vec3 c=texture2D(tReef,clamp(uv,.002,.998)).rgb;
        float path=clamp(uDepth-8.,0.,18.);
        c*=exp(vec3(.018,.014,.013)*path)*1.02;
        c=mix(c*vec3(.24,.39,.57)+vec3(.002,.005,.009),c,uDay);
        gl_FragColor=vec4(c,1.);
        float distance=uDepth-depth*3.;
        gl_FragDepth=uFar/(uFar-uNear)-uFar*uNear/((uFar-uNear)*distance);
      }`,
  });
  const relief = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  relief.name = 'reef-photographic-relief';
  relief.frustumCulled = false;
  group.add(relief, createReefBubbles(uniforms));
  group.userData.opticalUniforms = uniforms;
  return group;
}

export function updateReefView(group, camera, yaw, pitch, zoom, canvas) {
  const uniforms = group.userData.opticalUniforms;
  const image = artwork?.image;
  const sourceAspect = image?.width && image?.height ? image.width / image.height : REEF_ARTWORK_ASPECT;
  const framing = reefFraming(camera.aspect, sourceAspect);
  uniforms.uFraming.value.set(framing.width, framing.height);
  uniforms.uCenter.value.set(framing.centerX, framing.centerY);
  uniforms.uPan.value.set(yaw * .035, (pitch - .035) * .08);
  uniforms.uZoom.value = THREE.MathUtils.clamp(zoom, 0, 1);
  uniforms.uNear.value = camera.near;
  uniforms.uFar.value = camera.far;
  uniforms.uPixelHeight.value = canvas?.height || 834;
  uniforms.uPixelRatio.value = canvas?.clientHeight ? canvas.height / canvas.clientHeight : 1;
}
