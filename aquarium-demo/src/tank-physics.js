import { SwimSocial } from './swim-social.js';
import { posedTailCapsules } from './tail-collision.js';
import { midline, skinPoint } from './swim-kinematics.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const motionOf = (fish) => fish.motion || fish;
const bodyRadius = fish => .36 * (fish.bodyWidth || 1) + .20 * Math.abs(fish.turnBend || 0);

// The body keeps its established volume. Tail sections use the rendered spine
// pose; body-to-tail contact is protected while two supple fins may overlap.
const shapes = new WeakMap();
function capsules(fish) {
  const tails = posedTailCapsules(fish);
  const scale = fish.scale || .82;
  const axis = fish.forward;
  const half = (fish.bodyHalfLength || .54) * scale;
  const radius = bodyRadius(fish) * scale, height = .60 * (fish.bodyHeight || 1) * scale;
  const pitchBend = fish.pitchBend || 0;
  const old = shapes.get(fish);
  if (old?.tails === tails && old.half === half && old.radius === radius && old.height === height
    && old.angles === fish.poseAngles && old.pitchBend === pitchBend
    && old.yaw === fish.yaw && old.pitch === fish.pitch
    && old.roll === fish.roll && old.x === axis.x && old.y === axis.y && old.z === axis.z) return old.parts;
  const straight = [{
    a: { x: -axis.x * half, y: -axis.y * half, z: -axis.z * half },
    b: { x: axis.x * half, y: axis.y * half, z: axis.z * half }, radius, height,
  }];
  const line = fish.poseAngles && midline(fish.poseAngles, pitchBend);
  const offset = x => {
    const p = skinPoint({ x, y: 0, z: 0 }, fish.poseAngles, line, pitchBend);
    const cr = Math.cos(fish.roll || 0), sr = Math.sin(fish.roll || 0);
    const y = p.y * cr - p.z * sr, z = p.y * sr + p.z * cr;
    const px = p.x * Math.cos(fish.pitch || 0) - y * Math.sin(fish.pitch || 0);
    return { x: (px * Math.cos(fish.yaw) - z * Math.sin(fish.yaw)) * scale,
      y: (p.x * Math.sin(fish.pitch || 0) + y * Math.cos(fish.pitch || 0)) * scale,
      z: (px * Math.sin(fish.yaw) + z * Math.cos(fish.yaw)) * scale };
  };
  // Retain the existing trunk volume, but follow the same curved centreline as
  // skinning. Curvature no longer inflates the entire fish into a straight tube.
  const body = line ? Array.from({ length: 3 }, (_, i) => ({
    a: offset(-half / scale + 2 * half / scale * i / 3),
    b: offset(-half / scale + 2 * half / scale * (i + 1) / 3),
    radius: .36 * (fish.bodyWidth || 1) * scale, height,
  })) : straight;
  const parts = [...body, ...tails];
  shapes.set(fish, { tails, half, radius, height, angles: fish.poseAngles, pitchBend, yaw: fish.yaw,
    pitch: fish.pitch, roll: fish.roll, x: axis.x, y: axis.y, z: axis.z, parts });
  return parts;
}

