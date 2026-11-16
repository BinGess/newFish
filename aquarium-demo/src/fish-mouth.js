import * as THREE from 'three';
import { indexedSurface, bodySurfaceAt } from './fish-anatomy.js';

// Radial section from the existing open snout, across a subtle lip, and back
// into the oral cavity. The outer row is exactly the body's last ring.
const SECTION = [
  [0, .920, .038, .041, 0],
  [.18, .932, .026, .038, 0],
  [.36, .939, .014, .032, .04],
  [.48, .940, .009, .028, .13],
  [.60, .931, .008, .026, .55],
  [.82, .898, .010, .018, .94],
  [1, .881, .0001, .0001, 1],
];

function sectionAt(u) {
  let i = 0;
  while (i < SECTION.length - 2 && u > SECTION[i + 1][0]) i++;
  const a = SECTION[i], b = SECTION[i + 1];
  const t = THREE.MathUtils.smoothstep(u, a[0], b[0]);
  return a.slice(1).map((value, j) => THREE.MathUtils.lerp(value, b[j + 1], t));
}

export function mouthGeometry(preset) {
  const point = (u, v, open) => {
    const angle = v * Math.PI * 2;
    if (u === 0) return bodySurfaceAt(.92, angle, preset);
    const [x, h, w] = sectionAt(u);
    const s = Math.sin(angle), c = Math.cos(angle);
    const flex = Math.sin(u * Math.PI) ** 2;
    // Corners stay comparatively still; the lower lip opens a little further.
    return [x + open * .006 * flex,
      -.038 + s * (h + open * .009 * flex) - open * .0025 * flex,
      c * w * (1 - open * .07 * flex)];
  };
  const geometry = indexedSurface(32, 64, (u, v) => point(u, v, 0));
  const opened = indexedSurface(32, 64, (u, v) => point(u, v, 1));
  geometry.morphAttributes.position = [opened.attributes.position.clone()];
  geometry.morphAttributes.normal = [opened.attributes.normal.clone()];
  opened.dispose();
  const uv = geometry.attributes.uv, positions = geometry.attributes.position;
  const depth = new Float32Array(positions.count);
  for (let i = 0; i < positions.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    depth[i] = sectionAt(u)[3];
    uv.setXY(i, (positions.getX(i) + .94) / 1.86, v);
  }
  geometry.setAttribute('oralDepth', new THREE.Float32BufferAttribute(depth, 1));
  return geometry;
}

export function mouthMaterial(bodyMaterial, preset) {
  const material = bodyMaterial(preset);
  const compileBody = material.onBeforeCompile;
  material.side = THREE.DoubleSide;
  material.onBeforeCompile = shader => {
    compileBody(shader);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `
      #include <common>
      attribute float oralDepth;
      varying float vOralDepth;
    `).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vOralDepth=oralDepth;
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      varying float vOralDepth;
    `).replace('diffuseColor.rgb *= bodyColor;', `
      vec3 tissue=mix(bodyColor,vec3(.12,.048,.030),.45);
      bodyColor=mix(bodyColor,tissue,smoothstep(.03,.30,vOralDepth));
      bodyColor*=1.-smoothstep(.18,.95,vOralDepth)*.94;
      diffuseColor.rgb *= bodyColor;
    `).replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.68,vOralDepth);
    `).replace('#include <lights_fragment_end>', `
      #include <lights_fragment_end>
      reflectedLight.directSpecular*=1.-vOralDepth*.98;
      reflectedLight.indirectSpecular*=1.-vOralDepth*.98;
    `);
  };
  material.customProgramCacheKey = () => `goldfish-mouth-v1-${preset.pattern}`;
  return material;
}
