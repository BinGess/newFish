import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// One height function anchors grains, stones and plant roots to the same bed.
export function sandHeight(x, z) {
  const dune = Math.sin(x * .55 + z * .65) * .024 + Math.sin(x * 1.7 - z * .9) * .010;
  const mound = .49 * Math.exp(-((x + 4.9) ** 2 / 5.5 + (z + 3.3) ** 2 / 3.5))
    + .26 * Math.exp(-((x - 6) ** 2 / 4 + (z + 3.8) ** 2 / 3));
  const ripple = Math.sin(z * 15 + Math.sin(x * .8) * 1.4) * .007
    * Math.exp(-((z - .6) ** 2) / 15);
  return -2 + dune + mound + ripple * .40;
}

// Broad worn faces, interrupted strata and chipped shoulders, rather than
// a high-frequency displacement of a perfectly round sphere.
export function rockGeometry(seed = 0, columns = 40, rows = 28) {
  const geometry = new THREE.SphereGeometry(1, columns, rows);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const n = .94 + .13 * Math.sin(x * 3.1 + z * 2.4 + seed) * Math.cos(y * 3.7 - seed)
      + .055 * Math.cos(z * 6.4 + y * 4.1 + seed);
    const chip = .13 * Math.exp(-((x - .55) ** 2 + (y - .48) ** 2 + (z - .55) ** 2) * 14);
    const ledge = Math.sin(y * 13 + x * 2.8 + seed) * .008;
    positions.setXYZ(i,
      Math.sign(x) * Math.abs(x) ** .79 * (n - chip + ledge),
      Math.sign(y) * Math.abs(y) ** .88 * n,
      Math.sign(z) * Math.abs(z) ** .82 * (n - chip + ledge));
  }
  geometry.computeVertexNormals();
  return geometry;
}

export class TankGlass {
  constructor(scene, time, daylight) {
    this.group = new THREE.Group();
    this.group.name = 'tank-glass';
    scene.add(this.group);
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: time, uDay: daylight },
      vertexShader: `
        varying vec2 vUv; varying vec3 vNormal; varying vec3 vEye;
        void main(){
          vUv=uv; vec4 p=modelViewMatrix*vec4(position,1.);
          vEye=-p.xyz; vNormal=normalize(normalMatrix*normal);
          gl_Position=projectionMatrix*p;
        }
      `,
      fragmentShader: `
        varying vec2 vUv; varying vec3 vNormal; varying vec3 vEye;
        uniform float uTime,uDay;
        void main(){
          float fresnel=pow(1.-abs(dot(normalize(vNormal),normalize(vEye))),4.);
          float edge=exp(-vUv.x*90.)+exp(-(1.-vUv.x)*90.);
          float waterline=exp(-pow((vUv.y-.944)*250.,2.));
          float shimmer=.8+.2*sin(vUv.x*29.+uTime*.4);
          vec3 color=mix(vec3(.14,.31,.39),vec3(.60,.79,.73),uDay);
          float alpha=(.005+fresnel*.024+edge*.018+waterline*.055*shimmer);
          gl_FragColor=vec4(color,alpha*(.62+.38*uDay));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    const paneGeometry = new THREE.PlaneGeometry(7.8, 8.1);
    this.sides = [-1, 1].map(sign => {
      const pane = new THREE.Mesh(paneGeometry, material);
      pane.rotation.y = Math.PI / 2;
      pane.position.set(sign * 8, 1.7, -.6);
      pane.renderOrder = 4;
      this.group.add(pane);
      return pane;
    });
    const edgeMaterial = new THREE.MeshPhysicalMaterial({
      color: '#b3d4c3', roughness: .12, metalness: .05,
      transparent: true, opacity: .17, depthWrite: false, envMapIntensity: .7,
    });
    const pieces = [];
    // Two optically visible faces give the bonded glass edge a little thickness.
    for (const z of [3.29, 3.33]) {
      const piece = new THREE.BoxGeometry(.026, 8.1, .019);
      piece.translate(0, 1.7, z); pieces.push(piece);
    }
    const edgeGeometry = mergeGeometries(pieces);
    pieces.forEach(piece => piece.dispose());
    this.edges = [-1, 1].map(sign => {
      const edge = new THREE.Mesh(edgeGeometry, edgeMaterial);
      edge.position.x = sign * 8;
      edge.renderOrder = 5;
      this.group.add(edge);
      return edge;
    });
  }

  resize(halfWidth) {
    this.sides.forEach((pane, i) => { pane.position.x = (i ? 1 : -1) * halfWidth; });
    this.edges.forEach((edge, i) => { edge.position.x = (i ? 1 : -1) * halfWidth; });
  }
}
