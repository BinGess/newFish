import * as THREE from 'three';
import { createAquariumFish } from './species-fish.js';
import { createReflectionEnvironment } from './graphics.js';

// Render actual models into selection canvases once. No remote art, per-card
// animation loops or lingering WebGL contexts are needed.
export function renderFishPortraits(entries) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(600, 480);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  const environment = createReflectionEnvironment(renderer);
  const scene = new THREE.Scene();
  scene.environment = environment.texture;
  scene.add(new THREE.HemisphereLight('#e9f3ec', '#647d79', 2.2));
  const light = new THREE.DirectionalLight('#fff5dc', 3.0); light.position.set(2, 4, 5); scene.add(light);
  const fill = new THREE.DirectionalLight('#c5ebef', 1.2); fill.position.set(-3, 0, 4); scene.add(fill);
  const camera = new THREE.OrthographicCamera(-1.95, 1.95, 1.56, -1.56, .1, 20);
  camera.position.set(-.3, .06, 8); camera.lookAt(-.3, 0, 0);
  try {
    for (const { preset, canvas } of entries) {
      const fish = createAquariumFish(preset, new THREE.Vector3(), 0);
      fish.group.scale.setScalar(1);
      fish.group.quaternion.identity();
      fish.rig.update(0, 0);
      scene.add(fish.group);
      fish.group.updateMatrixWorld(true);
      const box = new THREE.Box3();
      fish.group.traverse(object => {
        if (!object.geometry) return;
        object.geometry.computeBoundingBox();
        box.union(object.geometry.boundingBox.clone().applyMatrix4(object.matrixWorld));
      });
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      fish.group.position.copy(center).negate();
      const halfHeight = Math.max(size.y / 2, size.x / 2.5) * 1.13;
      camera.left = -halfHeight * 1.25; camera.right = halfHeight * 1.25;
      camera.top = halfHeight; camera.bottom = -halfHeight;
      camera.position.set(0, .02, 8); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      canvas.width = 600; canvas.height = 480;
      canvas.getContext('2d').drawImage(renderer.domElement, 0, 0);
      canvas.dataset.rendered = 'true';
      scene.remove(fish.group); fish.dispose();
    }
  } finally {
    environment.dispose(); renderer.dispose(); renderer.forceContextLoss();
  }
}
