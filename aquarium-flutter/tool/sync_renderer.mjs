import { regionalContent } from './scenes/regional-content.mjs';
import { applySwimming } from './swim/apply.mjs';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, copyFileSync, mkdirSync, existsSync, cpSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const nodeBinDir = dirname(process.execPath);
if (!process.env.PATH?.split(':').includes(nodeBinDir)) {
  process.env.PATH = `${nodeBinDir}:${process.env.PATH || ''}`;
}

const app = fileURLToPath(new URL('../', import.meta.url));
const demo = resolve(app, '../aquarium-demo');
const stage = mkdtempSync(resolve(tmpdir(), 'aquarium-renderer-'));
try {
  // Stage the shared sources so the Flutter renderer can be built from this workspace.
  cpSync(resolve(demo, 'src'), resolve(stage, 'src'), { recursive: true });
  for (const name of ['package.json', 'vite.config.js', 'mobile.html', 'preview.html']) {
    copyFileSync(resolve(demo, name), resolve(stage, name));
  }
  symlinkSync(resolve(demo, 'node_modules'), resolve(stage, 'node_modules'), 'dir');
  // Shared 1.8+ sources contain the same scenery engine for web and native.
  // Keep the standalone overlay only for older renderer checkouts.
  if (existsSync(resolve(demo, 'src/garden-scenery.js'))) {
    copyFileSync(resolve(app, 'tool/scenes/garden-realism.js'), resolve(stage, 'src/garden-realism.js'));
    const patch = spawnSync('patch', ['-F', '0', '-p0', '-i', resolve(app, 'tool/scenes/garden-realism.patch')], {
      cwd: stage, stdio: 'inherit',
    });
    if (patch.status !== 0) throw new Error('水草庭院效果补丁与共享渲染源码不匹配');
  } else if (!existsSync(resolve(demo, 'src/scenery.js'))) {
    copyFileSync(resolve(app, 'tool/scenes/scenery.js'), resolve(stage, 'src/scenery.js'));
    const patch = spawnSync('patch', ['-F', '0', '-p0', '-i', resolve(app, 'tool/scenes/renderer.patch')], {
      cwd: stage, stdio: 'inherit',
    });
    if (patch.status !== 0) throw new Error('鱼缸场景补丁与共享渲染源码不匹配');
  }
  applySwimming(stage);
  // The goldfish material builds on the scene lighting and fin shading above.
  execFileSync('patch', ['-F', '0', '-f', '-p0', '-i', resolve(app, 'tool/fish/goldfish.patch')], {
    cwd: stage, stdio: 'inherit',
  });
  regionalContent(stage);
  const build = spawnSync('npm', ['run', 'build:mobile', '--', '--configLoader', 'runner'], { cwd: stage, stdio: 'inherit' });
  if (build.status !== 0) throw new Error('离线渲染层构建失败');
  const previewBuild = spawnSync('npx', ['vite', 'build', '--mode', 'preview', '--configLoader', 'runner'], { cwd: stage, stdio: 'inherit' });
  if (previewBuild.status !== 0) throw new Error('鱼儿预览构建失败');
  mkdirSync(resolve(app, 'assets/aquarium'), { recursive: true });
  copyFileSync(resolve(stage, 'dist-mobile/mobile.html'), resolve(app, 'assets/aquarium/index.html'));
  copyFileSync(resolve(stage, 'dist-preview/preview.html'), resolve(app, 'assets/aquarium/preview.html'));
} finally {
  rmSync(stage, { recursive: true, force: true });
}
mkdirSync(resolve(app, 'assets/fish'), { recursive: true });
mkdirSync(resolve(app, 'assets/brand'), { recursive: true });
copyFileSync(resolve(demo, 'src/app-information.json'), resolve(app, 'assets/brand/app-information.json'));
copyFileSync(resolve(app, 'ios/Runner/Assets.xcassets/AppIcon.appiconset/Icon-App-1024x1024@1x.png'), resolve(app, 'assets/brand/app-logo.png'));
const informationPath = resolve(app, 'assets/brand/app-information.json');
const information = JSON.parse(readFileSync(informationPath, 'utf8'));
information.localizations.ar = JSON.parse(readFileSync(resolve(app, 'assets/brand/app-information-ar.json'), 'utf8'));
writeFileSync(informationPath, JSON.stringify(information, null, 2) + '\n');
// Native collection thumbnails are captures of the same actual models as the
// live preview. Web selection renders those models into canvases.
for (const id of ['ryukin', 'vermilion', 'ink', 'angelfish', 'neon', 'koi', 'glasscatfish', 'discus']) {
  if (!existsSync(resolve(app, `assets/fish/${id}.webp`))) throw new Error(`缺少 ${id} 模型预览`);
}
console.log('已同步离线渲染层：八种静态预览、两种新增实时预览与五个场景。');
