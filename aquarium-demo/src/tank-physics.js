import { SwimSocial } from './swim-social.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const addScaled = (a, b, s) => ({ x: a.x + b.x * s, y: a.y + b.y * s, z: a.z + b.z * s });
const motionOf = (fish) => fish.motion || fish;
const bodyRadius = fish => .36 * (fish.bodyWidth || 1) + .20 * Math.abs(fish.turnBend || 0);

// A capsule protects the solid head/body; the supple tail and fins can pass softly.
// Stretching the vertical metric gives a deep goldfish body without a fat sphere.
function capsule(fish, stretch, ahead) {
  const scale = fish.scale || .82;
  const p = addScaled(fish.position, fish.velocity, ahead);
  const axis = fish.forward;
  const half = (fish.bodyHalfLength || .54) * scale;
  const a = addScaled(p, axis, -half), b = addScaled(p, axis, half);
  a.y /= stretch; b.y /= stretch;
  return { a, b, radius: bodyRadius(fish) * scale };
}

function closestSegments(p1, q1, p2, q2) {
  const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2);
  const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r);
  let s = 0, t = 0;
  if (a <= 1e-12 && e <= 1e-12) return [p1, p2];
  if (a <= 1e-12) t = clamp(f / e, 0, 1);
  else {
    const c = dot(d1, r);
    if (e <= 1e-12) s = clamp(-c / a, 0, 1);
    else {
      const b = dot(d1, d2), denominator = a * e - b * b;
      if (denominator > 1e-12) s = clamp((b * f - c * e) / denominator, 0, 1);
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); }
      else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
    }
  }
  return [addScaled(p1, d1, s), addScaled(p2, d2, t)];
}

export function fishContact(a, b, ahead = 0) {
  const stretchA = .60 * (a.bodyHeight || 1) / bodyRadius(a);
  const stretchB = .60 * (b.bodyHeight || 1) / bodyRadius(b);
  const stretch = (stretchA + stretchB) * .5;
  const ca = capsule(a, stretch, ahead), cb = capsule(b, stretch, ahead);
  const [pa, pb] = closestSegments(ca.a, ca.b, cb.a, cb.b);
  const delta = sub(pb, pa), length = Math.hypot(delta.x, delta.y, delta.z);
  let normal;
  if (length > 1e-9) normal = { x: delta.x / length, y: delta.y / length / stretch, z: delta.z / length };
  else normal = { x: -Math.sin(a.yaw), y: 0, z: Math.cos(a.yaw) };
  const normalLength = Math.hypot(normal.x, normal.y, normal.z);
  normal.x /= normalLength; normal.y /= normalLength; normal.z /= normalLength;
  return { normal, gap: (length - ca.radius - cb.radius) / normalLength };
}

export function predictFishEncounter(a, b, horizon = 2.5) {
  const separation = sub(b.position, a.position), relative = sub(b.velocity, a.velocity);
  const vv = dot(relative, relative);
  const time = vv > 1e-8 ? clamp(-dot(separation, relative) / vv, 0, horizon) : 0;
  const now = fishContact(a, b), future = fishContact(a, b, time);
  return { ...(future.gap < now.gap ? future : now), time };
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
      for (let j = 0; j < motions.length; j++) {
        const motion = motions[(j + this.tick) % motions.length];
        motion.collisionLimits = bodyLimits(motion, bounds);
        motion.step(step, bounds, motions, food);
      }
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

  // Mixed body sizes need extra correction passes near a wall. The convergence
  // exit below keeps uncrowded swimming from paying for all sixteen passes.
  resolve(bounds, motions, impulses = false, iterations = 16) {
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
        a.position.x -= n.x * correction * wa / sum;
        a.position.y -= n.y * correction * wa / sum;
        a.position.z -= n.z * correction * wa / sum;
        b.position.x += n.x * correction * wb / sum;
        b.position.y += n.y * correction * wb / sum;
        b.position.z += n.z * correction * wb / sum;
        const key = `${i}:${j}`;
        if (impulses && !touched.has(key)) {
          // Restitution is zero. Remove closing momentum; never reflect or flip a fish.
          const closing = dot(sub(b.velocity, a.velocity), n);
          if (closing < 0) {
            const impulse = -closing / sum;
            for (const k of ['x', 'y', 'z']) {
              a.velocity[k] -= impulse * wa * n[k];
              b.velocity[k] += impulse * wb * n[k];
            }
            for (const fish of [a, b]) {
              if (fish.inertialVelocity) for (const k of ['x', 'y', 'z']) {
                fish.inertialVelocity[k] = fish.velocity[k] - fish.currentDrift[k];
              }
              fish.speed = Math.max(0, dot(fish.inertialVelocity || fish.velocity, fish.forward));
              fish.contactPressure = Math.max(fish.contactPressure, Math.min(1, .2 - closing * 2));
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
    this.resolve(bounds, motions, false, 40);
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
