import { midline, skinPoint } from './swim-kinematics.js';

// Build once from the rendered tail meshes, including both goldfish lobes.
// Four short volumes follow the spine without turning the fin into a rigid body.
export function tailCollisionProfile(geometries, membraneMargin = .025) {
  const points = [];
  for (const geometry of geometries) {
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) points.push([p.getX(i), p.getY(i), p.getZ(i)]);
  }
  const minX = Math.min(...points.map(p => p[0]));
  const maxX = Math.max(...points.map(p => p[0]));
  const sections = [];
  for (let i = 0; i < 4; i++) {
    const lo = minX + (maxX - minX) * i / 4;
    const hi = minX + (maxX - minX) * (i + 1) / 4;
    const slice = points.filter(p => p[0] >= lo && p[0] <= hi);
    const bottom = Math.min(...slice.map(p => p[1])), top = Math.max(...slice.map(p => p[1]));
    // Opening, membrane ripples and the thin fin edge need a small soft margin.
    const radius = Math.max(.045, ...slice.map(p => Math.abs(p[2]) * 1.20 + membraneMargin));
    const center = (hi + lo) / 2, half = Math.max(.008, (hi - lo) / 2 - radius);
    sections.push({
      a: { x: center - half, y: (bottom + top) / 2, z: 0 },
      b: { x: center + half, y: (bottom + top) / 2, z: 0 },
      radius, height: Math.max(.045, (top - bottom) / 2 + .035),
    });
  }
  return sections;
}

const poses = new WeakMap();
const emptyTail = Object.freeze([]);
export function posedTailCapsules(fish) {
  if (!fish.tailCollision?.length) return emptyTail;
  const pitchBend = fish.pitchBend || 0;
  const cached = poses.get(fish);
  if (cached?.angles === fish.poseAngles && cached.yaw === fish.yaw
    && cached.pitch === fish.pitch && cached.roll === fish.roll
    && cached.pitchBend === pitchBend
    && cached.profile === fish.tailCollision && cached.scale === fish.scale) return cached.parts;
  const line = midline(fish.poseAngles, pitchBend);
  const scale = fish.scale || .82;
  const cy = Math.cos(fish.yaw), sy = Math.sin(fish.yaw);
  const cp = Math.cos(fish.pitch), sp = Math.sin(fish.pitch);
  const cr = Math.cos(fish.roll), sr = Math.sin(fish.roll);
  const worldOffset = point => {
    const local = skinPoint(point, fish.poseAngles, line, pitchBend);
    const y = local.y * cr - local.z * sr, z = local.y * sr + local.z * cr;
    const x = local.x * cp - y * sp, py = local.x * sp + y * cp;
    return { x: (x * cy - z * sy) * scale, y: py * scale, z: (x * sy + z * cy) * scale };
  };
  const parts = fish.tailCollision.map(part => ({
    a: worldOffset(part.a), b: worldOffset(part.b),
    radius: part.radius * scale, height: part.height * scale, tail: true,
  }));
  poses.set(fish, { angles: fish.poseAngles, yaw: fish.yaw, pitch: fish.pitch,
    roll: fish.roll, pitchBend, profile: fish.tailCollision, scale: fish.scale, parts });
  return parts;
}
