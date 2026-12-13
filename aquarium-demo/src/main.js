import './style.css';
import { createIcons, FishSymbol, Sun, Moon, VolumeX, Volume2, Maximize, Minimize, Sparkles, MoveHorizontal, Waves, X, Plus, Sprout, Mountain, Check, Settings, SlidersHorizontal, Info, ChevronRight, ArrowLeft, Wind, Scale, Shield, Mail } from 'lucide';
import appInformation from './app-information.json';
import { Aquarium } from './aquarium.js';
import { loadFishSkins, disposeFishSkins } from './fish.js';
import { AQUARIUM_PRESETS } from './species-fish.js';
import { FISH_ARTWORK } from './fish-artwork.js';
import { WaterSound } from './sound.js';
import { renderFishPortraits } from './fish-portrait.js';
import { captureSceneryPreviews, drawSceneryPreview } from './scenery-preview.js';
import { SCENERIES } from './scenery.js';
import { GARDEN_ARTWORK } from './garden-artwork.js';
import { loadGardenArtwork, disposeGardenArtwork } from './garden-scenery.js';
import { ZEN_ARTWORK } from './zen-artwork.js';
import { loadZenArtwork, disposeZenArtwork } from './zen-scenery.js';
import { REEF_ARTWORK } from './reef-artwork.js';
import { loadReefArtwork, disposeReefArtwork } from './reef-scenery.js';
import { createAccess, PAID_FISH, PAID_SCENERY } from './purchase-access.js';
import { createEasterEgg } from './easter-egg.js';

const icons = { FishSymbol, Sun, Moon, VolumeX, Volume2, Maximize, Minimize, Sparkles, MoveHorizontal, Waves, X, Plus, Sprout, Mountain, Check, Settings, SlidersHorizontal, Info, ChevronRight, ArrowLeft, Wind, Scale, Shield, Mail };
const $ = (id) => document.getElementById(id);
const state = { paused: matchMedia('(prefers-reduced-motion: reduce)').matches, night: false, feeding: false, immersive: false };
const waterSound = new WaterSound();
const tank = $('aquarium');
// The browser mirrors the native free range and local easter egg setting.
// App Store checkout remains in the native app.
const easterEgg = createEasterEgg();
const access = createAccess();
access.replace(easterEgg.enabled ? { fish: PAID_FISH, scenery: PAID_SCENERY } : {});
const purchaseHint = '请在 iPhone 或 iPad 的临水观鱼应用内购买，永久解锁此内容';
const initialScenery = new URLSearchParams(location.search).get('scenery')
  || globalThis.AQUARIUM_INITIAL_SCENERY;
let toastTimeout;
let managing = false, removal = null, saveFailed = false;

function refreshIcons() { createIcons({ icons, attrs: { 'stroke-width': 1.5, 'aria-hidden': 'true' } }); }
function setIcon(element, name) {
  element.replaceChildren();
  const icon = document.createElement('i');
  icon.dataset.lucide = name;
  icon.setAttribute('aria-hidden', 'true');
  element.appendChild(icon);
  refreshIcons();
}
function toast(message) {
  clearTimeout(toastTimeout);
  $('toast').textContent = message;
  $('toast').classList.add('visible');
  toastTimeout = setTimeout(() => $('toast').classList.remove('visible'), 3200);
}
function setFeeding(active) {
  state.feeding = active;
  aquarium.setFeeding(active);
  tank.classList.toggle('feeding', active);
  $('feed').setAttribute('aria-pressed', String(active));
  $('feeding-hint').hidden = !active;
}
function setImmersive(active) {
  state.immersive = active;
  tank.classList.toggle('immersive', active);
  document.body.classList.toggle('immersive-page', active);
  $('exit-immersion').hidden = !active;
  if (active) $('exit-immersion').focus({ preventScroll: true });
  else $('immerse').focus({ preventScroll: true });
}
function countChanged(count) {
  $('fish-count').textContent = count;
  $('confirm-fish').disabled = !managing && count >= 6;
  $('mode-manage').textContent = `缸中鱼儿 · ${count}`;
  $('feed').disabled = count === 0;
  $('fish-selection-note').textContent = count >= 6 ? '鱼缸已住满 6 尾，仍可浏览鱼种' : `鱼缸已有 ${count} 尾 · 最多住下 6 尾`;
  if (managing) renderResidents();
}
function showError(message) {
  $('loading').hidden = true;
  $('error-screen').hidden = false;
  $('error-message').textContent = message;
}

