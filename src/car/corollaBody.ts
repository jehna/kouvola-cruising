import { BufferGeometry, Float32BufferAttribute } from 'three'
import { isLightScene } from '../atmosphere/sceneDetail'

export type Outline = { front: number; rear: number; halfWidth: number; squareness: number }
export type Point = readonly [number, number, number]

export const wheelbaseHalf = 1.2325
export const wheelRadius = 0.3

export type Arches = { wheelbaseHalf: number; wheelRadius: number; radius: number }
const corollaArches: Arches = { wheelbaseHalf, wheelRadius, radius: 0.345 }

export type Detail = 'hero' | 'parked'
const fullMesh = {
  hero: { wheelSides: 48, ringPoints: 560, sides: 48, deck: 22, pillars: 30, roof: 24, archSnap: 0.032 },
  parked: { wheelSides: 18, ringPoints: 190, sides: 18, deck: 7, pillars: 9, roof: 8, archSnap: 0.075 },
}
const lightMesh: typeof fullMesh = {
  hero: { wheelSides: 30, ringPoints: 280, sides: 26, deck: 11, pillars: 15, roof: 12, archSnap: 0.055 },
  parked: { wheelSides: 12, ringPoints: 100, sides: 12, deck: 4, pillars: 4, roof: 4, archSnap: 0.1 },
}
export const meshDetail = isLightScene ? lightMesh : fullMesh
type MeshDetail = (typeof meshDetail)[Detail]

export const smoothstep = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
const signedPower = (x: number, power: number) => Math.sign(x) * Math.abs(x) ** power

export function evenlySpacedAngles(squareness: number, ringPoints: number, [halfLength, halfWidth] = [2.05, 0.84]) {
  const samples = 20000
  const at = (i: number) => {
    const angle = (i / samples) * Math.PI * 2
    return [halfLength * signedPower(Math.cos(angle), 2 / squareness), halfWidth * signedPower(Math.sin(angle), 2 / squareness)]
  }
  const lengths = [0]
  for (let i = 1; i <= samples; i++) {
    const [[x1, z1], [x2, z2]] = [at(i - 1), at(i)]
    lengths.push(lengths[i - 1] + Math.hypot(x2 - x1, z2 - z1))
  }
  const angles: number[] = []
  let sample = 0
  for (let i = 0; i < ringPoints; i++) {
    const target = (i / ringPoints) * lengths[samples]
    while (lengths[sample + 1] < target) sample++
    angles.push((sample / samples) * Math.PI * 2)
  }
  return angles
}

export function planPoint({ front, rear, halfWidth, squareness }: Outline, angle: number) {
  const centre = (front + rear) / 2
  return [centre + ((front - rear) / 2) * signedPower(Math.cos(angle), 2 / squareness), halfWidth * signedPower(Math.sin(angle), 2 / squareness)] as const
}

const shoulderHeight = (x: number) => (x > 0.85 ? 0.93 - 0.2 * ((x - 0.85) / 1.1) ** 1.6 : 0.93)
const sillHeight = (x: number) => 0.2 - 0.035 * smoothstep(1.55, 1.8, x) - 0.02 * smoothstep(-1.6, -1.8, x)

function lowerBodyOutline(t: number): Outline {
  const bumper = 1 - smoothstep(0.44, 0.6, t)
  return {
    front: mix(1.95, 2.06, bumper) - 0.06 * smoothstep(0.7, 1, t) - 0.03 * (1 - smoothstep(0, 0.15, t)),
    rear: -mix(1.93, 2.04, bumper) + 0.04 * smoothstep(0.7, 1, t),
    halfWidth: 0.845 - 0.045 * (1 - smoothstep(0, 0.5, t)) - 0.075 * smoothstep(0.6, 1, t) ** 1.5 - 0.008 * smoothstep(0.63, 0.66, t),
    squareness: 5.2,
  }
}