function capsuleContact(ca, cb, aFish, bFish, offset) {
  // Work in relative coordinates and the same anisotropic metric as the
  // rendered volumes. Future samples reuse shapes instead of rebuilding them.
  const stretch = ca.tail || cb.tail ? (ca.height + cb.height) / (ca.radius + cb.radius)
    : (ca.height / ca.radius + cb.height / cb.radius) * .5;
  const dx1 = ca.b.x - ca.a.x, dy1 = (ca.b.y - ca.a.y) / stretch, dz1 = ca.b.z - ca.a.z;
  const dx2 = cb.b.x - cb.a.x, dy2 = (cb.b.y - cb.a.y) / stretch, dz2 = cb.b.z - cb.a.z;
  const rx = ca.a.x - cb.a.x - offset.x;
  const ry = (ca.a.y - cb.a.y - offset.y) / stretch;
  const rz = ca.a.z - cb.a.z - offset.z;
  const a = dx1 * dx1 + dy1 * dy1 + dz1 * dz1;
  const e = dx2 * dx2 + dy2 * dy2 + dz2 * dz2;
  const f = dx2 * rx + dy2 * ry + dz2 * rz;
  let s = 0, t = 0;
  if (a <= 1e-12) t = e > 1e-12 ? clamp(f / e, 0, 1) : 0;
  else {
    const c = dx1 * rx + dy1 * ry + dz1 * rz;
    if (e <= 1e-12) s = clamp(-c / a, 0, 1);
    else {
      const b = dx1 * dx2 + dy1 * dy2 + dz1 * dz2, denominator = a * e - b * b;
      if (denominator > 1e-12) s = clamp((b * f - c * e) / denominator, 0, 1);
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); }
      else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
    }
  }
  const x = dx2 * t - dx1 * s - rx, y = dy2 * t - dy1 * s - ry, z = dz2 * t - dz1 * s - rz;
  const length = Math.hypot(x, y, z);
  let normal;
  if (length > 1e-9) normal = { x: x / length, y: y / length / stretch, z: z / length };
  else {
    const sign = aFish.id > bFish.id ? -1 : 1;
    const yaw = aFish.id > bFish.id ? bFish.yaw : aFish.yaw;
    normal = { x: -Math.sin(yaw) * sign, y: 0, z: Math.cos(yaw) * sign };
  }
  const normalLength = Math.hypot(normal.x, normal.y, normal.z);
  normal.x /= normalLength; normal.y /= normalLength; normal.z /= normalLength;
  return { normal, gap: (length - ca.radius - cb.radius) / normalLength,
    tail: Boolean(ca.tail || cb.tail), tailA: Boolean(ca.tail), tailB: Boolean(cb.tail) };
}

function contactParts(a, b, partsA, partsB, ahead) {
  const offset = {
    x: b.position.x - a.position.x + (b.velocity.x - a.velocity.x) * ahead,
    y: b.position.y - a.position.y + (b.velocity.y - a.velocity.y) * ahead,
    z: b.position.z - a.position.z + (b.velocity.z - a.velocity.z) * ahead,
  };
  let closest = null;
  for (const ca of partsA) for (const cb of partsB) {
    if (ca.tail && cb.tail) continue;
    const contact = capsuleContact(ca, cb, a, b, offset);
    if (!closest || contact.gap < closest.gap) closest = contact;
  }
  return closest;
}

export function fishContact(a, b, ahead = 0) {
  return contactParts(a, b, capsules(a), capsules(b), ahead);
}

export function predictFishEncounter(a, b, horizon = 2.5) {
  const separation = sub(b.position, a.position), relative = sub(b.velocity, a.velocity);
  const vv = dot(relative, relative);
  const time = vv > 1e-8 ? clamp(-dot(separation, relative) / vv, 0, horizon) : 0;
  const partsA = capsules(a), partsB = capsules(b);
  let encounter = { ...contactParts(a, b, partsA, partsB, 0), time: 0 };
  const times = new Set();
  if (time > 0) times.add(time);
  // Centre approach alone can miss a fish crossing a tail before the two body
  // centres get close. Sense the whole route at intervals within turning range.
  if (vv > 1e-8 && (a.tailCollision || b.tailCollision)) {
    for (let t = .5; t < horizon; t += .5) times.add(t);
    if (horizon > 0) times.add(horizon);
  }
  for (const t of times) {
    const contact = contactParts(a, b, partsA, partsB, t);
    if (contact.gap < encounter.gap) encounter = { ...contact, time: t };
  }
  return encounter;
}

export function tankWalls(bounds) {
  return { x: Math.max(1.5, bounds.x + .55), bottom: -1.3, top: 3.0, back: -2.05, front: 2.65 };
}

export function bodyExtents(fish) {
  const scale = fish.scale || .82, half = (fish.bodyHalfLength || .54) * scale;
  // The bent rear body extends sideways beyond a straight swimming capsule.
  // Its margin grows continuously with the delayed turn, including recovery.
  const radius = bodyRadius(fish) * scale;
  const height = scale * Math.max(.60 * (fish.bodyHeight || 1), fish.finHeight || 0);
  return {
    x: Math.abs(fish.forward.x) * half + radius,
    y: Math.abs(fish.forward.y) * half + height,
    z: Math.abs(fish.forward.z) * half + radius,
  };
}