const portraits = [];
let selectedFish = AQUARIUM_PRESETS[0], selectedScenery = SCENERIES[0];
let sceneryPreviews;
function accessBadge(allowed, paid) {
  return allowed ? paid ? '彩蛋可用' : '免费' : '需购买';
}
function refreshEasterEgg() {
  $('easter-egg-switch').hidden = !easterEgg.revealed;
  $('easter-egg-switch').setAttribute('aria-checked', String(easterEgg.enabled));
  for (const option of $('fish-choices').children)
    option.querySelector('.access-badge').textContent =
      accessBadge(access.canUseFish(option.dataset.preset), PAID_FISH.includes(option.dataset.preset));
  for (const option of $('scenery-choices').children)
    option.querySelector('.access-badge').textContent =
      accessBadge(access.canUseScenery(option.dataset.scenery), PAID_SCENERY.includes(option.dataset.scenery));
  $('fish-dialog').querySelector('.dialog-description').textContent = easterEgg.enabled
    ? '彩蛋已开启，选择喜欢的鱼儿，确认后添入鱼缸。'
    : '前三种鱼免费，其他鱼种可在 iOS 应用内永久解锁。';
  $('scenery-dialog').querySelector('.dialog-description').textContent = easterEgg.enabled
    ? '彩蛋已开启，全部场景可直接使用。'
    : '水草庭院免费，其他场景可在 iOS 应用内永久解锁。';
}
function chooseFish(preset) {
  selectedFish = preset;
  $('confirm-fish').textContent = access.canUseFish(preset.id) ? `添入${preset.name}` : '了解应用内购买';
  for (const option of $('fish-choices').children) option.setAttribute('aria-pressed', String(option.dataset.preset === preset.id));
  aquarium?.prepareFish(preset.id).catch(error => console.error('Fish preparation failed:', error));
}

function renderResidents() {
  const list = $('resident-list');
  list.replaceChildren();
  for (const { id, species } of aquarium.residents) {
    const { preset, canvas } = portraits.find(p => p.preset.id === species);
    const name = `${preset.name} · ${String(id).padStart(2, '0')}`;
    const row = document.createElement('div');
    row.className = 'resident-row';
    const image = document.createElement('canvas');
    image.width = 120; image.height = 96; image.setAttribute('aria-hidden', 'true');
    image.getContext('2d').drawImage(canvas, 0, 0, 120, 96);
    const label = document.createElement('span');
    label.textContent = name;
    const button = document.createElement('button');
    button.textContent = '移出';
    button.setAttribute('aria-label', `移出 ${name}`);
    button.onclick = () => {
      removal = { id, name };
      $('remove-title').textContent = `移出 ${name}？`;
      $('remove-dialog').showModal();
    };
    row.append(image, label, button);
    list.append(row);
  }
  if (!list.children.length) list.textContent = '缸里还没有鱼。去「添一尾」挑个新住客吧。';
}

