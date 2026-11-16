import * as THREE from 'three';
import { SPINE_STATIONS, spineWeights, bodyAngles, midline, skinPoint, BODY_COUNT } from './swim-kinematics.js';
import { swimSpecies } from './swim-species.js';
export { SPINE_STATIONS, spineWeights } from './swim-kinematics.js';

// Stations follow the goldfish's spine from its firm head to the flexible tail.
// All surfaces share this skeleton; a skin image remains continuous across it.
export class FishRig {
  constructor(group, config = swimSpecies()) {
    this.group = group;
    this.config = config;
    this.headAttachments = [];
    this.bones = SPINE_STATIONS.map((x, i) => {
      const bone = new THREE.Bone();
      bone.name = `spine-${i < BODY_COUNT ? 'body' : 'tail'}-${i}`;
      bone.position.x = x;
      return bone;
    });
    group.add(...this.bones);
    group.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(this.bones);
    this.bindMatrix = group.matrixWorld.clone();
  }

  skin(geometry, material, anchorAt = (i, positions) => positions.getX(i)) {
    const positions = geometry.getAttribute('position');
    const indices = new Uint16Array(positions.count * 4);
    const weights = new Float32Array(positions.count * 4);
    for (let i = 0; i < positions.count; i++) {
      const blend = spineWeights(anchorAt(i, positions));
      indices.set(blend.indices, i * 4);
      weights.set(blend.weights, i * 4);
    }
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.bind(this.skeleton, this.bindMatrix);
    // Bounds include the moving silhouette so turns do not hide a fin near a
    // screen edge. Reusing these bounds avoids per-frame CPU vertex traversal.
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    const reach = Math.max(Math.abs(box.min.x - SPINE_STATIONS[0]), Math.abs(box.max.x - SPINE_STATIONS[0]))
      + Math.max(Math.abs(box.min.z), Math.abs(box.max.z));
    // Maximum chord displacement for the 1.05-radian tail limit, plus membrane
    // flex. Long tail sheets need more space than a cheek or chest fin.
    const padding = 2 * Math.sin(1.05 / 2) * reach + .12;
    mesh.boundingSphere = geometry.boundingSphere.clone();
    mesh.boundingSphere.radius += padding;
    mesh.boundingBox = box.clone().expandByScalar(padding);
    return mesh;
  }

  attachHead(...objects) {
    for (const object of objects) {
      this.headAttachments.push({ object, rest: object.position.clone(), rotation: object.quaternion.clone() });
      this.group.add(object);
    }
  }

  update(phase, stroke, turnBend, turnAngles = null, simulatedAngles = null) {
    const angles = simulatedAngles ? [...simulatedAngles]
      : bodyAngles(phase, stroke * this.config.undulation, turnAngles || [], turnBend, this.config);
    while (angles.length < SPINE_STATIONS.length) angles.push(angles[BODY_COUNT - 1]);
    const points = midline(angles);
    for (let i = 0; i < this.bones.length; i++) {
      this.bones[i].position.set(points[i].x, 0, points[i].z);
      this.bones[i].rotation.y = points[i].angle;
    }
    for (const { object, rest, rotation } of this.headAttachments) {
      const pose = skinPoint(rest, angles, points);
      object.position.set(pose.x, pose.y, pose.z);
      object.quaternion.setFromAxisAngle(FishRig.up, pose.angle).multiply(rotation);
    }
  }

  dispose() {
    this.skeleton.dispose();
  }
}
FishRig.up = new THREE.Vector3(0, 1, 0);