export function bodyLimits(fish, bounds) {
  const wall = tankWalls(bounds), extent = bodyExtents(fish), clearance = .035;
  return {
    x: Math.max(.4, wall.x - extent.x - clearance),
    bottom: wall.bottom + extent.y + clearance, top: wall.top - extent.y - clearance,
    back: wall.back + extent.z + clearance, front: wall.front - extent.z - clearance,
  };
}

export class TankPhysics {
  constructor() {
    this.accumulator = 0;
    this.tick = 0;
    this.contacts = 0;
    this.social = new SwimSocial();
  }

  update(dt, bounds, fish, food = []) {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    const step = 1 / 120, motions = fish.map(motionOf);
    this.accumulator += dt;
    const steps = Math.floor((this.accumulator + 1e-10) / step);
    this.accumulator = Math.max(0, this.accumulator - steps * step);
    for (let i = 0; i < steps; i++) {
      for (const motion of motions) motion.collisionLimits = bodyLimits(motion, bounds);
      this.social.update(step, bounds, motions, food);
      // All fish sense the same instant, before any neighbour integrates.
      for (const motion of motions) motion.encounters = new Map();
      for (let a = 0; a < motions.length; a++) for (let b = a + 1; b < motions.length; b++) {
        const encounter = predictFishEncounter(motions[a], motions[b]);
        motions[a].encounters.set(motions[b], encounter);
        motions[b].encounters.set(motions[a], { ...encounter,
          normal: Object.fromEntries(['x', 'y', 'z'].map(k => [k, -encounter.normal[k]])) });
      }
      for (let j = 0; j < motions.length; j++) {
        const motion = motions[(j + this.tick) % motions.length];
        motion.collisionLimits = bodyLimits(motion, bounds);
        motion.step(step, bounds, motions, food);
      }
      for (const motion of motions) motion.encounters = null;
      this.resolve(bounds, motions, true);
      motions.forEach((motion) => {
        motion.collisionLimits = bodyLimits(motion, bounds);
      });
      this.tick++;
    }
  }

  constrain(fish, bounds) {
    const p = fish.position, limits = bodyLimits(fish, bounds);
    const ranges = { x: [-limits.x, limits.x], y: [limits.bottom, limits.top], z: [limits.back, limits.front] };
    for (const k of ['x', 'y', 'z']) {
      const before = p[k];
      p[k] = clamp(before, ...ranges[k]);
      if ((p[k] < before && fish.velocity[k] > 0) || (p[k] > before && fish.velocity[k] < 0)) {
        fish.velocity[k] = 0;
        if (fish.inertialVelocity) fish.inertialVelocity[k] = -fish.currentDrift[k];
      }
    }
  }

