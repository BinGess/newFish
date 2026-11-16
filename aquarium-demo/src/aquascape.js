import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sandHeight } from './tank-details.js';

// A dominant planted island and a lower satellite leave an open sandy channel.
export const ROCK_LAYOUT = [
  [-4.9, -3.8, 1.50, .88, .94, -.20],
  [-6.0, -3.9, 1.04, .56, .80, .15],
  [-3.6, -3.6, .86, .49, .71, -.32],
  [-5.8, -2.9, .75, .32, .58, .20],
  [-4.1, -2.6, .64, .25, .49, -.12],
  [5.7, -4.0, 1.25, .48, .80, -.13],
  [6.7, -3.7, .89, .36, .65, .21],
  [4.7, -3.5, .67, .24, .51, -.10],
];

export function islandWeight(x, z) {
  return Math.exp(-((x + 4.9) ** 2 / 5 + (z + 3.3) ** 2 / 3))
    + .70 * Math.exp(-((x - 6.0) ** 2 / 3.8 + (z + 3.8) ** 2 / 2.8));
}

export function driftwoodGeometry() {
  const ground = sandHeight(-4.8, -3.8);
  const paths = [
    { radius: .21, points: [[-5.7, -.12, -3.6], [-4.8, .32, -3.8], [-4.1, .93, -4.1], [-3.0, 1.55, -4.2], [-1.8, 2.03, -4.4]] },
    { radius: .12, points: [[-4.7, .4, -3.9], [-4.5, 1.15, -4.0], [-4.9, 1.98, -4.2], [-4.6, 2.75, -4.4]] },
    { radius: .105, points: [[-4.1, .93, -4.1], [-3.4, 1.18, -3.7], [-2.8, 1.65, -3.6], [-2.5, 2.02, -3.7]] },
    { radius: .065, points: [[-3.3, 1.4, -4.2], [-2.5, 1.38, -4.4], [-1.9, 1.53, -4.7]] },
    { radius: .10, points: [[-5.3, .2, -3.7], [-5.8, .12, -3.0], [-6.7, -.05, -2.7]] },
    { radius: .10, points: [[-4.7, .45, -3.8], [-4.2, .12, -3.1], [-3.4, -.05, -2.9]] },
  ];
  const pieces = paths.map(({ points, radius }) => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, ground + y, z)));
    const geometry = new THREE.TubeGeometry(curve, 36, radius, 10, false);
    const positions = geometry.attributes.position;
    for (let i = 0; i <= 36; i++) {
      const t = i / 36, center = curve.getPointAt(t);
      const taper = .06 + .94 * (1 - t) ** .85;
      for (let j = 0; j <= 10; j++) {
        const index = i * 11 + j;
        const p = new THREE.Vector3().fromBufferAttribute(positions, index);
        p.sub(center).multiplyScalar(taper * (1 + .09 * Math.sin(j * 4.3 + t * 19))).add(center);
        positions.setXYZ(index, p.x, p.y, p.z);
      }
    }
    geometry.computeVertexNormals();
    return geometry;
  });
  const result = mergeGeometries(pieces);
  pieces.forEach(piece => piece.dispose());
  return result;
}