function setFishMode(manage) {
  managing = manage;
  $('mode-add').setAttribute('aria-pressed', String(!manage));
  $('mode-manage').setAttribute('aria-pressed', String(manage));
  $('fish-dialog-title').textContent = manage ? '缸中鱼儿' : '遇见，下一尾欢喜。';
  $('catalog-pane').hidden = manage;
  $('resident-list').hidden = !manage;
  $('fish-dialog').querySelector('.collection-scroll').scrollTop = 0;
  if (manage) $('confirm-fish').textContent = '完成';
  else chooseFish(selectedFish);
  countChanged(aquarium.fish.length);
}
$('mode-add').onclick = () => setFishMode(false);
$('mode-manage').onclick = () => setFishMode(true);
$('cancel-remove').onclick = () => $('remove-dialog').close();
$('remove-dialog').addEventListener('close', () => { removal = null; });
$('confirm-remove').onclick = () => {
  if (!removal) return;
  const { id, name } = removal;
  $('remove-dialog').close();
  saveFailed = false;
  if (aquarium.removeFish(id)) {
    $('fish-selection-note').textContent = saveFailed
      ? '本次改动已生效，但未能保存到设备。'
      : `已移出 ${name} · 缸中还有 ${aquarium.fish.length} 尾`;
  }
  $('mode-manage').focus({ preventScroll: true });
};
function chooseScenery(scenery) {
  selectedScenery = scenery;
  for (const option of $('scenery-choices').children) option.setAttribute('aria-pressed', String(option.dataset.scenery === scenery.id));
  const current = tank.dataset.scenery === scenery.id;
  $('confirm-scenery').disabled = current;
  $('confirm-scenery').textContent = current ? '正在使用' :
    access.canUseScenery(scenery.id) ? '使用此场景' : '了解应用内购买';
  $('scenery-selection-note').textContent = current ? '这就是你当前的风景' : '确认后更换场景，保留鱼儿与光照';
}
function selectScenery(scenery, announce = true) {
  if (!access.canUseScenery(scenery.id)) {
    $('scenery-selection-note').textContent = purchaseHint;
    return;
  }
  if (!aquarium?.setScenery(scenery.id)) return;
  $('scenery-name').textContent = scenery.name;
  $('scene').setAttribute('aria-label', `三维鱼缸，${scenery.name}，鱼儿自由游动。可拖动改变观看角度。`);
  tank.dataset.scenery = scenery.id;
  $('scenery-dialog').close();
  if (announce) toast(`已换成${scenery.name}`);
}
for (const scenery of SCENERIES) {
  const button = document.createElement('button');
  button.className = `scenery-choice ${scenery.id}`;
  button.dataset.scenery = scenery.id;
  button.setAttribute('aria-pressed', String(scenery.id === 'garden'));
  button.innerHTML = `<canvas aria-hidden="true"></canvas><strong>${scenery.name}</strong><small class="access-badge">${accessBadge(access.canUseScenery(scenery.id), PAID_SCENERY.includes(scenery.id))}</small>`;
  button.addEventListener('click', () => chooseScenery(scenery));
  $('scenery-choices').appendChild(button);
}
for (const preset of AQUARIUM_PRESETS) {
  const button = document.createElement('button');
  button.className = 'fish-choice';
  button.dataset.preset = preset.id;
  button.setAttribute('aria-pressed', String(preset === selectedFish));
  button.innerHTML = '<span class="fish-swatch"><canvas aria-hidden="true" width="600" height="480"></canvas></span><strong></strong>';
  button.querySelector('strong').textContent = preset.name;
  const badge = document.createElement('small');
  badge.className = 'access-badge';
  badge.textContent = accessBadge(access.canUseFish(preset.id), PAID_FISH.includes(preset.id));
  button.appendChild(badge);
  portraits.push({ preset, canvas: button.querySelector('canvas') });
  button.addEventListener('click', () => chooseFish(preset));
  $('fish-choices').appendChild(button);
}
refreshIcons();
refreshEasterEgg();

