import { WaterResistance, waterCurrentAt } from './water-resistance.js';
import { predictFishEncounter, fishContact } from './tank-physics.js';
import { TurnFollow } from './turn-follow.js';
import { SwimKinematics, bodyAngles, BODY_COUNT, midline, skinPoint } from './swim-kinematics.js';
import { swimSpecies, tailThrustPulse, strokeEfficiency } from './swim-species.js';
import { SwimDrive } from './swim-drive.js';
import { chooseOpenWater, parallelRoutePenalty, landscapeActivity } from './swim-space.js';
import { createSwimIndividual } from './swim-individual.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const approach = (value, target, step) => value + clamp(target - value, -step, step);
const ease = (value, target, dt, rate) => value + (target - value) * (1 - Math.exp(-dt * rate));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const angleDifference = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const pelletPosition = (pellet) => pellet.mesh.position;

// Movement has no renderer dependency. Body/fin action gates propulsion and
// resistance dissipates world-space momentum, allowing bounded turning sideslip.
// yaw is a heading in the XZ plane; pitch and roll remain small and upright.
export class SwimMotion {
  constructor(position, {
    phase = 0, scale = .82, id = 0, random = Math.random,
    bodyHeight = 1, bodyWidth = 1, dragMultiplier = 1, currentStrength = 1,
    bodyHalfLength = .54, finHeight = 0, cruiseMultiplier = 1, beatMultiplier = 1,
    speciesConfig = swimSpecies(), mouthLocal = { x: .914, y: -.038, z: 0 },
  } = {}) {
    this.position = { x: position.x, y: position.y, z: position.z };
    const individual = createSwimIndividual(id, random());
    this.profile = individual.profile;
    this.random = individual.route;
    this.gaitRandom = individual.gait;
    this.moodRandom = individual.mood;
    this.socialRandom = individual.social;
    this.nextSocial = 8 + this.socialRandom() * 18;
    this.socialIntent = null;
    this.socialBlocked = false;
    this.activity = 0;
    this.coTravel = new Map();
    this.scale = scale;
    this.bodyHeight = bodyHeight;
    this.bodyWidth = bodyWidth;
    this.bodyHalfLength = bodyHalfLength;
    this.finHeight = finHeight;
    this.speciesConfig = speciesConfig;
    this.mouthLocal = { ...mouthLocal };
    this.beatMultiplier = beatMultiplier * this.profile.beat;
    this.undulation = speciesConfig.undulation;
    this.id = id;
    this.water = new WaterResistance({ scale, bodyHeight, bodyWidth, dragMultiplier });
    this.currentStrength = currentStrength;
    this.currentDrift = { x: 0, y: 0, z: 0 };
    this.thrust = this.water.dragForce(.27 * scale);
    this.acceleration = 0;
    this.finSpread = 1;
    this.steeringNoise = 0;
    this.steeringNoiseTarget = 0;
    this.speedMood = 0;
    this.speedMoodTarget = 0;
    this.nextNoise = this.moodRandom() * 2.2;
    this.nextMood = 1 + this.moodRandom() * 5;
    this.poiseTime = 0;
    this.nextPoise = 7 + (id % 5) * 2.6;
    this.wallTurnX = 0;
    this.wallTurnZ = 0;
    this.uncoilBoost = 0;
    this.crowdCalm = 0;
    this.avoidSide = id % 2 ? 1 : -1;
    this.cushionVelocity = { x: 0, y: 0, z: 0 };
    this.yaw = phase;
    this.pitch = 0;
    this.roll = 0;
    this.pitchBend = 0;
    this.yawRate = 0;
    this.pitchRate = 0;
    this.yawAcceleration = 0;
    this.pitchAcceleration = 0;
    this.turnSign = id % 2 ? 1 : -1;
    this.speed = .27 * scale;
    this.cruiseSpeed = (.33 + this.random() * .06) * scale * cruiseMultiplier * this.profile.speed;
    this.velocity = { x: Math.cos(phase) * this.speed, y: 0, z: Math.sin(phase) * this.speed };
    this.inertialVelocity = { ...this.velocity };
    this.slipSpeed = 0;
    this.effectiveThrust = 0;
    this.brakePitchOffset = 0;
    this.hoverVelocity = 0;
    this.preparation = 0;
    this.waveYawError = 0;
    this.forward = { x: Math.cos(phase), y: 0, z: Math.sin(phase) };
    this.target = { ...position };
    this.nextWander = 0;
    this.cruiseGoal = null;
    this.nextCruise = 0;
    this.dinner = null;
    this.dinnerAge = 0;
    this.feedingOrbit = false;
    this.orbitSign = this.turnSign;
    this.feedingRadius = .82 * scale + .22;
    const duration = speciesConfig.strokeDuration;
    this.gaitTime = (duration[0] + this.gaitRandom() * (duration[1] - duration[0])) * this.profile.strokeTime;
    this.gliding = false;
    this.stroke = .82;
    this.beat = speciesConfig.baseBeat;
    this.phase = phase + this.gaitRandom() * Math.PI * 2;
    this.pectoralPhase = this.gaitRandom() * Math.PI * 2;
    this.finPhase = this.profile.breathPhase;
    this.finFlow = .3;
    this.breath = Math.sin(this.profile.breathPhase);
    this.turnBend = 0;
    this.turnFollow = new TurnFollow(this.yaw, speciesConfig.maxTurnBend ?? .82);
    this.turnAngles = this.turnFollow.angles;
    this.age = 0;
    this.stepAccumulator = 0;
    this.contactPressure = 0;
    this.tailContact = 0;
    this.blockedTime = 0;
    this.yieldUntil = 0;
    this.yieldRoute = null;
    this.yielding = false;
    this.nextYield = 0;
    this.collisionLimits = null;
    this.kinematics = new SwimKinematics(this.yaw, speciesConfig);
    const rootHeading = this.yaw - bodyAngles(this.phase, this.stroke * this.undulation,
      [], 0, speciesConfig)[BODY_COUNT - 1];
    this.kinematics.previousRoot = rootHeading;
    this.kinematics.headings.fill(rootHeading);
    this.poseAngles = this.kinematics.update(1 / 120, this.yaw, this.speed, this.scale,
      this.phase, this.stroke * this.undulation, this.turnAngles);
    this.strokeRate = 0;
    this.pectoralActivity = .42;
    this.drive = new SwimDrive(individual.drive, id);
    this.nextBite = 0;
    this.bite = 0;
    this.meals = 0;
    this.previousRender = this.captureRender();
  }

