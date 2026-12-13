import { Aquarium } from './aquarium.js';
import { loadFishSkins } from './fish.js';
import { AQUARIUM_PRESETS } from './species-fish.js';
import { FISH_ARTWORK } from './fish-artwork.js';
import { WaterSound } from './sound.js';
import { fishContact } from './tank-physics.js';
import { GARDEN_ARTWORK } from './garden-artwork.js';
import { loadGardenArtwork } from './garden-scenery.js';
import { ZEN_ARTWORK } from './zen-artwork.js';
import { loadZenArtwork } from './zen-scenery.js';
import { REEF_ARTWORK } from './reef-artwork.js';
import { loadReefArtwork } from './reef-scenery.js';
import { createAccess } from './purchase-access.js';

let aquarium;
const access = createAccess();
let ready = false, view = 'front', quality = 'balanced', active = true;
const sound = new WaterSound();
const post = (type, data = {}) => window.AquariumBridge?.postMessage(JSON.stringify({ type, ...data }));
const state = () => ({
  residents: aquarium?.residents ?? [],
  ready, count: aquarium?.fish.length || 0, paused: aquarium?.paused ?? true,
  night: aquarium?.night ?? false, feeding: aquarium?.feeding ?? false,
  sound: sound.active, view, quality, scenery: aquarium?.environment.scenery || 'garden',
});
const publish = (requestId) => { const data = state(); post('state', { ...data, requestId }); return data; };
const fail = (code) => { throw Object.assign(new Error(code), { code }); };

window.aquariumApp = {
  async command(message) {
    if (!ready || !aquarium) fail('actionFailed');
    switch (message.action) {
      case 'access': {
        access.replace(message.value);
        aquarium.syncResidents(id => access.canUseFish(id), message.value?.verified === true);
        if (!access.canUseScenery(aquarium.environment.scenery)) aquarium.setScenery('garden');
        break;
      }
      case 'pause': aquarium.setPaused(Boolean(message.value)); break;
      case 'light': aquarium.setNight(Boolean(message.value)); break;
      case 'scenery':
        if (!access.canUseScenery(message.value)) fail('sceneryLocked');
        if (!aquarium.setScenery(message.value)) fail('actionFailed');
        break;
      case 'view':
        if (!['front', 'side', 'close'].includes(message.value)) fail('actionFailed');
        view = message.value; aquarium.setView(view); break;
      case 'feed':
        aquarium.setFeeding(Boolean(message.value));
        if (message.value) aquarium.setPaused(false);
        break;
      case 'feedCenter': aquarium.feedCenter(); break;
      case 'addFish':
        if (!access.canUseFish(message.value)) fail('fishLocked');
        if (!AQUARIUM_PRESETS.some((fish) => fish.id === message.value)) fail('actionFailed');
        if (!await aquarium.addFishReady(message.value)) post('notice', { code: 'tankFull' });
        break;
      case 'prepareFish':
        await aquarium.prepareFish(message.value);
        break;
      case 'removeFish':
        if (!aquarium.removeFish(message.value)) fail('actionFailed');
        break;
      case 'sound':
        if (sound.active !== Boolean(message.value)) {
          if (await sound.toggle() === null) fail('soundUnsupported');
        }
        sound.suspendForBackground(!active);
        break;
      case 'quality':
        if (!['smooth', 'balanced', 'detailed'].includes(message.value)) fail('actionFailed');
        quality = message.value; aquarium.setQuality(quality); break;
      case 'active':
        active = Boolean(message.value);
        aquarium.setActive(active);
        sound.suspendForBackground(!active);
        break;
      default: fail('actionFailed');
    }
    return publish(message.requestId);
  },
  state,
  inspect() {
    const fish = aquarium?.fish.map((fish) => fish.motion) || [];
    let minGap = Infinity;
    for (let i = 0; i < fish.length; i++) for (let j = i + 1; j < fish.length; j++) minGap = Math.min(minGap, fishContact(fish[i], fish[j]).gap);
    return { ...state(), minGap: Number.isFinite(minGap) ? minGap : null, contacts: aquarium?.physics.contacts || 0,
      bounds: aquarium ? { ...aquarium.bounds } : null,
      elapsed: aquarium?.elapsed || 0, foodCount: aquarium?.food.length || 0,
      fish: fish.map((f, i) => ({ species: aquarium.fish[i].preset.id, position: { ...f.position }, speed: f.speed, yaw: f.yaw, pitch: f.pitch, roll: f.roll,
        behavior: f.drive.state, effort: f.drive.effort, meals: f.meals, beat: f.beat,
        stroke: f.stroke, gliding: f.gliding, slipSpeed: f.slipSpeed,
        effectiveThrust: f.effectiveThrust, preparation: f.preparation,
        inertialVelocity: { ...f.inertialVelocity }, velocity: { ...f.velocity },
        waveLength: f.speciesConfig.waveLength,
        poseAngles: [...f.poseAngles],
        activity: f.activity, socialRole: f.socialIntent?.role || null,
        contactPressure: f.contactPressure, tailContact: f.tailContact,
        yielding: f.yielding,
        tailSections: f.tailCollision?.length || 0 })) };
  },
};

async function initialize() {
  try {
    await loadFishSkins(FISH_ARTWORK);
    await loadGardenArtwork(GARDEN_ARTWORK);
    await loadZenArtwork(ZEN_ARTWORK);
    await loadReefArtwork(REEF_ARTWORK);
    aquarium = new Aquarium(document.getElementById('scene'), {
      paused: true,
      canUseFish: id => access.canUseFish(id),
      onSaveError() { post('notice', { code: 'rosterSaveFailed' }); },
      onReady() { ready = true; post('ready', state()); },
      onError() { post('error', { code: 'loadFailed' }); },
      onCountChange() { if (ready) publish(); },
      onFeed() { aquarium.setFeeding(false); publish(); post('fed'); },
    });
  } catch (error) {
    post('error', { code: 'initializationFailed' });
    console.error(error);
  }
}
initialize();