let aquarium;
async function initializeAquarium() {
  try {
    await loadFishSkins(FISH_ARTWORK);
    await loadGardenArtwork(GARDEN_ARTWORK);
    await loadZenArtwork(ZEN_ARTWORK);
    await loadReefArtwork(REEF_ARTWORK);
    renderFishPortraits(portraits);
    aquarium = new Aquarium($('scene'), {
      paused: state.paused,
      canUseFish: id => access.canUseFish(id),
      onSaveError: () => { saveFailed = true; },
      onReady: () => {
        aquarium.syncResidents(id => access.canUseFish(id), true);
        countChanged(aquarium.fish.length);
        const scenery = SCENERIES.find(s => s.id === initialScenery);
        selectScenery(scenery && access.canUseScenery(scenery.id) ? scenery : SCENERIES[0], false);
        $('loading').classList.add('ready');
        setTimeout(() => { $('loading').hidden = true; }, 950);
        if (state.paused) toast('已减少动态效果，投喂时鱼儿会开始游动');
      },
      onError: showError,
      onCountChange: countChanged,
      onFeed: () => {
        setFeeding(false);
        toast('鱼食慢慢落下，鱼儿正游过来');
      },
    });
  } catch (error) {
    console.error('Aquarium initialization failed:', error);
    showError('鱼缸未能完成初始化，请重新打开或更换新版浏览器。');
  }
}
initializeAquarium();

