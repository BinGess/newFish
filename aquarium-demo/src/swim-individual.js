function hash(value) {
  let n = value >>> 0;
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return (n ^ (n >>> 16)) >>> 0;
}

function stream(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let n = Math.imul(state ^ (state >>> 15), state | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

// Identity separates even two same-species fish born with the same heading and
// random source. Independent channels keep route sampling from advancing gait,
// feeding or mood clocks; every channel advances only in simulation time.
export function createSwimIndividual(id, entropy) {
  const seed = hash(Math.floor(entropy * 4294967296) ^ Math.imul(id + 1, 0x9e3779b1));
  const profileRandom = stream(hash(seed ^ 0x51ed270b));
  const between = (a, b) => a + (b - a) * profileRandom();
  return {
    profile: Object.freeze({
      speed: between(.90, 1.14),
      turnResponse: between(.78, 1.22),
      turnAgility: between(.82, 1.14),
      forwardBias: between(.32, .78),
      pathLength: between(.82, 1.18),
      routeTime: between(.80, 1.22),
      heightResponse: between(.78, 1.22),
      beat: between(.90, 1.12),
      strokeTime: between(.78, 1.20),
      glideTime: between(.72, 1.25),
      parallelTolerance: between(3.5, 6.5),
      breathRate: between(2.3, 3.3),
      breathPhase: between(0, Math.PI * 2),
    }),
    route: stream(hash(seed ^ 0x1b873593)),
    gait: stream(hash(seed ^ 0x85ebca6b)),
    mood: stream(hash(seed ^ 0xc2b2ae35)),
    drive: stream(hash(seed ^ 0x27d4eb2f)),
    social: stream(hash(seed ^ 0x165667b1)),
  };
}
