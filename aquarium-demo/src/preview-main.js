import { FishPreview } from './fish-preview.js';
import { loadFishSkins, disposeFishSkins } from './fish.js';
import { FISH_ARTWORK } from './fish-artwork.js';

let preview;
let disposed = false;
const pending = { id: 'ryukin', view: 'side', paused: matchMedia('(prefers-reduced-motion: reduce)').matches, active: true };
function post(type) { globalThis.FishPreviewBridge?.postMessage(JSON.stringify({ type })); }
globalThis.fishPreviewApp = {
  command(command) {
    Object.assign(pending, command);
    if (!preview) return;
    if (command.id) preview.select(command.id);
    if (command.view) preview.setView(command.view);
    if (typeof command.paused === 'boolean') preview.setPaused(command.paused);
    if (typeof command.active === 'boolean') preview.setActive(command.active);
  },
  inspect() { return { ...pending, ready: Boolean(preview), elapsed: preview?.time || 0, angle: preview?.angle || 0 }; },
  dispose() {
    disposed = true; pending.active = false;
    preview?.dispose(); preview = null; disposeFishSkins();
  },
};
async function initialize() {
  try {
    await loadFishSkins(FISH_ARTWORK);
    if (disposed) { disposeFishSkins(); return; }
    preview = new FishPreview(document.getElementById('preview'), { paused: pending.paused });
    preview.select(pending.id); preview.setView(pending.view); preview.setActive(pending.active);
    post('ready');
  } catch (error) { console.error(error); post('error'); }
}
initialize();
window.addEventListener('pagehide', event => {
  if (event.persisted) preview?.setActive(false);
  else globalThis.fishPreviewApp.dispose();
});
window.addEventListener('pageshow', () => preview?.setActive(pending.active));