  captureRender() {
    return {
      position: { ...this.position }, yaw: this.yaw, pitch: this.pitch, roll: this.roll,
      pitchBend: this.pitchBend,
      phase: this.phase, stroke: this.stroke, turnBend: this.turnBend,
      pectoralPhase: this.pectoralPhase, finSpread: this.finSpread,
      finPhase: this.finPhase, finFlow: this.finFlow,
      pectoralActivity: this.pectoralActivity, poseAngles: [...this.poseAngles],
      bite: this.bite, breath: this.breath,
    };
  }

  resetInterpolation() { this.previousRender = this.captureRender(); }

  mouthPosition() {
    const line = midline(this.poseAngles, this.pitchBend);
    const local = skinPoint(this.mouthLocal, this.poseAngles, line, this.pitchBend);
    // Match renderer quaternion order: yaw(Y) * pitch(Z) * roll(X).
    const cr = Math.cos(this.roll), sr = Math.sin(this.roll);
    const y = local.y * cr - local.z * sr, z = local.y * sr + local.z * cr;
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const x = local.x * cp - y * sp, py = local.x * sp + y * cp;
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    return { x: this.position.x + (x * cy - z * sy) * this.scale,
      y: this.position.y + py * this.scale, z: this.position.z + (x * sy + z * cy) * this.scale };
  }

  renderSample(alpha = 1) {
    const a = clamp(alpha, 0, 1), before = this.previousRender;
    const mix = (x, y) => x + (y - x) * a;
    const result = {};
    for (const key of ['pitch', 'roll', 'pitchBend', 'phase', 'stroke', 'turnBend',
      'pectoralPhase', 'finPhase', 'finFlow', 'finSpread', 'pectoralActivity', 'bite', 'breath']) {
      result[key] = mix(before[key] ?? 0, this[key] ?? 0);
    }
    result.yaw = before.yaw + angleDifference(this.yaw, before.yaw) * a;
    result.position = Object.fromEntries(['x', 'y', 'z'].map(k => [k, mix(before.position[k], this.position[k])]));
    result.poseAngles = this.poseAngles.map((v, i) => mix(before.poseAngles[i], v));
    return result;
  }

  limits(bounds) {
    return this.collisionLimits || { x: Math.max(.8, bounds.x - .18), bottom: -.65, top: 2.3, back: -1.3, front: 1.9 };
  }

  chooseWaypoint(limits, neighbours = []) {
    const { position: p, random } = this;
    const arrivedEarly = (this.activity > .25 || this.age >= this.nextCruise - 7) && distance(p, this.cruiseGoal || p) < .95;
    if (!this.cruiseGoal || this.age >= this.nextCruise || arrivedEarly
      || parallelRoutePenalty(this, this.cruiseGoal, neighbours) > .65) {
      this.cruiseGoal = chooseOpenWater(this, limits, neighbours);
      const tripTime = distance(p, this.cruiseGoal) / Math.max(.15, this.cruiseSpeed) * 1.6;
      const coasting = this.speciesConfig.baseBeat > 12;
      this.nextCruise = this.age + ((15 + random() * 14) * this.profile.routeTime
        + this.activity * Math.min(coasting ? 110 : 55, tripTime * (coasting ? 2.5 : 1)));
    }
    const goal = this.cruiseGoal;
    const length = Math.min(3.4 + this.activity * 4.4,
      (1.75 + limits.x * (.16 + this.activity * .34) + random() * .75) * this.profile.pathLength * (1 + this.activity * .36)) * this.scale;
    const goalDistance = Math.hypot(goal.x - p.x, goal.z - p.z);
    let best = null, bestScore = -Infinity;
    // Portrait/calm mode favours graceful curved interior arcs; wide landscape favours cross-tank runs.
    const forwardWeight = this.profile.forwardBias * (.82 + this.activity * .28);
    for (const offset of [-2.5, -1.8, -1.2, -.7, -.35, 0, .35, .7, 1.2, 1.8, 2.5]) {
      const heading = this.yaw + offset + this.steeringNoise + (random() - .5) * .15;
      const hx = Math.cos(heading), hz = Math.sin(heading);
      const toX = hx > .001 ? (limits.x - .28 - p.x) / hx : hx < -.001 ? (-limits.x + .28 - p.x) / hx : Infinity;
      const toZ = hz > .001 ? (limits.front - .28 - p.z) / hz : hz < -.001 ? (limits.back + .28 - p.z) / hz : Infinity;
      const travel = Math.max(.05, Math.min(length, toX * .86, toZ * .86));
      const x = clamp(p.x + hx * travel, -limits.x + .18, limits.x - .18);
      const z = clamp(p.z + hz * travel, limits.back + .18, limits.front - .18);
      const clearance = Math.min(limits.x - Math.abs(x), z - limits.back, limits.front - z);
      const progress = goalDistance - Math.hypot(goal.x - x, goal.z - z);
      let laneCrowd = 0;
      const mx = (p.x + x) * .5, mz = (p.z + z) * .5;
      for (const entry of neighbours) {
        const other = entry.motion || entry;
        if (other === this || !other.position) continue;
        const yGap = Math.abs(goal.y - other.position.y);
        if (yGap > 1.05) continue;
        const near = Math.min(Math.hypot(x - other.position.x, z - other.position.z),
          Math.hypot(mx - other.position.x, mz - other.position.z));
        const span = 1.05 * (this.scale + (other.scale || .82));
        if (near < span) laneCrowd += (1 - near / span) ** 2 * (1 - yGap / 1.05);
      }
      const score = travel * .55 + progress * 1.65 + Math.cos(offset) * forwardWeight
        + clearance * .32 - Math.abs(offset) * .065 + random() * .14
        - parallelRoutePenalty(this, { x, z }, neighbours) * 1.8 - laneCrowd * 1.45;
      if (score > bestScore) { bestScore = score; best = { x, z }; }
    }
    this.target.x = best.x;
    this.target.z = best.z;
    let yNudge = 0;
    for (const entry of neighbours) {
      const other = entry.motion || entry;
      if (other === this || !other.position) continue;
      const hDist = Math.hypot(best.x - other.position.x, best.z - other.position.z);
      if (hDist < 1.35) {
        const dy = p.y - other.position.y;
        const sign = Math.abs(dy) > .08 ? Math.sign(dy) : (this.id > other.id ? 1 : -1);
        yNudge += sign * (1 - hDist / 1.35) * .32;
      }
    }
    this.target.y = clamp(goal.y + yNudge + (random() - .5) * .20, limits.bottom + .32, limits.top - .36);
    this.nextWander = this.age + (2.8 + this.activity * .8 + random() * 3.1) * this.profile.routeTime;
  }

