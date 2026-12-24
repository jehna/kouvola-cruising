import { isLightScene } from '../atmosphere/sceneDetail'
import { evenlySpacedAngles, mix, planPoint, shell, smoothstep, type Arches, type Outline, type Point } from './corollaBody'

export const charadeWheels = { wheelbaseHalf: 1.17, wheelRadius: 0.28 }

const arches: Arches = { ...charadeWheels, radius: 0.325 }
const mesh = isLightScene ? { ringPoints: 180, archSnap: 0.07 } : { ringPoints: 400, archSnap: 0.032 }
const [deckRings, pillarRings, roofRings] = isLightScene ? [8, 8, 7] : [14, 18, 14]
const bodySquareness = { front: 5.4, rear: 7, spacing: 6 }
const cabinSquareness = 8
const halfExtents: [number, number] = [1.97, 0.8]

type Reach = Omit<Outline, 'squareness'>
type Profile = readonly (readonly [level: number, reach: number])[]
const frontBumper: Profile = [[0, 1.872], [0.06, 1.902], [0.14, 1.902], [0.2, 1.886], [0.5, 1.904], [0.53, 1.888], [0.72, 1.892], [0.745, 1.918], [0.9, 1.926], [0.97, 1.916], [1, 1.9]]
const frontPanel: Profile = [[0, 1.848], [0.7, 1.806], [0.88, 1.788], [1, 1.75]]
const rearBumper: Profile = [[0, 2.03], [0.14, 2.052], [0.53, 2.058], [0.72, 2.052], [0.745, 2.07], [0.9, 2.076], [0.97, 2.066], [1, 2.045]]
const rearPanel: Profile = [[0, 1.988], [0.7, 2], [0.88, 1.985], [1, 1.94]]
const bumperLevels = isLightScene ? [0, 0.1, 0.2, 0.35, 0.5, 0.53, 0.72, 0.745, 0.9, 1] : [0, 0.06, 0.14, 0.2, 0.28, 0.36, 0.44, 0.5, 0.53, 0.62, 0.72, 0.745, 0.82, 0.9, 0.97, 1]
const panelLevels = isLightScene ? [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.88, 1] : [0, 0.04, 0.12, 0.2, 0.28, 0.36, 0.44, 0.52, 0.6, 0.7, 0.78, 0.84, 0.88, 0.92, 0.96, 1]

function along(profile: Profile, level: number) {
  const next = Math.max(1, profile.findIndex(([at]) => at >= level))
  const [[from, start], [to, end]] = [profile[next - 1], profile[next]]
  return mix(start, end, (level - from) / (to - from))
}

const hoodStart = 0.74
const shoulderHeight = (x: number) => {
  if (x > hoodStart) return 0.908 - 0.243 * ((x - hoodStart) / 1.01) ** 1.2
  return 0.908 + 0.052 * smoothstep(-0.6, -1.6, x)
}
const sillHeight = (x: number) => 0.21 - 0.015 * smoothstep(1.4, 1.6, x) + 0.05 * smoothstep(-1.5, -1.9, x)
const bumperTop = (x: number) => mix(0.556, 0.49, smoothstep(-1.4, 1.4, x))

const bumperOutline = (level: number): Reach => ({
  front: along(frontBumper, level), rear: -along(rearBumper, level), halfWidth: 0.8075 - 0.04 * (1 - smoothstep(0, 0.7, level)),
})

const panelOutline = (level: number): Reach => ({
  front: along(frontPanel, level), rear: -along(rearPanel, level), halfWidth: 0.8075 - 0.052 * smoothstep(0.3, 1, level) ** 1.7,
})

const bodyPoint = (reach: Reach, angle: number) =>
  planPoint({ ...reach, squareness: Math.cos(angle) > 0 ? bodySquareness.front : bodySquareness.rear }, angle)

function deckRing(inward: number, angles: number[]) {
  const rim = panelOutline(1)
  const width = 1 - inward
  return angles.map((angle): Point => {
    const [x, z] = bodyPoint({ ...rim, halfWidth: rim.halfWidth * width }, angle)
    const crown = 0.014 + 0.018 * smoothstep(0.3, 0.8, x)
    const awayFromEnds = smoothstep(rim.rear, -1.6, x) * smoothstep(rim.front, 1.3, x)
    return [x, shoulderHeight(x) + (1 - width ** 3) * crown * awayFromEnds, z]
  })
}

function lowerBodyRings(angles: number[]): Point[][] {
  const ringAt = (outline: Reach, height: (x: number) => number) => angles.map((angle): Point => {
    const [x, z] = bodyPoint(outline, angle)
    return [x, height(x), z]
  })
  return [
    ...bumperLevels.map((level) => ringAt(bumperOutline(level), (x) => mix(sillHeight(x), bumperTop(x), level))),
    ...panelLevels.map((level) => ringAt(panelOutline(level), (x) => mix(bumperTop(x) + 0.006, shoulderHeight(x), level))),
    ...Array.from({ length: deckRings }, (_, i) => deckRing((i + 1) / deckRings, angles)),
  ]
}

const cabin = { base: 0.84, eaves: 1.352, crown: 0.062 }
const eavesHeight = (x: number) => cabin.eaves - 0.028 * ((x + 0.15) / 0.8) ** 2

function cabinOutline(t: number): Outline {
  return { front: mix(1.0, 0.13, t ** 0.95), rear: mix(-1.7, -1.04, t ** 1.12), halfWidth: mix(0.75, 0.585, t ** 1.15), squareness: cabinSquareness }
}

export const cabinHalfWidthGlsl = 'mix(0.75, 0.585, pow(clamp((p.y - 0.84) / 0.51, 0.0, 1.0), 1.15))'

function cabinRings(angles: number[]): Point[][] {
  const eaves = cabinOutline(1)
  const eavesAt = (angle: number) => planPoint(eaves, angle)[0]
  const pillars = Array.from({ length: pillarRings + 1 }, (_, i) => {
    const t = i / pillarRings
    return angles.map((angle): Point => {
      const [x, z] = planPoint(cabinOutline(t), angle)
      return [x, mix(cabin.base, eavesHeight(eavesAt(angle)), t), z]
    })
  })
  const centre = (eaves.front + eaves.rear) / 2
  const roof = Array.from({ length: roofRings }, (_, i) => {
    const inward = ((i + 1) / roofRings) ** 1.7
    return angles.map((angle): Point => {
      const [x, z] = planPoint(eaves, angle)
      return [centre + (x - centre) * (1 - inward), eavesHeight(x) + (cabin.crown + cabin.eaves - eavesHeight(x)) * Math.sqrt(1 - (1 - inward) ** 4), z * (1 - inward)]
    })
  })
  return [...pillars, ...roof]
}

export const charadeShells = () => ({
  lowerBody: shell(lowerBodyRings(evenlySpacedAngles(bodySquareness.spacing, mesh.ringPoints, halfExtents)), 0, mesh, arches),
  cabin: shell(cabinRings(evenlySpacedAngles(cabinSquareness, mesh.ringPoints, halfExtents)), 1, mesh, arches),
})
