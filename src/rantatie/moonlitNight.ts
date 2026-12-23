import type { Atmosphere } from '../atmosphere/summerNight'

export const moonlitNight: Atmosphere = {
  sky: {
    zenith: '#0b1838', horizon: '#3a5480', sunGlow: '#33466c', afterglow: '#6b4038', cloudLit: '#566a92', cloudShade: '#131b33', cloudCover: 0.47, brightness: 1, stars: 1,
    disc: { colour: '#fff0d2', brightness: 1.25, hasCraters: true },
  },
  light: { colour: '#a9c3ff', intensity: 1.15, azimuth: 162, elevation: 10, backlight: [0.22, 0.6, 1.5], brightestCarGlint: 0.32 },
  headlights: { power: 1100, reach: 75 },
  skyLight: 1.5,
  fog: { colour: '#26344f', density: 0.0014 },
  haze: { density: 0.0115, falloff: 0.42, colour: [0.05, 0.075, 0.13], towardLight: [0.15, 0.2, 0.3] },
  bloom: { strength: 0.42, threshold: 1.1 },
  exposure: 1.3,
}
