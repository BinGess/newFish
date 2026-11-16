import { landscapeActivity } from './swim-space.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// One pair at a time, sampled before any fish moves. Attention has its own
// random stream and simulation clock, so neither draw order nor display FPS
// synchronizes fish. This supplies intentions; normal muscles and avoidance
// still determine the motion.
export class SwimSocial {
  constructor() {
    this.pair = null;
    this.rest = 0;
  }

  end() {
    if (!this.pair) return;
    for (const fish of [this.pair.chaser, this.pair.runner]) {
      fish.socialIntent = null;
      fish.nextSocial = fish.age + 38 + fish.socialRandom() * 35;
      fish.cruiseGoal = null;
      fish.nextWander = 0;
    }
    this.rest = 8 + this.pair.chaser.socialRandom() * 7;
    this.pair = null;
  }

  room(fish, bounds) {
    const p = fish.position, limits = fish.limits(bounds);
    return Math.min(limits.x - Math.abs(p.x), p.z - limits.back, limits.front - p.z);
  }

  eligible(fish, bounds) {
    return !fish.dinner && fish.age >= fish.nextBite && fish.contactPressure < .25
      && !fish.socialBlocked && this.room(fish, bounds) > .75;
  }

  update(dt, bounds, motions, food) {
    this.rest = Math.max(0, this.rest - dt);
    for (const fish of motions) fish.socialIntent = null;
    const active = landscapeActivity(bounds) > .25 && !food.some(p => !p.eaten);
    if (this.pair) {
      const { chaser, runner } = this.pair;
      this.pair.age += dt;
      const separation = distance(chaser.position, runner.position);
      if (!active || !motions.includes(chaser) || !motions.includes(runner)
        || !this.eligible(chaser, bounds) || !this.eligible(runner, bounds)
        || this.pair.age >= this.pair.duration || separation < this.pair.gap * .87 || separation > 4.8) this.end();
    }
    if (!active || motions.length < 2) return;
    if (!this.pair && !this.rest) {
      for (const chaser of [...motions].sort((a, b) => a.nextSocial - b.nextSocial || a.id - b.id)) {
        if (chaser.age < chaser.nextSocial) continue;
        chaser.nextSocial = chaser.age + 2.5 + chaser.socialRandom() * 4;
        if (!this.eligible(chaser, bounds)) continue;
        let runner = null, score = -Infinity;
        for (const peer of motions) {
          if (peer === chaser || peer.age < peer.nextSocial - 7 || !this.eligible(peer, bounds)) continue;
          const p = peer.position, q = chaser.position;
          const d = distance(p, q), ahead = (p.x - q.x) * chaser.forward.x + (p.z - q.z) * chaser.forward.z;
          const alignment = peer.forward.x * chaser.forward.x + peer.forward.z * chaser.forward.z;
          const gap = (peer.bodyHalfLength * peer.scale + chaser.bodyHalfLength * chaser.scale) + .65;
          if (d < gap * 1.15 || d > 3.5 || ahead < .6 || alignment < .25
            || Math.abs(p.y - q.y) > .85 || Math.max(peer.scale, chaser.scale) / Math.min(peer.scale, chaser.scale) > 1.9) continue;
          const value = alignment - Math.abs(d - 2.5) * .25 + chaser.socialRandom() * .25;
          if (value > score) { score = value; runner = peer; }
        }
        if (!runner) continue;
        const limits = runner.limits(bounds), p = runner.position;
        const angle = runner.yaw + (chaser.socialRandom() - .5) * .65;
        const length = 3.3 + runner.socialRandom() * 1.5;
        const target = {
          x: clamp(p.x + Math.cos(angle) * length, -limits.x + .6, limits.x - .6),
          y: clamp(p.y + (runner.socialRandom() - .5) * 1.1, limits.bottom + .3, limits.top - .3),
          z: clamp(p.z + Math.sin(angle) * length, limits.back + .6, limits.front - .6),
        };
        // Do not begin an escape aimed back at the approaching fish or a wall.
        if (distance(target, p) < 1.7 || (target.x - p.x) * runner.forward.x + (target.z - p.z) * runner.forward.z < 1) continue;
        this.pair = { chaser, runner, target, age: 0, duration: 3.2 + chaser.socialRandom() * 2,
          gap: runner.bodyHalfLength * runner.scale + chaser.bodyHalfLength * chaser.scale + .65,
          lane: (chaser.socialRandom() < .5 ? -1 : 1) * .38 };
        break;
      }
    }
    if (!this.pair) return;
    const pair = this.pair, { chaser, runner } = pair;
    const limits = chaser.limits(bounds), p = runner.position, f = runner.forward;
    const envelope = clamp(pair.age / .6, 0, 1) * clamp((pair.duration - pair.age) / .8, 0, 1);
    runner.socialIntent = { role: 'evade', target: pair.target, effort: envelope * .34 };
    chaser.socialIntent = { role: 'chase', effort: envelope * .29, target: {
      x: clamp(p.x + f.x * (runner.speed * .5 - pair.gap) - f.z * pair.lane, -limits.x + .4, limits.x - .4),
      y: clamp(p.y + .12, limits.bottom + .3, limits.top - .3),
      z: clamp(p.z + f.z * (runner.speed * .5 - pair.gap) + f.x * pair.lane, limits.back + .4, limits.front - .4),
    } };
  }
}
