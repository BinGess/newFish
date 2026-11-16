import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rockGeometry, sandHeight } from './tank-details.js';

export const palettes = {
  garden: {
    sand: '#c5bdab', water: '#427d70', night: '#102430',
    low: [.025, .070, .055], high: [.080, .160, .120],
    ground: '#68725d', rim: '#d2eee4',
  },
  zen: {
    sand: '#eee0bc', water: '#ad9075', night: '#302138',
    low: [.105, .076, .054], high: [.38, .255, .139],
    ground: '#9d825e', rim: '#ffe4bb',
  },
  reef: {
    sand: '#333454', water: '#234e9a', night: '#14183c',
    low: [.012, .027, .095], high: [.045, .24, .48],
    ground: '#5c527e', rim: '#93dfff',
  },
};

export function buildScenery(name) {
  const group = new THREE.Group();
  const zen = name === 'zen';
  const rocks = zen ? [
    [-3.0, -3.85, 1.18, 2.30, .68, -.22],
    [-4.45, -3.55, .89, 1.26, .59, -.37],
    [-1.65, -3.85, .76, .93, .69, .27],
    [4.0, -3.65, 1.28, .56, .75, -.11],
    [5.5, -3.3, .68, .32, .56, .12],
  ] : [
    [-4.9, -4.0, 2.60, 1.09, .85, -.15],
    [-5.55, -4.2, 1.38, 1.76, .65, .29],
    [3.9, -4.2, 2.45, 1.16, .72, .16],
    [5.55, -4.18, 1.20, 2.03, .64, -.27],
    [1.45, -4.3, 1.04, .59, .65, -.13],
  ];
  const stone = new THREE.MeshStandardMaterial({
    color: zen ? '#393331' : '#322d56', roughness: .94,
  });
  for (const [x, z, sx, sy, sz, tilt] of rocks) {
    const rock = new THREE.Mesh(rockGeometry(x, 30, 18), stone);
    rock.position.set(x, sandHeight(x, z) + sy * .51, z);
    rock.scale.set(sx, sy, sz);
    rock.rotation.set(.10, x * .12, tilt);
    rock.castShadow = rock.receiveShadow = true;
    group.add(rock);
  }
  if (zen) addSandLines(group);
  else addCorals(group);
  return group;
}

function addSandLines(group) {
  const segments = [];
  for (let row = 0; row < 35; row++) {
    const depth = -2.95 + row * .20;
    for (let i = 0; i <= 160; i++) {
      const x = -10 + i * .125;
      const z = depth + .20 * Math.sin(x * .68 + depth * .34);
      const y = sandHeight(x, z) + .018;
      if (i > 0) segments.push(x, y, z);
      if (i < 160) segments.push(x, y, z);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(segments, 3));
  group.add(new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    color: '#a99273', transparent: true, opacity: .46, depthWrite: false,
  })));
}

function addCorals(group) {
  const colonies = [
    [-5.3, -4.55, .62, 2.62, 1.24, '#f08b92'],
    [-2.85, -4.38, .18, 1.96, .95, '#b98de6'],
    [3.7, -4.32, .36, 2.52, 1.31, '#f6a477'],
    [6.3, -4.48, .45, 2.78, 1.15, '#d477c6'],
    [1.9, -4.05, .1, .90, .64, '#84d6cc'],
  ];
  for (const [x, z, lift, height, spread, color] of colonies) {
    const branches = [];
    const base = sandHeight(x, z) + lift;
    const tube = (points, radius, tip) => {
      const curve = new THREE.CatmullRomCurve3(points.map(([dx, y, dz]) =>
        new THREE.Vector3(x + dx * spread, base + y * height, z + dz)));
      const rings = 12, sides = 7;
      const geometry = new THREE.TubeGeometry(curve, rings, radius, sides, false);
      const position = geometry.attributes.position;
      const offset = new THREE.Vector3();
      for (let i = 0; i <= rings; i++) {
        const t = i / rings, center = curve.getPointAt(t);
        for (let j = 0; j <= sides; j++) {
          const index = i * (sides + 1) + j;
          offset.fromBufferAttribute(position, index).sub(center);
          offset.multiplyScalar(1 + (tip - 1) * t).add(center);
          position.setXYZ(index, offset.x, offset.y, offset.z);
        }
      }
      geometry.computeVertexNormals();
      branches.push(geometry);
    };
    tube([[0, 0, 0], [.06, .35, .04], [-.10, .67, 0], [-.04, 1, -.03]], .10, .12);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const y = .17 + i * .17;
        const reach = side * (1.04 - i * .18);
        tube([[0, y, .02], [reach * .54, y + .12, .13], [reach, y + .35, .03]], .065, .12);
        tube([[reach * .49, y + .10, .12], [reach * .66, y + .23, .24], [reach * .65, y + .38, .19]], .038, .10);
      }
    }
    const geometry = mergeGeometries(branches);
    for (const branch of branches) branch.dispose();
    const coral = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      color, roughness: .78, emissive: color, emissiveIntensity: .13,
    }));
    coral.castShadow = coral.receiveShadow = true;
    group.add(coral);
  }
}
