import { isLightScene } from '../atmosphere/sceneDetail'
import { evenlySpacedAngles, mix, planPoint, shell, smoothstep, type Arches, type Outline, type Point } from './corollaBody'

export const charadeWheels = { wheelbaseHalf: 1.17, wheelRadius: 0.28 }

const arches: Arches = { ...charadeWheels, radius: 0.325 }
const mesh = isLightScene ? { ringPoints: 160, archSnap: 0.07 } : { ringPoints: 260, archSnap: 0.04 }
const [sideRings, deckRings, pillarRings, roofRings] = isLightScene ? [18, 7, 8, 7] : [30, 12, 14, 12]
const bodySquareness = 5
const cabinSquareness = 8
const halfExtents: [number, number] = [1.97, 0.8]

const hoodStart = 0.76
const shoulderHeight = (x: number) => {
  if (x > hoodStart) return 0.905 - 0.205 * ((x - hoodStart) / 1.09) ** 1.3
  return 0.905 + 0.055 * smoothstep(-0.6, -1.6, x) + 0.012 * smoothstep(-1.78, -1.95, x)
}
const sillHeight = (x: number) => 0.21 - 0.015 * smoothstep(1.4, 1.6, x) + 0.05 * smoothstep(-1.5, -1.9, x)

function lowerBodyOutline(t: number): Outline {
  const [frontBumper, rearBumper] = [1 - smoothstep(0.57, 0.62, t), 1 - smoothstep(0.44, 0.49, t)]
  return {
    front: mix(1.845, 1.92, frontBumper) - 0.05 * smoothstep(0.75, 1, t) - 0.03 * (1 - smoothstep(0, 0.2, t)),
    rear: -mix(2, 2.075, rearBumper) + 0.03 * smoothstep(0.75, 1, t) + 0.03 * (1 - smoothstep(0, 0.2, t)),
    halfWidth: 0.8075 - 0.045 * (1 - smoothstep(0, 0.4, t)) - 0.05 * smoothstep(0.6, 1, t) ** 1.6,
    squareness: bodySquareness,
  }
}

function lowerBodyRings(angles: number[]): Point[][] {
  const sides = Array.from({ length: sideRings + 1 }, (_, i) => {
    const t = i / sideRings
    return angles.map((angle): Point => {
      const [x, z] = planPoint(lowerBodyOutline(t), angle)
      return [x, mix(sillHeight(x), shoulderHeight(x), t), z]
    })
  })
  const rim = lowerBodyOutline(1)
  const deck = Array.from({ length: deckRings }, (_, i) => {
    const width = 1 - (i + 1) / deckRings
    return angles.map((angle): Point => {
      const [x, z] = planPoint({ ...rim, halfWidth: rim.halfWidth * width }, angle)
      return [x, shoulderHeight(x) + (1 - width ** 3) * (0.014 + 0.018 * smoothstep(0.3, 0.8, x) * (1 - smoothstep(1.4, 1.85, x))), z]
    })
  })
  return [...sides, ...deck]
}

const cabin = { base: 0.84, eaves: 1.35, crown: 0.068 }

function cabinOutline(t: number): Outline {
  return { front: mix(1.0, 0.13, t ** 0.95), rear: mix(-1.69, -1.02, t ** 1.1), halfWidth: mix(0.75, 0.585, t ** 1.15), squareness: cabinSquareness }
}

export const cabinHalfWidthGlsl = 'mix(0.75, 0.585, pow(clamp((p.y - 0.84) / 0.51, 0.0, 1.0), 1.15))'

function cabinRings(angles: number[]): Point[][] {
  const pillars = Array.from({ length: pillarRings + 1 }, (_, i) => {
    const t = i / pillarRings
    return angles.map((angle): Point => {
      const [x, z] = planPoint(cabinOutline(t), angle)
      return [x, mix(cabin.base, cabin.eaves, t), z]
    })
  })
  const eaves = cabinOutline(1)
  const centre = (eaves.front + eaves.rear) / 2
  const roof = Array.from({ length: roofRings }, (_, i) => {
    const inward = ((i + 1) / roofRings) ** 1.7
    return angles.map((angle): Point => {
      const [x, z] = planPoint(eaves, angle)
      return [centre + (x - centre) * (1 - inward), cabin.eaves + cabin.crown * Math.sqrt(1 - (1 - inward) ** 4), z * (1 - inward)]
    })
  })
  return [...pillars, ...roof]
}

export const charadeShells = () => ({
  lowerBody: shell(lowerBodyRings(evenlySpacedAngles(bodySquareness, mesh.ringPoints, halfExtents)), 0, mesh, arches),
  cabin: shell(cabinRings(evenlySpacedAngles(cabinSquareness, mesh.ringPoints, halfExtents)), 1, mesh, arches),
})
