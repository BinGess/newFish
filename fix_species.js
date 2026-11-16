const fs = require('fs');
const path = 'aquarium-demo/src/species-fish.js';
let content = fs.readFileSync(path, 'utf8');

// Undo all the bad changes

// Remove double emissive replacements
content = content.replace(
  "    `).replace('#include <emissivemap_fragment>', `\n      #include <emissivemap_fragment>\n      totalEmissiveRadiance += speciesEmissive;\n    `).replace('#include <color_fragment>', `\n      #include <color_fragment>",
  "    `).replace('#include <color_fragment>', `\n      #include <color_fragment>"
);

content = content.replace(
  "    `).replace('#include <emissivemap_fragment>', `\n      #include <emissivemap_fragment>\n      totalEmissiveRadiance += speciesEmissive;\n    `).replace('#include <normal_fragment_maps>'",
  "    `).replace('#include <normal_fragment_maps>'"
);

content = content.replaceAll(
  '${noiseGLSL}\n      vec3 speciesEmissive = vec3(0.0);\n      ${pigmentGLSL}',
  '${noiseGLSL}\n      ${pigmentGLSL}'
);

content = content.replace(
  'c=mix(c,vec3(.74,.009,.022),red);\n      speciesEmissive = vec3(.009,.46,.82)*blue*2.5 + vec3(.74,.009,.022)*red*0.8;',
  'c=mix(c,vec3(.74,.009,.022),red);'
);

fs.writeFileSync(path, content);
