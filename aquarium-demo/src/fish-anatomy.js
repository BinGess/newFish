import * as THREE from 'three';
import { repairSurfaceNormals } from './graphics.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const FACE = { eyeX: .655, eyeY: .11, noseX: .79, noseY: .078, mouthX: .914, mouthY: -.038 };

// A rounded shoulder, full cheek, deep belly and narrow caudal peduncle.
// Keep the longitudinal ends within the established collision envelope.
const PROFILE = [
  [-.94, .040, .047, -.016], [-.78, .110, .090, -.004],
  [-.60, .245, .171, .010], [-.42, .395, .255, .015],
  [-.22, .505, .312, .025], [0, .550, .342, .038],
  [.18, .523, .348, .057], [.34, .440, .332, .047],
  [.48, .348, .296, .019], [.62, .273, .249, -.005],
  [.75, .202, .194, -.022], [.84, .145, .133, -.034],
  [.895, .090, .083, -.038], [.92, .038, .041, -.038],
];

// Ryukin has a short, deep trunk and a steep shoulder behind a blunt face.
// The snout and peduncle endpoints stay shared with the mouth and tail seams.
const RYUKIN_PROFILE = [
  [-.94, .040, .047, -.016], [-.78, .145, .112, -.008],
  [-.60, .285, .194, -.012], [-.42, .425, .281, -.010],
  [-.22, .505, .333, .014], [0, .510, .350, .044],
  [.18, .483, .344, .063], [.34, .411, .320, .037],
  [.48, .334, .285, .004], [.62, .272, .246, -.015],
  [.75, .213, .199, -.029], [.84, .159, .144, -.038],
  [.895, .103, .096, -.038], [.92, .038, .041, -.038],
];

export function profileAt(x, preset) {
  const stations = preset.id === 'ryukin' ? RYUKIN_PROFILE : PROFILE;
  let i = 0;
  while (i < stations.length - 2 && x > stations[i + 1][0]) i++;
  const a = stations[i], b = stations[i + 1];
  const before = stations[Math.max(0, i - 1)], after = stations[Math.min(stations.length - 1, i + 2)];
  const t = THREE.MathUtils.clamp((x - a[0]) / (b[0] - a[0]), 0, 1);
  const profile = [1, 2, 3].map(channel => {
    const m0 = (b[channel] - before[channel]) / (b[0] - before[0]) * (b[0] - a[0]);
    const m1 = (after[channel] - a[channel]) / (after[0] - a[0]) * (b[0] - a[0]);
    return (2*t**3-3*t*t+1)*a[channel]+(t**3-2*t*t+t)*m0
      +(-2*t**3+3*t*t)*b[channel]+(t**3-t*t)*m1;
  });
  // Scale cheek and operculum with the trunk, fading only at the lip seam.
  // A trunk-only scale left the small goldfish with an oversized shared head.
  const body = 1 - THREE.MathUtils.smoothstep(x, .72, .92);
  profile[0] *= THREE.MathUtils.lerp(1, preset.bodyHeight, body);
  profile[1] *= THREE.MathUtils.lerp(1, preset.bodyWidth, body);
  return profile;
}

export function bodySurfaceAt(x, angle, preset) {
  const [height, width, center] = profileAt(x, preset);
  const top = Math.sin(angle);
  const hump = Math.max(0, top) ** 3 * (preset.id === 'ryukin' ? .047 : .018)
    * Math.exp(-(((x - .16) / .25) ** 2));
  const cheek = (preset.id === 'ryukin' ? .023 : .012)
    * Math.exp(-(((x - (preset.id === 'ryukin' ? .58 : .53))
      / (preset.id === 'ryukin' ? .17 : .15)) ** 2)) * Math.cos(angle) ** 2;
  return [x, center + top * height + hump, Math.cos(angle) * (width + cheek)];
}

