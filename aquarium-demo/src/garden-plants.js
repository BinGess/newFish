import * as THREE from 'three';
import { gardenCurrentGLSL } from './garden-current.js';

// Flexible ribbons in reference-image coordinates. Their roots stay attached
// to the planted banks while each leaf bends and twists along its length.
// One draw call; all motion stays on the GPU.
export function createGardenPlants(uniforms, depthGLSL, options = {}) {
  let seed = 2043;
  const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  const positions = [], roots = [], forms = [], indices = [];
  const clusters = options.clusters || [
    // Background hair grass, with the stone silhouettes in front of it.
    [.08, .52, .040, .25, 22, 0], [.15, .52, .035, .26, 18, 0],
    [.38, .49, .035, .24, 20, 0], [.43, .48, .032, .25, 18, 0],
    [.72, .51, .042, .23, 22, 0], [.86, .47, .043, .27, 22, 0],
    [.95, .51, .030, .24, 18, 0],
    // Short foreground leaves sit in the existing broad-leaf rosettes.
    [.12, .37, .012, .082, 7, 1], [.33, .32, .010, .065, 7, 1],
    [.40, .26, .009, .074, 7, 1], [.46, .21, .010, .058, 6, 1],
    [.10, .15, .012, .095, 8, 1], [.31, .08, .015, .079, 8, 1],
    [.81, .13, .012, .075, 8, 1], [.94, .21, .010, .062, 7, 1],
  ];
  const segments = 14;
  for (const [x, y, spread, height, count, broad] of clusters) {
    for (let leaf = 0; leaf < count; leaf++) {
      const rootX = x + (random() - .5) * spread * 2;
      const rootY = y + (random() - .5) * spread;
      const length = height * (.65 + random() * .65);
      const lean = (random() - .5) * (broad ? .12 : .18);
      const width = (broad ? .0035 + random() * .0035 : .0013 + random() * .0012)
        * (options.widthScale || 1);
      const phase = random() * Math.PI * 2;
      const start = positions.length / 3;
      for (let row = 0; row <= segments; row++) {
        for (const side of [-1, 1]) {
          positions.push(side, row / segments, 0);
          roots.push(rootX, rootY, length, lean);
          forms.push(width, phase, broad);
        }
      }
      for (let row = 0; row < segments; row++) {
        const a = start + row * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aRoot', new THREE.Float32BufferAttribute(roots, 4));
  geometry.setAttribute('aForm', new THREE.Float32BufferAttribute(forms, 3));
  geometry.setIndex(indices);
  const material = new THREE.ShaderMaterial({
    uniforms, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
    transparent: true,
    vertexShader: `
      uniform float uTime,uZoom;
      uniform vec2 uFraming,uCenter,uPan;
      attribute vec4 aRoot;
      attribute vec3 aForm;
      varying vec2 vLeaf,vPhoto;
      varying float vTwist,vBroad,vPhase;
      ${gardenCurrentGLSL}
      void main(){
        float t=position.y;
        float flex=t*t;
        float broad=aForm.z;
        float flow=gardenCurrent(aRoot.xy,uTime);
        float lag=gardenCurrent(aRoot.xy,uTime-t*.55);
        float ripple=sin(uTime*1.7+aForm.y-t*4.2)*.17;
        float sway=(flow*.70+lag*.30+ripple)*${options.sway || 'mix(.029,.012,broad)'};
        float twist=sin(uTime*.85+aForm.y-t*3.);
        float profile=broad>.5?pow(max(0.,sin(t*3.14159265)),.72)
          :pow(max(0.,1.-t),.65)*(.42+.58*sin(t*2.5));
        float width=aForm.x*profile*(.72+.28*cos(twist));
        vec2 p=aRoot.xy+vec2(aRoot.w*t+flex*sway,
          aRoot.z*t-abs(sway)*flex*.22);
        p.x+=position.x*width;
        p.y+=sin(t*3.14159265)*aRoot.z*.018*twist*position.x;
        vPhoto=p;
        // Same parallax model as the photographic relief.
        float depth=broad>.5?.75:.10;
        p-=uPan*(.35+depth*.65);
        vec2 screen=(p-uCenter)/(uFraming*(1.-uZoom*.13))+.5;
        gl_Position=vec4(screen*2.-1.,0.,1.);
        vLeaf=vec2(position.x,t);
        vTwist=twist;
        vBroad=broad;
        vPhase=aForm.y;
      }`,
    fragmentShader: `
      uniform sampler2D tGarden;
      uniform float uDay,uDepth,uNear,uFar;
      varying vec2 vLeaf,vPhoto;
      varying float vTwist,vBroad,vPhase;
      ${depthGLSL}
      void main(){
        // Rear leaves occlude correctly against the reference stone relief.
        float depth=${options.depthFunction || 'gardenDepth'}(vPhoto);
        if(vBroad<.5&&depth>.20)discard;
        float t=vLeaf.y;
        float edge=1.-smoothstep(.55,1.,abs(vLeaf.x));
        float vein=pow(max(0.,1.-abs(vLeaf.x)*4.),3.);
        vec3 dark=mix(vec3(.025,.075,.012),vec3(.008,.048,.004),vBroad);
        vec3 tip=mix(vec3(.24,.38,.060),vec3(.11,.22,.020),vBroad);
        vec3 c=mix(dark,tip,.25+t*.75);
        // Reuse pigment from an actual broad leaf in the supplied photograph,
        // preserving its mottling instead of painting uniform green blades.
        vec3 pigment=texture2D(tGarden,${options.pigment || 'vec2(.154+vLeaf.x*.004,.407+t*.048)'}).rgb;
        float leafGreen=smoothstep(.02,.065,pigment.g-max(pigment.r,pigment.b));
        c=mix(c,pigment,.52*vBroad*leafGreen);
        c*=.80+.20*sin(vPhase)+vTwist*.13+vein*.12;
        // The thin margins transmit the overhead light.
        c+=vec3(.065,.085,.014)*pow(abs(vLeaf.x),3.)*uDay;
        vec3 backdrop=texture2D(tGarden,clamp(vPhoto,.002,.998)).rgb;
        c=mix(c,backdrop,.20*(1.-vBroad));
        c*=exp(${options.absorption || 'vec3(.038,.015,.012)'}*14.)*${options.exposure || '1.07'};
        c=mix(c*vec3(.20,.36,.62)+vec3(.003,.006,.014),c,uDay);
        float alpha=edge*smoothstep(.0,.10,t)*${options.opacity || 'mix(.70,.97,vBroad)'};
        if(alpha<.015)discard;
        gl_FragColor=vec4(c,alpha);
        float distance=mix(uDepth-.35,uDepth-depth*3.-.05,vBroad);
        gl_FragDepth=uFar/(uFar-uNear)-uFar*uNear/((uFar-uNear)*distance);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = options.name || 'garden-flexible-leaves';
  mesh.frustumCulled = false;
  // Draw after opaque decor, before transparent fish fins and near sediment.
  mesh.renderOrder = -1;
  return mesh;
}
