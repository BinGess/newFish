const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Short muscular impulses, not a permanent feeding speed multiplier.
// All timers advance in simulation time, so pause/background freezes attention.
export class SwimDrive {
  constructor(random, id) {
    this.random = random;
    this.temperament = .85 + ((id * .61803398875) % 1) * .3;
    this.freezeDuration = .12 + ((id * .38196601125) % 1) * .13;
    this.prepDuration = .08 + ((id * .61803398875) % 1) * .06;
    this.reactionDelay = this.freezeDuration + this.prepDuration;
    this.target = null;
    this.attention = 0;
    this.cooldown = 0;
    this.remaining = 0;
    this.kind = 'cruise';
    this.state = 'cruise';
    this.effort = 0;
    this.nextDart = 10 + random() * 12;
    this.stage = 'cruise';
    this.preparation = 0;
    this.burstStarted = false;
  }

  notice(target) {
    if (target === this.target) return;
    this.target = target;
    this.attention = target ? this.reactionDelay : 0;
    this.remaining = 0;
    this.stage = target ? 'notice_freeze' : 'cruise';
    this.preparation = 0;
    // Changing pellets cannot reset recovery and cause endless full-power kicks.
  }

  update(dt, { age, yawError, pitchError, mouthDistance, wallFactor,
    encounter, crowd, orbit, swallowing, social = null }) {
    if (!(dt > 0)) return this.effort;
    this.burstStarted = false;
    this.attention = Math.max(0, this.attention - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.remaining = Math.max(0, this.remaining - dt);
    const aligned = Math.abs(yawError) < .55 && Math.abs(pitchError) < .30;
    const safe = wallFactor > .88 && encounter < .20 && crowd < .22;
    const close = mouthDistance < .85;
    if (!safe || !aligned || close || orbit || swallowing || !this.target && this.kind === 'feeding') {
      this.remaining = 0;
    }
    const eligible = this.target && aligned && safe && !close && !orbit && !swallowing;
    if (this.target && this.attention > this.prepDuration && !swallowing) {
      this.stage = 'notice_freeze';
    } else if (this.target && this.attention > 0 && !swallowing && safe && !close && !orbit) {
      this.stage = 'c_start_prep';
    } else if (this.stage === 'c_start_prep' && !this.attention) {
      this.stage = eligible && !this.cooldown ? 'burst' : 'pursue';
      if (this.stage === 'burst') {
        this.kind = 'feeding';
        this.remaining = 1.05 + this.random() * .45;
        this.cooldown = this.remaining + 1.0 + this.random() * .7;
        this.burstStarted = true;
      }
    } else if (eligible && !this.attention && !this.cooldown && !this.remaining) {
      // A fish which first had to turn/brake prepares only once it has a safe lane.
      this.attention = this.prepDuration;
      this.stage = 'c_start_prep';
    } else if (!this.target && !social && !swallowing && age >= this.nextDart) {
      this.nextDart = age + 12 + this.random() * 14;
      if (aligned && safe && !this.cooldown) {
        this.kind = 'explore';
        this.remaining = .65 + this.random() * .35;
        this.cooldown = 3;
      }
    }
    if (social) this.remaining = 0;
    if (this.target && this.attention <= this.prepDuration && (!safe || close || orbit || swallowing)) {
      this.attention = 0;
      this.stage = 'pursue';
    }
    const preparing = this.stage === 'c_start_prep' && this.attention > 0;
    this.preparation = preparing ? Math.sin(Math.PI * clamp(1 - this.attention / this.prepDuration, 0, 1)) : 0;
    const frozen = this.stage === 'notice_freeze' && this.attention > this.prepDuration;
    const desired = frozen || preparing ? 0 : !this.target && social && safe && aligned && !swallowing ? social.effort
      : this.remaining > 0 ? (this.kind === 'feeding' ? this.temperament : .32) : 0;
    this.effort += (desired - this.effort) * (1 - Math.exp(-dt * (desired > this.effort ? 5 : 7)));
    this.state = swallowing ? 'swallow' : this.target
      ? frozen ? 'notice_freeze' : preparing ? 'c_start_prep' : close ? 'approach'
        : this.remaining > 0 ? 'burst' : 'pursue'
      : social ? social.role : this.remaining > 0 ? 'dart' : 'cruise';
    return this.effort;
  }
}
