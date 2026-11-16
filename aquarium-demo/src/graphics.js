import * as THREE from 'three';

// Shared procedural detail: surfaces stay self-contained without remote texture assets.
export const noiseGLSL = `
  float detailHash(vec3 p) {
    p=fract(p*.3183099+vec3(.17,.31,.73));
    p*=17.;
    return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
  }
  float detailNoise(vec3 p) {
    vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(detailHash(i),detailHash(i+vec3(1,0,0)),f.x),
      mix(detailHash(i+vec3(0,1,0)),detailHash(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(detailHash(i+vec3(0,0,1)),detailHash(i+vec3(1,0,1)),f.x),
      mix(detailHash(i+vec3(0,1,1)),detailHash(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
  float detailFbm(vec3 p) {
    return detailNoise(p)*.57+detailNoise(p*2.03+4.7)*.28+detailNoise(p*4.11-2.3)*.15;
  }
  // Fade subpixel detail towards its average instead of making it shimmer as
  // the camera moves. Coarser layers continue to describe the surface.
  float detailCoverage(vec3 p) {
    float footprint=max(length(dFdx(p)),length(dFdy(p)));
    return 1.-smoothstep(.35,1.2,footprint);
  }
  float filteredDetailNoise(vec3 p) {
    return mix(.5,detailNoise(p),detailCoverage(p));
  }
  vec3 detailBump(vec3 p,vec3 n,float height) {
    vec3 dx=dFdx(p),dy=dFdy(p);
    if(!(dot(n,n)>.01)) n=normalize(cross(dx,dy)+vec3(0.,0.,.000001));
    vec3 r1=cross(dy,n),r2=cross(n,dx);
    float det=dot(dx,r1);
    if(abs(det)<.00000001) return n;
    vec3 grad=sign(det)*(dFdx(height)*r1+dFdy(height)*r2);
    return normalize(n-clamp(grad/abs(det),vec3(-.55),vec3(.55)));
  }
`;

export function surfaceGeometry(columns, rows, at) {
  const positions = [], uvs = [], indices = [];
  for (let i = 0; i <= columns; i++) {
    for (let j = 0; j <= rows; j++) {
      positions.push(...at(i / columns, j / rows));
      uvs.push(i / columns, j / rows);
    }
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

// Collapsed pole/tip vertices need a neighbouring normal, even when their triangles
// have zero area. Otherwise physical BRDFs can produce NaNs and isolated white pixels.
export function repairSurfaceNormals(geometry, stride) {
  const normals = geometry.attributes.normal;
  const vector = new THREE.Vector3(), neighbour = new THREE.Vector3();
  for (let i = 0; i < normals.count; i++) {
    vector.fromBufferAttribute(normals, i);
    if (vector.lengthSq() > .1) continue;
    let found = false;
    for (const offset of [-1, 1, -stride, stride, -stride - 1, stride + 1]) {
      const j = i + offset;
      if (j < 0 || j >= normals.count) continue;
      neighbour.fromBufferAttribute(normals, j);
      if (neighbour.lengthSq() > .1) {
        normals.setXYZ(i, neighbour.x, neighbour.y, neighbour.z);
        found = true; break;
      }
    }
    if (!found) normals.setXYZ(i, 0, 0, 1);
  }
  normals.needsUpdate = true;
}

export function createReflectionEnvironment(renderer) {
  const studio = new THREE.Scene();
  const surround = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({
    color: new THREE.Color(.16, .19, .17), side: THREE.BackSide,
  }));
  studio.add(surround);
  const addSoftbox = (position, width, height, radiance) => {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({
      color: new THREE.Color(...radiance), side: THREE.DoubleSide,
    }));
    panel.position.set(...position);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  };
  addSoftbox([-5, 7, 5], 7, 4, [6.0, 5.6, 4.8]);
  addSoftbox([4, 4, -6], 3, 7, [2.0, 2.5, 2.7]);
  addSoftbox([0, 9, 0], 9, 2, [2.6, 2.7, 2.3]);
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(studio, .08);
  generator.dispose();
  studio.traverse((object) => { object.geometry?.dispose(); object.material?.dispose(); });
  return target;
}
