import { Aquarium } from './aquarium.js';
import { SCENERIES } from './scenery.js';

let cached;
export function captureSceneryPreviews() {
  if (cached) return cached;
  cached = capture().catch(error => { cached = null; throw error; });
  return cached;
}
async function capture() {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-2000px;top:0;width:1000px;height:660px;pointer-events:none';
  document.body.appendChild(host);
  let tank;
  try {
    tank = new Aquarium(host, { paused: true, onReady() {}, onError(message) { throw Error(message); },
      onCountChange() {}, onFeed() {} });
    tank.setActive(false);
    for (const fish of tank.fish) { tank.scene.remove(fish.group); fish.dispose(); }
    tank.fish = [];
    tank.setQuality('detailed');
    const results = {};
    for (const scenery of SCENERIES) {
      tank.setScenery(scenery.id);
      for (const night of [false, true]) {
        await new Promise(resolve => requestAnimationFrame(resolve));
        const day = night ? 0 : 1;
        tank.environment.update(0, 0, day);
        tank.renderer.toneMappingExposure = night ? .78 : 1.04;
        tank.optics.render(tank.scene, 0, day, tank.camera.position.distanceTo(tank.cameraFocus), 0);
        const canvas = document.createElement('canvas');
        canvas.width = tank.renderer.domElement.width;
        canvas.height = tank.renderer.domElement.height;
        canvas.getContext('2d').drawImage(tank.renderer.domElement, 0, 0);
        results[`${scenery.id}-${night ? 'night' : 'day'}`] = canvas;
      }
    }
    return results;
  } finally {
    tank?.dispose(); tank?.renderer?.forceContextLoss(); host.remove();
  }
}
export function drawSceneryPreview(canvas, previews, id, night = false) {
  const source = previews[`${id}-${night ? 'night' : 'day'}`];
  canvas.width = source.width; canvas.height = source.height;
  canvas.getContext('2d').drawImage(source, 0, 0);
  canvas.dataset.rendered = 'true';
}
