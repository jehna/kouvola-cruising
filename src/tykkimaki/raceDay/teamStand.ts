import { BackSide, Group, Mesh, type Object3D } from 'three'
import { paintedPanel } from '../../kouvola/facade'
import { along, spanLength, toWorld, type MapPoint } from '../../kouvola/map'
import type { Land } from '../land'
import { aluminium, ball, block, capsule, chrome, cloth, lathe, looseTyre, memoized, mesh, paint, placeOn, plastic, rod, rubber, sheet, tube, warmBulb, workLight, write, type Point } from './parts'
import { canopySize, type Team, type TeamStand } from './plan'

const { width, depth } = canopySize
const [eaves, rise, valance] = [2.42, 1.25, 0.34]
const billow = (metre: number, strength: number) => Math.sin(metre * 5.2) * strength + Math.sin(metre * 2.1 + 1) * strength * 0.7

function roofHeight(x: number, z: number) {
  const inFromEdge = Math.min((width / 2 - Math.abs(x)) / (depth / 2), 1 - Math.abs(z) / (depth / 2), 1)
  return rise * (inFromEdge ** 1.22 - 0.05 * Math.sin(inFromEdge * Math.PI) * (1 + Math.sin(x * 3) * 0.4))
}

const teamCloth = (team: Team, size: { width: number; height: number }, print: (pen: CanvasRenderingContext2D) => void) => {
  const printed = paintedPanel({ ...size, pixelsPerMetre: 90 }, (wall, glow) => {
    glow.globalAlpha = 0.06
    for (const pen of [wall, glow]) {
      pen.fillStyle = team.canopy
      pen.fillRect(0, 0, size.width, size.height)
      print(pen)
    }
  }, { roughness: 0.82 })
  return printed
}

const valancePrint = memoized((team: Team) => teamCloth(team, { width, height: valance }, (pen) => {
  pen.fillStyle = team.accent
  pen.fillRect(0, valance - 0.045, width, 0.045)
  pen.fillStyle = team.ink
  write(pen, team.name, { x: width / 2, y: valance * 0.45, size: 0.2, width: 3.4 })
  for (const x of [0.9, width - 0.9]) write(pen, 'RALLICROSS', { x, y: valance * 0.45, size: 0.1, width: 1.2 })
}))

const backdropPrint = memoized((team: Team) => teamCloth(team, { width, height: 2.2 }, (pen) => {
  pen.fillStyle = team.accent
  pen.beginPath()
  for (const [x, y] of [[0, 2.2], [0, 1.55], [2.6, 1.35], [6, 1.75], [6, 2.2]]) pen.lineTo(x, y)
  pen.fill()
  pen.globalAlpha *= 0.55
  pen.beginPath()
  for (const [x, y] of [[0, 1.45], [2.6, 1.25], [6, 1.65], [6, 1.58], [2.6, 1.12], [0, 1.32]]) pen.lineTo(x, y)
  pen.fill()
  pen.globalAlpha /= 0.55
  pen.fillStyle = team.ink
  write(pen, team.name, { x: width / 2, y: 0.72, size: 0.62, width: width * 0.88, font: '"Kaushan Script"' })
}))

const liningCloth = memoized((colour: string) => Object.assign(cloth(colour).clone(), { side: BackSide }))

