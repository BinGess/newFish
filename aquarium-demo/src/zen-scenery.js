import * as THREE from 'three';
import { gardenCurrentGLSL } from './garden-current.js';
import { createGardenPlants } from './garden-plants.js';

let artwork = null;
export async function loadZenArtwork(source) {
  if (artwork) return artwork;
  artwork = await new THREE.TextureLoader().loadAsync(source);
  artwork.colorSpace = THREE.SRGBColorSpace;
  artwork.minFilter = THREE.LinearMipmapLinearFilter;
  artwork.magFilter = THREE.LinearFilter;
  artwork.generateMipmaps = true;
  return artwork;
}

export function disposeZenArtwork() {
  artwork?.dispose();
  artwork = null;
}

export const ZEN_ARTWORK_ASPECT = 2048 / 1918;
export function zenFraming(aspect, sourceAspect = ZEN_ARTWORK_ASPECT) {
  const ratio = Math.max(.01, aspect) / sourceAspect;
  const width = .96 * Math.min(1, ratio);
  const height = .96 * Math.min(1, 1 / ratio);
  // Tablet windows include the floating leaves and bridge together. Very wide
  // phones move down towards the architecture rather than stretching the photo.
  const tablet = THREE.MathUtils.smoothstep(aspect, sourceAspect, 1.4);
  const wide = THREE.MathUtils.smoothstep(aspect, 1.45, 2.2);
  return { width, height, centerX: .5, centerY: .5 + .062 * tablet - .147 * wide };
}

export const zenDepthGLSL = `
  float oval(vec2 p,vec2 c,vec2 r){
    return 1.-smoothstep(.72,1.02,length((p-c)/r));
  }
  float zenDepth(vec2 p){
    float stone=oval(p,vec2(.235,.48),vec2(.18,.36));
    float pavilion=oval(p,vec2(.82,.35),vec2(.17,.24));
    float bridge=oval(p,vec2(.56,.30),vec2(.23,.14));
    float bed=1.-smoothstep(.07,.23,p.y);
    return max(max(stone*.72,pavilion*.78),max(bridge*.85,bed*.90));
  }
`;

function createZenBubbles(uniforms) {
  const positions = [], phases = [];
  for (let i = 0; i < 64; i++) {
    positions.push(Math.sin(i * 2.4) * .023, .255 + (i / 64) * .64, 0);
    phases.push(i * 2.39996, .0025 + (i % 7) * .00070);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aBubble', new THREE.Float32BufferAttribute(phases, 2));
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: true,
    vertexShader: `
      uniform float uTime,uZoom,uPixelHeight,uPixelRatio,uDepth;
      uniform vec2 uFraming,uCenter,uPan;
      attribute vec2 aBubble;
      varying float vAlpha,vDistance;
      ${zenDepthGLSL}
      void main(){
        vec2 p=position.xy;
        p.y=.255+mod(position.y-.255+uTime*(.048+.012*sin(aBubble.x)),.64);
        float rise=(p.y-.255)/.64;
        p.x=.292+.15*smoothstep(.26,.56,p.y)+.045*rise
          +position.x*mix(1.,1.7,rise);
        p.x+=sin(uTime*1.35+aBubble.x+p.y*6.)*.005;
        float relief=zenDepth(p);
        // The outlet sits in front of the photographed rock. Keep the rings
        // just in front of its relief, still behind the real swimming fish.
        vDistance=uDepth-max(relief*3.+.28,.85);
        p-=uPan*(.35+relief*.65);
        vec2 screen=(p-uCenter)/(uFraming*(1.-uZoom*.13))+.5;
        gl_Position=vec4(screen*2.-1.,0.,1.);
        float size=aBubble.y*mix(1.,.55,rise)*(1.+rise*.18);
        gl_PointSize=clamp(size*2.*uPixelHeight/(uFraming.y*(1.-uZoom*.13)),
          1.5*uPixelRatio,26.*uPixelRatio);
        vAlpha=smoothstep(.255,.29,p.y)*(1.-smoothstep(.80,.895,p.y));
      }`,
    fragmentShader: `
      uniform float uDay,uDepth,uNear,uFar;
      varying float vAlpha,vDistance;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float r=length(p)*2.;
        if(r>1.)discard;
        float rim=exp(-pow((r-.79)*14.,2.));
        float glint=exp(-dot(p-vec2(-.16,.17),p-vec2(-.16,.17))*100.);
        gl_FragColor=vec4(mix(vec3(.35,.48,.68),vec3(.98,.93,.74),uDay),
          (rim*.56+glint*.62)*vAlpha*(.6+.4*uDay));
        gl_FragDepth=uFar/(uFar-uNear)-uFar*uNear/((uFar-uNear)*vDistance);
      }`,
  });
  const bubbles = new THREE.Points(geometry, material);
  bubbles.name = 'zen-rising-bubbles';
  bubbles.frustumCulled = false;
  bubbles.renderOrder = 1;
  return bubbles;
}

