import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noiseGLSL, surfaceGeometry } from './graphics.js';
import { rockGeometry, sandHeight } from './tank-details.js';

export const SCENERIES = Object.freeze([
  { id: 'garden', name: '水草庭院', description: '青绿水草 · 沉木 · 浅砂水道', icon: 'sprout' },
  { id: 'zen', name: '荷影石庭', description: '苔石红桥 · 石亭浮叶 · 暖金水色', icon: 'mountain' },
  { id: 'reef', name: '砂影石灯', description: '白砂黑石 · 苔覆石灯 · 清青水色', icon: 'waves' },
]);

export const SCENERY_LIGHT = {
  garden: { fog: '#427d70', nightFog: '#102430', sky: '#e4f2ed', ground: '#68725d', sun: '#fff5e5', rim: '#d2eee4', fill: '#faf5ed', water: '#d9e8da' },
  zen: { fog: '#958975', nightFog: '#252832', sky: '#f1eee1', ground: '#887d69', sun: '#ffedce', rim: '#ece4d4', fill: '#fff3e4', water: '#e7dfd0' },
  reef: { fog: '#506f73', nightFog: '#10232e', sky: '#e0eeed', ground: '#65716b', sun: '#eef6ed', rim: '#c7e6e6', fill: '#ecf3ee', water: '#c9e0df' },
};

function seeded(seed) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function backdropColor(id) {
  const reef = id === 'reef';
  return `
    vec3 sceneryBackdrop(vec2 uv,float dayAmount){
      vec3 day=mix(${reef ? 'vec3(.012,.047,.095),vec3(.045,.24,.37)' : 'vec3(.10,.083,.063),vec3(.28,.24,.18)'},smoothstep(.08,.84,uv.y));
      vec3 night=mix(vec3(.008,.014,.035),${reef ? 'vec3(.018,.063,.15)' : 'vec3(.07,.076,.10)'},uv.y);
      float light=exp(-pow((uv.x-.38)*3.2,2.))*pow(uv.y,1.4);
      float depthShade=1.-.10*exp(-pow((uv.x-.67)*4.,2.))*(1.-uv.y);
      return mix(night,day*depthShade,dayAmount)+${reef ? 'vec3(.012,.052,.065)' : 'vec3(.045,.037,.025)'}*light*dayAmount;
    }`;
}

function backdrop(id, time, daylight) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: time, uDay: daylight },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
      varying vec2 vUv; uniform float uTime,uDay;
      ${backdropColor(id)}
      void main(){
        gl_FragColor=vec4(sceneryBackdrop(vUv,uDay),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthWrite: true,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(60, 26), material);
  mesh.position.set(0, 5, -8.3);
  mesh.name = `${id}-backdrop`;
  return mesh;
}