function canopy(team: Team): Object3D[] {
  const roofCloth = cloth(team.canopy)
  const roof = sheet(36, 26, (u, v) => {
    const [x, z] = [(u - 0.5) * width, (0.5 - v) * depth]
    return [x, eaves + roofHeight(x, z), z]
  })
  const uv = roof.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 2.2)
  const skirt = (length: number, place: (along: number, out: number) => [number, number]) => sheet(48, 3, (u, v) => {
    const [x, z] = place((u - 0.5) * length, billow(u * length, 0.012 * (1 - v)) + 0.02)
    return [x, eaves - valance * (1 - v) + 0.01, z]
  })
  const print = valancePrint(team)
  const backdrop = sheet(60, 6, (u, v) => [(u - 0.5) * width, 0.08 + v * (eaves - 0.12), -depth / 2 + billow(u * width, 0.028 * (1.2 - v))])
  const lining = liningCloth(team.canopy)
  const printedOutside = (shape: ReturnType<typeof sheet>, face: typeof print) => [mesh(shape, face), mesh(shape, lining)]
  const legs = [-1, 1].flatMap((side) => [-1, 1].flatMap((end) => {
    const [x, z] = [(side * (width - 0.06)) / 2, (end * (depth - 0.06)) / 2]
    return [block([0.05, eaves + 0.4, 0.05], [x, eaves / 2 - 0.2, z], aluminium, 0.008), block([0.07, 0.12, 0.07], [x, 1.35, z], plastic('#1a1b1d')), block([0.34, 0.09, 0.34], [x, 0.05, z], plastic('#26272a'), 0.03)]
  }))
  const scissors = [-1, 1].flatMap((end) => [0, 1, 2, 3].flatMap((i) => {
    const [from, to, z] = [-width / 2 + (i * width) / 4, -width / 2 + ((i + 1) * width) / 4, (end * (depth - 0.06)) / 2]
    return [rod([from, eaves - 0.05, z], [to, eaves - 0.42, z], 0.012, aluminium, 5), rod([from, eaves - 0.42, z], [to, eaves - 0.05, z], 0.012, aluminium, 5)]
  }))
  const lightTubes = [-1.7, 1.7].flatMap((x) => [block([0.05, 0.04, 2.6], [x, eaves + 0.08, -0.2], workLight), rod([x, eaves + 0.08, -0.2], [x, eaves + 0.62, -0.2], 0.008, aluminium, 4)])
  return [
    mesh(roof, roofCloth), ...printedOutside(skirt(width, (x, out) => [x, depth / 2 + out]), print), ...printedOutside(skirt(width, (x, out) => [-x, -depth / 2 - out]), print),
    ...printedOutside(skirt(depth, (z, out) => [width / 2 + out, -z]), print), ...printedOutside(skirt(depth, (z, out) => [-width / 2 - out, z]), print), ...printedOutside(backdrop, backdropPrint(team)), ...legs, ...scissors, ...lightTubes,
  ]
}

const checkerMat = paintedPanel({ width: 6, height: 5, pixelsPerMetre: 60 }, (pen) => {
  for (let x = 0; x < 12; x++) for (let y = 0; y < 10; y++) {
    pen.fillStyle = (x + y) % 2 ? '#2a2b2f' : '#6d6e70'
    pen.fillRect(x / 2, y / 2, 0.49, 0.49)
  }
}, { roughness: 0.55 })

function floorMat(land: Land, place: (x: number, z: number) => MapPoint) {
  return new Mesh(sheet(24, 20, (u, v) => {
    const at = place(0.15 + u * (width - 0.3), -0.1 - (1 - v) * (depth - 0.3))
    return toWorld(at, land.surfaceHeightAt(at) + 0.045).toArray()
  }), checkerMat)
}

function toolCabinet(team: Team): Object3D[] {
  const shell = paint(team.accent)
  const drawers = [0.2, 0.36, 0.5, 0.62, 0.73].flatMap((y, i) => [block([0.78, i < 2 ? 0.14 : 0.1, 0.02], [0, y + 0.06, 0.25], shell, 0.008), rod([-0.32, y + 0.1, 0.275], [0.32, y + 0.1, 0.275], 0.009, chrome, 6)])
  const castors = [-0.32, 0.32].flatMap((x) => [-0.16, 0.16].map((z) => ball([x, 0.06, z], 0.06, rubber)))
  return [block([0.86, 0.78, 0.48], [0, 0.51, 0], shell), block([0.9, 0.04, 0.52], [0, 0.92, 0], rubber), ...drawers, ...castors, block([0.3, 0.16, 0.18], [-0.2, 1.02, 0], plastic('#e0a21a')), rod([0.12, 0.96, 0.05], [0.36, 0.96, -0.08], 0.018, chrome), capsule([0.3, 1.02, 0.14], 0.035, 0.1, plastic('#2b62b8'))]
}

