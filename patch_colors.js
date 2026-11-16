const fs = require('fs');
const path = 'aquarium-demo/src/species-fish.js';
let content = fs.readFileSync(path, 'utf8');

// Change blue color from vec3(.009,.46,.82) to vec3(0.05, 0.85, 1.0)
content = content.replaceAll('vec3(.009,.46,.82)', 'vec3(0.05,0.85,1.0)');

// Change red color from vec3(.74,.009,.022) to vec3(0.95, 0.1, 0.15)
content = content.replaceAll('vec3(.74,.009,.022)', 'vec3(0.95,0.1,0.15)');

// Increase emissive multiplier
content = content.replace(
  'speciesEmissive = vec3(0.05,0.85,1.0)*blue*2.5 + vec3(0.95,0.1,0.15)*red*0.8;',
  'speciesEmissive = vec3(0.05,0.85,1.0)*blue*4.0 + vec3(0.95,0.1,0.15)*red*1.5;'
);

fs.writeFileSync(path, content);