function texturedMaterial(color, kind, time, daylight, scenery = 'reef') {
  const material = new THREE.MeshStandardMaterial({
    color, roughness: ['coral', 'plate'].includes(kind) ? .73 : .91,
    side: ['coral', 'plate'].includes(kind) ? THREE.DoubleSide : THREE.FrontSide,
    vertexColors: ['coral', 'plate'].includes(kind),
    fog: kind !== 'sand',
  });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uWaterTime: time, uWaterDay: daylight });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `
      #include <common>
      varying vec3 vScenery,vSceneryWorld;
      varying vec2 vScenerySurface;
    `).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vScenery=position;
      vScenerySurface=uv;
    `).replace('#include <worldpos_vertex>', `
      #include <worldpos_vertex>
      vec4 sceneryPoint=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        sceneryPoint=instanceMatrix*sceneryPoint;
      #endif
      vSceneryWorld=(modelMatrix*sceneryPoint).xyz;
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      varying vec3 vScenery,vSceneryWorld; varying vec2 vScenerySurface;
      uniform float uWaterTime,uWaterDay;
      ${noiseGLSL}
      ${kind === 'sand' ? backdropColor(scenery) : ''}
    `).replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 p=vScenery;
      float grain=${kind === 'sand' ? 'detailNoise(p*180.)' : 'filteredDetailNoise(p*58.)'};
      float relief=grain*.002;
      ${kind === 'sand' ? `
        float ring=length((p.xz-vec2(-4.0,-4.5))*vec2(.68,1.));
        float ripple=${scenery === 'zen'
          ? 'sin((p.z*.78+ring*.22+sin(p.x*.32)*.20)*26.)'
          : 'sin(p.z*10.+sin(p.x*.55)*1.6)'};
        diffuseColor.rgb*=.88+grain*.17+ripple*${scenery === 'zen' ? '.048' : '.014'};
        diffuseColor.rgb*=1.-.24*exp(-length((p.xz-vec2(-4.,-4.5))*vec2(.7,1.2)));
        diffuseColor.rgb*=1.-smoothstep(1.8,7.8,-p.z)*.53;
        relief+=ripple*${scenery === 'zen' ? '.003' : '.001'};
      ` : kind === 'stone' ? `
        float strata=filteredDetailNoise(vec3(p.x*3.,p.y*27.+p.x*6.,p.z*3.));
        float mineral=filteredDetailNoise(p*18.);
        float cracks=pow(1.-filteredDetailNoise(p*11.),5.);
        diffuseColor.rgb*=.60+strata*.43+grain*.10+mineral*.14-cracks*.55;
        relief+=strata*.009+mineral*.003-cracks*.009;
      ` : `
        float pores=pow(1.-grain,4.);
        diffuseColor.rgb*=.79+grain*.28-pores*.9;
        relief+=grain*.003;
        ${kind === 'coral' ? `
          vec2 cellUv=vScenerySurface;
          cellUv.y+=mod(floor(cellUv.x),2.)*.5;
          vec2 cell=fract(cellUv)-.5;
          float polypCoverage=1.-smoothstep(.35,.95,max(fwidth(vScenerySurface.x),fwidth(vScenerySurface.y)));
          float cup=exp(-dot(cell,cell)*42.)*polypCoverage;
          float lip=exp(-pow((length(cell)-.21)*15.,2.))*polypCoverage;
          diffuseColor.rgb*=1.-cup*.18+lip*.05;
          relief+=lip*.0015-cup*.001;
        ` : ''}
        ${kind === 'plate' ? `
          float radius=length(p.xz*vec2(1.,2.));
          float ridgePhase=radius*45.+sin(atan(p.z*2.,p.x+.000001)*9.)*.8;
          float ridges=sin(ridgePhase)*(1.-smoothstep(.5,2.5,fwidth(ridgePhase)));
          diffuseColor.rgb*=.96+ridges*.035;
          relief+=ridges*.0012;
        ` : ''}
      `}
      // Project light in tank space so different rocks do not repeat identical bands.
      vec3 wp=vSceneryWorld;
      vec2 flow=wp.xz*2.1+vec2(sin(wp.z*1.3-uWaterTime*.24),cos(wp.x*1.2+uWaterTime*.18))*.45;
      float line=abs(sin(flow.x+flow.y*.7)+.6*cos(flow.y*1.5-flow.x*.35));
      float caustic=pow(1.-smoothstep(0.,.14,line),2.);
      diffuseColor.rgb+=vec3(.8,1.,.93)*${kind === 'stone' ? '.007' : kind === 'sand' ? '.012' : '.016'}*caustic*(.08+.92*uWaterDay);
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      normal=detailBump(-vViewPosition,normal,relief);
    `);
    if (kind === 'sand') {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        float farBed=smoothstep(4.9,8.2,-vScenery.z);
        vec3 bedHorizon=sceneryBackdrop(vec2(vScenery.x/60.+.5,(vScenery.y+8.)/26.),uWaterDay);
        outgoingLight=mix(outgoingLight,bedHorizon,farBed);
        #include <opaque_fragment>
      `);
    }
  };
  material.customProgramCacheKey = () => `scenery-${kind}-${scenery}-4`;
  return material;
}

function bed(id, time, daylight) {
  const geo = new THREE.PlaneGeometry(30, 22, 120, 96);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const ring = Math.hypot((x + 4) * .68, z + 4.5);
    const ripple = id === 'zen'
      ? Math.sin((z * .78 + ring * .22 + Math.sin(x * .32) * .2) * 26) * .006
      : Math.sin(z * 10 + Math.sin(x * .55) * 1.6) * .003;
    p.setY(i, sandHeight(x, z) - .035 + ripple);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, texturedMaterial(id === 'zen' ? '#d6c5a4' : '#b9d5db', 'sand', time, daylight, id));
  mesh.receiveShadow = true;
  mesh.name = `${id}-sand`;
  return mesh;
}

function stone(group, material, x, z, sx, sy, sz, tilt, seed) {
  const mesh = new THREE.Mesh(rockGeometry(seed, 56, 40), material);
  mesh.scale.set(sx, sy, sz);
  mesh.rotation.z = tilt;
  mesh.position.set(x, sandHeight(x, z) + sy * .64, z);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'rear-stone';
  group.add(mesh);
}

function gravel(group, id, time, daylight) {
  const rand = seeded(id === 'zen' ? 207 : 815);
  const material = new THREE.MeshStandardMaterial({ color: id === 'zen' ? '#a59a86' : '#849da7', roughness: .95 });
  const mesh = new THREE.InstancedMesh(rockGeometry(7, 8, 6), material, 240);
  mesh.name = 'substrate-gravel';
  const dummy = new THREE.Object3D();
  for (let i = 0; i < mesh.count; i++) {
    const x = (rand() < .6 ? -4 : 5) + (rand() - .5) * 6, z = -5.3 + rand() * 2.4;
    const s = .013 + rand() ** 2 * .07;
    dummy.position.set(x, sandHeight(x, z) + s * .16, z);
    dummy.scale.set(s * 1.5, s * .44, s);
    dummy.rotation.y = rand() * 6.28;
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.receiveShadow = true;
  group.add(mesh);
}

function colored(geo, color, tipColor, height) {
  const p = geo.attributes.position, values = [];
  const base = new THREE.Color(color), tip = new THREE.Color(tipColor), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    c.copy(base).lerp(tip, THREE.MathUtils.smoothstep(p.getY(i) / height, .30, 1));
    c.multiplyScalar(.92 + .08 * Math.sin(p.getX(i) * 17 + p.getY(i) * 8));
    values.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(values, 3));
  return geo;
}

// All colonies grow in the rear layer, outside the fish's z >= -2.05 corridor.
function branchingCoral(group, material, { x, z, height, width, seed, color, tip, fan = false }) {
  const rand = seeded(seed), parts = [];
  const branch = (start, direction, length, radius, depth) => {
    const end = start.clone().addScaledVector(direction, length);
    const mid = start.clone().lerp(end, .55).add(new THREE.Vector3((rand() - .5) * .09, .025, (rand() - .5) * .025));
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    // Short, blunt growing tips and staggered lateral shoots avoid a bare-tree silhouette.
    const geo = surfaceGeometry(depth ? 8 : 6, depth ? 10 : 8, (t, around) => {
      const center = curve.getPoint(t), tangent = curve.getTangent(t);
      const axis = new THREE.Vector3(0, 0, 1).cross(tangent).normalize();
      const normal = tangent.clone().cross(axis).normalize();
      const a = around * Math.PI * 2;
      const r = radius * (1 - t * (depth ? .25 : .60))
        * (depth ? 1 : Math.sqrt(Math.max(.002, 1 - Math.max(0, (t - .78) / .22) ** 2)));
      return center.addScaledVector(axis, Math.cos(a) * r).addScaledVector(normal, Math.sin(a) * r).toArray();
    });
    // Physical spacing keeps the calices consistent on thick and thin branches.
    // A whole number around the stem also closes the cylindrical UV seam.
    const uv = geo.attributes.uv;
    const rings = Math.max(3, Math.round(2 * Math.PI * radius / .045));
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * length / .045, uv.getY(i) * rings);
    parts.push(colored(geo, color, tip, height));
    if (!depth) return;
    for (const side of [-1, 1]) {
      const fork = fan ? end : curve.getPoint(side < 0 ? .76 : .96);
      const dir = new THREE.Vector3(
        direction.x * .55 + side * (.24 + rand() * .61) * width,
        .65 + rand() * .35,
        fan ? (rand() - .5) * .13 : (rand() - .5) * .53,
      ).normalize();
      branch(fork, dir, length * (.56 + rand() * .19), radius * .75, depth - 1);
    }
  };
  for (let i = 0; i < 5; i++) {
    branch(new THREE.Vector3((i - 2) * .105, 0, (rand() - .5) * .08),
      new THREE.Vector3((i - 2) * .24 * width, 1, 0).normalize(),
      height * (.28 + rand() * .12), fan ? .08 : .10, fan ? 5 : 4);
  }
  const geometry = mergeGeometries(parts);
  parts.forEach(g => g.dispose());
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, sandHeight(x, z) + .24, z);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = fan ? 'sea-fan' : 'staghorn-coral';
  group.add(mesh);
}

function tableCoral(group, material, x, y, z, radius, color, seed) {
  const surface = (r, a, underside) => {
    const theta = a * Math.PI * 2;
    const edge = 1 + .055 * Math.sin(theta * 7 + seed) + .024 * Math.sin(theta * 17);
    const folds = Math.sin(theta * 9 + r * 5 + seed) * .024 * r * r;
    return [Math.cos(theta) * radius * r * edge,
      .14 * r * r + Math.sin(r * 22 + theta * 3) * .012 * r + folds
        - (underside ? .030 * (1 - r * .35) : 0),
      Math.sin(theta) * radius * r * edge * .50];
  };
  const top = surfaceGeometry(20, 96, (r, a) => surface(r, a, false));
  const bottom = surfaceGeometry(20, 96, (r, a) => surface(1 - r, a, true));
  const edge = surfaceGeometry(1, 96, (t, a) => surface(1, a, t > .5));
  const geo = mergeGeometries([top, bottom, edge]);
  [top, bottom, edge].forEach(g => g.dispose());
  const p = geo.attributes.position, colors = [], base = new THREE.Color(color);
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getZ(i) * 2) / radius;
    const c = base.clone().lerp(new THREE.Color('#d7bdc9'), THREE.MathUtils.smoothstep(r, .86, 1) * .36);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.rotation.z = Math.sin(seed) * .12;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'table-coral';
  group.add(mesh);
}

export function createScenery(id, time, daylight) {
  if (!['zen', 'reef'].includes(id)) throw new Error('未知鱼缸场景');
  const group = new THREE.Group();
  group.name = `scenery-${id}`;
  group.add(backdrop(id, time, daylight), bed(id, time, daylight));
  gravel(group, id, time, daylight);
  if (id === 'zen') {
    const material = texturedMaterial('#393c39', 'stone', time, daylight);
    // Asymmetric three-stone composition, with a long uninterrupted sand foreground.
    stone(group, material, -3.9, -4.7, 1.0, 2.48, .62, -.15, 4);
    stone(group, material, -5.4, -4.45, .95, 1.35, .55, .22, 8);
    stone(group, material, 4.6, -4.6, 1.7, .88, .66, -.10, 12);
    stone(group, material, 5.9, -4.9, .61, .52, .48, .13, 19);
  } else {
    const rock = texturedMaterial('#655b77', 'stone', time, daylight);
    const coral = texturedMaterial('#ffffff', 'coral', time, daylight);
    const plate = texturedMaterial('#ffffff', 'plate', time, daylight);
    for (const [x, z, sx, sy, sz, seed] of [
      [-5.1, -4.9, 2.0, .80, .85, 12], [-3.6, -4.8, 1.25, .53, .66, 4],
      [5.1, -5.0, 1.85, 1.05, .78, 9], [6.9, -5.2, 1.20, .60, .6, 16],
    ]) stone(group, rock, x, z, sx, sy, sz, .12, seed);
    branchingCoral(group, coral, { x: -5.2, z: -5.1, height: 4.3, width: 1.25, seed: 91, color: '#a45186', tip: '#edc0d7', fan: true });
    branchingCoral(group, coral, { x: 4.8, z: -4.8, height: 3.2, width: 1.2, seed: 304, color: '#cb654e', tip: '#ffd0a5' });
    branchingCoral(group, coral, { x: -2.9, z: -4.6, height: 1.45, width: 1.05, seed: 75, color: '#bd877c', tip: '#f3d1c1' });
    branchingCoral(group, coral, { x: 7.7, z: -5.1, height: 2.0, width: .8, seed: 18, color: '#8873bd', tip: '#d7c0ef' });
    for (const [x, y, z, r, c, seed] of [
      [-5.5, -.86, -4.15, 1.35, '#527d8b', 1], [-4.7, -.48, -4.7, 1.08, '#718d93', 2],
      [-6.5, -1.22, -4.15, 1.2, '#72779a', 3],
      [5.4, -.66, -4.25, 1.3, '#a0719d', 6], [6.3, -1.15, -4.3, 1.5, '#736ba8', 7],
      [4.0, -1.26, -4.1, .92, '#738ea0', 8],
    ]) tableCoral(group, plate, x, y, z, r, c, seed);
  }
  return group;
}