function tyreRack(): Object3D[] {
  const frame = plastic('#2b2c30')
  const tyres = [0.42, 1.08].flatMap((y) => [-0.54, -0.18, 0.18, 0.54].map((x) => {
    const tyre = new Group()
    tyre.add(...looseTyre([0, 0, 0], aluminium))
    tyre.position.set(x, y, 0)
    tyre.rotation.z = -Math.PI / 2
    return tyre
  }))
  const posts = [-0.8, 0.8].flatMap((x) => [-0.24, 0.24].map((z) => rod([x, 0, z], [x, 1.42, z], 0.02, frame)))
  const rails = [0.14, 0.8].flatMap((y) => [-0.24, 0.24].map((z) => rod([-0.8, y, z], [0.8, y, z], 0.018, frame)))
  return [...tyres, ...posts, ...rails, ...[-0.8, 0.8].flatMap((x) => [0.14, 0.8, 1.4].map((y) => rod([x, y, -0.24], [x, y, 0.24], 0.018, frame)))]
}

function campChair(colour: string): Object3D[] {
  const frame = plastic('#1d1e21')
  const fabric = cloth(colour)
  const legs = [[-0.26, 0.24], [0.26, 0.24], [-0.26, -0.24], [0.26, -0.24]].map(([x, z]) => rod([x, 0, z], [-x * 0.9, 0.44, z * 0.9], 0.011, frame, 6))
  const seat = sheet(8, 8, (u, v) => [(u - 0.5) * 0.52, 0.45 - 0.06 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI), (v - 0.5) * 0.46])
  const back = sheet(8, 8, (u, v) => [(u - 0.5) * 0.54, 0.44 + v * 0.48, -0.22 - v * 0.14 - 0.05 * Math.sin(u * Math.PI)])
  return [...legs, mesh(seat, fabric), mesh(back, fabric), ...[-0.27, 0.27].flatMap((x) => [rod([x, 0.4, -0.2], [x, 0.94, -0.37], 0.012, frame, 6), rod([x, 0.02, 0.24], [x, 0.66, 0.24], 0.011, frame, 6), block([0.06, 0.02, 0.46], [x, 0.66, 0], fabric)])]
}

const foldingTable = (): Object3D[] => [
  block([1.5, 0.035, 0.65], [0, 0.74, 0], plastic('#b9b5aa')), ...[-0.62, 0.62].flatMap((x) => [rod([x, 0, -0.26], [x, 0.73, 0.2], 0.014, aluminium), rod([x, 0, 0.26], [x, 0.73, -0.2], 0.014, aluminium)]),
  lathe([[0, 0], [0.075, 0], [0.08, 0.2], [0.06, 0.25], [0.02, 0.27]], chrome, [-0.5, 0.76, 0.05]), ...[-0.2, -0.05, 0.1].map((x) => lathe([[0, 0], [0.032, 0], [0.04, 0.09]], plastic('#d8d4c8'), [x, 0.76, 0.12 - x * 0.3], 10)),
  block([0.4, 0.22, 0.26], [0.45, 0.87, -0.05], plastic('#2f66b0'), 0.04), block([0.42, 0.05, 0.28], [0.45, 1.0, -0.05], plastic('#d9d6cc'), 0.02),
]

const jerryCan = (colour: string): Object3D[] => [block([0.36, 0.46, 0.18], [0, 0.24, 0], plastic(colour), 0.05), tube([[-0.13, 0.46, 0], [-0.1, 0.54, 0], [0.04, 0.54, 0], [0.07, 0.46, 0]], 0.015, plastic(colour), 10), capsule([0.13, 0.49, 0], 0.03, 0.03, plastic('#1b1b1d'))]