  updateCoTravel(dt, neighbours) {
    for (const entry of neighbours) {
      const other = entry.motion || entry;
      if (other === this || !other.forward) continue;
      const alignment = this.forward.x * other.forward.x + this.forward.z * other.forward.z;
      const moving = this.speed > this.cruiseSpeed * .3 && other.speed > other.cruiseSpeed * .3;
      const matching = !this.dinner && !other.dinner && moving && alignment > .94
        && Math.abs(this.yawRate - other.yawRate) < .14 && Math.abs(this.pitch - other.pitch) < .10;
      const before = this.coTravel.get(other) || 0;
      this.coTravel.set(other, clamp(before + (matching ? dt : -dt * 2), 0, 12));
    }
    for (const other of this.coTravel.keys()) {
      if (!neighbours.some(entry => (entry.motion || entry) === other)) this.coTravel.delete(other);
    }
  }

  findDinner(food, dt, neighbours = []) {
    this.dinnerAge += dt;
    if (this.dinner && !this.dinner.eaten && food.includes(this.dinner) && this.dinnerAge < 18) return;
    this.dinner = null;
    if (this.age < this.nextBite) { this.drive.notice(null); return; }
    let bestScore = Infinity;
    for (const pellet of food) {
      if (pellet.eaten) continue;
      const p = pelletPosition(pellet);
      if (p.y > 3.8 || p.y < -.85) continue;
      const dx = p.x - this.position.x, dz = p.z - this.position.z;
      const turn = Math.abs(angleDifference(Math.atan2(dz, dx), this.yaw));
      const claims = neighbours.filter((entry) => {
        const other = entry.motion || entry;
        return other !== this && other.dinner === pellet;
      }).length;
      const score = distance(this.position, p) + turn * .40 + claims * .8;
      if (score < bestScore) { bestScore = score; this.dinner = pellet; }
    }
    this.dinnerAge = 0;
    this.feedingOrbit = false;
    this.orbitSign = this.turnSign;
    this.drive.notice(this.dinner);
  }

  update(dt, bounds, neighbours = [], food = []) {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    const step = 1 / 120;
    this.stepAccumulator += dt;
    const steps = Math.floor((this.stepAccumulator + 1e-10) / step);
    this.stepAccumulator = Math.max(0, this.stepAccumulator - steps * step);
    for (let i = 0; i < steps; i++) this.step(step, bounds, neighbours, food);
  }

