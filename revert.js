const fs = require('fs');
let code = fs.readFileSync('aquarium-demo/src/species-fish.js', 'utf8');

// Revert colors
code = code.replaceAll('vec3(0.05,0.85,1.0)', 'vec3(.009,.46,.82)');
code = code.replaceAll('vec3(0.95,0.1,0.15)', 'vec3(.74,.009,.022)');

// Revert emissive logic
code = code.replace(/\s*speciesEmissive = [^;]+;/g, '');
code = code.replace(/\s*vec3 speciesEmissive = vec3\(0\.0\);/g, '');

// Revert shader injection replacements
code = code.replace(/\.replace\('#include <emissivemap_fragment>', `\s*#include <emissivemap_fragment>\s*totalEmissiveRadiance \+= speciesEmissive;\s*`\)/g, '');

// Revert material properties
code = code.replace("roughness: preset.id === 'neon' ? .15 : .31, metalness: preset.id === 'neon' ? .3 : preset.id === 'angelfish' ? .24 : .11", "roughness: .31, metalness: preset.id === 'angelfish' ? .24 : .11");
code = code.replace("clearcoat: preset.id === 'neon' ? 1.0 : .30, clearcoatRoughness: .23, specularIntensity: preset.id === 'neon' ? 1.5 : .65", "clearcoat: .30, clearcoatRoughness: .23, specularIntensity: .65");
code = code.replace("iridescence: preset.id === 'neon' ? .80 : preset.id === 'angelfish' ? .38 : .12", "iridescence: preset.id === 'neon' ? .30 : preset.id === 'angelfish' ? .38 : .12");

fs.writeFileSync('aquarium-demo/src/species-fish.js', code);
