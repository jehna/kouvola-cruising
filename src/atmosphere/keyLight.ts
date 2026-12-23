import { Color, Vector3 } from 'three'
import { summerNight, type Atmosphere } from './summerNight'

const radians = (degrees: number) => (degrees * Math.PI) / 180

export const lightDirection = new Vector3()
export const backlightTint = new Color()
export const brightestCarGlint = { value: summerNight.light.brightestCarGlint }

export function placeKeyLight(light: Atmosphere['light']) {
  const { azimuth, elevation, backlight } = light
  const [turn, rise] = [radians(azimuth), radians(elevation)]
  lightDirection.set(Math.sin(turn) * Math.cos(rise), Math.sin(rise), -Math.cos(turn) * Math.cos(rise))
  backlightTint.setRGB(...backlight)
  brightestCarGlint.value = light.brightestCarGlint
}

placeKeyLight(summerNight.light)
