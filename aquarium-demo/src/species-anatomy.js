import * as THREE from 'three';
import { indexedSurface } from './fish-anatomy.js';

// Each profile has its own anatomy: x, half-height, half-width, centre height.
// The nose and peduncle share the established spine coordinate system.
const PROFILES = {
  angelfish: [
    [-.96, .035, .025, 0], [-.78, .115, .050, 0], [-.57, .295, .087, .01],
    [-.33, .49, .128, .02], [-.08, .59, .148, .018], [.14, .57, .149, .018],
    [.32, .445, .138, .028], [.48, .325, .116, .025], [.65, .21, .089, .003],
    [.78, .13, .066, -.022], [.90, .053, .035, -.035], [.935, .009, .009, -.035],
  ],
  neon: [
    [-.96, .025, .025, 0], [-.78, .067, .048, .008], [-.53, .113, .079, .009],
    [-.28, .154, .103, .013], [0, .176, .123, .012], [.25, .172, .123, .01],
    [.47, .145, .107, .007], [.67, .109, .082, -.008], [.82, .075, .052, -.019],
    [.915, .030, .022, -.024], [.935, .004, .004, -.024],
  ],
  koi: [
    [-.96, .042, .046, -.013], [-.79, .090, .079, -.006], [-.56, .174, .140, .006],
    [-.30, .253, .191, .022], [-.04, .297, .219, .027], [.22, .293, .218, .021],
    [.44, .254, .198, .003], [.63, .195, .159, -.019], [.78, .141, .120, -.035],
    [.90, .069, .058, -.050], [.935, .009, .013, -.050],
  ],
  glasscatfish: [
    [-.96, .027, .017, -.001], [-.78, .077, .032, .006], [-.55, .145, .049, .019],
    [-.28, .220, .067, .031], [-.04, .282, .083, .031], [.22, .312, .099, .028],
    [.43, .286, .114, .014], [.61, .210, .119, -.003], [.76, .143, .108, -.008],
    [.86, .089, .079, -.002], [.915, .037, .042, .001], [.935, .014, .022, .001],
  ],
  discus: [
    [-.96, .092, .030, .03], [-.81, .36, .064, .027], [-.60, .63, .107, .03],
    [-.34, .80, .139, .03], [-.08, .86, .157, .025], [.16, .81, .160, .01],
    [.36, .68, .149, -.06], [.54, .51, .127, -.13], [.70, .33, .098, -.18],
    [.82, .19, .071, -.23], [.91, .06, .039, -.255], [.935, .018, .014, -.25],
  ],
};

export function speciesProfile(species, x) {
  const points = PROFILES[species];
  let i = 0;
  while (i < points.length - 2 && x > points[i + 1][0]) i++;
  const a = points[i], b = points[i + 1];
  const prev = points[Math.max(0, i - 1)], next = points[Math.min(points.length - 1, i + 2)];
  const t = THREE.MathUtils.clamp((x - a[0]) / (b[0] - a[0]), 0, 1);
  return [1, 2, 3].map(c => {
    const m0 = (b[c] - prev[c]) / (b[0] - prev[0]) * (b[0] - a[0]);
    const m1 = (next[c] - a[c]) / (next[0] - a[0]) * (b[0] - a[0]);
    return (2*t**3-3*t*t+1)*a[c]+(t**3-2*t*t+t)*m0+(-2*t**3+3*t*t)*b[c]+(t**3-t*t)*m1;
  });
}

export function speciesSurface(species, x, angle) {
  const [h, w, y] = speciesProfile(species, x);
  return [x, y + Math.sin(angle) * h, Math.cos(angle) * w];
}

export function speciesBody(species) {
  return indexedSurface(88, 48, (u, v) => speciesSurface(species, -.96 + u * 1.895, v * Math.PI * 2));
}

function curve(points) {
  return new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, 'centripetal');
}

// r moves away from the attachment; q follows each fin's leading/trailing edge.
// Fin roots retain their anatomical spine anchor even when the tips trail back.
function membrane(rootAt, edgeAt, tail = false) {
  const anchors = [];
  const geometry = indexedSurface(22, 40, (r, q) => {
    const root = new THREE.Vector3(...rootAt(q));
    const edge = new THREE.Vector3(...edgeAt(q));
    const p = root.clone().lerp(edge, r);
    p.z += Math.sin(q * Math.PI * 28) * .0018 * r * r;
    anchors.push(tail ? p.x : root.x);
    return p.toArray();
  });
  geometry.setAttribute('finAnchor', new THREE.Float32BufferAttribute(anchors, 1));
  return geometry;
}

