import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, TorusGeometry, Vector3, type Material } from 'three'
import { seededRandom } from '../seededRandom'
import { darkRecess, slateMetal } from './buildingParts'
import { addAll, beam } from './facade'
import { along, bicycleShelterLine, scandicBicycleShelterLine, spanLength, toWorld, type Wall } from './map'

const halfDepth = 1.05

const glass = new MeshStandardMaterial({ color: '#a9c4c4', roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.22 })
const rubber = new MeshStandardMaterial({ color: '#0e0e10', roughness: 0.9 })
const chrome = new MeshStandardMaterial({ color: '#b9bcc2', roughness: 0.25, metalness: 0.8 })
const saddle = new MeshStandardMaterial({ color: '#17130f', roughness: 0.7 })
const framePaints = ['#8c1f24', '#1f3f86', '#1d1f24', '#2d6b46', '#b8bcc4', '#6a2f7a', '#c98a1c'].map((color) => new MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.35 }))

type Joint = readonly [forward: number, up: number, side?: number]

function tube(from: Joint, to: Joint, radius: number, material: Material) {
  const [start, end] = [from, to].map(([forward, up, side = 0]) => new Vector3(forward, up, side))
  const mesh = new Mesh(new CylinderGeometry(radius, radius, start.distanceTo(end), 6), material)
  mesh.position.copy(start).lerp(end, 0.5)
  mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), end.sub(start).normalize())
  return mesh
}

function bicycle(paint: Material, hasBasket: boolean) {
  const [rearHub, frontHub, crank, seatTop, headTop, headLow]: Joint[] = [[-0.52, 0.34], [0.54, 0.34], [-0.06, 0.3], [-0.2, 0.86], [0.34, 0.92], [0.39, 0.72]]
  const wheels = [rearHub, frontHub].flatMap(([forward, up]) => {
    const tyre = new Mesh(new TorusGeometry(0.325, 0.02, 6, 22), rubber)
    const rim = new Mesh(new TorusGeometry(0.3, 0.009, 4, 22), chrome)
    for (const part of [tyre, rim]) part.position.set(forward, up, 0)
    const spokes = [0, 1, 2, 3].map((i) => {
      const [x, y] = [Math.cos((i * Math.PI) / 4) * 0.3, Math.sin((i * Math.PI) / 4) * 0.3]
      return tube([forward - x, up - y], [forward + x, up + y], 0.0028, chrome)
    })
    return [tyre, rim, ...spokes]
  })
  const bike = new Group()
  addAll(bike, ...wheels,
    tube(rearHub, crank, 0.012, paint), tube(rearHub, [-0.17, 0.78], 0.01, paint), tube(crank, seatTop, 0.017, paint), tube(crank, headLow, 0.019, paint),
    tube([-0.16, 0.74], [0.35, 0.86], 0.016, paint), tube(headTop, headLow, 0.018, paint), tube(headLow, frontHub, 0.013, paint),
    tube([-0.33, 0.9], [-0.08, 0.91], 0.045, saddle), tube([0.3, 1.02, -0.28], [0.3, 1.02, 0.28], 0.012, chrome), tube(headTop, [0.3, 1.02], 0.012, chrome),
    tube([-0.78, 0.71], [-0.3, 0.72], 0.012, chrome), tube([-0.07, 0.3, -0.12], [-0.05, 0.3, 0.12], 0.014, chrome))
  if (hasBasket) {
    addAll(bike, ...[0.82, 0.95, 1.06].flatMap((height) => [-0.15, 0.15].map((side) => tube([0.44, height, side], [0.7, height, side], 0.006, chrome))),
      ...[0.82, 1.06].flatMap((height) => [0.44, 0.7].map((forward) => tube([forward, height, -0.15], [forward, height, 0.15], 0.006, chrome))))
  }
  return bike
}

function parkedBicycles([west, east]: Wall, occupancy: number) {
  const length = spanLength(west, east)
  const random = seededRandom(Math.round(west[0]) + 98)
  const spacing = 0.58
  return Array.from({ length: Math.floor((length - 1) / spacing) }, (_, spot) => {
    if (random() > occupancy) return null
    const bike = bicycle(framePaints[Math.floor(random() * framePaints.length)], random() < 0.35)
    bike.position.copy(toWorld(along(west, east, 0.6 + spot * spacing, 0.12 + (random() - 0.5) * 0.24), 0.09))
    bike.rotation.set((random() - 0.5) * 0.16, 0.11 - Math.PI / 2 + (random() - 0.5) * 0.22, 0, 'YXZ')
    return bike
  }).filter((bike) => bike !== null)
}

function shelterFrame([west, east]: Wall) {
  const length = spanLength(west, east)
  const bays = 8
  const frames = Array.from({ length: bays + 1 }, (_, i) => {
    const at = Math.min(length - 0.04, Math.max(0.04, (i * length) / bays))
    const post = (outward: number, height: number) => beam(along(west, east, at - 0.04, outward), along(west, east, at + 0.04, outward), 0, height, 0.08, slateMetal)
    const rafter = beam(along(west, east, at, -halfDepth - 0.25), along(west, east, at, halfDepth + 0.1), 2.28, 0.09, 0.06, slateMetal)
    return [post(-halfDepth, 2.34), post(halfDepth, 2.3), rafter]
  }).flat()
  const roof = [[-0.98, 2.4, 0.62], [-0.38, 2.47, 0.62], [0.24, 2.47, 0.64], [0.84, 2.4, 0.62]].map(([outward, height, width]) =>
    beam(along(west, east, -0.25, outward), along(west, east, length + 0.25, outward), height, 0.035, width, slateMetal))
  const panes = Array.from({ length: bays }, (_, i) => {
    const bay = length / bays
    return beam(along(west, east, i * bay + 0.1, halfDepth), along(west, east, (i + 1) * bay - 0.1, halfDepth), 0.35, 1.75, 0.02, glass)
  })
  const ends = [0.02, length - 0.02].map((at) => beam(along(west, east, at, -halfDepth + 0.1), along(west, east, at, halfDepth - 0.1), 0.35, 1.75, 0.02, glass))
  const rack = [0.32, 0.62].map((height) => beam(along(west, east, 0.2, 0.55), along(west, east, length - 0.2, 0.55), height, 0.04, 0.04, darkRecess))
  return [...frames, ...roof, ...panes, ...ends, ...rack]
}

export function createBicycleShelters() {
  const shelters = new Group()
  addAll(shelters, ...shelterFrame(bicycleShelterLine), ...parkedBicycles(bicycleShelterLine, 0.82),
    ...shelterFrame(scandicBicycleShelterLine), ...parkedBicycles(scandicBicycleShelterLine, 0.42))
  return shelters
}
