import { WaterResistance, waterCurrentAt } from './water-resistance.js';
import { predictFishEncounter } from './tank-physics.js';
import { TurnFollow } from './turn-follow.js';
import { SwimKinematics, bodyAngles, BODY_COUNT, skinPoint } from './swim-kinematics.js';
import { swimSpecies, tailThrustPulse, strokeEfficiency } from './swim-species.js';
import { SwimDrive } from './swim-drive.js';
import { chooseOpenWater, parallelRoutePenalty, landscapeActivity } from './swim-space.js';
import { createSwimIndividual } from './swim-individual.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const approach = (value, target, step) => value + clamp(target - value, -step, step);
const ease = (value, target, dt, rate) => value + (target - value) * (1 - Math.exp(-dt * rate));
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
    this.nextNoise = this.moodRandom() * 1.6;
    this.nextMood = 1 + this.moodRandom() * 5;
    this.yaw = phase;
    this.pitch = 0;
    this.roll = 0;
    this.yawRate = 0;
    this.pitchRate = 0;
    this.yawAcceleration = 0;
    this.pitchAcceleration = 0;
    this.turnSign = id % 2 ? 1 : -1;
    this.speed = .27 * scale;
    this.cruiseSpeed = (.32 + this.random() * .055) * scale * cruiseMultiplier * this.profile.speed;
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
    this.feedingRadius = .90 * scale + .25;
    const duration = speciesConfig.strokeDuration;
    this.gaitTime = (duration[0] + this.gaitRandom() * (duration[1] - duration[0])) * this.profile.strokeTime;
    this.gliding = false;
    this.stroke = .8;
    this.beat = speciesConfig.baseBeat;
    this.phase = phase + this.gaitRandom() * Math.PI * 2;
    this.pectoralPhase = this.gaitRandom() * Math.PI * 2;
    this.finPhase = this.profile.breathPhase;
    this.finFlow = .3;
    this.breath = Math.sin(this.profile.breathPhase);
    this.turnBend = 0;
    this.turnFollow = new TurnFollow(this.yaw);
    this.turnAngles = this.turnFollow.angles;
    this.age = 0;
    this.stepAccumulator = 0;
    this.contactPressure = 0;
    this.collisionLimits = null;
    this.kinematics = new SwimKinematics(this.yaw, speciesConfig);
    const rootHeading = this.yaw - bodyAngles(this.phase, this.stroke * this.undulation,
      [], 0, speciesConfig)[BODY_COUNT - 1];
    this.kinematics.previousRoot = rootHeading;
    this.kinematics.headings.fill(rootHeading);
    this.poseAngles = this.kinematics.update(1 / 120, this.yaw, this.speed, this.scale,
      this.phase, this.stroke * this.undulation, this.turnAngles);
    this.strokeRate = 0;
    this.pectoralActivity = .4;
    this.drive = new SwimDrive(individual.drive, id);
    this.nextBite = 0;
    this.bite = 0;
    this.meals = 0;
    this.previousRender = this.captureRender();
  }

  captureRender() {
    return {
      position: { ...this.position }, yaw: this.yaw, pitch: this.pitch, roll: this.roll,
      phase: this.phase, stroke: this.stroke, turnBend: this.turnBend,
      pectoralPhase: this.pectoralPhase, finSpread: this.finSpread,
      finPhase: this.finPhase, finFlow: this.finFlow,
      pectoralActivity: this.pectoralActivity, poseAngles: [...this.poseAngles],
      bite: this.bite, breath: this.breath,
    };
  }

  resetInterpolation() { this.previousRender = this.captureRender(); }

  mouthPosition() {
    const local = skinPoint(this.mouthLocal, this.poseAngles);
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
    const lerp = (x, y) => x + (y - x) * a;
    const result = {};
    for (const key of ['pitch', 'roll', 'phase', 'stroke', 'turnBend',
      'pectoralPhase', 'finPhase', 'finFlow', 'finSpread', 'pectoralActivity', 'bite', 'breath']) result[key] = lerp(before[key], this[key]);
    result.yaw = before.yaw + angleDifference(this.yaw, before.yaw) * a;
    result.position = Object.fromEntries(['x', 'y', 'z'].map(k => [k, lerp(before.position[k], this.position[k])]));
    result.poseAngles = this.poseAngles.map((v, i) => lerp(before.poseAngles[i], v));
    return result;
  }

  limits(bounds) {
    return this.collisionLimits || { x: Math.max(.8, bounds.x - .18), bottom: -.65, top: 2.3, back: -1.3, front: 1.9 };
  }

  chooseWaypoint(limits, neighbours = []) {
    const { position: p, random } = this;
    if (!this.cruiseGoal || this.age >= this.nextCruise || distance(p, this.cruiseGoal) < 1
      || parallelRoutePenalty(this, this.cruiseGoal, neighbours) > .65) {
      this.cruiseGoal = chooseOpenWater(this, limits, neighbours);
      const tripTime = distance(p, this.cruiseGoal) / Math.max(.15, this.cruiseSpeed) * 1.6;
      // Small burst-and-coast swimmers need time for their glide intervals to
      // finish a cross-tank route instead of replacing it halfway through.
      const coasting = this.speciesConfig.baseBeat > 12;
      this.nextCruise = this.age + ((16 + random() * 14) * this.profile.routeTime
        + this.activity * Math.min(coasting ? 110 : 55, tripTime * (coasting ? 2.5 : 1)));
    }
    const goal = this.cruiseGoal;
    const length = Math.min(5.5 + this.activity * 2,
      (2.3 + limits.x * .45 + random() * .8) * this.profile.pathLength * (1 + this.activity * .28)) * this.scale;
    const goalDistance = Math.hypot(goal.x - p.x, goal.z - p.z);
    let best = null, bestScore = -Infinity;
    // Choose a reachable corridor, favouring continued travel. Clipping random
    // destinations onto the same wall used to cause repetitive, near-static turns.
    for (const offset of [-2.6, -1.9, -1.2, -.7, -.35, 0, .35, .7, 1.2, 1.9, 2.6]) {
      const heading = this.yaw + offset + this.steeringNoise + (random() - .5) * .16;
      const hx = Math.cos(heading), hz = Math.sin(heading);
      const toX = hx > .001 ? (limits.x - .3 - p.x) / hx : hx < -.001 ? (-limits.x + .3 - p.x) / hx : Infinity;
      const toZ = hz > .001 ? (limits.front - .3 - p.z) / hz : hz < -.001 ? (limits.back + .3 - p.z) / hz : Infinity;
      const travel = Math.max(.05, Math.min(length, toX * .85, toZ * .85));
      const x = clamp(p.x + hx * travel, -limits.x + .2, limits.x - .2);
      const z = clamp(p.z + hz * travel, limits.back + .2, limits.front - .2);
      const clearance = Math.min(limits.x - Math.abs(x), z - limits.back, limits.front - z);
      const progress = goalDistance - Math.hypot(goal.x - x, goal.z - z);
      const score = travel * .55 + progress * 1.65 + Math.cos(offset) * this.profile.forwardBias
        + clearance * .25 - Math.abs(offset) * .08 + random() * .14
        - parallelRoutePenalty(this, { x, z }, neighbours) * 1.8;
      if (score > bestScore) { bestScore = score; best = { x, z }; }
    }
    this.target.x = best.x;
    this.target.z = best.z;
    this.target.y = clamp(goal.y, limits.bottom + .35, limits.top - .4);
    this.nextWander = this.age + (3.5 + random() * 3.5) * this.profile.routeTime;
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
    // Keep a pellet through a turn instead of snapping among nearby particles.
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
      // Spread attention across the falling particles instead of all six fish
      // pursuing one pellet and repeatedly blocking each other's approach.
      const claims = neighbours.filter((entry) => {
        const other = entry.motion || entry;
        return other !== this && other.dinner === pellet;
      }).length;
      const score = distance(this.position, p) + turn * .45 + claims * .8;
      if (score < bestScore) { bestScore = score; this.dinner = pellet; }
    }
    this.dinnerAge = 0;
    this.feedingOrbit = false;
    this.orbitSign = this.turnSign;
    this.drive.notice(this.dinner);
  }

  update(dt, bounds, neighbours = [], food = []) {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    // Fixed physics steps keep random decisions and forces consistent at 24–144 FPS.
    const step = 1 / 120;
    this.stepAccumulator += dt;
    const steps = Math.floor((this.stepAccumulator + 1e-10) / step);
    this.stepAccumulator = Math.max(0, this.stepAccumulator - steps * step);
    for (let i = 0; i < steps; i++) this.step(step, bounds, neighbours, food);
  }

  step(dt, bounds, neighbours, food) {
    this.previousRender = this.captureRender();
    this.age += dt;
    this.breath = Math.sin(this.age * this.profile.breathRate + this.profile.breathPhase);
    this.bite *= Math.exp(-dt * 7);
    this.contactPressure *= Math.exp(-dt * 3);
    this.activity = ease(this.activity, landscapeActivity(bounds), dt, 1.1);
    const limits = this.limits(bounds), p = this.position;
    if (this.age >= this.nextNoise) {
      this.steeringNoiseTarget = (this.moodRandom() - .5) * .36;
      this.nextNoise = this.age + .9 + this.moodRandom() * 2;
    }
    if (this.age >= this.nextMood) {
      this.speedMoodTarget = (this.moodRandom() - .5) * .30;
      this.nextMood = this.age + 3 + this.moodRandom() * 7;
    }
    this.steeringNoise = ease(this.steeringNoise, this.steeringNoiseTarget, dt, .55);
    this.speedMood = ease(this.speedMood, this.speedMoodTarget, dt, .4);
    this.findDinner(food, dt, neighbours);
    this.updateCoTravel(dt, neighbours);
    if (this.dinner) {
      this.cruiseGoal = null;
      const at = pelletPosition(this.dinner);
      this.target.x = clamp(at.x, -limits.x + .12, limits.x - .12);
      // Aim a little below a sinking pellet, rather than always chasing its
      // previous height. Static test/reference pellets have no sinking speed.
      const intercept = clamp(distance(p, at) / Math.max(.3, this.speed), 0, 1.8);
      this.target.y = clamp(at.y - (this.dinner.sinkSpeed || 0) * intercept, limits.bottom + .08, limits.top - .08);
      this.target.z = clamp(at.z, limits.back + .12, limits.front - .12);
      this.nextWander = 0;
    } else if (this.socialIntent) {
      Object.assign(this.target, this.socialIntent.target);
      this.nextWander = 0;
    } else if (this.age >= this.nextWander || (this.nextWander !== Infinity && distance(p, this.target) < .75)) {
      this.chooseWaypoint(limits, neighbours);
    }

    let dx = this.target.x - p.x, dz = this.target.z - p.z;
    const horizontalDistance = Math.hypot(dx, dz);
    if (horizontalDistance < .01) { dx = Math.cos(this.yaw); dz = Math.sin(this.yaw); }
    else { dx /= horizontalDistance; dz /= horizontalDistance; }
    let vertical = this.target.y - p.y;
    // Gain height on a broad approach instead of circling a pellet under the chin.
    if (this.dinner && horizontalDistance < 1.55 && Math.abs(vertical) > .34) this.feedingOrbit = true;
    if (!this.dinner || Math.abs(vertical) < .24) this.feedingOrbit = false;
    if (this.feedingOrbit && horizontalDistance > .01) {
      const outwardX = -dx, outwardZ = -dz;
      this.feedingRadius = ease(this.feedingRadius, .90 * this.scale + .25 + Math.min(.6, Math.abs(vertical) * .35), dt, .7);
      const radial = clamp((horizontalDistance - this.feedingRadius) * 1.6, -1, 1);
      dx = -outwardZ * this.orbitSign - outwardX * radial;
      dz = outwardX * this.orbitSign - outwardZ * radial;
    }

    // Sense walls ahead of the nose, leaving room for a slow, sweeping turn.
    const lookAhead = .55 * this.scale + this.speed * 2.8;
    const projectedX = p.x + Math.cos(this.yaw) * lookAhead;
    const projectedZ = p.z + Math.sin(this.yaw) * lookAhead;
    const margin = .46 * this.scale;
    const wallX = clamp(((-limits.x + margin) - projectedX) / margin, 0, 3)
      - clamp((projectedX - (limits.x - margin)) / margin, 0, 3);
    const wallZ = clamp(((limits.back + margin) - projectedZ) / margin, 0, 3)
      - clamp((projectedZ - (limits.front - margin)) / margin, 0, 3);
    const hx = Math.cos(this.yaw), hz = Math.sin(this.yaw);
    const clearanceX = hx > .001 ? (limits.x - p.x) / hx : hx < -.001 ? (-limits.x - p.x) / hx : Infinity;
    const clearanceZ = hz > .001 ? (limits.front - p.z) / hz : hz < -.001 ? (limits.back - p.z) / hz : Infinity;
    // Reduce propulsion while there is still space to shed speed through fin drag.
    // The final wall guard should rarely intervene, even in a narrow phone viewport.
    const wallSpeedFactor = clamp(Math.min(clearanceX, clearanceZ) / (.32 * this.scale + this.speed * 3.25), .24, 1);
    const wallBraking = 1 - wallSpeedFactor;
    dx += wallX * 2;
    dz += wallZ * 2;
    vertical += Math.max(0, limits.bottom + .38 - p.y) * 2;
    vertical -= Math.max(0, p.y - (limits.top - .38)) * 2;

    // Neighbours bias steering only. They cannot cancel forward speed or tip a fish.
    let crowd = 0, encounterRisk = 0;
    for (const neighbour of neighbours) {
      const other = neighbour.motion || neighbour;
      if (other === this) continue;
      const at = other.position || neighbour.group?.position;
      if (!at) continue;
      if (this.collisionLimits && other.forward && other.velocity) {
        const encounter = predictFishEncounter(this, other);
        const clearance = this.dinner ? .12 : .32;
        const risk = clamp((clearance - encounter.gap) / .60, 0, 1) * (1 - encounter.time / 4);
        if (risk > 0) {
          // Both fish pass on their own left; opposite headings select opposite lanes.
          const passing = this.dinner ? .75 : 1;
          dx += (-Math.sin(this.yaw) * 1.8 - encounter.normal.x * 1.2) * risk * passing;
          dz += (Math.cos(this.yaw) * 1.8 - encounter.normal.z * 1.2) * risk * passing;
          vertical -= encounter.normal.y * risk * .30;
          encounterRisk = Math.max(encounterRisk, risk);
        }
      }
      const nx = p.x - at.x, nz = p.z - at.z;
      const d = Math.hypot(nx, p.y - at.y, nz);
      const personalSpace = (this.dinner ? .72 : .88) * (this.scale + (other.scale || .82));
      if (d >= personalSpace) continue;
      const strength = (1 - d / personalSpace) ** 2;
      const horizontal = Math.hypot(nx, nz);
      if (horizontal > .01) {
        dx += nx / horizontal * strength * .8;
        dz += nz / horizontal * strength * .8;
      } else {
        dx += -Math.sin(this.yaw) * this.turnSign * strength * .6;
        dz += Math.cos(this.yaw) * this.turnSign * strength * .6;
      }
      crowd = Math.max(crowd, strength);
    }
    const quietWander = this.dinner ? 0 : this.steeringNoise * (1 - Math.min(1, Math.hypot(wallX, wallZ)));
    const goalYaw = Math.hypot(dx, dz) > .01 ? Math.atan2(dz, dx) + quietWander : this.yaw;
    let yawError = angleDifference(goalYaw, this.yaw);
    // A target directly behind has two equally short turns; don't alternate signs.
    if (Math.abs(yawError) > 2.75) yawError = Math.abs(yawError) * this.turnSign;
    else if (Math.abs(yawError) > .18) this.turnSign = Math.sign(yawError);
    const pitchLimit = this.dinner ? .44 : .13 + this.activity * .045;
    const rawPitch = clamp(Math.atan2(vertical, Math.max(horizontalDistance, .9)), -pitchLimit, pitchLimit);
    const mouthDistance = this.dinner ? distance(this.mouthPosition(), pelletPosition(this.dinner)) : Infinity;
    const swallowing = this.age < this.nextBite;
    const impulse = this.drive.update(dt, {
      age: this.age, yawError, pitchError: rawPitch - this.pitch, mouthDistance,
      wallFactor: wallSpeedFactor, encounter: encounterRisk, crowd, orbit: this.feedingOrbit, swallowing,
      social: this.dinner ? null : this.socialIntent,
    });
    const frozen = this.drive.state === 'notice_freeze', preparing = this.drive.state === 'c_start_prep';
    const turnAmount = Math.min(1, Math.abs(yawError) / 1.8);
    this.socialBlocked = wallSpeedFactor < .55 || encounterRisk > .45 || crowd > .42;
    let intentSpeed = this.cruiseSpeed * (1 + this.speedMood) * (1 - turnAmount * .28)
      * (1 - crowd * .16) * wallSpeedFactor * (1 - encounterRisk * .40);
    if (!this.dinner) intentSpeed *= 1 + this.activity * .30;
    intentSpeed *= 1 + impulse * 1.8;
    if (this.dinner) {
      intentSpeed *= this.drive.attention > 0 ? 1 : 1.30;
      const approachCap = .08 * this.scale + Math.sqrt(2 * .13 * Math.max(0, mouthDistance - .22));
      if (!this.feedingOrbit) intentSpeed = Math.min(intentSpeed, approachCap);
    }
    if (swallowing) intentSpeed *= .4;
    if (frozen || preparing) intentSpeed *= .35;
    const braking = clamp((this.speed - intentSpeed) / this.cruiseSpeed, 0, 1);
    const nearFood = this.dinner ? clamp((.9 - mouthDistance) / .9, 0, 1) : 0;
    this.finSpread = ease(this.finSpread, 1 + turnAmount * .35 + braking * (this.dinner ? 1.7 : .65)
      + nearFood * .75 + wallBraking * .95 + this.contactPressure * .45 + (frozen ? .35 : 0), dt, 5);
    // A bounded second-order orientation response, damping ratio .8.
    // Safety limits always take precedence over the C-start turn multiplier.
    const baseYawRate = Math.min(.58, .13 * this.profile.turnAgility / (this.speed + .055),
      this.speed / (.42 * this.scale + .10) + .15);
    const safeTurn = wallSpeedFactor > .88 && encounterRisk < .2 && crowd < .22;
    const maximumYawRate = baseYawRate * (frozen ? .25 : preparing && safeTurn ? 2.2 : 1);
    const omegaYaw = 1.25 * this.profile.turnResponse * (preparing ? 1.4 : 1);
    this.yawAcceleration = clamp(omegaYaw ** 2 * yawError - 1.6 * omegaYaw * this.yawRate, -.72, .72);
    this.yawRate = clamp(this.yawRate + this.yawAcceleration * dt, -maximumYawRate, maximumYawRate);
    this.yaw += this.yawRate * dt;

    const hovering = !this.feedingOrbit && !frozen && !preparing
      && Math.abs(vertical) < .25 && this.speed < this.cruiseSpeed * .95;
    this.brakePitchOffset = ease(this.brakePitchOffset,
      braking * Math.max(0, this.finSpread - 1) * .085, dt, 6);
    const desiredPitch = clamp(rawPitch * (hovering ? .25 : 1) + this.brakePitchOffset, -pitchLimit, pitchLimit);
    const omegaPitch = 2.1 * (this.dinner ? 1 : this.profile.heightResponse);
    this.pitchAcceleration = clamp(omegaPitch ** 2 * (desiredPitch - this.pitch)
      - 1.6 * omegaPitch * this.pitchRate, -.24, .24);
    this.pitchRate = clamp(this.pitchRate + this.pitchAcceleration * dt, -.19, .19);
    this.pitch += this.pitchRate * dt;
    this.turnAngles = this.turnFollow.update(this.yaw, this.speed, this.scale, dt);
    this.turnBend = this.turnAngles[this.turnAngles.length - 1];

    this.gaitTime -= dt;
    // Change gait only at the peduncle's centre crossing; amplitude and its
    // velocity then settle through a critically damped muscle envelope.
    const waveLength = this.speciesConfig.waveLength;
    const crossing = Math.floor((this.phase - waveLength) / Math.PI)
      !== Math.floor((this.phase + this.beat * dt - waveLength) / Math.PI);
    if (this.gaitTime <= 0 && crossing) {
      this.gliding = !this.gliding;
      const range = this.gliding ? this.speciesConfig.glideDuration : this.speciesConfig.strokeDuration;
      this.gaitTime = (range[0] + this.gaitRandom() * (range[1] - range[0]))
        * (this.gliding ? this.profile.glideTime : this.profile.strokeTime);
    }
    const activeStroke = !swallowing && !frozen && !preparing
      && (!this.gliding || this.dinner || impulse > .1 || this.speed < this.cruiseSpeed * .20);
    const demand = clamp((intentSpeed - this.speed) / this.cruiseSpeed, 0, 1);
    const strokeTarget = frozen || preparing ? .02
      : activeStroke ? .72 + demand * .16 + turnAmount * .08 + impulse * .24 : .025;
    const quickStroke = this.speciesConfig.baseBeat > 12;
    const omegaStroke = frozen ? 18 : activeStroke ? (quickStroke ? 24 : 6) + impulse * 4.5 : quickStroke ? 16 : 8;
    this.strokeRate += (omegaStroke ** 2 * (strokeTarget - this.stroke) - 2 * omegaStroke * this.strokeRate) * dt;
    this.stroke = clamp(this.stroke + this.strokeRate * dt, 0, 1.3);
    const relativeSpeed = this.speed / this.scale;
    // Small continuous cadence changes avoid metronomic strokes. They never
    // change the locomotion state, attention clock or independent random stream.
    const cadence = 1 + .045 * Math.sin(this.age * .83 + this.profile.breathPhase)
      + .025 * Math.sin(this.age * 1.37 + this.profile.breathPhase * 2);
    this.beat = ease(this.beat, this.speciesConfig.baseBeat
      * (activeStroke ? 1 + demand * .12 + impulse * .55 : .42) * this.beatMultiplier * cadence, dt, quickStroke ? 22 : 6);
    this.phase += this.beat * dt;
    this.pectoralActivity = ease(this.pectoralActivity,
      clamp(1 - relativeSpeed / .4 + turnAmount * .35 + this.speciesConfig.pectoralDrive * .45, .15, 1), dt, 4);
    this.pectoralPhase += dt * (Math.min(this.beat * .5, 3.2) + this.pectoralActivity * 1.4);
    this.finFlow = ease(this.finFlow, clamp(.15 + relativeSpeed * 1.6
      + Math.abs(this.yawRate) * .35, .15, 1), dt, 2.5);
    this.finPhase += dt * (1.5 + this.finFlow * 1.8);
    this.preparation = approach(this.preparation, this.drive.preparation
      * (Math.abs(yawError) > .1 ? Math.sign(yawError) : this.turnSign), dt * 5);
    this.waveYawError = approach(this.waveYawError, yawError, dt * 2.4);
    this.poseAngles = this.kinematics.update(dt, this.yaw, this.speed, this.scale,
      this.phase, this.stroke * this.undulation, this.turnAngles, this.waveYawError,
      this.preparation);
    // Tail strokes bend the spine; they do not rock the entire fish sideways.
    // Only sustained turning contributes a small, smoothly settled body bank.
    this.roll = ease(this.roll, clamp(-this.yawRate * this.speciesConfig.bankFactor, -.045, .045), dt, 3.5);

    const maxThrust = this.water.effectiveMass * this.water.metresPerUnit
      * ((quickStroke ? .70 : .20) + impulse * .70);
    const feedback = this.water.effectiveMass * this.water.metresPerUnit
      * clamp((intentSpeed - this.speed) * (.34 + impulse * .65), -.28, .12 + impulse * .48);
    const pectoralSwimming = this.speciesConfig.pectoralDrive > 0 && !frozen && !preparing && !swallowing;
    const desiredThrust = activeStroke || pectoralSwimming
      ? clamp((this.water.dragForce(intentSpeed, this.finSpread) + feedback) / (quickStroke ? .07 : .30), 0, maxThrust * 2)
      * (1 - wallBraking * .65) * (1 - braking * .85) : 0;
    // Release muscular readiness once preparation completes. Actual force still
    // passes through the stroke/fin action gate; momentum never receives a speed kick.
    if (this.drive.burstStarted) this.thrust = Math.max(this.thrust, desiredThrust * .75);
    this.thrust = ease(this.thrust, desiredThrust, dt, activeStroke ? 3 + impulse * 2 : 5);
    const tailDrive = activeStroke ? tailThrustPulse(this.phase, this.speciesConfig)
      * strokeEfficiency(this.stroke, this.beat, this.speciesConfig) : 0;
    const pectoralDrive = pectoralSwimming ? this.speciesConfig.pectoralDrive
      * this.pectoralActivity ** 2 * (.12 + .88 * Math.abs(Math.cos(this.pectoralPhase)) ** 3) : 0;
    this.effectiveThrust = Math.min(maxThrust, this.thrust * (tailDrive + pectoralDrive));
    const cp = Math.cos(this.pitch);
    this.forward.x = Math.cos(this.yaw) * cp;
    this.forward.y = Math.sin(this.pitch);
    this.forward.z = Math.sin(this.yaw) * cp;
    const projected = this.inertialVelocity.x * this.forward.x + this.inertialVelocity.y * this.forward.y
      + this.inertialVelocity.z * this.forward.z;
    const transverse = Object.fromEntries(['x', 'y', 'z'].map(k =>
      [k, this.inertialVelocity[k] - projected * this.forward[k]]));
    const decay = this.water.lateralDecay(Math.hypot(transverse.x, transverse.y, transverse.z),
      dt, this.finSpread, this.speciesConfig.lateralDragMult);
    const previousSpeed = this.speed;
    this.speed = this.water.integrateSpeed(Math.max(0, projected), this.effectiveThrust, dt, this.finSpread);
    this.acceleration = (this.speed - previousSpeed) / dt;
    this.slipSpeed = Math.hypot(transverse.x, transverse.y, transverse.z) * decay;
    this.hoverVelocity = ease(this.hoverVelocity, hovering ? clamp(vertical * .18, -.035, .035) : 0, dt, 4);
    for (const k of ['x', 'y', 'z']) this.inertialVelocity[k] = this.forward[k] * this.speed + transverse[k] * decay;
    // Pectoral lift is a small vertical force, independently regulated around level hover.
    this.inertialVelocity.y += (this.hoverVelocity - this.forward.y * this.speed)
      * (hovering ? 1 - Math.exp(-dt * 3) : 0);
    this.inertialVelocity.y -= braking * .009 * dt;
    const current = waterCurrentAt(p, this.age, limits, this.currentStrength);
    this.currentDrift.x = ease(this.currentDrift.x, current.x, dt, .8);
    this.currentDrift.y = ease(this.currentDrift.y, current.y, dt, .8);
    this.currentDrift.z = ease(this.currentDrift.z, current.z, dt, .8);
    // Residual flow also settles at the glass; its smoothing cannot carry a fish
    // across a boundary while the nose is nearly parallel to that boundary.
    this.currentDrift.x = clamp(this.currentDrift.x, (-limits.x - p.x) / .3, (limits.x - p.x) / .3);
    this.currentDrift.y = clamp(this.currentDrift.y, (limits.bottom - p.y) / .3, (limits.top - p.y) / .3);
    this.currentDrift.z = clamp(this.currentDrift.z, (limits.back - p.z) / .3, (limits.front - p.z) / .3);

    // Wall guard acts on the entire velocity, including residual sideways momentum.
    const wallRanges = { x: [-limits.x, limits.x], y: [limits.bottom, limits.top], z: [limits.back, limits.front] };
    for (const k of ['x', 'y', 'z']) {
      this.velocity[k] = clamp(this.inertialVelocity[k] + this.currentDrift[k],
        (wallRanges[k][0] - p[k]) / Math.max(dt, .3), (wallRanges[k][1] - p[k]) / Math.max(dt, .3));
      this.inertialVelocity[k] = this.velocity[k] - this.currentDrift[k];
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
