// Pure data: physics and rendering share these profiles without importing models.
const profile = (values) => Object.freeze({
  linearWave: .06, quadWave: .25, bankFactor: .035,
  baseBeat: 5.2, pectoralDrive: 0, ...values,
  strokeDuration: Object.freeze(values.strokeDuration),
  glideDuration: Object.freeze(values.glideDuration),
});
const goldfish = profile({
  waveLength: 2.4, undulation: .85, headRecoil: .010,
  strokeDuration: [2.2, 3.8], glideDuration: [.8, 1.4],
  tailOmegaBase: 9.5, lateralDragMult: 3.5,
});
export const SWIM_SPECIES = Object.freeze({
  goldfish,
  ryukin: goldfish,
  vermilion: profile({ ...goldfish, headRecoil: .009, tailOmegaBase: 11 }),
  ink: profile({ ...goldfish, headRecoil: .009, tailOmegaBase: 10 }),
  angelfish: profile({
    waveLength: 3.2, undulation: .22, headRecoil: .004,
    strokeDuration: [1.2, 2.2], glideDuration: [1.5, 2.8],
    tailOmegaBase: 12, lateralDragMult: 8.5, baseBeat: 4.0, pectoralDrive: .72,
  }),
  neon: profile({
    waveLength: 5.8, undulation: 0.55, headRecoil: .004,
    strokeDuration: [.12, .25], glideDuration: [.65, 1.2],
    tailOmegaBase: 28, lateralDragMult: 4.2, baseBeat: 24,
  }),
  koi: profile({
    waveLength: 3.8, undulation: .72, headRecoil: .008,
    strokeDuration: [1.8, 3.2], glideDuration: [1.1, 2.0],
    tailOmegaBase: 15, lateralDragMult: 4.5, baseBeat: 5,
  }),
  glasscatfish: profile({
    waveLength: 4.8, undulation: .36, headRecoil: .003, bankFactor: .028,
    strokeDuration: [1.4, 2.4], glideDuration: [1.0, 1.9],
    tailOmegaBase: 16, lateralDragMult: 6.5, baseBeat: 6.8, pectoralDrive: .45,
  }),
  discus: profile({
    waveLength: 3.5, undulation: .16, headRecoil: .003, bankFactor: .025,
    strokeDuration: [1.3, 2.2], glideDuration: [1.8, 3.1],
    tailOmegaBase: 13, lateralDragMult: 9.0, baseBeat: 3.8, pectoralDrive: .82,
  }),
});
export const swimSpecies = (id) => SWIM_SPECIES[id] || goldfish;

// Displacement is sin(theta), so transverse speed (and thrust) peaks at cos(theta).
export function tailThrustPulse(phase, config = goldfish) {
  return .12 + .88 * Math.abs(Math.cos(phase - config.waveLength)) ** 3;
}

export function strokeEfficiency(stroke, beat, config = goldfish) {
  return Math.min(1.5, Math.max(0, stroke) ** 2 * (Math.max(0, beat) / config.baseBeat) ** 2);
}
