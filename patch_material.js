const fs = require('fs');
const path = 'aquarium-demo/src/species-fish.js';
let content = fs.readFileSync(path, 'utf8');

content = content.replace(
  "roughness: .31, metalness: preset.id === 'angelfish' ? .24 : .11",
  "roughness: preset.id === 'neon' ? .15 : .31, metalness: preset.id === 'neon' ? .3 : preset.id === 'angelfish' ? .24 : .11"
);

content = content.replace(
  "clearcoat: .30, clearcoatRoughness: .23, specularIntensity: .65",
  "clearcoat: preset.id === 'neon' ? 1.0 : .30, clearcoatRoughness: .23, specularIntensity: preset.id === 'neon' ? 1.5 : .65"
);

content = content.replace(
  "iridescence: preset.id === 'neon' ? .30 : preset.id === 'angelfish' ? .38 : .12",
  "iridescence: preset.id === 'neon' ? .80 : preset.id === 'angelfish' ? .38 : .12"
);

fs.writeFileSync(path, content);
