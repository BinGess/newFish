const fs = require('fs');
let code = fs.readFileSync('aquarium-demo/src/swim-species.js', 'utf8');

const neonOriginal = `  neon: profile({
    waveLength: 4.8, undulation: 1.05, headRecoil: .008,
    strokeDuration: [.18, .38], glideDuration: [.45, .95],
    tailOmegaBase: 22, lateralDragMult: 5, baseBeat: 19,
  }),`;

const neonNew = `  neon: profile({
    waveLength: 5.8, undulation: 0.55, headRecoil: .004,
    strokeDuration: [.12, .25], glideDuration: [.65, 1.2],
    tailOmegaBase: 28, lateralDragMult: 4.2, baseBeat: 24,
  }),`;

code = code.replace(neonOriginal, neonNew);
fs.writeFileSync('aquarium-demo/src/swim-species.js', code);

let fishCode = fs.readFileSync('aquarium-demo/src/species-fish.js', 'utf8');
const fishPresetOrig = `  { id: 'neon', name: '霓虹灯鱼', description: '一线蓝光，掠过朱红的轻影', species: 1,
    size: .62, bodyHeight: .31, bodyWidth: .35, bodyHalfLength: .81, finHeight: .44,
    cruiseMultiplier: 1.55, speciesConfig: swimSpecies('neon'), fin: '#b7d8d0', iris: '#74b2a9' },`;

const fishPresetNew = `  { id: 'neon', name: '霓虹灯鱼', description: '一线蓝光，掠过朱红的轻影', species: 1,
    size: .52, bodyHeight: .26, bodyWidth: .28, bodyHalfLength: .81, finHeight: .40,
    cruiseMultiplier: 2.1, speciesConfig: swimSpecies('neon'), fin: '#a3d4d0', iris: '#6cbab0' },`;

fishCode = fishCode.replace(fishPresetOrig, fishPresetNew);
fs.writeFileSync('aquarium-demo/src/species-fish.js', fishCode);