export function speciesFin(species, kind, side = 1) {
  if (kind === 'tail') {
    if (species === 'discus') {
      return membrane(q => [-.945, (q - .5) * .15 + .03, 0], q => {
        const s = q * 2 - 1;
        return [-1.48 + .10 * s * s, .035 + Math.sin(s * Math.PI / 2) * .43, 0];
      }, true);
    }
    if (species === 'glasscatfish') {
      const edge = curve([[-1.285, -.562, 0], [-1.33, -.515, 0], [-1.325, -.434, 0],
        [-1.205, -.259, 0], [-1.065, -.019, 0], [-1.306, .021, 0], [-1.432, .082, 0],
        [-1.49, .132, 0], [-1.46, .164, 0], [-1.416, .181, 0]]);
      return membrane(q => [-.945, (q - .5) * .047, 0],
        q => edge.getPoint(q).toArray(), true);
    }
    if (species === 'angelfish') {
      return membrane(q => [-.945, (q - .5) * .055, 0], q => {
        const s = q * 2 - 1, a = Math.abs(s);
        // Broad, gently bowed fan; only the last rays extend into lyre tips.
        const tip = THREE.MathUtils.smoothstep(a, .82, 1);
        return [-1.65 - .035 * a * a - .29 * tip * tip,
          s * (.415 + .11 * tip), .006 * Math.sin(s * Math.PI)];
      }, true);
    }
    const height = species === 'angelfish' ? .43 : species === 'neon' ? .26 : .34;
    const length = species === 'angelfish' ? .69 : species === 'neon' ? .49 : .58;
    return membrane(q => [-.945, (q - .5) * (species === 'koi' ? .080 : .044), 0],
      q => {
        const s = q * 2 - 1;
        // Rounded lobe tips and a bowed trailing edge retain a clear single fork.
        const tip = THREE.MathUtils.smoothstep(Math.abs(s), .86, 1);
        return [-.96 - length * (.58 + .42 * Math.abs(s) ** .75 - tip * .055),
          Math.sin(s * Math.PI * .5) * height * (1 - tip * .05), 0];
      }, true);
  }
  if (kind === 'dorsal' || kind === 'anal') {
    const top = kind === 'dorsal';
    const angle = top ? Math.PI / 2 : -Math.PI / 2;
    let from, to, points;
    if (species === 'angelfish') {
      from = top ? .38 : .20; to = -.91;
      points = top
        ? [[.38, .415, 0], [.19, .70, 0], [-.10, 1.03, 0], [-.46, 1.39, 0],
          [-.78, 1.60, 0], [-.71, 1.30, 0], [-.61, .90, 0], [-.64, .55, 0], [-.91, .13, 0]]
        : [[.20, -.535, 0], [-.02, -.77, 0], [-.35, -1.10, 0], [-.81, -1.40, 0],
          [-1.12, -1.47, 0], [-.86, -1.15, 0], [-.64, -.70, 0], [-.68, -.37, 0], [-.91, -.10, 0]];
    } else if (species === 'discus') {
      from = top ? .64 : .36; to = -.91;
      points = top
        ? [[.64, .23, 0], [.54, .68, 0], [.38, .99, 0], [.08, 1.23, 0],
          [-.30, 1.30, 0], [-.63, 1.25, 0], [-.89, 1.05, 0],
          [-1.13, .83, 0], [-1.00, .42, 0], [-.91, .18, 0]]
        : [[.36, -.735, 0], [.18, -.93, 0], [-.05, -1.17, 0], [-.40, -1.19, 0],
          [-.75, -1.07, 0], [-1.09, -.76, 0], [-1.22, -.46, 0], [-.91, -.17, 0]];
    } else if (species === 'glasscatfish') {
      from = top ? .255 : .18; to = top ? -.115 : -.92;
      points = top
        ? [[.255, .343, 0], [.084, .578, 0], [-.102, .687, 0], [-.117, .650, 0],
          [-.108, .521, 0], [-.115, .347, 0]]
        : [[.18, -.274, 0], [.07, -.443, 0], [-.22, -.456, 0], [-.50, -.338, 0],
          [-.78, -.18, 0], [-.92, -.047, 0]];
    } else if (species === 'neon') {
      from = top ? .08 : -.22; to = top ? -.43 : -.77;
      points = top
        ? [[.08, .18, 0], [-.09, .35, 0], [-.38, .31, 0], [-.53, .10, 0]]
        : [[-.22, -.14, 0], [-.41, -.27, 0], [-.72, -.17, 0], [-.80, -.06, 0]];
    } else {
      from = top ? .19 : -.47; to = top ? -.76 : -.79;
      points = top
        ? [[.19, .30, 0], [-.04, .49, 0], [-.39, .40, 0], [-.75, .23, 0], [-.86, .06, 0]]
        : [[-.47, -.19, 0], [-.66, -.40, 0], [-.94, -.27, 0], [-.83, -.09, 0]];
    }
    const outer = curve(points);
    const geometry = membrane(q => speciesSurface(species, THREE.MathUtils.lerp(from, to, q), angle),
      q => outer.getPoint(q).toArray());
    if (species === 'glasscatfish') {
      const p = geometry.attributes.position, uv = geometry.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const r = uv.getX(i), q = uv.getY(i);
        p.setY(i, p.getY(i) + (top ? 1 : -1) * .005 * r ** 5
          * Math.sin(q * Math.PI * (top ? 26 : 92)) * Math.sin(q * Math.PI));
      }
      geometry.computeVertexNormals();
    }
    if (species === 'angelfish' || species === 'discus') {
      // Fine scallops stop short of the tips and never detach the fin roots.
      const p = geometry.attributes.position;
      const uv = geometry.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const r = uv.getX(i), q = uv.getY(i);
        p.setY(i, p.getY(i) + (top ? 1 : -1) * (species === 'discus' ? .004 : .012) * r ** 5
          * Math.sin(q * Math.PI * 36) * Math.sin(q * Math.PI));
      }
      geometry.computeVertexNormals();
    }
    return geometry;
  }
  const pelvic = kind === 'pelvic';
  if (species === 'discus') {
    const x = .41, [h, w, cy] = speciesProfile(species, x);
    return membrane(q => [x + (q - .5) * .032, cy - h * .30 + (q - .5) * .05, side * w * .95],
      q => [x - .48 * Math.sin(q * Math.PI) ** .70 - .015,
        cy - h * .30 + .14 - .31 * q, side * (w + .13 * Math.sin(q * Math.PI))]);
  }
  if (species === 'glasscatfish') {
    const x = pelvic ? .34 : .49, [h, w, cy] = speciesProfile(species, x);
    const rootY = cy - h * (pelvic ? .52 : .28), length = pelvic ? .17 : .43;
    return membrane(q => [x + (q - .5) * .022, rootY + (q - .5) * .032, side * w * .92],
      q => [x - length * Math.sin(q * Math.PI) ** .76 - .012,
        rootY - (pelvic ? .15 : .085) * Math.sin(q * Math.PI * .82), side * (w + .065 * Math.sin(q * Math.PI))]);
  }
  if (species === 'angelfish' && !pelvic) {
    const x = .39, [h, w, cy] = speciesProfile(species, x);
    return membrane(q => [x + (q - .5) * .035, cy - h * .43 + (q - .5) * .055, side * w * .92],
      q => [x - .43 * Math.sin(q * Math.PI) ** .62 - .025, cy - h * .43 + .16 - .34 * q,
        side * (w + .17 * Math.sin(q * Math.PI))]);
  }
  const x = pelvic ? -.20 : .40;
  const [h, w, cy] = speciesProfile(species, x);
  const size = species === 'neon' ? .55 : species === 'angelfish' ? .85 : 1;
  return membrane(q => [x + (q - .5) * .045, cy - h * .48 + (q - .5) * .048, side * w * .85],
    q => [x - size * (.14 + .34 * q), cy - h * .48 - size * (.10 + .12 * Math.sin(q * Math.PI)),
      side * (w + size * (.035 + .25 * Math.sin(q * Math.PI) ** .8))]);
}

export function filamentGeometry(species, side) {
  const points = species === 'angelfish'
    ? [[.23, -.51, side*.069], [.10, -.84, side*.083], [-.18, -1.22, side*.10],
      [-.57, -1.57, side*.13], [-.96 + side*.11, -1.79 + side*.045, side*.16]]
    : species === 'discus'
    ? [[.32, -.75, side*.057], [.19, -.98, side*.065], [-.04, -1.23, side*.083],
      [-.31 + side*.08, -1.43 + side*.035, side*.10]]
    : [[.86, -.083, side*.061], [.82, -.17, side*.125], [.64, -.265, side*.16]];
  const path = curve(points);
  const geometry = new THREE.TubeGeometry(path, 32, species === 'angelfish' ? .007 : .008, 6, false);
  // Taper the filament toward a fine tip.
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = Math.floor(i / 7) / 32, centre = path.getPointAt(u);
    const offset = new THREE.Vector3().fromBufferAttribute(p, i).sub(centre).multiplyScalar(1 - u * .85);
    p.setXYZ(i, centre.x + offset.x, centre.y + offset.y, centre.z + offset.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}