export const doorPlate = memoized((number: number) => paintedPanel({ width: 0.5, height: 0.44, pixelsPerMetre: 280 }, (pen) => {
  pen.fillStyle = '#f0eee6'
  pen.fillRect(0, 0, 0.5, 0.44)
  pen.fillStyle = '#c9252b'
  pen.fillRect(0, 0, 0.5, 0.09)
  pen.fillStyle = '#ffffff'
  write(pen, 'RALLICROSS', { x: 0.25, y: 0.045, size: 0.055, width: 0.46 })
  pen.fillStyle = '#141416'
  write(pen, `${number}`, { x: 0.25, y: 0.27, size: 0.3, width: 0.44 })
}, { roughness: 0.4 }))

function racerKit({ number, team }: TeamStand): Object3D[] {
  const plate = doorPlate(number)
  const accent = paint(team.accent)
  const doors = [1, -1].map((side) => mesh(sheet(1, 1, (u, v) => [(u - 0.5) * 0.5 * side, v * 0.44, 0]), plate, [-0.08, 0.38, side * 0.9]))
  const roofNumber = mesh(sheet(1, 1, (u, v) => [(0.5 - v) * -0.44, 0, (u - 0.5) * 0.5]), plate, [-0.35, 1.415, 0])
  const wing = [
    block([0.3, 0.025, 1.45], [-1.82, 1.5, 0], accent, 0.012), block([0.12, 0.02, 1.42], [-1.96, 1.57, 0], accent, 0.01),
    ...[-1, 1].flatMap((side) => [block([0.42, 0.26, 0.018], [-1.86, 1.5, side * 0.73], plastic('#17181b'), 0.008), rod([-1.72, 1.0, side * 0.42], [-1.82, 1.49, side * 0.42], 0.016, plastic('#17181b'))]),
  ]
  return [...doors, roofNumber, ...wing, ...[-1, 1].map((side) => block([0.02, 0.3, 0.32], [-1.42, 0.24, side * 0.76], accent, 0.006))]
}

export function createTeamStand(land: Land, stand: TeamStand): Object3D[] {
  const { front: [left, right], racer, team, number } = stand
  const heading = Math.atan2(right[1] - left[1], right[0] - left[0])
  const place = (x: number, z: number) => along(left, right, x, z)
  const put = (x: number, z: number, turn: number, parts: Object3D[]) => placeOn(land, place(x, z), heading + turn, parts)
  return [
    put(width / 2, -depth / 2, 0, canopy(team)), floorMat(land, place), placeOn(land, racer.at, racer.heading, racerKit(stand)),
    put(0.75, -3.7, 0, toolCabinet(team)), put(width - 0.95, -3.75, 0, tyreRack()), put(width + 1.5, -2.6, -0.15, foldingTable()), put(width + 1, -1.5, -0.3 + (number % 5) * 0.1, campChair(team.canopy)), put(width + 1.9, -1.35, 0.35, campChair(team.accent)),
    put(5.45, -1.6, 0.4, jerryCan('#b5281f')), put(5.4, -1.15, 0.1, jerryCan('#1f3f8a')), ...[0, 1, 2].slice(number % 2).map((layer) => put(-0.55, -3.1, layer * 0.6, looseTyre([0, 0.11 + layer * 0.21, 0]))),
  ]
}

export function festoonLights(land: Land, stands: TeamStand[]) {
  return stands.slice(1).flatMap((stand, i): Object3D[] => {
    const [from, to] = [stands[i].front[1], stand.front[0]]
    const reach = spanLength(from, to)
    if (reach > 9) return []
    const [start, end] = [from, to].map((at) => toWorld(at, land.surfaceHeightAt(at) + eaves - 0.05))
    const pointAt = (t: number): Point => {
      const { x, y, z } = start.clone().lerp(end, t)
      return [x, y - Math.sin(t * Math.PI) * 0.55, z]
    }
    const count = 9
    return [tube(Array.from({ length: 9 }, (_, step) => pointAt(step / 8)), 0.008, rubber, 16, 4), ...Array.from({ length: count }, (_, bulb) => {
      const [x, y, z] = pointAt((bulb + 0.5) / count)
      return ball([x, y - 0.06, z], 0.045, warmBulb)
    })]
  })
}