  step(dt, bounds, neighbours, food) {
    this.previousRender = this.captureRender();
    this.age += dt;
    const cfg = this.speciesConfig;
    this.breath = Math.sin(this.age * this.profile.breathRate + this.profile.breathPhase);
    this.bite *= Math.exp(-dt * 7);
    this.contactPressure *= Math.exp(-dt * 3);
    this.tailContact *= Math.exp(-dt * 4);
    this.activity = ease(this.activity, landscapeActivity(bounds), dt, 1.1);
    const limits = this.limits(bounds), p = this.position;
    if (this.age >= this.nextNoise) {
      this.steeringNoiseTarget = (this.moodRandom() - .5) * .20;
      this.nextNoise = this.age + 2.2 + this.moodRandom() * 3.4;
    }
    if (this.age >= this.nextMood) {
      this.speedMoodTarget = (this.moodRandom() - .5) * .32;
      this.nextMood = this.age + 2.8 + this.moodRandom() * 5.8;
    }
    this.steeringNoise = ease(this.steeringNoise, this.steeringNoiseTarget, dt, .45);
    this.speedMood = ease(this.speedMood, this.speedMoodTarget, dt, .5);
    this.findDinner(food, dt, neighbours);
    this.updateCoTravel(dt, neighbours);

    // Calm hover-browse poise: fish occasionally settle into a buoyant mid-water hover,
    // fanning their pectoral fins steadily before sweeping cleanly toward a new destination.
    const freeRoaming = !this.dinner && !this.socialIntent && this.nextWander !== Infinity && this.nextMood !== Infinity;
    if (!freeRoaming) {
      this.poiseTime = 0;
    } else {
      const wasPoising = this.poiseTime > 0;
      this.poiseTime = Math.max(0, this.poiseTime - dt);
      if (wasPoising && this.poiseTime === 0) this.nextWander = 0;
      if (this.age >= this.nextPoise) {
        const wallRoom = Math.min(limits.x - Math.abs(p.x), p.z - limits.back, limits.front - p.z);
        const chance = (cfg.hoverChance ?? .42) * (1 - this.activity * .92);
        const [minDur, maxDur] = cfg.hoverDuration || [1.0, 1.9];
        const rollDraw = this.moodRandom(), durDraw = this.moodRandom(), nextDraw = this.moodRandom();
        if (wallRoom > .42 && rollDraw < chance) {
          this.poiseTime = (minDur + durDraw * (maxDur - minDur)) * (1 - this.activity * .5);
        }
        this.nextPoise = this.age + 8.5 + nextDraw * 11;
      }
    }
    const poising = this.poiseTime > 0;

    if (this.dinner) {
      this.cruiseGoal = null;
      const at = pelletPosition(this.dinner);
      this.target.x = clamp(at.x, -limits.x + .12, limits.x - .12);
      const intercept = clamp(distance(p, at) / Math.max(.3, this.speed), 0, 1.8);
      this.target.y = clamp(at.y - (this.dinner.sinkSpeed || 0) * intercept, limits.bottom + .08, limits.top - .08);
      this.target.z = clamp(at.z, limits.back + .12, limits.front - .12);
      this.nextWander = 0;
    } else if (this.socialIntent) {
      Object.assign(this.target, this.socialIntent.target);
      this.nextWander = 0;
    } else if (!poising && (this.age >= this.nextWander || (this.nextWander !== Infinity && distance(p, this.target) < .78))) {
      this.chooseWaypoint(limits, neighbours);
    }

    let dx = this.target.x - p.x, dz = this.target.z - p.z;
    const horizontalDistance = Math.hypot(dx, dz);
    if (horizontalDistance < .01 || poising) { dx = Math.cos(this.yaw); dz = Math.sin(this.yaw); }
    else { dx /= horizontalDistance; dz /= horizontalDistance; }
    let vertical = poising ? 0 : this.target.y - p.y;
    if (this.dinner && horizontalDistance < 1.35 && Math.abs(vertical) > .38) this.feedingOrbit = true;
    if (!this.dinner || Math.abs(vertical) < .24) this.feedingOrbit = false;
    if (this.feedingOrbit && horizontalDistance > .01) {
      const outwardX = -dx, outwardZ = -dz;
      this.feedingRadius = ease(this.feedingRadius, .78 * this.scale + .22 + Math.min(.55, Math.abs(vertical) * .32), dt, .85);
      const radial = clamp((horizontalDistance - this.feedingRadius) * 1.6, -1, 1);
      dx = -outwardZ * this.orbitSign - outwardX * radial;
      dz = outwardX * this.orbitSign - outwardZ * radial;
    }

    // Committed tangential wall-arc guidance: pick a consistent inward curve direction upon
    // entering the wall zone so the fish carves one fluid U-arc instead of wavering at the glass.
    const narrowWall = this.dinner ? 0 : clamp((3.0 - (bounds.x || 3.0)) / 1.4, 0, 1);
    const hx = Math.cos(this.yaw), hz = Math.sin(this.yaw);
    const lookAhead = (.65 * this.scale + this.speed * 2.4) * (1 - narrowWall * .24);
    const projectedX = p.x + hx * lookAhead;
    const projectedZ = p.z + hz * lookAhead;
    const marginX = Math.min(.62 * this.scale, limits.x * .42);
    const marginZ = .62 * this.scale;
    const wallX = clamp(((-limits.x + marginX) - projectedX) / marginX, 0, 3)
      - clamp((projectedX - (limits.x - marginX)) / marginX, 0, 3);
    const wallZ = clamp(((limits.back + marginZ) - projectedZ) / marginZ, 0, 3)
      - clamp((projectedZ - (limits.front - marginZ)) / marginZ, 0, 3);
    const clearanceX = hx > .001 ? (limits.x - p.x) / hx : hx < -.001 ? (-limits.x - p.x) / hx : Infinity;
    const clearanceZ = hz > .001 ? (limits.front - p.z) / hz : hz < -.001 ? (limits.back - p.z) / hz : Infinity;
    const wallSpeedFactor = clamp(Math.min(clearanceX, clearanceZ) / (.26 * this.scale + this.speed * 2.65), .34, 1);
    const wallBraking = 1 - wallSpeedFactor;
    dx += wallX * 2.1;
    dz += wallZ * 2.1;
    if (!this.dinner) {
      if (Math.abs(wallX) > .04) {
        if (!this.wallTurnX) {
          const toGoalZ = this.target.z - p.z;
          this.wallTurnX = Math.abs(p.z) > .35 ? -Math.sign(p.z)
            : Math.abs(toGoalZ) > .25 ? Math.sign(toGoalZ) : (Math.abs(hz) > .14 ? Math.sign(hz) : this.turnSign);
        }
        dz += Math.abs(wallX) * this.wallTurnX * 1.25;
      } else if (Math.abs(wallX) < .01) this.wallTurnX = 0;

      if (Math.abs(wallZ) > .04) {
        if (!this.wallTurnZ) {
          const toGoalX = this.target.x - p.x;
          this.wallTurnZ = Math.abs(toGoalX) > .28 ? Math.sign(toGoalX)
            : (Math.abs(p.x) > limits.x * .70 ? -Math.sign(p.x) : (Math.abs(hx) > .14 ? Math.sign(hx) : this.turnSign));
        }
        dx += Math.abs(wallZ) * this.wallTurnZ * .95;
      } else if (Math.abs(wallZ) < .01) this.wallTurnZ = 0;
    }
    vertical += Math.max(0, limits.bottom + .38 - p.y) * 2.1;
    vertical -= Math.max(0, p.y - (limits.top - .38)) * 2.1;

    let feedingPriority = Boolean(this.dinner);
    if (this.dinner) for (const entry of neighbours) {
      const other = entry.motion || entry;
      if (other === this || !other.dinner) continue;
      if (distance(pelletPosition(this.dinner), pelletPosition(other.dinner)) > .9) continue;
      const own = distance(p, pelletPosition(this.dinner)) + this.id * .0001;
      const peer = distance(other.position, pelletPosition(other.dinner)) + other.id * .0001;
      if (peer < own) feedingPriority = false;
    }
    const narrowTank = this.dinner ? 0 : clamp((3.0 - (bounds.x || 3.0)) / 1.4, 0, 1);
    let crowd = 0, localCrowd = 0, encounterRisk = 0, frontalRisk = 0, primary = null;
    let cushionX = 0, cushionY = 0, cushionZ = 0, preTail = 0;
    for (const neighbour of neighbours) {
      const other = neighbour.motion || neighbour;
      if (other === this) continue;
      const at = other.position || neighbour.group?.position;
      if (!at) continue;
      const nx = p.x - at.x, dy = p.y - at.y, nz = p.z - at.z;
      const d = Math.hypot(nx, dy, nz);
      const pairScale = this.scale + (other.scale || .82);
      if (this.collisionLimits && other.forward && other.velocity) {
        const encounter = this.encounters?.get(other) || predictFishEncounter(this, other);
        const clearance = feedingPriority ? .12 : (this.dinner ? .34 : .38 + narrowTank * .08);
        const risk = clamp((clearance - encounter.gap) / .60, 0, 1) * (1 - encounter.time / 4);
        if (risk > 0) {
          if (!primary || risk > primary.risk) primary = { ...encounter, risk };
          frontalRisk = Math.max(frontalRisk, risk * clamp(
            encounter.normal.x * hx + encounter.normal.z * hz, 0, 1));
          encounterRisk = Math.max(encounterRisk, risk);
        }
        // Preemptive squeeze-film tail compliance: yield the flexible caudal rays to nearby
        // water pressure before physical tail-to-body impact ever occurs.
        if ((encounter.tailA || (encounter.tail && !other.tailCollision)) && encounter.gap < .22 && encounter.time < .7) {
          const lat = -Math.sin(this.yaw) * encounter.normal.x + Math.cos(this.yaw) * encounter.normal.z;
          const flex = clamp(-lat * (.22 - encounter.gap) * 1.15 * (1 - encounter.time / .7), -.28, .28);
          if (Math.abs(flex) > Math.abs(preTail)) preTail = flex;
        }
        // Viscous 3D water-film cushion parts close neighbours smoothly before rigid collision.
        if (!this.dinner && d < 1.95 * pairScale) {
          const nowContact = encounter.time === 0 ? encounter : fishContact(this, other);
          const cushionRange = .26 + narrowTank * .06;
          if (nowContact.gap < cushionRange) {
            const push = clamp((cushionRange - nowContact.gap) / cushionRange, 0, 1) ** 1.5 * (.082 + narrowTank * .032);
            cushionX -= nowContact.normal.x * push;
            cushionY -= nowContact.normal.y * push * 1.15;
            cushionZ -= nowContact.normal.z * push;
          }
        }
      }
      const calmSpace = (this.dinner ? .78 : 1.28 + narrowTank * .22) * pairScale;
      if (d < calmSpace) localCrowd += (1 - d / calmSpace) ** 1.6;
      const personalSpace = (this.dinner ? .72 : .98 + narrowTank * .16) * pairScale;
      if (d >= personalSpace) continue;
      const strength = (1 - d / personalSpace) ** 2;
      const horizontal = Math.hypot(nx, nz);
      if (horizontal > .01) {
        dx += nx / horizontal * strength * (this.dinner ? .8 : .85 + narrowTank * .25);
        dz += nz / horizontal * strength * (this.dinner ? .8 : .85 + narrowTank * .25);
      } else {
        dx += -Math.sin(this.yaw) * this.turnSign * strength * .6;
        dz += Math.cos(this.yaw) * this.turnSign * strength * .6;
      }
      // 3D vertical parting: slip gracefully over/under close neighbours during normal cruising.
      if (!this.dinner) {
        const roomUp = clamp((limits.top - .28 - p.y) / .5, 0, 1);
        const roomDown = clamp((p.y - (limits.bottom + .28)) / .5, 0, 1);
        let vSign = Math.abs(dy) > .08 ? Math.sign(dy) : (this.id > other.id ? 1 : -1);
        if (vSign > 0 && roomUp < .15 && roomDown > .4) vSign = -1;
        else if (vSign < 0 && roomDown < .15 && roomUp > .4) vSign = 1;
        const vBias = vSign > 0 ? Math.max(.2, roomUp) : -Math.max(.2, roomDown);
        vertical += vBias * strength * (.92 + narrowTank * .55);
      }
      crowd = Math.max(crowd, strength);
    }
    if (Math.abs(preTail) > Math.abs(this.tailContact)) {
      this.tailContact = ease(this.tailContact, preTail, dt, 10);
    }
    if (primary) {
      if (this.dinner) {
        const passing = feedingPriority ? .75 : 1;
        dx += (-hz * 1.8 - primary.normal.x * 1.2) * primary.risk * passing;
        dz += (hx * 1.8 - primary.normal.z * 1.2) * primary.risk * passing;
        vertical -= primary.normal.y * primary.risk * .30;
      } else {
        const frontDot = primary.normal.x * hx + primary.normal.z * hz;
        const aheadWeight = clamp(.38 + frontDot * .85, .10, 1);
        const awayLeft = (-primary.normal.x + wallX * .85) * (-hz) + (-primary.normal.z + wallZ * .85) * hx;
        if (Math.abs(awayLeft) > .22) this.avoidSide = Math.sign(awayLeft);
        const lat = 1.45 * aheadWeight * this.avoidSide;
        dx += (-hz * lat - primary.normal.x * 1.15) * primary.risk;
        dz += (hx * lat - primary.normal.z * 1.15) * primary.risk;
        vertical -= primary.normal.y * primary.risk * (.62 + narrowTank * .38);
      }
    }
    const targetCalm = this.dinner
      ? 0
      : clamp(localCrowd * .48 + encounterRisk * .38 + this.contactPressure * .85, 0, 1);
    this.crowdCalm = ease(this.crowdCalm, targetCalm, dt, this.dinner ? 6.0 : (targetCalm > this.crowdCalm ? 4.2 : 1.5));
    if (!this.dinner && !this.socialIntent && this.nextWander !== Infinity && this.crowdCalm > .56) {
      this.nextWander = Math.min(this.nextWander, this.age + .45);
    }
    const blocked = feedingPriority ? 0 : Math.max(frontalRisk, this.contactPressure);
    const congested = !feedingPriority && (this.contactPressure > .16 || frontalRisk > .46 || (this.crowdCalm > .58 && encounterRisk > .24));
    this.blockedTime = clamp(this.blockedTime + (congested ? dt : -dt * 1.5), 0, 3);
    if (this.blockedTime > .65 && this.age >= this.nextYield) {
      this.yieldRoute = chooseOpenWater(this, limits, neighbours);
      const heading = this.yaw + clamp(angleDifference(Math.atan2(
        this.yieldRoute.z - p.z, this.yieldRoute.x - p.x), this.yaw), -1.4, 1.4);
      const reach = 1.5 * this.scale + .5;
      this.yieldRoute.x = clamp(p.x + Math.cos(heading) * reach, -limits.x + .1, limits.x - .1);
      this.yieldRoute.z = clamp(p.z + Math.sin(heading) * reach, limits.back + .1, limits.front - .1);
      this.yieldUntil = this.age + 3.4 + (this.id % 3) * .4;
      this.nextYield = this.yieldUntil + 1.2;
      this.blockedTime = 0;
    }
    const yielding = !feedingPriority && this.yieldRoute && this.age < this.yieldUntil;
    this.yielding = Boolean(yielding);
    if (yielding) {
      dx = this.yieldRoute.x - p.x;
      dz = this.yieldRoute.z - p.z;
      const length = Math.max(.01, Math.hypot(dx, dz));
      dx /= length; dz /= length;
      dx += wallX * 2; dz += wallZ * 2;
      if (primary) {
        dx -= primary.normal.x * primary.risk * .9;
        dz -= primary.normal.z * primary.risk * .9;
      }
      vertical = this.yieldRoute.y - p.y;
    }
    const wallInfluence = Math.min(1, Math.hypot(wallX, wallZ));
    const quietWander = this.dinner || poising ? 0 : this.steeringNoise * (1 - wallInfluence);
    const goalYaw = Math.hypot(dx, dz) > .01 ? Math.atan2(dz, dx) + quietWander : this.yaw;
    let yawError = angleDifference(goalYaw, this.yaw);
    if (Math.abs(yawError) > 2.65) yawError = Math.abs(yawError) * this.turnSign;
    else if (Math.abs(yawError) > .16) this.turnSign = Math.sign(yawError);
    const pitchLimit = this.dinner ? .50 : .23 + this.activity * .06;
    const rawPitch = clamp(Math.atan2(vertical, Math.max(horizontalDistance, .78)), -pitchLimit, pitchLimit);
    const mouthDistance = this.dinner ? distance(this.mouthPosition(), pelletPosition(this.dinner)) : Infinity;
    const swallowing = this.age < this.nextBite;
    const impulse = this.drive.update(dt, {
      age: this.age, yawError, pitchError: rawPitch - this.pitch, mouthDistance,
      wallFactor: wallSpeedFactor, encounter: encounterRisk, crowd, orbit: this.feedingOrbit, swallowing,
      social: this.dinner ? null : this.socialIntent,
    });
    const frozen = this.drive.state === 'notice_freeze', preparing = this.drive.state === 'c_start_prep';
    const turnAmount = Math.min(1, Math.abs(yawError) / 1.45);
    this.socialBlocked = wallSpeedFactor < .55 || encounterRisk > .45 || crowd > .42;
    // Gentle deceleration on turn entry, smoothly recovering to cruise speed as the spine uncoils.
    const turnMod = 1 - turnAmount * .20 + Math.min(.18, this.uncoilBoost * .45) * wallSpeedFactor * (1 - crowd * .75) * (1 - this.crowdCalm * .65);
    const spaceSpeedScale = this.dinner ? 1 : clamp(1 - narrowTank * .10 - this.crowdCalm * .22, .58, 1);
    let intentSpeed = this.cruiseSpeed * (1 + this.speedMood) * turnMod * spaceSpeedScale
      * (1 - crowd * .14) * wallSpeedFactor * (1 - encounterRisk * .30);
    if (!this.dinner) intentSpeed *= .84 + this.activity * .64;
    if (poising && !yielding && wallInfluence < .25) intentSpeed *= .24;
    intentSpeed *= 1 + impulse * 1.95;
    if (this.dinner && !yielding) {
      intentSpeed *= this.drive.attention > 0 ? 1 : 1.36;
      const approachCap = .08 * this.scale + Math.sqrt(2 * .14 * Math.max(0, mouthDistance - .20));
      if (!this.feedingOrbit) intentSpeed = Math.min(intentSpeed, approachCap);
    }
    if (swallowing) intentSpeed *= .38;
    if (frozen || preparing) intentSpeed *= .32;
    intentSpeed *= 1 - blocked * .58;
    const braking = clamp((this.speed - intentSpeed) / Math.max(.05, this.cruiseSpeed), 0, 1);
    const nearFood = this.dinner ? clamp((.9 - mouthDistance) / .9, 0, 1) : 0;
    this.finSpread = ease(this.finSpread, 1 + turnAmount * .48 + braking * (this.dinner ? 1.75 : .75)
      + nearFood * .75 + wallBraking * .95 + this.contactPressure * .45 + this.crowdCalm * .22 + (frozen ? .38 : 0) + (poising ? .28 : 0), dt, 5.5);

    // Bell-shaped, stroke-coupled head-led turning (never a flat constant-speed turntable):
    // High ceiling avoids trapezoidal rate-clipping; when tank space is narrow or neighbours gather,
    // turning softens smoothly into gentler, compact arcs instead of whipping tails into peers.
    const speedNorm = clamp(this.speed / Math.max(.06, this.cruiseSpeed), 0, 1.8);
    const pivotFloor = cfg.pivotAuthority ?? .78;
    const turnAuthority = pivotFloor + (1 - pivotFloor) * clamp(speedNorm, 0, 1.15);
    const spaceCalm = this.dinner ? 0 : clamp(narrowTank * .22 + this.crowdCalm * .46, 0, .62);
    const crowdRestraint = feedingPriority
      ? 1 - clamp(this.contactPressure * .45, 0, .35)
      : 1 - clamp(this.contactPressure * .58 + spaceCalm + crowd * .14 + encounterRisk * .14, 0, .68);
    const feedingAgility = this.dinner && !yielding ? 1.15 : 1;
    const tailPulse = .52 + .76 * Math.abs(Math.cos(this.phase - cfg.waveLength * .55)) ** 2;
    const pecPulse = .58 + .68 * Math.abs(Math.cos(this.pectoralPhase)) ** 2;
    const strokeTorque = turnAmount < .10 ? 1
      : lerp(tailPulse, pecPulse, clamp(cfg.pectoralDrive, 0, .85));
    const baseYawRate = (cfg.turnRate ?? 3.85) * this.profile.turnAgility * turnAuthority * crowdRestraint * feedingAgility;
    const safeTurn = wallSpeedFactor > .78 && encounterRisk < .24 && crowd < .26 && narrowTank < .35;
    const maximumYawRate = baseYawRate * (.70 + .30 * strokeTorque) * (frozen ? .22 : preparing && safeTurn ? 1.35 : 1);
    const shapedYawError = 1.65 * Math.tanh(yawError / 1.55);
    const omegaYaw = (cfg.turnOmega ?? 2.55) * this.profile.turnResponse
      * (.66 + .34 * crowdRestraint) * (preparing && safeTurn ? 1.35 : 1);
    const maxYawAccel = (cfg.turnAccel ?? 7.4) * this.profile.turnResponse
      * crowdRestraint * strokeTorque * (preparing && safeTurn ? 1.60 : 1);
    const yawDamping = 1.36 + (this.dinner ? 0 : narrowTank * .42 + this.crowdCalm * .68);
    this.yawAcceleration = clamp(
      omegaYaw ** 2 * shapedYawError * strokeTorque - yawDamping * omegaYaw * this.yawRate,
      -maxYawAccel, maxYawAccel,
    );
    this.yawRate = clamp(this.yawRate + this.yawAcceleration * dt, -maximumYawRate, maximumYawRate);
    this.yaw += this.yawRate * dt;

    const hovering = !this.feedingOrbit && !frozen && !preparing
      && (poising || (Math.abs(vertical) < .25 && this.speed < this.cruiseSpeed * .95));
    this.brakePitchOffset = ease(this.brakePitchOffset,
      braking * Math.max(0, this.finSpread - 1) * .09, dt, 6);
    // Subtle 3D swoop during strong turns prevents flat tabletop rotation.
    const turnSwoop = (!this.dinner && wallInfluence < .65 && this.crowdCalm < .55)
      ? Math.sin(this.age * 1.1 + this.id * 1.7) * clamp(Math.abs(this.yawRate) * .032, 0, .065) * (1 - this.crowdCalm) : 0;
    const desiredPitch = clamp(rawPitch * (hovering && !this.dinner ? .32 : 1) + this.brakePitchOffset + turnSwoop, -pitchLimit, pitchLimit);
    const omegaPitch = 2.85 * (this.dinner ? 1.15 : this.profile.heightResponse);
    this.pitchAcceleration = clamp(omegaPitch ** 2 * (desiredPitch - this.pitch)
      - 1.64 * omegaPitch * this.pitchRate, -.88, .88);
    this.pitchRate = clamp(this.pitchRate + this.pitchAcceleration * dt, -.52, .52);
    this.pitch += this.pitchRate * dt;
    const targetPitchBend = clamp((desiredPitch - this.pitch) * .55 + this.pitchRate * .26 + this.pitch * .22 - braking * .06, -.24, .24);
    this.pitchBend = ease(this.pitchBend, targetPitchBend, dt, 5.2);

    const previousBendMag = Math.abs(this.turnBend);
    const bendScale = this.dinner ? 1 : clamp(1 - narrowTank * .26 - this.crowdCalm * .36, .46, 1);
    const relaxBoost = clamp(this.contactPressure * 1.15 + this.crowdCalm * .45, 0, 1);
    this.turnAngles = this.turnFollow.update(this.yaw, this.speed, this.scale, dt, bendScale, relaxBoost);
    this.turnBend = this.turnAngles[this.turnAngles.length - 1];
    // Convert spine uncoiling at turn exit into a graceful forward propulsive surge.
    const uncoilRate = clamp((previousBendMag - Math.abs(this.turnBend)) / Math.max(dt, 1e-4), 0, 2.2);
    this.uncoilBoost = ease(this.uncoilBoost, uncoilRate * .24 * (1 - this.crowdCalm * .7), dt, 6.5);

    this.gaitTime -= dt;
    const waveLength = cfg.waveLength;
    const crossing = Math.floor((this.phase - waveLength) / Math.PI)
      !== Math.floor((this.phase + this.beat * dt - waveLength) / Math.PI);
    if (this.gaitTime <= 0 && crossing) {
      this.gliding = !this.gliding;
      const range = this.gliding ? cfg.glideDuration : cfg.strokeDuration;
      const calmGlideScale = this.gliding ? (1 + narrowTank * .15 + this.crowdCalm * .28) : (1 - narrowTank * .08 - this.crowdCalm * .18);
      this.gaitTime = (range[0] + this.gaitRandom() * (range[1] - range[0]))
        * (this.gliding ? this.profile.glideTime : this.profile.strokeTime) * calmGlideScale;
    }
    const quickStroke = cfg.baseBeat > 12;
    const crowdedCalm = !this.dinner && (this.crowdCalm > .32 || blocked > .22);
    const needTurnStroke = (!poising && !crowdedCalm) && (quickStroke ? turnAmount > .68 : turnAmount > .44);
    const activeStroke = !swallowing && !frozen && !preparing && !(poising && turnAmount < .35)
      && (!this.gliding || this.dinner || impulse > .1 || needTurnStroke || (!crowdedCalm && this.speed < this.cruiseSpeed * .18));
    const demand = clamp((intentSpeed - this.speed) / Math.max(.05, this.cruiseSpeed), 0, 1.15);
    const stallCalm = (!this.dinner && (this.crowdCalm > .22 || wallBraking > .28))
      ? clamp(.48 + (this.speed / Math.max(.08, this.cruiseSpeed)) * .75, .48, 1) : 1;
    const amplitudeCalm = this.dinner ? 1 : clamp((1 - narrowTank * .22 - this.crowdCalm * .44) * stallCalm, .22, 1);
    const strokeTarget = frozen || preparing ? .02
      : activeStroke ? (.76 + demand * .18 + turnAmount * .16 * amplitudeCalm + this.uncoilBoost * .30 * amplitudeCalm + impulse * .26)
        * amplitudeCalm * (1 - blocked * .65) : (poising ? .08 : .03);
    const omegaStroke = frozen ? 18 : activeStroke ? (quickStroke ? 26 : 6.2) + impulse * 4.5 : quickStroke ? 16 : 7.8;
    this.strokeRate += (omegaStroke ** 2 * (strokeTarget - this.stroke) - 2 * omegaStroke * this.strokeRate) * dt;
    this.stroke = clamp(this.stroke + this.strokeRate * dt, 0, 1.35);
    const relativeSpeed = this.speed / this.scale;
    const cadence = 1 + .065 * Math.sin(this.age * .83 + this.profile.breathPhase)
      + .038 * Math.sin(this.age * 1.41 + this.profile.breathPhase * 2);
    const beatCalm = this.dinner ? 1 : clamp(1 - narrowTank * .10 - this.crowdCalm * .20, .70, 1);
    this.beat = ease(this.beat, cfg.baseBeat
      * (activeStroke ? (1 + demand * .18 + turnAmount * .16 * amplitudeCalm + this.uncoilBoost * .22 + impulse * .58) * beatCalm : .40)
      * this.beatMultiplier * cadence, dt, quickStroke ? 24 : 7.2);
    this.phase += this.beat * dt;
    this.pectoralActivity = ease(this.pectoralActivity,
      clamp(1 - relativeSpeed / .44 + turnAmount * .55 * amplitudeCalm + Math.abs(this.turnBend) * .30 + braking * .35 + this.crowdCalm * .24 + narrowTank * .16 + (poising ? .45 : 0) + cfg.pectoralDrive * .45, .18, 1), dt, 5.2);
    this.pectoralPhase += dt * (Math.min(this.beat * .54, 3.8) + this.pectoralActivity * 2.0);
    this.finFlow = ease(this.finFlow, clamp(.16 + relativeSpeed * 1.7
      + Math.abs(this.yawRate) * .38, .16, 1.15), dt, 2.8);
    this.finPhase += dt * (1.6 + this.finFlow * 2.1);
    this.preparation = approach(this.preparation, this.drive.preparation
      * (Math.abs(yawError) > .08 ? Math.sign(yawError) : this.turnSign), dt * 4.6);
    const desiredWaveYaw = ease(this.waveYawError, yawError * crowdRestraint, dt, 3.2);
    this.waveYawError = approach(this.waveYawError, desiredWaveYaw, dt * 1.9);
    this.poseAngles = this.kinematics.update(dt, this.yaw, this.speed, this.scale,
      this.phase, this.stroke * this.undulation, this.turnAngles, this.waveYawError,
      this.preparation, this.tailContact);

    const bankLimit = cfg.bankLimit ?? .085;
    const targetRoll = Math.abs(this.yawRate) < 1e-7 ? 0
      : clamp(-this.yawRate * cfg.bankFactor, -bankLimit, bankLimit);
    const rollDelta = (targetRoll - this.roll) * (1 - Math.exp(-dt * 4.2));
    this.roll += clamp(rollDelta, -.095 * dt, .095 * dt);
    if (Math.abs(this.yawRate) < 1e-9 && Math.abs(this.roll) < 1e-11) this.roll = 0;

    const maxThrust = this.water.effectiveMass * this.water.metresPerUnit
      * ((quickStroke ? 1.48 : .38 + this.activity * .18 + Math.min(.12, this.uncoilBoost * .25)) + impulse * (quickStroke ? 1.05 : .95));
    const feedback = this.water.effectiveMass * this.water.metresPerUnit
      * clamp((intentSpeed - this.speed) * (.54 + impulse * .80), -.34, .25 + impulse * .65);
    const calmScull = !this.dinner ? clamp(narrowTank * .22 + this.crowdCalm * .38, 0, .46) : 0;
    const effectivePecDrive = Math.max(cfg.pectoralDrive, calmScull);
    const pectoralSwimming = effectivePecDrive > 0 && !frozen && !preparing && !swallowing;
    const pectoralGate = activeStroke ? 1 : (poising ? .22 : Math.max(cfg.glidePectoral ?? .34, calmScull * 1.15));
    const desiredThrust = activeStroke || pectoralSwimming
      ? clamp((this.water.dragForce(intentSpeed, this.finSpread) + feedback) / (quickStroke ? .102 : .31), 0, maxThrust * 2.1)
      * (activeStroke ? 1 : pectoralGate)
      * (1 - wallBraking * .58) * (1 - braking * .85) * (1 - blocked * .78) : 0;
    if (this.drive.burstStarted) this.thrust = Math.max(this.thrust, desiredThrust * .82);
    const thrustRate = activeStroke ? (quickStroke ? 26 : 8.5 + impulse * 3.5) : 6.5;
    this.thrust = ease(this.thrust, desiredThrust, dt, thrustRate);
    const tailDrive = activeStroke ? tailThrustPulse(this.phase, cfg)
      * strokeEfficiency(this.stroke, this.beat, cfg) : 0;
    const pectoralDrive = pectoralSwimming ? effectivePecDrive * pectoralGate
      * this.pectoralActivity ** 2 * (.15 + .85 * Math.abs(Math.cos(this.pectoralPhase)) ** 3) : 0;
    this.effectiveThrust = Math.min(maxThrust, this.thrust * (tailDrive + pectoralDrive));
    const cp = Math.cos(this.pitch);
    this.forward.x = Math.cos(this.yaw) * cp;
    this.forward.y = Math.sin(this.pitch);
    this.forward.z = Math.sin(this.yaw) * cp;
    const projected = this.inertialVelocity.x * this.forward.x + this.inertialVelocity.y * this.forward.y
      + this.inertialVelocity.z * this.forward.z;
    const transverse = Object.fromEntries(['x', 'y', 'z'].map(k =>
      [k, this.inertialVelocity[k] - projected * this.forward[k]]));
    const slipMag = Math.hypot(transverse.x, transverse.y, transverse.z);
    const decay = this.water.lateralDecay(slipMag, dt, this.finSpread, cfg.lateralDragMult);
    const longitudinalSpread = 1 + (this.finSpread - 1) * clamp(.45 + braking * .55, .45, 1);
    const previousSpeed = this.speed;
    this.speed = this.water.integrateSpeed(Math.max(0, projected), this.effectiveThrust, dt, longitudinalSpread);
    this.acceleration = (this.speed - previousSpeed) / dt;
    this.slipSpeed = slipMag * decay;
    this.hoverVelocity = ease(this.hoverVelocity, hovering ? clamp(vertical * .22, -.045, .045) : 0, dt, 4.5);
    for (const k of ['x', 'y', 'z']) this.inertialVelocity[k] = this.forward[k] * this.speed + transverse[k] * decay;
    this.inertialVelocity.y += (this.hoverVelocity - this.forward.y * this.speed)
      * (hovering ? 1 - Math.exp(-dt * 3.4) : 0);
    this.inertialVelocity.y -= braking * .009 * dt;
    const current = waterCurrentAt(p, this.age, limits, this.currentStrength);
    this.currentDrift.x = ease(this.currentDrift.x, current.x, dt, .8);
    this.currentDrift.y = ease(this.currentDrift.y, current.y, dt, .8);
    this.currentDrift.z = ease(this.currentDrift.z, current.z, dt, .8);
    this.currentDrift.x = clamp(this.currentDrift.x, (-limits.x - p.x) / .3, (limits.x - p.x) / .3);
    this.currentDrift.y = clamp(this.currentDrift.y, (limits.bottom - p.y) / .3, (limits.top - p.y) / .3);
    this.currentDrift.z = clamp(this.currentDrift.z, (limits.back - p.z) / .3, (limits.front - p.z) / .3);

    this.cushionVelocity.x = ease(this.cushionVelocity.x, clamp(cushionX, -.12, .12), dt, 7.5);
    this.cushionVelocity.y = ease(this.cushionVelocity.y, clamp(cushionY, -.11, .11), dt, 7.5);
    this.cushionVelocity.z = ease(this.cushionVelocity.z, clamp(cushionZ, -.12, .12), dt, 7.5);

    // During high-rate whip turns in open water, hydrodynamic lateral resistance braces the posterior flank/peduncle
    // against outward baseball-bat swing; dampen in narrow/crowded water so fish don't shove sideways into peers.
    const pivotCalm = (1 - narrowTank * .48) * (1 - this.crowdCalm * .78);
    const pivotArm = (cfg.pivotArm ?? .36) * this.scale * wallSpeedFactor * crowdRestraint * pivotCalm * (1 - clamp(this.contactPressure * 1.8, 0, .85));
    const pivotEngage = smooth(.85, 1.85, Math.abs(this.yawRate));
    const pivotSpeed = clamp(this.yawRate * pivotArm * pivotEngage, -.46, .46);
    const pivotVel = {
      x: -Math.sin(this.yaw) * cp * pivotSpeed,
      y: 0,
      z: Math.cos(this.yaw) * cp * pivotSpeed,
    };

    const wallRanges = { x: [-limits.x, limits.x], y: [limits.bottom, limits.top], z: [limits.back, limits.front] };
    for (const k of ['x', 'y', 'z']) {
      const desiredVel = this.inertialVelocity[k] + pivotVel[k] + this.cushionVelocity[k] + this.currentDrift[k];
      this.velocity[k] = clamp(desiredVel,
        (wallRanges[k][0] - p[k]) / Math.max(dt, .3), (wallRanges[k][1] - p[k]) / Math.max(dt, .3));
      if (this.velocity[k] !== desiredVel) {
        this.inertialVelocity[k] = this.velocity[k] - this.currentDrift[k];
      }
    }
    this.speed = Math.max(0, this.inertialVelocity.x * this.forward.x
      + this.inertialVelocity.y * this.forward.y + this.inertialVelocity.z * this.forward.z);
    p.x += this.velocity.x * dt;
    p.y += this.velocity.y * dt;
    p.z += this.velocity.z * dt;

    if (this.dinner) {
      const mouth = this.mouthPosition();
      if (distance(mouth, pelletPosition(this.dinner)) < .30 * this.scale + .07) {
        this.dinner.eaten = true;
        this.dinner = null;
        this.drive.notice(null);
        this.meals++;
        this.bite = 1;
        this.nextBite = this.age + .45 + this.drive.reactionDelay * .5;
        this.nextWander = 0;
      }
    }
  }
}
