import * as THREE from 'three';
import { TankGlass } from './tank-details.js';
import { createScenery, SCENERIES, SCENERY_LIGHT } from './scenery.js';
import { createGardenScenery, updateGardenView } from './garden-scenery.js';
import { gardenCurrentGLSL } from './garden-current.js';
import { createZenScenery, updateZenView } from './zen-scenery.js';
import { createReefScenery, updateReefView } from './reef-scenery.js';

function random(seed) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export class AquariumEnvironment {
  constructor(scene) {
    this.scene = scene;
    this.random = random(42);
    this.time = { value: 0 };
    this.daylight = { value: 1 };
    this.group = new THREE.Group();
    scene.add(this.group);
    scene.background = new THREE.Color('#466753');
    scene.fog = new THREE.FogExp2('#466753', .025);
    this.ambient = new THREE.HemisphereLight('#e4f2ed', '#68725d', 1.35);
    scene.add(this.ambient);
    this.sun = new THREE.DirectionalLight('#fff5e5', 2.35);
    this.sun.position.set(-3, 8, 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.left = -12; this.sun.shadow.camera.right = 12;
    this.sun.shadow.camera.top = 8; this.sun.shadow.camera.bottom = -8;
    this.sun.shadow.normalBias = .035;
    this.sun.shadow.bias = -.0002;
    scene.add(this.sun);
    this.rim = new THREE.DirectionalLight('#d2eee4', 1.1);
    this.rim.position.set(2, 4, -5);
    scene.add(this.rim);
    this.fill = new THREE.PointLight('#faf5ed', 9, 20, 2);
    this.fill.position.set(-3, 2, 5);
    scene.add(this.fill);

    this.scenery = 'garden';
    this.sceneries = new Map();
    // Decor can switch without replacing the shared fish, water or lighting.
    this.decor = createGardenScenery(this.time, this.daylight).group;
    this.group.add(this.decor);
    this.sceneries.set('garden', this.decor);
    this.createParticles();
    this.createBubbles();
    this.createSurface();
    this.createLightShafts();
    this.glass = new TankGlass(scene, this.time, this.daylight);
    this.moonColor = new THREE.Color('#a7c9ff');
    this.nightGround = new THREE.Color('#454b3c');
    this.palette = {};
    this.setScenery('garden');
  }

  range(a, b) { return a + this.random() * (b - a); }

  setScenery(id) {
    if (!SCENERIES.some(scene => scene.id === id)) return false;
    if (!this.sceneries.has(id)) {
      const decor = id === 'zen' ? createZenScenery(this.time, this.daylight)
        : id === 'reef' ? createReefScenery(this.time, this.daylight)
        : createScenery(id, this.time, this.daylight);
      this.sceneries.set(id, decor);
      this.group.add(decor);
    }
    for (const [key, group] of this.sceneries) group.visible = key === id;
    this.scenery = id;
    for (const [key, color] of Object.entries(SCENERY_LIGHT[id])) {
      (this.palette[key] ??= new THREE.Color()).set(color);
    }
    this.ambient.color.copy(this.palette.sky);
    this.rim.color.copy(this.palette.rim);
    this.fill.color.copy(this.palette.fill);
    this.surface.material.color.copy(this.palette.water);
    this.surface.material.attenuationColor.copy(this.palette.water);
    // The garden's textured relief already contains the underside of the water.
    this.surface.visible = false;
    // Its photographed lighting needs no superimposed beam planes.
    this.lightShafts.forEach(shaft => { shaft.visible = false; });
    this.bubbleInstances.visible = id === 'garden';
    this.update(0, this.time.value, this.daylight.value);
    return true;
  }

  updateView(camera, yaw, pitch, zoom, canvas) {
    updateGardenView(this.decor, camera, yaw, pitch, zoom);
    const zen = this.sceneries.get('zen');
    if (zen) updateZenView(zen, camera, yaw, pitch, zoom, canvas);
    const reef = this.sceneries.get('reef');
    if (reef) updateReefView(reef, camera, yaw, pitch, zoom, canvas);
  }

  createParticles() {
    const positions = [], phases = [];
    for (let i = 0; i < 150; i++) {
      positions.push(this.range(-11, 11), this.range(-1.5, 6), this.range(-4.5, 5.5));
      phases.push(this.range(0, 100));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: this.time, uDay: this.daylight,
        uPixelRatio: { value: Math.min(globalThis.devicePixelRatio || 1, 2) } },
      vertexShader: `
        uniform float uTime,uPixelRatio; attribute float aPhase; varying float vAlpha;
        ${gardenCurrentGLSL}
        void main(){
          vec3 p=position;
          float flow=gardenCurrent(position.xy*vec2(.045,.12)+.5,uTime);
          p.x=mod(position.x+uTime*.14+flow*.23+11.,22.)-11.;
          p.y=mod(position.y+uTime*.026+aPhase*.01+2.,8.)-2.;
          p.y+=sin(uTime*.72-position.x*.21+position.y*.24)*.075;
          p.z+=cos(uTime*.31+position.x*.2)*.10;
          vec4 mv=modelViewMatrix*vec4(p,1.);
          gl_PointSize=clamp((11.+sin(aPhase)*4.)/-mv.z,1.,3.)*uPixelRatio;
          gl_Position=projectionMatrix*mv;
          vAlpha=.17+sin(aPhase)*.065;
        }`,
      fragmentShader: `
        varying float vAlpha; uniform float uDay;
        void main(){
          float d=length(gl_PointCoord-.5)*2.; if(d>1.)discard;
          gl_FragColor=vec4(.89,.91,.72,vAlpha*(1.-d)*(.5+uDay*.5));
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.group.add(new THREE.Points(geo, mat));
  }

  createBubbles() {
    this.bubbles = [];
    const material = new THREE.MeshPhysicalMaterial({
      color: '#f3f9ee', roughness: .02, metalness: 0, clearcoat: 1,
      transparent: true, opacity: .23, side: THREE.FrontSide, depthWrite: false,
    });
    this.bubbleInstances = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), material, 15);
    this.bubbleInstances.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.bubbleInstances.frustumCulled = false;
    this.bubbleDummy = new THREE.Object3D();
    for (let i = 0; i < 15; i++) {
      const position = new THREE.Vector3(-6.6 + this.range(-.16, .16),
        this.range(-1.5, 5.3), -3.4 + this.range(-.10, .10));
      this.bubbles.push({ position, size: this.range(.012, .027),
        speed: this.range(.35, .72), phase: this.range(0, 6), x: position.x });
    }
    this.updateBubbles(0, 0);
    this.group.add(this.bubbleInstances);
  }

  updateBubbles(dt, time) {
    this.bubbles.forEach((bubble, i) => {
      bubble.position.y += dt * bubble.speed;
      if (bubble.position.y > 5.3) bubble.position.y = -1.8;
      bubble.position.x = bubble.x + Math.sin(time * 1.6 + bubble.phase) * .07;
      this.bubbleDummy.position.copy(bubble.position);
      this.bubbleDummy.scale.set(bubble.size,
        bubble.size * (1 + .07 * Math.sin(time * 2 + bubble.phase)), bubble.size);
      this.bubbleDummy.updateMatrix();
      this.bubbleInstances.setMatrixAt(i, this.bubbleDummy.matrix);
    });
    this.bubbleInstances.instanceMatrix.needsUpdate = true;
  }

  createSurface() {
    const material = new THREE.MeshPhysicalMaterial({
      color: '#d9e8da', roughness: .07, metalness: 0,
      transmission: .96, thickness: .16, ior: 1.333,
      attenuationColor: new THREE.Color('#a4c6b3'), attenuationDistance: 10,
      side: THREE.DoubleSide, depthWrite: false,
    });
    material.onBeforeCompile = shader => {
      shader.uniforms.uWaterTime = this.time;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `
        #include <common>
        uniform float uWaterTime;
      `).replace('#include <begin_vertex>', `
        #include <begin_vertex>
        transformed.z+=sin(position.x*1.4+position.y*.8-uWaterTime*.55)*.028;
        transformed.z+=cos(position.x*.7-position.y*1.5+uWaterTime*.38)*.020;
      `);
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        vec3 waterNormal=cross(dFdx(vViewPosition),dFdy(vViewPosition));
        if(dot(waterNormal,waterNormal)>.00000001) normal=normalize(waterNormal);
      `);
    };
    this.surface = new THREE.Mesh(new THREE.PlaneGeometry(30, 18, 64, 40), material);
    this.surface.rotation.x = Math.PI / 2;
    this.surface.position.y = 5.3;
    this.group.add(this.surface);
  }

  createLightShafts() {
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: this.time, uDay: this.daylight },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `
        varying vec2 vUv; uniform float uTime,uDay;
        void main(){
          float center=vUv.x+.03*sin(vUv.y*3.+uTime*.2);
          float stripe=pow(max(0.,sin(center*3.14159265)),2.);
          float fade=pow(vUv.y,.7)*(1.-smoothstep(.82,1.,vUv.y));
          gl_FragColor=vec4(.76,.88,.81,stripe*fade*.011*uDay);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.lightShafts = [];
    for (const [x, w] of [[-3.5, 2.8], [-.8, 1.4], [1.6, 2.2]]) {
      const shaft = new THREE.Mesh(new THREE.PlaneGeometry(w, 8.3), material);
      shaft.position.set(x, 2, -3.8);
      shaft.rotation.z = -.24;
      this.lightShafts.push(shaft);
      this.group.add(shaft);
    }
  }

  update(dt, time, dayAmount) {
    this.time.value = time;
    this.daylight.value = dayAmount;
    const photographic = ['garden', 'zen', 'reef'].includes(this.scenery);
    this.ambient.intensity = THREE.MathUtils.lerp(.48, photographic ? .95 : 1.35, dayAmount);
    this.ambient.groundColor.copy(this.nightGround).lerp(this.palette.ground, dayAmount);
    this.sun.intensity = THREE.MathUtils.lerp(.76, photographic ? 3.1 : 2.35, dayAmount);
    this.sun.position.set(photographic ? -.8 : -3, 8, photographic ? -1 : 3);
    this.sun.color.copy(this.moonColor).lerp(this.palette.sun, dayAmount);
    this.rim.intensity = THREE.MathUtils.lerp(.7, photographic ? 1.35 : 1.1, dayAmount);
    this.fill.intensity = THREE.MathUtils.lerp(6, photographic ? 5 : 9, dayAmount);
    this.scene.environmentIntensity = THREE.MathUtils.lerp(.30, .68, dayAmount);
    this.scene.fog.color.copy(this.palette.nightFog).lerp(this.palette.fog, dayAmount);
    this.scene.background.copy(this.scene.fog.color);
    this.scene.fog.density = THREE.MathUtils.lerp(.022, photographic ? .025 : .016, dayAmount);
    this.updateBubbles(dt, time);
  }
}
