import * as THREE from 'three';
import { AQUARIUM_PRESETS, createAquariumFish } from './species-fish.js';
import { createReflectionEnvironment } from './graphics.js';

// A single isolated model, with the same skin, skeleton and swim motion as the tank.
export class FishPreview {
  constructor(container, { paused = false } = {}) {
    this.container = container;
    this.paused = paused;
    this.active = true;
    this.view = 'side';
    this.time = 0;
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    container.appendChild(this.renderer.domElement);
    this.environment = createReflectionEnvironment(this.renderer);
    this.scene = new THREE.Scene();
    this.scene.environment = this.environment.texture;
    this.scene.add(new THREE.HemisphereLight('#e9f3ec', '#647d79', 2.2));
    const key = new THREE.DirectionalLight('#fff5dc', 3);
    key.position.set(2, 4, 5); this.scene.add(key);
    const fill = new THREE.DirectionalLight('#c5ebef', 1.2);
    fill.position.set(-3, 0, 4); this.scene.add(fill);
    this.pivot = new THREE.Group(); this.scene.add(this.pivot);
    this.camera = new THREE.OrthographicCamera(-2, 2, 1.5, -1.5, .1, 30);
    this.camera.position.set(0, .04, 8); this.camera.lookAt(0, 0, 0);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.onVisibility = () => this.schedule();
    document.addEventListener('visibilitychange', this.onVisibility);
    this.frame = 0;
    this.tick = this.tick.bind(this);
    this.select('ryukin');
  }

  select(id) {
    const preset = AQUARIUM_PRESETS.find(p => p.id === id);
    if (!preset || this.fish?.preset.id === id) return;
    if (this.fish) { this.pivot.remove(this.fish.group); this.fish.dispose(); }
    this.fish = createAquariumFish(preset, new THREE.Vector3(), 0);
    this.fish.group.scale.setScalar(1);
    this.fish.group.quaternion.identity();
    this.pivot.rotation.set(0, 0, 0);
    this.pivot.add(this.fish.group);
    this.fish.group.updateMatrixWorld(true);
    const box = new THREE.Box3();
    this.fish.group.traverse(object => {
      if (!object.geometry) return;
      object.geometry.computeBoundingBox();
      box.union(object.geometry.boundingBox.clone().applyMatrix4(object.matrixWorld));
    });
    this.center = box.getCenter(new THREE.Vector3());
    this.size = box.getSize(new THREE.Vector3());
    this.time = 0; this.angle = -.12;
    this.container.dataset.preset = id;
    this.resize(); this.schedule();
  }

  resize() {
    const { width, height } = this.container.getBoundingClientRect();
    if (!width || !height || !this.size) return;
    const aspect = width / height;
    const halfHeight = Math.max(this.size.y / 2, this.size.x / (2 * aspect), this.size.z / 2) * 1.20;
    this.camera.left = -halfHeight * aspect; this.camera.right = halfHeight * aspect;
    this.camera.top = halfHeight; this.camera.bottom = -halfHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.render(0);
  }

  setView(view) {
    this.view = view;
    this.angle = view === 'front' ? -Math.PI / 2 : -.12;
    this.render(0); this.schedule();
  }
  setPaused(paused) { this.paused = paused; this.schedule(); }
  setActive(active) { this.active = active; this.schedule(); }
  schedule() {
    cancelAnimationFrame(this.frame); this.frame = 0; this.previous = null;
    if (this.active && !document.hidden && (!this.paused || this.view === 'turn'))
      this.frame = requestAnimationFrame(this.tick);
  }
  tick(timestamp) {
    const dt = this.previous == null ? 0 : Math.min((timestamp - this.previous) / 1000, .04);
    this.previous = timestamp;
    this.render(dt);
    this.frame = requestAnimationFrame(this.tick);
  }
  render(dt) {
    if (!this.fish) return;
    if (!this.paused && dt) {
      this.time += dt;
      this.fish.motion.update(dt, { x: 6, activity: 1 }, [], []);
      this.fish.syncAnimation(this.time, this.fish.motion.stepAccumulator * 120);
    }
    this.fish.group.position.copy(this.center).negate();
    this.fish.group.quaternion.identity();
    if (this.view === 'turn') this.angle -= dt * .48;
    this.pivot.rotation.y = this.angle;
    this.renderer.render(this.scene, this.camera);
    this.container.dataset.rendered = 'true';
  }
  dispose() {
    this.active = false; cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.fish?.dispose(); this.environment.dispose();
    this.renderer.dispose(); this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
