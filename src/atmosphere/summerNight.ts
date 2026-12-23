type LinearColour = [red: number, green: number, blue: number]

export type Sky = {
  zenith: string; horizon: string; sunGlow: string; afterglow: string; cloudLit: string; cloudShade: string; cloudCover: number; brightness: number; stars: number
  disc: { colour: string; brightness: number; hasCraters: boolean }
}

export type Atmosphere = {
  sky: Sky
  light: { colour: string; intensity: number; azimuth: number; elevation: number; backlight: LinearColour; brightestCarGlint: number }
  headlights: { power: number; reach: number }
  skyLight: number
  fog: { colour: string; density: number }
  haze: { density: number; falloff: number; colour: LinearColour; towardLight: LinearColour }
  bloom: { strength: number; threshold: number }
  exposure: number
}

export const summerNight: Atmosphere = {
  sky: {
    zenith: '#1d3a78', horizon: '#f7a468', sunGlow: '#ff6a2a', afterglow: '#000000', cloudLit: '#ff9a80', cloudShade: '#39406e', cloudCover: 0.54, brightness: 1, stars: 0,
    disc: { colour: '#ff6a2a', brightness: 9, hasCraters: false },
  },
  light: { colour: '#ff9a62', intensity: 4.4, azimuth: 303, elevation: 8, backlight: [1, 1, 1], brightestCarGlint: 1000 },
  headlights: { power: 70, reach: 42 },
  skyLight: 1.25,
  fog: { colour: '#7d6478', density: 0.0032 },
  haze: { density: 0.0036, falloff: 0.085, colour: [0.2, 0.125, 0.215], towardLight: [1.25, 0.52, 0.23] },
  bloom: { strength: 0.42, threshold: 1.1 },
  exposure: 1.15,
}