$('day').addEventListener('click', () => changeLight(false));
$('night').addEventListener('click', () => changeLight(true));
function changeLight(night) {
  if (!aquarium?.renderer) return;
  state.night = night;
  aquarium.setNight(night);
  $('day').classList.toggle('selected', !night);
  $('night').classList.toggle('selected', night);
  $('day').setAttribute('aria-pressed', String(!night));
  $('night').setAttribute('aria-pressed', String(night));
  $('light-description').textContent = night ? '月色静好' : '日光轻落';
  document.querySelector('meta[name="theme-color"]').content = night ? '#142f39' : '#173c36';
}
$('sound').addEventListener('click', async () => {
  try {
    const active = await waterSound.toggle();
    if (active === null) { toast('当前浏览器暂不支持水声'); return; }
    $('sound').setAttribute('aria-label', active ? '关闭水声' : '打开水声');
    $('sound').setAttribute('aria-pressed', String(active));
    setIcon($('sound'), active ? 'volume-2' : 'volume-x');
    toast(active ? '听，水在轻轻流动' : '水声已关闭');
  } catch { toast('水声暂时无法开启，请再试一次'); }
});
$('feed').addEventListener('click', (event) => {
  if (!aquarium?.renderer) return;
  if (state.paused) {
    state.paused = false;
    aquarium.setPaused(false);
  }
  // Keyboard activation offers the same feeding interaction without a canvas click.
  if (event.detail === 0) {
    aquarium.feedCenter();
  } else {
    setFeeding(!state.feeding);
  }
});
$('cancel-feed').addEventListener('click', () => { setFeeding(false); $('feed').focus(); });
$('add-fish').addEventListener('click', () => {
  if (!aquarium?.renderer) return;
  if (state.feeding) setFeeding(false);
  $('fish-dialog').showModal();
  aquarium.setActive(false);
  setFishMode(aquarium.fish.length >= 6);
});
$('confirm-fish').addEventListener('click', async () => {
  if (managing) { $('fish-dialog').close(); return; }
  const preset = selectedFish;
  if (!access.canUseFish(preset.id)) {
    $('fish-selection-note').textContent = purchaseHint;
    return;
  }
  $('confirm-fish').disabled = true;
  try {
    saveFailed = false;
    const added = await aquarium.addFishReady(preset.id);
    $('fish-dialog').close();
    toast(saveFailed ? '本次改动已生效，但未能保存到设备。' :
      added ? `一尾${preset.name}，住进了你的小天地` : '鱼儿暂时未能添入');
  } catch (error) {
    console.error(error); toast('鱼儿暂时未能添入，请再试一次');
  } finally { countChanged(aquarium.fish.length); }
});
$('fish-dialog').addEventListener('close', () => {
  aquarium?.setActive(!document.hidden);
  $('add-fish').focus({ preventScroll: true });
});
$('close-dialog').addEventListener('click', () => $('fish-dialog').close());
$('change-scenery').addEventListener('click', async () => {
  if (!aquarium?.renderer) return;
  $('scenery-dialog').showModal(); aquarium.setActive(false);
  $('scenery-dialog').querySelector('.collection-scroll').scrollTop = 0;
  chooseScenery(SCENERIES.find(s => s.id === tank.dataset.scenery) || SCENERIES[0]);
  try {
    sceneryPreviews = await captureSceneryPreviews();
    for (const option of $('scenery-choices').children)
      drawSceneryPreview(option.querySelector('canvas'), sceneryPreviews, option.dataset.scenery);
    $('scenery-loading').hidden = true;
  } catch (error) {
    console.error(error); $('scenery-loading').textContent = '缩略图暂未加载，可按名称选择场景';
  }
});
$('confirm-scenery').addEventListener('click', () => selectScenery(selectedScenery));
$('scenery-dialog').addEventListener('close', () => {
  aquarium?.setActive(!document.hidden);
  $('change-scenery').focus({ preventScroll: true });
});
$('close-scenery').addEventListener('click', () => $('scenery-dialog').close());
$('scenery-dialog').addEventListener('click', event => {
  const rect = $('scenery-dialog').getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) $('scenery-dialog').close();
});
$('fish-dialog').addEventListener('click', (event) => {
  const rect = $('fish-dialog').getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) $('fish-dialog').close();
});
$('immerse').addEventListener('click', () => {
  if (state.feeding) setFeeding(false);
  setImmersive(true);
});
$('exit-immersion').addEventListener('click', () => setImmersive(false));
$('view-front').addEventListener('click', () => changeView('front'));
$('view-side').addEventListener('click', () => changeView('side'));
$('view-close').addEventListener('click', () => {
  changeView('close');
  toast('靠近一点，看鳞片映着光');
});
function changeView(view) {
  if (!aquarium?.renderer) return;
  aquarium.setView(view);
  for (const name of ['front', 'side', 'close']) {
    $(`view-${name}`).classList.toggle('active', view === name);
    $(`view-${name}`).setAttribute('aria-pressed', String(view === name));
  }
}
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (state.feeding) setFeeding(false);
    if (state.immersive) setImmersive(false);
  }
});
let settingsPage = 'home';
const settingsTitles = { home: '设置', picture: '画面调节', about: '关于', privacy: '隐私协议' };
function showSettingsPage(page, focus = true) {
  easterEgg.resetTaps();
  settingsPage = page;
  for (const section of document.querySelectorAll('[data-settings-page]'))
    section.hidden = section.dataset.settingsPage !== page;
  $('settings-title').textContent = settingsTitles[page];
  $('settings-back').hidden = page === 'home';
  $('settings-back').setAttribute('aria-label', page === 'privacy' ? '返回关于' : '返回设置');
  $('settings-dialog').querySelector('.settings-scroll').scrollTop = 0;
  if (focus) $('settings-title').focus({ preventScroll: true });
}
$('settings').addEventListener('click', () => {
  showSettingsPage('home', false);
  $('settings-dialog').showModal();
  aquarium?.setActive(false);
});
$('open-picture').addEventListener('click', () => showSettingsPage('picture'));
$('open-about').addEventListener('click', () => showSettingsPage('about'));
$('about-logo').addEventListener('click', () => {
  const revealed = easterEgg.tap(performance.now());
  if (revealed === null) return;
  refreshEasterEgg();
  $('easter-egg-notice').textContent = revealed
    ? '彩蛋已发现，返回设置可开启「全部可用」'
    : '彩蛋未能保存，请再试一次';
});
$('easter-egg-switch').addEventListener('click', () => {
  if (!easterEgg.setEnabled(!easterEgg.enabled)) {
    $('restore-status').textContent = '彩蛋设置未能保存，请再试一次';
    return;
  }
  access.replace(easterEgg.enabled ? { fish: PAID_FISH, scenery: PAID_SCENERY } : {});
  if (aquarium) {
    aquarium.syncResidents(id => access.canUseFish(id), true);
    if (!aquarium.fish.length && state.feeding) setFeeding(false);
    if (!access.canUseScenery(aquarium.environment.scenery)) {
      aquarium.setScenery('garden');
      tank.dataset.scenery = 'garden';
      $('scenery-name').textContent = SCENERIES[0].name;
      $('scene').setAttribute('aria-label', `三维鱼缸，${SCENERIES[0].name}，鱼儿自由游动。可拖动改变观看角度。`);
    }
    countChanged(aquarium.fish.length);
    chooseFish(selectedFish);
    chooseScenery(selectedScenery);
  }
  refreshEasterEgg();
});
$('restore-purchases').addEventListener('click', () => {
  $('restore-status').textContent = '请在 iOS 应用的「设置 › 购买与恢复」中，使用原购买 Apple 账户恢复购买。';
});
$('open-privacy').addEventListener('click', () => showSettingsPage('privacy'));
$('settings-back').addEventListener('click', () => {
  const previous = settingsPage;
  showSettingsPage(previous === 'privacy' ? 'about' : 'home', false);
  $(previous === 'privacy' ? 'open-privacy' : previous === 'about' ? 'open-about' : 'open-picture').focus();
});
$('close-settings').addEventListener('click', () => $('settings-dialog').close());
$('settings-dialog').addEventListener('keydown', event => {
  if (event.key === 'Escape' && settingsPage !== 'home') {
    event.preventDefault();
    event.stopPropagation();
    $('settings-back').click();
  }
});
$('settings-dialog').addEventListener('cancel', event => {
  if (settingsPage !== 'home') {
    event.preventDefault();
    $('settings-back').click();
  }
});
$('settings-dialog').addEventListener('close', () => {
  easterEgg.resetTaps();
  aquarium?.setActive(!document.hidden);
  $('settings').focus({ preventScroll: true });
});
for (const button of document.querySelectorAll('[data-quality]')) {
  button.addEventListener('click', () => {
    if (!aquarium?.renderer) {
      $('quality-notice').textContent = '鱼缸准备好后即可调节画面';
      return;
    }
    aquarium.setQuality(button.dataset.quality);
    for (const option of document.querySelectorAll('[data-quality]'))
      option.setAttribute('aria-pressed', String(option === button));
    $('quality-summary').textContent = `画面细节 · ${button.querySelector('strong').textContent}`;
    $('quality-notice').textContent = '画面设置已生效，返回鱼缸即可查看效果。';
  });
}
$('about-name').textContent = appInformation.name;
$('about-tagline').textContent = appInformation.tagline;
$('privacy-updated').textContent = `更新日期：${appInformation.privacyUpdated}`;
$('privacy-intro').textContent = appInformation.privacyIntro;
for (const section of appInformation.privacySections) {
  const heading = document.createElement('h4'), text = document.createElement('p');
  heading.textContent = section.title; text.textContent = section.body;
  $('privacy-sections').append(heading, text);
}
const feedbackEmail = import.meta.env.VITE_FEEDBACK_EMAIL || appInformation.feedbackEmail;
if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(feedbackEmail)) {
  $('feedback-email').textContent = feedbackEmail;
  $('copy-feedback-email').hidden = false;
}
$('copy-feedback-email').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(feedbackEmail);
    $('feedback-copy-status').textContent = '反馈邮箱已复制，可粘贴到邮件应用';
  } catch {
    $('feedback-copy-status').textContent = '复制未完成，请选中邮箱手动复制';
  }
});
document.addEventListener('visibilitychange', () => {
  waterSound.suspendForBackground(document.hidden);
  aquarium?.setActive(!document.hidden && !$('fish-dialog').open && !$('scenery-dialog').open && !$('settings-dialog').open);
});
$('retry').addEventListener('click', () => location.reload());
window.addEventListener('pagehide', (event) => {
    if (!event.persisted) { aquarium?.dispose(); disposeFishSkins(); disposeGardenArtwork(); disposeZenArtwork(); disposeReefArtwork(); }
});