function lowerBodyRings(angles: number[], { sides: sideRings, deck: deckRings }: MeshDetail): Point[][] {
  const sides = Array.from({ length: sideRings + 1 }, (_, i) => {
    const t = i / sideRings
    return angles.map((angle): Point => {
      const [x, z] = planPoint(lowerBodyOutline(t), angle)
      return [x, mix(sillHeight(x), shoulderHeight(x), t), z]
    })
  })
  const rim = lowerBodyOutline(1)
  const deck = Array.from({ length: deckRings }, (_, i) => {
    const inward = (i + 1) / deckRings
    const width = 1 - inward
    return angles.map((angle): Point => {
      const [x, z] = planPoint({ ...rim, halfWidth: rim.halfWidth * width }, angle)
      const hoodCrease = 0.012 * smoothstep(0.25, 0.32, inward) * smoothstep(0.7, 1, x)
      return [x, shoulderHeight(x) + 0.075 * (1 - width ** 2.4) * smoothstep(0.3, 0.9, x) * (1 - smoothstep(1.55, 2, x) * 0.55) + hoodCrease, z]
    })
  })
  return [...sides, ...deck]
}

const cabinBase = 0.86
const cabinEaves = 1.325

function cabinOutline(t: number): Outline {
  return {
    front: mix(1.06, 0.2, t ** 0.94),
    rear: mix(-1.93, -1.36, t ** 1.18),
    halfWidth: mix(0.772, 0.585, t ** 1.15),
    squareness: 8.5,
  }
}

export const cabinHalfWidthGlsl = 'mix(0.772, 0.585, pow(clamp((p.y - 0.86) / 0.465, 0.0, 1.0), 1.15))'

function cabinRings(angles: number[], { pillars: pillarRings, roof: roofRings }: MeshDetail): Point[][] {
  const pillars = Array.from({ length: pillarRings + 1 }, (_, i) => {
    const t = i / pillarRings
    return angles.map((angle): Point => {
      const [x, z] = planPoint(cabinOutline(t), angle)
      return [x, mix(cabinBase, cabinEaves, t), z]
    })
  })
  const eaves = cabinOutline(1)
  const centre = (eaves.front + eaves.rear) / 2
  const roof = Array.from({ length: roofRings }, (_, i) => {
    const inward = ((i + 1) / roofRings) ** 1.7
    return angles.map((angle): Point => {
      const [x, z] = planPoint(eaves, angle)
      return [centre + (x - centre) * (1 - inward), cabinEaves + 0.062 * Math.sqrt(1 - (1 - inward) ** 4), z * (1 - inward)]
    })
  })
  return [...pillars, ...roof]
}

function snapToWheelArch([x, y, z]: Point, archSnap: number, { wheelbaseHalf, wheelRadius, radius: archRadius }: Arches): Point {
  if (Math.abs(z) < 0.6) return [x, y, z]
  const axle = Math.sign(x) * wheelbaseHalf
  const distance = Math.hypot(x - axle, y - wheelRadius)
  const flare = 0.022 * (1 - smoothstep(archRadius, archRadius + 0.075, distance)) * Math.sign(z)
  if (distance < archRadius && distance > archRadius - archSnap) {
    const stretch = archRadius / distance
    return [axle + (x - axle) * stretch, wheelRadius + (y - wheelRadius) * stretch, z + flare]
  }
  return [x, y, z + (distance >= archRadius ? flare : 0)]
}

const isInsideArch = ([x, y, z]: Point, { wheelbaseHalf, wheelRadius, radius: archRadius }: Arches) =>
  Math.abs(z) > 0.6 && Math.hypot(x - Math.sign(x) * wheelbaseHalf, y - wheelRadius) < archRadius - 0.001

type ShellDetail = { ringPoints: number; archSnap: number }

export function shell(rings: Point[][], part: number, { ringPoints, archSnap }: ShellDetail, arches: Arches = corollaArches) {
  const points = rings.flat().map((point) => snapToWheelArch(point, archSnap, arches))
  const indices: number[] = []
  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let i = 0; i < ringPoints; i++) {
      const next = (i + 1) % ringPoints
      const [a, b, c, d] = [ring * ringPoints + i, ring * ringPoints + next, (ring + 1) * ringPoints + next, (ring + 1) * ringPoints + i]
      for (const triangle of [[a, d, b], [b, d, c]]) {
        if (!triangle.some((index) => isInsideArch(points[index], arches))) indices.push(...triangle)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(points.flat(), 3))
  geometry.setAttribute('part', new Float32BufferAttribute(new Array(points.length).fill(part), 1))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function corollaShells(detail: Detail) {
  const mesh = meshDetail[detail]
  return {
    lowerBody: shell(lowerBodyRings(evenlySpacedAngles(5.2, mesh.ringPoints), mesh), 0, mesh),
    cabin: shell(cabinRings(evenlySpacedAngles(8.5, mesh.ringPoints), mesh), 1, mesh),
  }
}