export function createZenScenery(time, daylight) {
  const group = new THREE.Group();
  group.name = 'scenery-zen';
  const uniforms = {
    tGarden: { value: artwork }, uTime: time, uDay: daylight,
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
      uniform sampler2D tGarden;
      uniform float uTime,uDay,uZoom,uDepth,uNear,uFar;
      uniform vec2 uFraming,uCenter,uPan;
      ${zenDepthGLSL}
      ${gardenCurrentGLSL}
      void main(){
        vec2 uv=(vUv-.5)*uFraming*(1.-uZoom*.13)+uCenter;
        float depth=zenDepth(uv);
        uv+=uPan*(.35+depth*.65);
        float flow=gardenCurrent(uv,uTime);
        // The original reflected canopy has its own highlights; only refract
        // its image gently rather than laying bright stripes over the scene.
        float surface=smoothstep(.77,.96,uv.y);
        uv+=vec2(sin(uv.y*39.-uTime*.91+flow),
          cos(uv.x*29.+uv.y*13.-uTime*.66))*surface*vec2(.0045,.0025);
        // Individual floating leaves rock at different speeds. Broad masks
        // include their edges, avoiding a rigid leaf over a moving background.
        vec2 leafMotion=vec2(0.);
        for(int i=0;i<6;i++){
          vec2 center;
          vec2 radius;
          if(i==0){center=vec2(.137,.877);radius=vec2(.088,.037);}
          else if(i==1){center=vec2(.27,.829);radius=vec2(.105,.036);}
          else if(i==2){center=vec2(.424,.89);radius=vec2(.088,.045);}
          else if(i==3){center=vec2(.68,.93);radius=vec2(.079,.041);}
          else if(i==4){center=vec2(.83,.88);radius=vec2(.090,.039);}
          else{center=vec2(.713,.82);radius=vec2(.082,.038);}
          float phase=float(i)*1.91;
          float mask=oval(uv,center,radius);
          vec2 delta=uv-center;
          float tilt=sin(uTime*(.49+float(i)*.043)+phase)*.025;
          leafMotion+=mask*(vec2(delta.y,-delta.x)*tilt
            +vec2(sin(uTime*.62+phase)*.0024,cos(uTime*.51+phase)*.0013));
        }
        uv+=leafMotion;
        vec3 pigment=texture2D(tGarden,clamp(uv,.002,.998)).rgb;
        float green=smoothstep(.009,.055,pigment.g-max(pigment.r,pigment.b)*1.08);
        float reeds=max(oval(uv,vec2(.91,.62),vec2(.15,.19)),
          oval(uv,vec2(.08,.55),vec2(.11,.26)));
        reeds=max(reeds,oval(uv,vec2(.34,.62),vec2(.11,.13)));
        float rigid=smoothstep(.18,.40,depth);
        uv.x-=flow*.006*reeds*green*(1.-rigid);
        uv.y+=abs(flow)*.001*reeds*green*(1.-rigid);
        // A small pool flows under the arch; it never bends the red bridge.
        float pool=oval(uv,vec2(.55,.14),vec2(.13,.06));
        uv+=pool*vec2(sin(uv.y*47.-uTime*1.1)*.0025,
          cos(uv.x*35.-uTime*.8)*.0012);
        vec3 c=texture2D(tGarden,clamp(uv,.002,.998)).rgb;
        float path=clamp(uDepth-8.,0.,18.);
        c*=exp(vec3(.014,.018,.029)*path)*1.03;
        c=mix(c*vec3(.24,.37,.61)+vec3(.003,.005,.012),c,uDay);
        gl_FragColor=vec4(c,1.);
        float distance=uDepth-depth*3.;
        gl_FragDepth=uFar/(uFar-uNear)-uFar*uNear/((uFar-uNear)*distance);
      }`,
  });
  const relief = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  relief.name = 'zen-photographic-relief';
  relief.frustumCulled = false;
  group.add(relief);
  group.add(createGardenPlants(uniforms, zenDepthGLSL, {
    name: 'zen-flexible-reeds', depthFunction: 'zenDepth',
    absorption: 'vec3(.014,.018,.029)', exposure: '1.03',
    widthScale: .48, sway: 'mix(.015,.009,broad)',
    opacity: 'mix(.42,.60,vBroad)',
    pigment: 'vec2(.33+vLeaf.x*.004,.55+t*.06)',
    clusters: [
      [.04,.31,.020,.24,10,0], [.08,.37,.018,.22,10,0],
      [.92,.34,.025,.28,14,0], [.97,.37,.025,.24,12,0],
      [.32,.56,.008,.12,12,1], [.35,.56,.008,.10,10,1],
      [.10,.36,.010,.14,10,1], [.13,.38,.010,.12,8,1],
    ],
  }));
  group.add(createZenBubbles(uniforms));
  group.userData.opticalUniforms = uniforms;
  return group;
}

export function updateZenView(group, camera, yaw, pitch, zoom, canvas) {
  const uniforms = group.userData.opticalUniforms;
  const image = artwork?.image;
  const sourceAspect = image?.width && image?.height ? image.width / image.height : ZEN_ARTWORK_ASPECT;
  const framing = zenFraming(camera.aspect, sourceAspect);
  uniforms.uFraming.value.set(framing.width, framing.height);
  uniforms.uCenter.value.set(framing.centerX, framing.centerY);
  uniforms.uPan.value.set(yaw * .035, (pitch - .035) * .08);
  uniforms.uZoom.value = THREE.MathUtils.clamp(zoom, 0, 1);
  uniforms.uNear.value = camera.near;
  uniforms.uFar.value = camera.far;
  uniforms.uPixelHeight.value = canvas?.height || 834;
  uniforms.uPixelRatio.value = canvas?.clientHeight ? canvas.height / canvas.clientHeight : 1;
}