export function surfaceAtHeight(x, y, preset, side = 1) {
  let lo = -Math.PI / 2, hi = Math.PI / 2;
  for (let i = 0; i < 24; i++) {
    const middle = (lo + hi) * .5;
    if (bodySurfaceAt(x, middle, preset)[1] < y) lo = middle;
    else hi = middle;
  }
  const point = bodySurfaceAt(x, (lo + hi) * .5, preset);
  point[2] *= side;
  return point;
}

export function surfaceNormalAtHeight(x, y, preset, side = 1) {
  const e = .0005;
  const dx = (surfaceAtHeight(x + e, y, preset, side)[2] - surfaceAtHeight(x - e, y, preset, side)[2]) / (2 * e);
  const dy = (surfaceAtHeight(x, y + e, preset, side)[2] - surfaceAtHeight(x, y - e, preset, side)[2]) / (2 * e);
  return new THREE.Vector3(-dx * side, -dy * side, side).normalize();
}

export function indexedSurface(columns, rows, positionAt) {
  const positions = [], uvs = [], indices = [];
  for (let i = 0; i <= columns; i++) for (let j = 0; j <= rows; j++) {
    const u = i / columns, v = j / rows;
    positions.push(...positionAt(u, v));
    uvs.push(u, v);
  }
  for (let i = 0; i < columns; i++) for (let j = 0; j < rows; j++) {
    const a = i * (rows + 1) + j, b = a + rows + 1;
    indices.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  repairSurfaceNormals(geometry, rows + 1);
  return geometry;
}

export function bodyGeometry(preset) {
  return indexedSurface(112, 64, (u, v) => bodySurfaceAt(-.94 + u * 1.86, v * Math.PI * 2, preset));
}

export function ryukinScaleGeometry(preset) {
  const plates = [];
  // All scales share one skinned mesh. Their headward edge is embedded; the
  // exposed tailward lip rises gently above the preceding column.
  for (let column = 0; column < 14; column++) {
    const x = -.66 + column * .074;
    const [height, width] = profileAt(x, preset);
    const size = .83 + .17 * Math.sin(column / 13 * Math.PI);
    for (let row = 0; row < 32; row++) {
      const angle = (row + (column % 2) * .5) / 32 * Math.PI * 2;
      const center = bodySurfaceAt(x, angle, preset);
      const plate = indexedSurface(3, 12, (r, q) => {
        const theta = q * Math.PI * 2;
        const dx = Math.cos(theta) * r * .052 * size;
        const da = Math.sin(theta) * r * .126;
        const point = bodySurfaceAt(x + dx, angle + da, preset);
        const exposed = 1 - THREE.MathUtils.smoothstep(dx, -.033, .034);
        const relief = .0006 + exposed * (.0021 + .0023 * (1 - r * r));
        point[1] += Math.sin(angle + da) * relief;
        point[2] += Math.cos(angle + da) * relief;
        return point;
      });
      const position = plate.attributes.position;
      const bodyUv = plate.attributes.uv;
      const pigmentUvs = [];
      for (let i = 0; i < position.count; i++) {
        pigmentUvs.push((x + .94) / 1.86, angle / (Math.PI * 2));
        const da = Math.sin(bodyUv.getY(i) * Math.PI * 2) * bodyUv.getX(i) * .126;
        bodyUv.setXY(i, (position.getX(i) + .94) / 1.86, (angle + da) / (Math.PI * 2));
      }
      plate.setAttribute('scaleBodyUv', new THREE.Float32BufferAttribute(pigmentUvs, 2));
      plate.setAttribute('scaleCenter', new THREE.Float32BufferAttribute(
        Array.from({ length: position.count }, () => center).flat(), 3));
      const index = plate.index;
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
      const outward = new THREE.Vector3(0, Math.sin(angle) / height, Math.cos(angle) / width);
      for (let i = 0; i < index.count; i += 3) {
        a.fromBufferAttribute(position, index.getX(i));
        b.fromBufferAttribute(position, index.getX(i + 1)).sub(a);
        c.fromBufferAttribute(position, index.getX(i + 2)).sub(a);
        if (b.cross(c).dot(outward) < 0) {
          const next = index.getX(i + 1);
          index.setX(i + 1, index.getX(i + 2)); index.setX(i + 2, next);
        }
      }
      plate.computeVertexNormals();
      repairSurfaceNormals(plate, 13);
      plates.push(plate);
    }
  }
  const geometry = mergeGeometries(plates);
  for (const plate of plates) plate.dispose();
  return geometry;
}

function gillPoint(r, q, preset, side) {
  const v = q * 2 - 1;
  const x = THREE.MathUtils.lerp(.29 + .13 * v * v, .60 - .025 * v * v, r);
  const angle = v * 1.08;
  const point = bodySurfaceAt(x, angle, preset);
  const rise = .003 + .008 * Math.sin(r * Math.PI) ** 1.1 * Math.sin(q * Math.PI) ** .7;
  point[1] += Math.sin(angle) * rise;
  point[2] = side * (point[2] + Math.cos(angle) * rise);
  return point;
}

export function gillGeometry(preset, side) {
  const geometry = indexedSurface(20, 32, (r, q) => gillPoint(r, q, preset, side));
  const uv = geometry.attributes.uv, positions = geometry.attributes.position;
  const flex = new Float32Array(positions.count);
  for (let i = 0; i < positions.count; i++) {
    const r = uv.getX(i), q = uv.getY(i);
    const angle = side > 0 ? (q * 2 - 1) * 1.08 : Math.PI - (q * 2 - 1) * 1.08;
    flex[i] = (1 - r) ** 2 * Math.sin(q * Math.PI);
    // Keep the angle unwrapped across the near-side seam. RepeatWrapping
    // handles negative values without interpolating across a whole atlas.
    uv.setXY(i, (positions.getX(i) + .94) / 1.86, angle / (Math.PI * 2));
  }
  geometry.setAttribute('gillFlex', new THREE.Float32BufferAttribute(flex, 1));
  if (side < 0) {
    const index = geometry.index;
    for (let i = 0; i < index.count; i += 3) {
      const b = index.getX(i + 1), c = index.getX(i + 2);
      index.setX(i + 1, c); index.setX(i + 2, b);
    }
    geometry.computeVertexNormals();
  }
  return geometry;
}

export function gillEdge(preset, side) {
  return Array.from({ length: 17 }, (_, i) => new THREE.Vector3(...gillPoint(0, i / 16, preset, side)));
}

export function finRoot(preset, kind, side) {
  if (kind === 2) {
    const point = surfaceAtHeight(.32, -.16, preset, side);
    point[2] -= side * .005;
    return point;
  }
  const x = kind === 3 ? -.24 : -.54;
  const angle = -1.38;
  const point = bodySurfaceAt(x, angle, preset);
  point[2] *= side;
  return point;
}

export function finAttachment(preset, kind, side, q) {
  if (kind === 1) return bodySurfaceAt(.38 - q * 1.06, Math.PI / 2, preset);
  const center = finRoot(preset, kind, side);
  if (kind === 2) return surfaceAtHeight(center[0], center[1] + (q - .5) * .085, preset, side);
  const point = bodySurfaceAt(center[0] + (q - .5) * .065, -1.38, preset);
  point[2] *= side;
  return point;
}

export function finBodyAttributes(geometry, preset, kind, side) {
  const uv = geometry.attributes.uv;
  const bodyPoints = [], bodyUvs = [], anchors = [];
  const roots = new Map();
  for (let i = 0; i < uv.count; i++) {
    const q = uv.getY(i);
    if (!roots.has(q)) {
      const root = kind === 0 ? [-.90, -.015 + .030 * (q * 2 - 1), side * .022]
        : finAttachment(preset, kind, side, q);
      const [h, w, y] = profileAt(root[0], preset);
      roots.set(q, { root, angle: Math.atan2((root[1] - y) / h, root[2] / w) });
    }
    const { root, angle } = roots.get(q);
    bodyPoints.push(...root);
    bodyUvs.push((root[0] + .94) / 1.86, angle / (2 * Math.PI));
    anchors.push(root[0]);
  }
  geometry.setAttribute('finBodyPosition', new THREE.Float32BufferAttribute(bodyPoints, 3));
  geometry.setAttribute('finBodyUv', new THREE.Float32BufferAttribute(bodyUvs, 2));
  geometry.setAttribute('finAnchor', new THREE.Float32BufferAttribute(anchors, 1));
  return geometry;
}

export function finGeometry(preset, kind, side) {
  const attachments = Array.from({ length: 49 }, (_, i) => {
    const root = finAttachment(preset, kind, side, i / 48);
    const normal = kind === 1 ? new THREE.Vector3(0, 0, 1)
      : kind === 2 ? surfaceNormalAtHeight(root[0], root[1], preset, side)
        : new THREE.Vector3(0, -.98, side * .19).normalize();
    return { root, normal };
  });
  const layers = [1, -1].map(layer => {
    const geometry = indexedSurface(32, 48, (r, q) => {
      const { root, normal } = attachments[Math.round(q * 48)];
      const taper = 1 - THREE.MathUtils.smoothstep(r, 0, .28);
      const embed = .012 * (1 - THREE.MathUtils.smoothstep(r, 0, .16));
      const fan = Math.sin(q * Math.PI) ** .72;
      const thickness = layer * .014 * taper * (.3 + .7 * fan);
      const ryukin = preset.id === 'ryukin';
      const fold = ryukin ? Math.sin(q * Math.PI * 6 + r * 1.7)
        * r ** 1.7 * fan : 0;
      const curl = ryukin ? THREE.MathUtils.smoothstep(r, .70, 1)
        * Math.sin(q * Math.PI * 5 + .6) : 0;
      if (kind === 1) {
      const cleft = 1 - .035 * Math.sin(q * Math.PI * 16) ** 8 * r * r;
        const sail = ryukin ? .55 * (1 - q * .28) : .30;
        return [root[0] - r * .11, root[1] - embed + r * fan * sail * cleft,
          thickness + fold * .043 + curl * .018 * fan
            + .003 * Math.sin(q * Math.PI * 32) * r * r];
      }
      const cleft = 1 - .045 * Math.sin(q * Math.PI * 18) ** 8 * r * r;
      const point = new THREE.Vector3(...root).addScaledVector(normal, thickness - embed);
      if (kind === 2) return [
        point.x - r * (.22 + q * .22),
        point.y - r * (.27 * fan * cleft + .065 * q),
        point.z + side * (r * fan * .22 + fold * .025),
      ];
      const flowing = preset.id === 'ryukin' ? 1.42 : 1;
      const length = (kind === 3 ? .35 : .30) * flowing;
      const height = (kind === 3 ? .19 : .18) * flowing;
      return [point.x - r * (.13 + q * length),
        point.y - r * fan * height * cleft + curl * .026 * fan,
        point.z + side * (.06 * r + fold * .052 + curl * .022 * fan
          + .002 * Math.sin(q * Math.PI * 36) * r * r)];
    });
    // Opposite winding makes a solid root with one visible face per side.
    const outward = attachments[24].normal;
    const face = new THREE.Vector3().fromBufferAttribute(geometry.attributes.normal, 49 + 24);
    if (face.dot(outward) * layer < 0) {
      const index = geometry.index;
      for (let i = 0; i < index.count; i += 3) {
        const b = index.getX(i + 1);
        index.setX(i + 1, index.getX(i + 2)); index.setX(i + 2, b);
      }
      geometry.computeVertexNormals();
      repairSurfaceNormals(geometry, 49);
    }
    return geometry;
  });
  const geometry = mergeGeometries(layers);
  layers.forEach(layer => layer.dispose());
  return finBodyAttributes(geometry, preset, kind, side);
}
