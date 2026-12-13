import * as THREE from 'three';
import { createAquariumFish, AQUARIUM_PRESETS } from './species-fish.js';
import { AquariumEnvironment } from './environment.js';
import { createReflectionEnvironment } from './graphics.js';
import { WaterOptics } from './water-optics.js';
import { TankPhysics, tankWalls, bodyLimits } from './tank-physics.js';
import { chooseOpenWater } from './swim-space.js';
import { aquariumViewport } from './adaptive-viewport.js';
import { FishRoster, tankCapacity } from './fish-roster.js';
import { PreparedFishPool } from './prepared-fish-pool.js';

export class Aquarium {
  constructor(container, { onReady, onError, onCountChange, onFeed, onSaveError, canUseFish, paused = false }) {
    this.container = container;
    this.callbacks = { onReady, onError, onCountChange, onFeed };
    this.fish = [];
    this.food = [];
    this.physics = new TankPhysics();
    this.elapsed = 0;
    this.paused = paused;
    this.night = false;
    this.dayAmount = 1;
    this.feeding = false;
    this.targetYaw = 0;
    this.yaw = 0;
    this.pitch = .035;
    this.targetPitch = .035;
    this.closeView = false;
    this.closeAmount = 0;
    this.quality = 'balanced';
    this.cameraFocus = new THREE.Vector3(0, .9, 0);
    this.bounds = { x: 6 };
    this.pointer = null;
    this.frame = 0;
    this.contextLost = false;
    this.clock = new THREE.Clock();
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(39, 1, .1, 100);
    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch {
      onError('请使用支持 WebGL 的新版 Safari、Chrome 或 Edge 浏览器打开。');
      return;
    }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = .95;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    container.appendChild(this.renderer.domElement);
    this.reflection = createReflectionEnvironment(this.renderer);
    this.scene.environment = this.reflection.texture;
    this.environment = new AquariumEnvironment(this.scene);
    this.optics = new WaterOptics(this.renderer, this.camera);
    this.raycaster = new THREE.Raycaster();
    this.feedPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -.6);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.roster = new FishRoster(AQUARIUM_PRESETS.map(p => p.id), onSaveError);
    this.syncResidents(canUseFish);
    this.fishPool = new PreparedFishPool({
      create: id => createAquariumFish(
        AQUARIUM_PRESETS.find(p => p.id === id),
        new THREE.Vector3(0, .8, .3), Math.random() * Math.PI * 2),
      warm: fish => this.warmFish(fish),
    });
    this.bindInput();
    this.onVisibility = () => { this.clock.getDelta(); };
    document.addEventListener('visibilitychange', this.onVisibility);
    this.renderer.domElement.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      if (this.disposed) return;
      this.contextLost = true;
      onError('鱼缸的画面连接暂时中断，重新打开即可继续观看。');
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      if (!this.disposed) location.reload();
    });
    this.animate = this.animate.bind(this);
    this.frame = requestAnimationFrame(this.animate);
  }

  resize() {
    const { width, height } = this.container.getBoundingClientRect();
    if (!width || !height || !this.renderer) return;
    const previousBound = this.bounds.x;
    const viewport = aquariumViewport(width, height, window.devicePixelRatio, this.quality);
    this.camera.aspect = viewport.aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(viewport.pixelRatio);
    this.renderer.setSize(width, height);
    this.optics.resize(width, height);
    this.distance = viewport.distance;
    // Keep the planted edges in frame on a portrait phone without shrinking the fish.
    this.environment.group.scale.x = THREE.MathUtils.clamp(this.camera.aspect / 1.65, .42, 1);
    const halfVisibleWidth = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.distance * this.camera.aspect;
    this.bounds.x = Math.min(7, Math.max(1.6, halfVisibleWidth - .65));
    this.bounds.activity = viewport.activity;
    this.environment.glass.resize(tankWalls(this.bounds).x);
    if (Math.abs(this.bounds.x - previousBound) > .05) {
      for (const fish of this.fish) {
        fish.motion.cruiseGoal = null;
        fish.nextWander = 0;
      }
    }
    if (this.bounds.x < previousBound) {
      for (const fish of this.fish) {
        fish.motion.position.x = THREE.MathUtils.clamp(fish.motion.position.x, -this.bounds.x + .3, this.bounds.x - .3);
        fish.nextWander = 0;
      }
      this.physics.reconcile(this.bounds, this.fish);
      for (const fish of this.fish) {
        fish.motion.resetInterpolation();
        fish.syncAnimation(this.elapsed);
      }
    }
    this.updateCamera(1);
  }

  updateCamera(dt) {
    const ease = 1 - Math.exp(-dt * 3.5);
    this.yaw = THREE.MathUtils.lerp(this.yaw, this.targetYaw, ease);
    this.pitch = THREE.MathUtils.lerp(this.pitch, this.targetPitch, ease);
    const distance = this.distance || 14;
    this.closeAmount = THREE.MathUtils.lerp(this.closeAmount, this.closeView ? 1 : 0, ease);
    const focus = this.fish[0]?.group.position || new THREE.Vector3(0, .9, 0);
    const desiredFocus = new THREE.Vector3(0, .9, 0).lerp(focus, this.closeAmount);
    this.cameraFocus.lerp(desiredFocus, ease);
    const lensDistance = THREE.MathUtils.lerp(distance, this.camera.aspect < .85 ? 8.4 : 6.8, this.closeAmount);
    this.camera.position.set(
      this.cameraFocus.x + Math.sin(this.yaw) * lensDistance,
      this.cameraFocus.y + .25 + Math.sin(this.pitch) * lensDistance,
      this.cameraFocus.z + Math.cos(this.yaw) * lensDistance,
    );
    this.camera.lookAt(this.cameraFocus);
    this.environment.updateView(this.camera, this.yaw, this.pitch, this.closeAmount, this.renderer.domElement);
  }

  bindInput() {
    const canvas = this.renderer.domElement;
    this.onPointerDown = (event) => {
      if (!event.isPrimary) return;
      this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
      canvas.setPointerCapture(event.pointerId);
    };
    this.onPointerMove = (event) => {
      if (!this.pointer || this.pointer.id !== event.pointerId) return;
      const dx = event.clientX - this.pointer.x, dy = event.clientY - this.pointer.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) this.pointer.moved = true;
      if (!this.feeding) {
        this.targetYaw = THREE.MathUtils.clamp(this.targetYaw - dx * .0025, -.53, .53);
        this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + dy * .0012, -.035, .16);
      }
      this.pointer.x = event.clientX;
      this.pointer.y = event.clientY;
    };
    this.onPointerUp = (event) => {
      if (!this.pointer || this.pointer.id !== event.pointerId) return;
      if (this.feeding && !this.pointer.moved) {
        this.dropFood(event.clientX, event.clientY);
        this.feeding = false;
        this.callbacks.onFeed();
      }
      this.pointer = null;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    };
    this.onPointerCancel = () => { this.pointer = null; };
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointercancel', this.onPointerCancel);
  }

  addFish(presetId, position, phase, residentId) {
    if (this.disposed || this.fish.length >= tankCapacity ||
        (residentId == null && this.roster.members.length >= tankCapacity)) return false;
    const preset = AQUARIUM_PRESETS.find((entry) => entry.id === presetId) || AQUARIUM_PRESETS[0];
    const fish = (!position && phase == null && this.fishPool?.take(preset.id)) || createAquariumFish(
      preset,
      position || new THREE.Vector3(0, .8, .3),
      phase ?? Math.random() * Math.PI * 2,
    );
    return this.placeFish(fish, Boolean(position), residentId);
  }

  prepareFish(id) {
    if (this.disposed || this.fish.length >= 6 || !AQUARIUM_PRESETS.some(p => p.id === id))
      return Promise.resolve(null);
    return this.fishPool.prepare(id);
  }

  async addFishReady(id) {
    if (this.disposed || this.fish.length >= 6 || !AQUARIUM_PRESETS.some(p => p.id === id)) return false;
    const fish = await this.fishPool.acquire(id);
    if (!fish) return false;
    // Capacity and placement may change while a cold model is being prepared.
    if (this.disposed || this.fish.length >= 6) { fish.dispose(); return false; }
    return this.placeFish(fish);
  }

  placeFish(fish, fixedPosition = false, residentId) {
    if (residentId == null && this.roster.members.length >= tankCapacity) {
      fish.dispose();
      return false;
    }
    if (!fixedPosition) {
      Object.assign(fish.motion.position,
        chooseOpenWater(fish.motion, bodyLimits(fish.motion, this.bounds), this.fish, true));
    }
    if (!this.physics.place(fish, this.bounds, this.fish)) {
      fish.dispose();
      return false;
    }
    fish.motion.resetInterpolation();
    fish.syncAnimation(this.elapsed);
    fish.residentId = residentId ?? this.roster.add(fish.preset.id);
    this.fish.push(fish);
    this.scene.add(fish.group);
    this.callbacks.onCountChange(this.fish.length);
    return true;
  }

  get residents() {
    return this.fish.map(f => ({ id: f.residentId, species: f.preset.id }));
  }

  removeFish(id) {
    const index = this.fish.findIndex(f => f.residentId === id);
    if (this.disposed || index < 0) return false;
    const [fish] = this.fish.splice(index, 1);
    this.scene.remove(fish.group);
    fish.dispose();
    this.roster.forget(id);
    if (!this.fish.length) this.setFeeding(false);
    this.callbacks.onCountChange(this.fish.length);
    return true;
  }

  syncResidents(canUseFish = () => true, verified = false) {
    const positions = [
      [-this.bounds.x * .60, .65, .8, .15],
      [this.bounds.x * .58, 1.4, -.5, 3.0],
      [this.bounds.x * .04, .15, .2, 3.25],
    ];
    for (const { id, species } of this.roster.members) {
      const present = this.fish.some(f => f.residentId === id);
      if (!canUseFish(species)) {
        // A startup snapshot may contain only free entitlements until StoreKit replies.
        if (verified) {
          if (present) this.removeFish(id);
          else this.roster.forget(id);
        }
      } else if (!present) {
        const p = positions[id - 1];
        this.addFish(species, p && new THREE.Vector3(p[0], p[1], p[2]), p?.[3], id);
      }
    }
  }

  async warmFish(fish) {
    const renderer = this.renderer;
    if (!this.fishWarmTarget) {
      this.fishWarmTarget = new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType });
      this.fishWarmScene = new THREE.Scene();
      this.scene.traverseVisible(light => {
        if (!light.isLight) return;
        const copy = light.clone();
        light.getWorldPosition(copy.position);
        if (light.target) {
          light.target.getWorldPosition(copy.target.position);
          this.fishWarmScene.add(copy.target);
        }
        this.fishWarmScene.add(copy);
      });
    }
    const staging = this.fishWarmScene;
    staging.environment = this.scene.environment;
    staging.environmentIntensity = this.scene.environmentIntensity;
    staging.environmentRotation.copy(this.scene.environmentRotation);
    staging.fog = this.scene.fog;
    let target = renderer.getRenderTarget(), compiled;
    try {
      // Match the tank's HDR pass and lighting, rather than the preview context.
      renderer.setRenderTarget(this.fishWarmTarget);
      compiled = renderer.compileAsync(fish.group, this.camera, this.scene);
    } finally { renderer.setRenderTarget(target); }
    await compiled;
    if (this.disposed) return;
    const culling = [];
    fish.group.traverse(object => {
      if (!object.isMesh) return;
      culling.push([object, object.frustumCulled]); object.frustumCulled = false;
    });
    staging.add(fish.group);
    target = renderer.getRenderTarget();
    try {
      // A hidden draw also uploads vertices, textures, bone data and shadow
      // materials; compileAsync alone would leave those costs on the first frame.
      renderer.setRenderTarget(this.fishWarmTarget);
      renderer.render(staging, this.camera);
    } finally {
      renderer.setRenderTarget(target);
      staging.remove(fish.group);
      for (const [object, value] of culling) object.frustumCulled = value;
    }
    // Wait without gl.finish(): texture uploads and hidden draws must also be
    // complete before the prepared fish is handed to the visible frame.
    const gl = renderer.getContext();
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) return;
    gl.flush();
    const started = performance.now();
    try {
      await new Promise((resolve, reject) => {
        const check = () => {
          if (gl.isContextLost()) { resolve(); return; }
          const state = gl.clientWaitSync(fence, 0, 0);
          if (state === gl.ALREADY_SIGNALED || state === gl.CONDITION_SATISFIED) resolve();
          else if (state === gl.WAIT_FAILED || performance.now() - started > 2000)
            reject(new Error('Fish GPU preparation did not finish'));
          else setTimeout(check, 4);
        };
        check();
      });
    } finally { gl.deleteSync(fence); }
  }

  setView(view) {
    this.closeView = view === 'close';
    this.targetYaw = view === 'side' || view === true ? -.40 : 0;
    this.targetPitch = .035;
  }

  setPaused(paused) { this.paused = paused; }
  setNight(night) { this.night = night; }
  setScenery(id) {
    if (!this.environment.setScenery(id)) return false;
    this.optics.setScenery(id);
    return true;
  }
  setFeeding(active) { this.feeding = active; }

  setActive(active) {
    if (active === this.active) return;
    this.active = active;
    cancelAnimationFrame(this.frame);
    this.clock.getDelta();
    if (active) this.frame = requestAnimationFrame(this.animate);
  }

  setQuality(quality) {
    this.quality = quality;
    this.resize();
  }

  dropFood(clientX, clientY) {
    if (this.food.length >= 36) return;
    const rect = this.container.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(pointer, this.camera);
    const point = new THREE.Vector3();
    this.raycaster.ray.intersectPlane(this.feedPlane, point);
    point.x = THREE.MathUtils.clamp(point.x, -this.bounds.x + .5, this.bounds.x - .5);
    point.y = THREE.MathUtils.clamp(point.y, -.2, 2.6);
    const material = new THREE.MeshStandardMaterial({ color: '#bf853e', roughness: .85 });
    const geometry = new THREE.IcosahedronGeometry(.033, 1);
    for (let i = 0; i < 12; i++) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(point.x + (Math.random() - .5) * .65, point.y + .6 + Math.random() * .5, point.z + (Math.random() - .5) * .6);
      this.scene.add(mesh);
      this.food.push({ mesh, age: 0, sinkSpeed: .12, phase: Math.random() * 6, eaten: false, sharedGeometry: geometry, sharedMaterial: material });
    }
  }

  feedCenter() {
    const rect = this.container.getBoundingClientRect();
    this.dropFood(rect.left + rect.width * .5, rect.top + rect.height * .42);
    this.callbacks.onFeed();
  }

  updateFood(dt) {
    const resources = new Set();
    for (let i = this.food.length - 1; i >= 0; i--) {
      const pellet = this.food[i];
      pellet.age += dt;
      pellet.mesh.position.y -= dt * pellet.sinkSpeed;
      pellet.mesh.position.x += Math.sin(this.elapsed * .6 + pellet.phase) * dt * .009;
      pellet.mesh.rotation.x += dt;
      if (pellet.eaten || pellet.age > 24 || pellet.mesh.position.y < -1.85) {
        this.scene.remove(pellet.mesh);
        resources.add(pellet.sharedGeometry);
        resources.add(pellet.sharedMaterial);
        this.food.splice(i, 1);
      }
    }
    for (const resource of resources) {
      if (!this.food.some((pellet) => pellet.sharedGeometry === resource || pellet.sharedMaterial === resource)) resource.dispose();
    }
  }

  animate() {
    this.frame = requestAnimationFrame(this.animate);
    if (document.hidden || this.contextLost) { this.clock.getDelta(); return; }
    const dt = Math.min(this.clock.getDelta(), .04);
    const simulationDt = this.paused ? 0 : dt;
    this.elapsed += simulationDt;
    this.updateCamera(dt);
    this.dayAmount = THREE.MathUtils.lerp(this.dayAmount, this.night ? 0 : 1, 1 - Math.exp(-dt * 1.5));
    this.environment.update(simulationDt, this.elapsed, this.dayAmount);
    if (!this.paused) {
      this.physics.update(simulationDt, this.bounds, this.fish, this.food);
      for (const fish of this.fish) fish.syncAnimation(this.elapsed, this.physics.accumulator * 120);
      this.updateFood(simulationDt);
    }
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(.78, 1.04, this.dayAmount);
    const focusDistance = this.camera.position.distanceTo(this.cameraFocus);
    this.optics.render(this.scene, this.elapsed, this.dayAmount, focusDistance, this.closeAmount);
    if (!this.ready) {
      this.ready = true;
      this.callbacks.onReady();
    }
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.resizeObserver?.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibility);
    const released = this.fishPool?.dispose() || Promise.resolve();
    // Let in-flight shader checks finish before disposing their WebGL context.
    return released.then(() => {
      for (const fish of this.fish) fish.rig.dispose();
      this.scene.traverse((object) => {
        object.geometry?.dispose();
        object.customDepthMaterial?.dispose();
        if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
        else object.material?.dispose();
      });
      this.optics?.dispose();
      this.reflection?.dispose();
      this.fishWarmTarget?.dispose();
      this.fishWarmScene?.traverse(object => object.shadow?.dispose());
      this.renderer?.dispose();
    });
  }
}
