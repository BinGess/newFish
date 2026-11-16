import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { speciesProfile, speciesSurface } from './species-anatomy.js';
import { noiseGLSL } from './graphics.js';
export { glassBodyMaterial, glassFinMaterial } from './glass-catfish-optics.js';

function tube(points, radius, segments = 16) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(
    points.map(p => new THREE.Vector3(...p))), segments, radius, 6, false);
}

function merge(parts) {
  const geometry = mergeGeometries(parts);
  parts.forEach(g => g.dispose());
  return geometry;
}

export function glassBarbel(side, lower = false) {
  const points = lower
    ? [[.90, -.052, side*.030], [1.025, -.23, side*.075],
      [1.11 + side*.055, -.57, side*.12], [1.04 + side*.085, -.86 + side*.065, side*.14]]
    : [[.912, -.014, side*.028], [1.14, .015 + side*.024, side*.077],
      [1.45, .022 + side*.034, side*.13], [1.77, -.016 + side*.042, side*.18]];
  const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const geometry = new THREE.TubeGeometry(path, 36, lower ? .0028 : .0032, 6, false);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = Math.floor(i / 7) / 36, center = path.getPointAt(u);
    const vertex = new THREE.Vector3().fromBufferAttribute(p, i).sub(center).multiplyScalar(1 - .86*u).add(center);
    p.setXYZ(i, vertex.x, vertex.y, vertex.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function addGlassInterior(fish) {
  const vertebrae = [], ribs = [];
  const spineY = x => speciesProfile('glasscatfish', x)[2]
    + .007 + .105*THREE.MathUtils.smoothstep(x, -.95, .48);
  vertebrae.push(tube(Array.from({ length: 30 }, (_, i) => {
    const x = .56 - i / 29 * 1.47;
    return [x, spineY(x), 0];
  }), .0042, 72));
  for (let i = 0; i < 27; i++) {
    const x = .49 - i*.052, [h, w, cy] = speciesProfile('glasscatfish', x);
    const vertebra = new THREE.SphereGeometry(.008, 8, 6);
    vertebra.scale(1.70, .73, .7); vertebra.translate(x, spineY(x), 0);
    vertebrae.push(vertebra);
    for (const side of [-1, 1]) for (const direction of [-1, 1]) {
      const endX = THREE.MathUtils.clamp(x + (direction > 0 ? .072 : -.050), -.92, .57);
      const [endH, , endY] = speciesProfile('glasscatfish', endX);
      ribs.push(tube([[x, spineY(x), side*.005],
        [x + (direction > 0 ? .024 : -.015), cy+direction*h*.45, side*w*.50],
        [endX, endY+direction*endH*.87, side*w*.19]], .0016));
    }
  }
  for (const [name, parts, opacity] of [
    ['internal-skeleton', vertebrae, .19], ['internal-ribs', ribs, .12],
  ]) {
    const mesh = fish.rig.skin(merge(parts), new THREE.MeshPhysicalMaterial({
      color: '#9b9684', roughness: .42, metalness: .18,
      transparent: true, opacity, depthWrite: false, specularIntensity: .32,
    }));
    mesh.name = name; mesh.renderOrder = -1;
    fish.group.add(mesh);
  }

  const sacGeometry = new THREE.SphereGeometry(1, 32, 24);
  const p = sacGeometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), x = p.getX(i), z = p.getZ(i);
    const shape = 1 + .10*Math.sin(y*4.4) - .08*Math.cos(x*3.8);
    p.setXYZ(i, .38+x*.088*shape-y*.025, .001+y*.082, z*.032*shape);
  }
  sacGeometry.computeVertexNormals();
  const silver = new THREE.MeshPhysicalMaterial({
    color: '#899692', roughness: .30, metalness: .72, clearcoat: .50,
    iridescence: .38, iridescenceThicknessRange: [260, 390],
    transparent: true, opacity: .35, depthWrite: false,
  });
  silver.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>',
      '#include <common>\nvarying vec3 vOrgan;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOrgan=position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>',
      `#include <common>\nvarying vec3 vOrgan;\n${noiseGLSL}`)
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        float fleck=filteredDetailNoise(vOrgan*220.);
        diffuseColor.rgb*=.63+.62*fleck;
      `).replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        normal=detailBump(-vViewPosition,normal,fleck*.00032);
      `);
  };
  silver.customProgramCacheKey = () => 'glass-viscera-2';
  const sac = fish.rig.skin(sacGeometry, silver);
  sac.name = 'visceral-sac'; sac.renderOrder = -1; fish.group.add(sac);
}

export function addGlassHead(fish) {
  for (const side of [-1, 1]) {
    const x = .757, y = .037, [h, , cy] = speciesProfile('glasscatfish', x);
    const point = new THREE.Vector3(...speciesSurface('glasscatfish', x, Math.asin((y-cy)/h)));
    point.z *= side;
    const normal = new THREE.Vector3(.16, .10, side).normalize();
    const eye = new THREE.Group();
    eye.position.copy(point).addScaledVector(normal, .009);
    eye.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    const base = new THREE.Mesh(new THREE.SphereGeometry(.056, 32, 20),
      new THREE.MeshPhysicalMaterial({ color: '#07171a', roughness: .28, metalness: .03,
        clearcoat: .25, specularIntensity: .2 }));
    base.scale.z = .36; eye.add(base);
    const iris = new THREE.Mesh(new THREE.TorusGeometry(.043, .010, 12, 48),
      new THREE.MeshPhysicalMaterial({ color: '#618381', metalness: .35, roughness: .30,
        iridescence: .50, iridescenceThicknessRange: [240, 370], clearcoat: .6 }));
    iris.position.z = .019; eye.add(iris);
    const goldRim = new THREE.Mesh(new THREE.TorusGeometry(.057, .0024, 8, 48),
      new THREE.MeshStandardMaterial({ color: '#b09c70', roughness: .36, metalness: .30 }));
    goldRim.position.z = .013; eye.add(goldRim);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(.028, 32, 20),
      new THREE.MeshPhysicalMaterial({ color: '#02090b', roughness: .12, clearcoat: .85 }));
    pupil.scale.z = .40; pupil.position.z = .025; eye.add(pupil);
    fish.rig.attachHead(eye);

    const cheek = new THREE.SphereGeometry(1, 32, 20);
    cheek.scale(.121, .127, .008);
    cheek.rotateZ(-.24);
    cheek.translate(.637, -.068, side*.092);
    const cheekMaterial = new THREE.MeshPhysicalMaterial({
      color: '#d7cab5', transparent: true, opacity: .09, depthWrite: false,
      roughness: .27, metalness: .12, iridescence: 1,
      iridescenceThicknessRange: [250, 470], clearcoat: .55,
    });
    const gill = fish.rig.skin(cheek, cheekMaterial);
    gill.name = 'pearl-gill'; fish.group.add(gill);
    const contour = fish.rig.skin(tube([[.73, -.076, side*.107], [.66, -.157, side*.113],
      [.57, -.225, side*.097], [.49, -.238, side*.078]], .0015, 24),
    new THREE.MeshStandardMaterial({ color: '#d2c2a2', transparent: true, opacity: .37, depthWrite: false, roughness: .5 }));
    fish.group.add(contour);
  }
}
