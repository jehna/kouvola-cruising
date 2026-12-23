import type { Atmosphere } from '../atmosphere/summerNight'

export const augustEvening: Atmosphere = {
  sky: {
    zenith: '#2f5da8', horizon: '#ffc58a', sunGlow: '#ff9a45', afterglow: '#33262e', cloudLit: '#ffc4a0', cloudShade: '#7b8096', cloudCover: 0.5, brightness: 1.05, stars: 0,
    disc: { colour: '#ffb060', brightness: 12, hasCraters: false },
  },
  light: { colour: '#ffb878', intensity: 6, azimuth: 214, elevation: 17, backlight: [1, 1, 1], brightestCarGlint: 1000 },
  headlights: { power: 160, reach: 45 },
  skyLight: 1.2,
  fog: { colour: '#b79a94', density: 0.0009 },
  haze: { density: 0.0028, falloff: 0.05, colour: [0.31, 0.275, 0.285], towardLight: [1.35, 0.72, 0.34] },
  bloom: { strength: 0.42, threshold: 1.1 },
  exposure: 1.05,
}