  // Mixed sizes and curved tails can form a chain of contacts. Permit enough
  // passes for a crowded chain; normal swimming exits as soon as it separates.
  resolve(bounds, motions, impulses = false, iterations = 192) {
    const touched = new Set();
    for (let pass = 0; pass < iterations; pass++) {
      for (const fish of motions) this.constrain(fish, bounds);
      let deepest = 0;
      for (let i = 0; i < motions.length; i++) for (let j = i + 1; j < motions.length; j++) {
        const a = motions[i], b = motions[j], contact = fishContact(a, b);
        if (contact.gap >= 0) continue;
        deepest = Math.max(deepest, -contact.gap);
        const wa = 1 / a.water.effectiveMass, wb = 1 / b.water.effectiveMass, sum = wa + wb;
        const correction = -contact.gap + .00002, n = contact.normal;
        const freeNormal = (fish, sign) => {
          const limits = bodyLimits(fish, bounds);
          const ranges = { x: [-limits.x, limits.x], y: [limits.bottom, limits.top], z: [limits.back, limits.front] };
          return Object.fromEntries(['x', 'y', 'z'].map(k => [k,
            (n[k] * sign < 0 && fish.position[k] <= ranges[k][0] + .00001)
              || (n[k] * sign > 0 && fish.position[k] >= ranges[k][1] - .00001) ? 0 : n[k]]));
        };
        const na = freeNormal(a, -1), nb = freeNormal(b, 1);
        // A wall cannot absorb positional correction: give the remaining free
        // directions the correction instead of repeatedly pushing into glass.
        const mobility = wa * dot(na, n) + wb * dot(nb, n);
        if (mobility > sum * .01) {
          for (const k of ['x', 'y', 'z']) {
            a.position[k] -= na[k] * correction * wa / mobility;
            b.position[k] += nb[k] * correction * wb / mobility;
          }
        } else {
          // Tall fish can both be pinned vertically in a narrow tank. A small
          // sideways release creates a usable contact normal on the next pass.
          const sign = a.id > b.id ? -1 : 1;
          a.position.z -= correction * wa / sum * sign;
          b.position.z += correction * wb / sum * sign;
        }
        const key = `${i}:${j}`;
        if (impulses && !touched.has(key)) {
          // Restitution is zero. Remove closing momentum; never reflect or flip a fish.
          const closing = dot(sub(b.velocity, a.velocity), n);
          // Static contacts also inhibit pushing. Tail pressure reaches only
          // the compliant tail joints; the hard guard still prevents tunnelling.
          for (const [fish, sign, tail] of [[a, -1, contact.tailA], [b, 1, contact.tailB]]) {
            const rawPressure = Math.min(1, .18 - contact.gap * 3 + Math.max(0, -closing) * 2);
            // A fish brushed on its own tail keeps gliding forward out of the way while its
            // compliant tail joints yield; only a body nosing into a obstacle brakes.
            fish.contactPressure = Math.max(fish.contactPressure || 0,
              tail ? rawPressure * .08 : (contact.tail ? rawPressure * .55 : rawPressure));
            if (tail) {
              const lateral = -Math.sin(fish.yaw) * n.x + Math.cos(fish.yaw) * n.z;
              fish.tailContact = clamp(-sign * lateral * (.26 - contact.gap * 2.5), -.38, .38);
            }
          }
          if (closing < 0) {
            const softness = contact.tail ? .48 : 1;
            const impulse = (-closing / sum) * softness;
            const shareA = contact.tailA ? wa * .35 : wa;
            const shareB = contact.tailB ? wb * .35 : wb;
            for (const k of ['x', 'y', 'z']) {
              a.velocity[k] -= impulse * shareA * n[k];
              b.velocity[k] += impulse * shareB * n[k];
            }
            for (const [fish, tail] of [[a, contact.tailA], [b, contact.tailB]]) {
              if (fish.inertialVelocity) for (const k of ['x', 'y', 'z']) {
                fish.inertialVelocity[k] = fish.velocity[k] - fish.currentDrift[k];
              }
              fish.speed = Math.max(0, dot(fish.inertialVelocity || fish.velocity, fish.forward));
              const pGain = tail ? .06 : (contact.tail ? .55 : 1);
              fish.contactPressure = Math.max(fish.contactPressure, Math.min(1, (.2 - closing * 2) * pGain));
            }
          }
          touched.add(key);
          this.contacts++;
        }
      }
      if (deepest < .00005) break;
    }
    for (const fish of motions) this.constrain(fish, bounds);
  }

  reconcile(bounds, fish) {
    const motions = fish.map(motionOf);
    this.resolve(bounds, motions, false, 192);
    for (const motion of motions) motion.collisionLimits = bodyLimits(motion, bounds);
  }

  place(fish, bounds, others) {
    const motion = motionOf(fish), peers = others.map(motionOf);
    const limits = bodyLimits(motion, bounds);
    this.constrain(motion, bounds);
    if (peers.every((peer) => fishContact(motion, peer).gap > .12)) return true;
    for (let i = 0; i < 80; i++) {
      motion.position.x = (motion.random() * 2 - 1) * limits.x * .85;
      motion.position.y = limits.bottom + .2 + motion.random() * (limits.top - limits.bottom - .4);
      motion.position.z = limits.back + .2 + motion.random() * (limits.front - limits.back - .4);
      if (peers.every((peer) => fishContact(motion, peer).gap > .12)) return true;
    }
    return false;
  }
}
