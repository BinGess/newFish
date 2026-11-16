const fs = require('fs');
const path = 'aquarium-demo/src/species-fish.js';
let content = fs.readFileSync(path, 'utf8');

// 1. Emissive computation in pigmentGLSL
content = content.replace(
  'c=mix(c,vec3(.74,.009,.022),red);',
  'c=mix(c,vec3(.74,.009,.022),red);\n      speciesEmissive = vec3(.009,.46,.82)*blue*2.5 + vec3(.74,.009,.022)*red*0.8;'
);

// 2. Declare speciesEmissive before pigmentGLSL in all fragment shaders
content = content.replaceAll(
  '${noiseGLSL}\n      ${pigmentGLSL}',
  '${noiseGLSL}\n      vec3 speciesEmissive = vec3(0.0);\n      ${pigmentGLSL}'
);

// 3. Inject emissivemap_fragment for bodyMaterial
content = content.replace(
  "    `).replace('#include <normal_fragment_maps>', `",
  "    `).replace('#include <emissivemap_fragment>', `\n      #include <emissivemap_fragment>\n      totalEmissiveRadiance += speciesEmissive;\n    `).replace('#include <normal_fragment_maps>', `"
);

// 4. Inject emissivemap_fragment for finMaterial
// It ends with `      ` : ''}\n    `);`
content = content.replace(
  "      ` : ''}\n    `);",
  "      ` : ''}\n    `).replace('#include <emissivemap_fragment>', `\n      #include <emissivemap_fragment>\n      totalEmissiveRadiance += speciesEmissive;\n    `);"
);

fs.writeFileSync(path, content);
