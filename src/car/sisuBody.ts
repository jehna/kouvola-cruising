import { BoxGeometry, BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Shape, Vector2 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { isLightScene } from '../atmosphere/sceneDetail'
import { evenlySpacedAngles, planPoint, shell, type Arches, type Point } from './corollaBody'
import { sisuParts } from './sisuPaint'

type Spot = readonly [forward: number, up: number, right: number]

const noArches: Arches = { wheelbaseHalf: 0, wheelRadius: 0, radius: 0 }
const mesh = { ringPoints: isLightScene ? 80 : 132, archSnap: 0 }
const squareness = 13

const cabProfile = [
  { up: 1.4, front: 3.49, rear: 2.02, halfWidth: 1.18 }, { up: 1.45, front: 3.54, rear: 2.02, halfWidth: 1.2 }, { up: 1.62, front: 3.555, rear: 2.02, halfWidth: 1.205 },
  { up: 1.8, front: 3.56, rear: 2.02, halfWidth: 1.205 }, { up: 2, front: 3.55, rear: 2.02, halfWidth: 1.2 }, { up: 2.035, front: 3.53, rear: 2.02, halfWidth: 1.2 },
  { up: 2.05, front: 3.475, rear: 2.02, halfWidth: 1.195 }, { up: 2.14, front: 3.43, rear: 2.03, halfWidth: 1.185 }, { up: 2.4, front: 3.32, rear: 2.05, halfWidth: 1.16 },
  { up: 2.65, front: 3.215, rear: 2.07, halfWidth: 1.135 }, { up: 2.88, front: 3.12, rear: 2.09, halfWidth: 1.11 }, { up: 2.93, front: 3.09, rear: 2.1, halfWidth: 1.1 },
]
const roofRings = 8
const roofRise = 0.075

export function cabShell() {
  const angles = evenlySpacedAngles(squareness, mesh.ringPoints, [0.76, 1.2])
  const walls = cabProfile.map(({ up, front, rear, halfWidth }) => angles.map((angle): Point => {
    const [x, z] = planPoint({ front, rear, halfWidth, squareness }, angle)
    return [x, up, z]
  }))
  const { up: eaves, front, rear } = cabProfile[cabProfile.length - 1]
  const centre = (front + rear) / 2
  const roof = Array.from({ length: roofRings }, (_, i) => {
    const inward = ((i + 1) / roofRings) ** 2
    return walls[walls.length - 1].map(([x, , z]): Point => [centre + (x - centre) * (1 - inward), eaves + roofRise * Math.sqrt(1 - (1 - inward) ** 6), z * (1 - inward)])
  })
  return shell([...walls, ...roof], sisuParts.cab, mesh, noArches)
}

function asPart(geometry: BufferGeometry, part: number) {
  const loose = geometry.index ? geometry.toNonIndexed() : geometry
  loose.deleteAttribute('uv')
  loose.clearGroups()
  return loose.setAttribute('part', new Float32BufferAttribute(new Array(loose.attributes.position.count).fill(part), 1))
}

const block = ([length, height, width]: Spot, [x, y, z]: Spot, part: number = sisuParts.bodywork) =>
  asPart(new BoxGeometry(length, height, width).translate(x, y, z), part)

const fenderOutline = [[2.9, 1.02], [2.66, 1.62], [1.84, 1.62], [1.58, 1.3], [1.49, 0.8]]
const fenderInside = [[1.55, 0.8], [1.63, 1.27], [1.87, 1.56], [2.62, 1.56], [2.83, 1.02]]

function fender(side: number) {
  const outline = new Shape([...fenderOutline, ...fenderInside].map(([x, y]) => new Vector2(x, y)))
  return asPart(new ExtrudeGeometry(outline, { depth: 0.46, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.02, bevelSegments: 1 }).translate(0, 0, side > 0 ? 0.8 : -1.26), sisuParts.bodywork)
}

export const bed = { front: 1.34, rear: -3.82, floor: 1.3, sideTop: 2.28, halfWidth: 1.26 }

function bedBoards() {
  const middle = (bed.front + bed.rear) / 2
  const length = bed.front - bed.rear
  const height = bed.sideTop - bed.floor
  const posts = [bed.front - 0.03, middle, bed.rear + 0.03].flatMap((x) => [-1, 1].map((side) => block([0.09, height + 0.14, 0.06], [x, bed.floor + height / 2 - 0.04, side * (bed.halfWidth + 0.01)])))
  return [block([length, height, bed.halfWidth * 2], [middle, bed.floor + height / 2, 0]), ...posts]
}

const cheeks = (side: number) => [
  block([0.44, 0.4, 0.1], [3.06, 1.23, side * 1.13]),
  block([0.3, 0.3, 0.42], [3.44, 0.86, side * 0.98]),
  block([0.05, 0.12, 0.2], [3.585, 0.87, side * 0.98], sisuParts.headlamp),
  block([0.05, 0.17, 0.13], [3.56, 1.24, side * 1.105], sisuParts.indicator),
  block([0.05, 0.1, 0.26], [-3.9, 0.98, side * 1.02], sisuParts.tailLamp),
  block([0.05, 0.1, 0.11], [-3.9, 0.98, side * 0.82], sisuParts.indicator),
]

export const bodywork = () => mergeGeometries([
  ...[1, -1].flatMap((side) => [fender(side), ...cheeks(side)]),
  ...bedBoards(),
  block([0.3, 0.3, 1.6], [3.44, 0.86, 0]),
])

const hoops = 4
const stationsPerHoop = 5
const pointsAcross = 26

function canvasPoint(x: number, sag: number, across: number): Point {
  const angle = Math.PI * across
  const rise = Math.max(0, Math.sin(angle)) ** 0.42
  const width = (bed.halfWidth + 0.02 - sag * 0.7 * rise) * Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** 0.22
  return [x, 2.14 + (1.06 - sag) * rise, width]
}

export function canvasCover() {
  const stations = hoops * stationsPerHoop
  const rows = Array.from({ length: stations + 1 }, (_, i) => {
    const betweenHoops = Math.sin(Math.PI * ((i % stationsPerHoop) / stationsPerHoop))
    const x = bed.front - 0.01 + ((bed.rear - bed.front) * i) / stations
    return Array.from({ length: pointsAcross + 1 }, (_, j) => canvasPoint(x, betweenHoops * 0.05, j / pointsAcross))
  })
  const [front, rear] = [rows[0], rows[stations]]
  const endCap = (rim: Point[]) => [rim, rim.map(([x, , z]): Point => [x, 2.16, z])]
  return mergeGeometries([surface(rows), surface(endCap(front).reverse()), surface(endCap(rear))])
}

function surface(rows: Point[][]) {
  const across = rows[0].length
  const indices = rows.slice(1).flatMap((_, row) => rows[0].slice(1).flatMap((_, i) => {
    const [a, b] = [row * across + i, (row + 1) * across + i]
    return [a, a + 1, b, a + 1, b + 1, b]
  }))
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(rows.flat(2), 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
