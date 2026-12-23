import {
  BoxGeometry, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, Shape, Vector2, type BufferGeometry, type Material,
} from 'three'
import { seededRandom } from '../seededRandom'
import { paleMetal, rawConcrete, slateMetal, steelBlue } from './buildingParts'
import { addAll, beam, Facade, neon, prism, wallPanel } from './facade'
import { toWorld, type MapPoint } from './map'
import { createSolidMaterial, type Rooms } from './wallMaterial'

const heading = Math.atan(0.117)
const railwayPoint = (along: number, across: number): MapPoint => [
  -26 + Math.cos(heading) * along + Math.sin(heading) * across, -95 + Math.sin(heading) * along - Math.cos(heading) * across,
]
const strip = (from: number, to: number, across: number, width: number): MapPoint[] => [
  railwayPoint(from, across + width / 2), railwayPoint(to, across + width / 2), railwayPoint(to, across - width / 2), railwayPoint(from, across - width / 2),
]

const platforms = [0, 25, 50]
const tracks = [6, 10.3, 14.6, 18.9, 31.3, 35.6, 39.9, 44, 56.4, 61, 65.6, 70.2, 74.8, 79.4, 84]
const yard = { west: -230, east: 230 }
const railTop = 0.42

const ballast = createSolidMaterial('#6d625a', 'ballast', { roughness: 0.95 })
const rail = new MeshStandardMaterial({ color: '#8f8279', roughness: 0.32, metalness: 0.8 })
const sleeper = createSolidMaterial('#4a4038', 'rawConcrete')
const wire = new MeshStandardMaterial({ color: '#1d1d22', roughness: 0.7 })

function sleepers() {
  const spacing = 0.72
  const perTrack = Math.floor((yard.east - yard.west) / spacing)
  const nearTracks = tracks.slice(0, 8)
  const mesh = new InstancedMesh(new BoxGeometry(0.24, 0.12, 2.5), sleeper, perTrack * nearTracks.length)
  const placement = new Object3D()
  placement.rotation.y = heading
  nearTracks.forEach((across, track) => {
    for (let i = 0; i < perTrack; i++) {
      placement.position.copy(toWorld(railwayPoint(yard.west + i * spacing, across), 0.24))
      placement.updateMatrix()
      mesh.setMatrixAt(track * perTrack + i, placement.matrix)
    }
  })
  return mesh
}

function permanentWay() {
  const rails = tracks.flatMap((across) => [-0.762, 0.762].map((side) =>
    beam(railwayPoint(yard.west, across + side), railwayPoint(yard.east, across + side), 0.28, railTop - 0.28, 0.07, rail)))
  return [prism(strip(yard.west - 90, yard.east + 90, 46, 90), 0, 0.2, ballast), ...rails]
}

function platformFurniture() {
  const lamp = neon('#ffd9a0', 5)
  const signFace = neon('#2450a8', 0.6)
  return platforms.flatMap((across, i) => {
    const [from, to] = [-118, 150]
    const shelter = [[0, 78], [3, 121], [6, 119]][i]
    const lamps = Array.from({ length: 9 }, (_, n) => {
      const at = from + 12 + n * 30
      return [
        beam(railwayPoint(at, across), railwayPoint(at + 0.14, across), 0.55, 6, 0.14, slateMetal),
        beam(railwayPoint(at - 0.5, across), railwayPoint(at + 0.64, across), 6.5, 0.12, 0.4, lamp),
        beam(railwayPoint(at + 6, across), railwayPoint(at + 8.4, across), 3, 0.5, 0.1, signFace),
      ]
    }).flat()
    const roofPosts = Array.from({ length: 9 }, (_, n) => {
      const at = shelter[0] + 3 + (n * (shelter[1] - shelter[0] - 6)) / 8
      return beam(railwayPoint(at, across), railwayPoint(at + 0.25, across), 0.55, 3.6, 0.25, steelBlue)
    })
    return [
      prism(strip(from, to, across, 8.2), 0, 0.62, rawConcrete),
      ...[-3.9, 3.9].map((side) => beam(railwayPoint(from, across + side), railwayPoint(to, across + side), 0.6, 0.06, 0.4, paleMetal)),
      beam(railwayPoint(shelter[0], across), railwayPoint(shelter[1], across), 4.1, 0.22, 7.6, slateMetal),
      ...lamps, ...roofPosts,
    ]
  })
}

function catenary() {
  const portals = Array.from({ length: 9 }, (_, i) => -205 + i * 52).flatMap((at) => [
    ...[2.4, 12.4, 37.8, 53.6, 87.5].map((across) => beam(railwayPoint(at, across), railwayPoint(at + 0.28, across), 0, 8.2, 0.28, paleMetal)),
    beam(railwayPoint(at, 2.4), railwayPoint(at, 87.5), 7.9, 0.34, 0.3, paleMetal),
    ...tracks.slice(0, 10).map((across) => beam(railwayPoint(at, across), railwayPoint(at + 0.06, across), 6, 2, 0.06, slateMetal)),
  ])
  const wires = tracks.slice(0, 10).flatMap((across) => [5.95, 6.95].map((height) =>
    beam(railwayPoint(yard.west, across), railwayPoint(yard.east, across), height, 0.028, 0.028, wire)))
  return [...portals, ...wires]
}

const carriageRooms: Rooms = {
  size: [3.1, 2.9, 2.8], floorOffset: 0, litShare: 0.92, brightness: 1.7, light: '#ffe3b4', glassTint: '#ffffff', curtains: true, shelves: false,
}

function vehicleBody(length: number, width: number, height: number, bulge: number, material: Material) {
  const half = width / 2
  const profile = [[-half, 0], [half, 0], [half, height - bulge], [half * 0.82, height - bulge * 0.4], [half * 0.45, height], [-half * 0.45, height], [-half * 0.82, height - bulge * 0.4], [-half, height - bulge]]
  const geometry: BufferGeometry = new ExtrudeGeometry(new Shape(profile.map(([x, y]) => new Vector2(x, y))), { depth: length, bevelEnabled: false })
  return new Mesh(geometry.translate(0, 0, -length / 2).rotateY(Math.PI / 2), material)
}

function sidePanels(length: number, width: number, bottom: number, height: number, material: Material) {
  const half: MapPoint[] = [[-length / 2, 0], [length / 2, 0]]
  const offset = width / 2 + 0.015
  const south = wallPanel([half[0][0], -offset], [half[1][0], -offset], bottom, height, material)
  const north = wallPanel([half[1][0], offset], [half[0][0], offset], bottom, height, material)
  return [south, north]
}

export function wheelsets(places: number[], radius = 0.46) {
  const steel = slateMetal
  return places.flatMap((at) => [-0.76, 0.76].map((side) => {
    const wheel = new Mesh(new CylinderGeometry(radius, radius, 0.14, 20).rotateX(Math.PI / 2), steel)
    wheel.position.set(at, radius, side)
    return wheel
  }))
}

export function box(at: [number, number, number], size: [number, number, number], material: Material) {
  const mesh = new Mesh(new BoxGeometry(...size), material)
  mesh.position.set(...at)
  return mesh
}

const coachBlue = createSolidMaterial('#23417f', 'paintedMetal', { roughness: 0.35, metalness: 0.2 })
const railRed = createSolidMaterial('#b3231d', 'paintedMetal', { roughness: 0.35, metalness: 0.2 })
const freightBrown = createSolidMaterial('#6b3a2a', 'paintedMetal', { roughness: 0.7 })
const timber = createSolidMaterial('#a5794c', 'rawConcrete')

function coachSide(length: number, seed: number) {
  const side = new Facade(length, 2.75, { colour: '#27488c', roughness: 0.3 }, 52)
  side.panel({ x: 0, y: 0.55, width: length, height: 0.08 }, { colour: '#c8ccd4', roughness: 0.3 })
  side.panel({ x: 0, y: 1.8, width: length, height: 0.1 }, { colour: '#c8ccd4', roughness: 0.3 })
  for (const x of [0.4, length - 1.4]) {
    side.groove({ x, y: 0.2, width: 1, height: 2.4 }, 0.3)
    side.window({ x: x + 0.2, y: 0.7, width: 0.6, height: 0.9, frame: '#1b3264' })
  }
  for (let x = 2.4; x < length - 3; x += 1.93) side.window({ x, y: 0.72, width: 1.35, height: 0.98, frame: '#1b3264', frameWidth: 0.045 })
  side.lettering('VR', length / 2 - 0.5, 2.25, 'italic 400 62px "Archivo Black"', '#dfe3ea', 0.1)
  return side.build('paintedMetal', carriageRooms, { seed, dirt: 0.5, photoStrength: 0.4 })
}

function passengerCoach(seed: number) {
  const length = 26
  const coach = new Group()
  addAll(coach, vehicleBody(length, 3.1, 3.1, 0.75, coachBlue).translateY(0.95), ...sidePanels(length - 0.1, 3.1, 1.02, 2.3, coachSide(length - 0.1, seed)),
    box([0, 0.72, 0], [15, 0.6, 2.6], slateMetal), ...wheelsets([-10.4, -7.9, 7.9, 10.4]), box([0, 4.12, 0], [21, 0.08, 1.2], slateMetal))
  return { model: coach, length }
}

function electricLocomotive() {
  const length = 18.6
  const loco = new Group()
  const side = new Facade(length - 3.4, 2.35, { colour: '#b9271f', roughness: 0.3 }, 60)
  side.panel({ x: 0, y: 1.35, width: length, height: 0.46 }, { colour: '#e9e7e0', roughness: 0.3 })
  for (let x = 1.6; x < length - 5; x += 2.1) {
    side.panel({ x, y: 0.35, width: 1.5, height: 0.75 }, { colour: '#7d1a15', relief: -0.4, roughness: 0.5 })
    for (let y = 0.4; y < 1.1; y += 0.1) side.panel({ x, y, width: 1.5, height: 0.04 }, { colour: '#b9271f', relief: 0.5, roughness: 0.4 })
  }
  side.lettering('VR', 6.8, 1.6, 'italic 400 48px "Archivo Black"', '#b9271f', 0)
  const nose = (direction: 1 | -1) => {
    const cab = vehicleBody(1.7, 3.05, 2.9, 0.55, railRed)
    cab.position.set(direction * (length / 2 - 0.85), 1.05, 0)
    const windscreen = box([direction * (length / 2 + 0.01), 2.95, 0], [0.06, 0.85, 2.5], darkGlass)
    const lamps = [-1.05, 1.05].map((z) => box([direction * (length / 2 + 0.03), 1.75, z], [0.08, 0.24, 0.24], direction > 0 ? redLamp : whiteLamp))
    return [cab, windscreen, ...lamps, box([direction * (length / 2 + 0.02), 2.2, 0], [0.05, 0.3, 3], whiteBand)]
  }
  addAll(loco, vehicleBody(length - 3.4, 3.05, 2.9, 0.55, railRed).translateY(1.05), ...sidePanels(length - 3.4, 3.05, 1.08, 2.3, side.build('paintedMetal', carriageRooms, { dirt: 0.8, photoStrength: 0.5 })),
    ...nose(1), ...nose(-1), ...wheelsets([-6.6, -3.8, 3.8, 6.6], 0.6), box([0, 0.75, 0], [15, 0.7, 2.7], slateMetal),
    ...[-5, 5].flatMap((x) => [box([x, 4.3, 0], [2, 0.12, 1.4], slateMetal), box([x + 0.3, 5, 0], [0.09, 1.7, 0.09], slateMetal), box([x + 0.3, 5.86, 0], [0.12, 0.06, 1.7], slateMetal)]))
  return { model: loco, length }
}

const darkGlass = new MeshStandardMaterial({ color: '#0b1016', roughness: 0.08, metalness: 0.4 })
const whiteBand = createSolidMaterial('#e9e7e0', 'paintedMetal', { roughness: 0.35 })
const destinationSign = neon('#6b3c10', 0.25)
const tailLens = createSolidMaterial('#7d120e', 'paintedMetal', { roughness: 0.2 })
const whiteLamp = neon('#fff1cf', 7)
const redLamp = neon('#ff2a1c', 4)

function timberWagon(seed: number) {
  const length = 19
  const random = seededRandom(seed)
  const wagon = new Group()
  const logs = Array.from({ length: 3 }, (_, bundle) => Array.from({ length: 34 }, () => {
    const radius = 0.13 + random() * 0.08
    const log = new Mesh(new CylinderGeometry(radius, radius * 0.94, 5.6, 9).rotateZ(Math.PI / 2), timber)
    log.position.set(-6.2 + bundle * 6.2 + random() * 0.24, 1.55 + random() * 1.95, (random() - 0.5) * 2.5)
    return log
  })).flat()
  const stakes = Array.from({ length: 10 }, (_, i) => [-1.38, 1.38].map((z) => box([-8.7 + i * 1.93, 2.4, z], [0.1, 2.3, 0.1], freightBrown))).flat()
  addAll(wagon, box([0, 1.15, 0], [length, 0.3, 2.8], freightBrown), ...logs, ...stakes, ...wheelsets([-7.4, -5.6, 5.6, 7.4]))
  return { model: wagon, length }
}

function boxWagon(colour: Material) {
  const length = 16
  const wagon = new Group()
  addAll(wagon, vehicleBody(length, 2.9, 3, 0.4, colour).translateY(1.05), ...wheelsets([-5.4, 5.4]), box([0, 0.8, 0], [14, 0.4, 2.2], slateMetal),
    ...Array.from({ length: 9 }, (_, i) => box([-7 + i * 1.75, 2.35, 0], [0.09, 2.4, 3.0], colour)))
  return { model: wagon, length }
}

type Vehicle = { model: Group; length: number }

function coupleTrain(vehicles: Vehicle[], across: number, headAt: number) {
  const train = new Group()
  vehicles.reduce((rearOf, { model, length }) => {
    model.position.copy(toWorld(railwayPoint(rearOf + length / 2, across), railTop))
    model.rotation.y = heading
    train.add(model)
    return rearOf + length + 0.9
  }, headAt)
  return train
}

export function createRailwayYard() {
  const yardGroup = new Group()
  addAll(yardGroup, ...permanentWay(), ...platformFurniture(), ...catenary(),
    coupleTrain([electricLocomotive(), ...[1, 2, 3, 4, 5].map((seed) => passengerCoach(seed))], tracks[0], -58),
    coupleTrain([electricLocomotive(), ...Array.from({ length: 9 }, (_, i) => (i % 4 === 3 ? boxWagon(freightBrown) : timberWagon(i + 9)))], tracks[3], -186),
    coupleTrain([1, 2, 3, 4].map((i) => boxWagon(i % 2 ? freightBrown : railRed)), tracks[6], -150),
    coupleTrain([7, 8, 9].map((seed) => passengerCoach(seed)), tracks[5], 30))
  return { yardGroup, sleepers: sleepers() }
}

function busSide(length: number, stripe: string, seed: number) {
  const side = new Facade(length, 2.75, { colour: '#e4e3dd', roughness: 0.3 }, 60)
  side.window({ x: 0.5, y: 0.35, width: length - 1, height: 1.05, frame: '#14161a', columns: new Array(7).fill(1 / 7), frameWidth: 0.035 })
  side.panel({ x: 0, y: 1.75, width: length, height: 0.42 }, { colour: stripe, roughness: 0.3 })
  side.lettering('POHJOLAN MATKA', length / 2 - 2.2, 1.97, 'italic 400 34px "Archivo Black"', '#ffffff', 0)
  return side.build('paintedMetal', { ...carriageRooms, size: [length, 2.75, 2.4], litShare: 0, brightness: 1, curtains: false }, { seed, dirt: 0.7, photoStrength: 0.3 })
}

function parkedBus(at: MapPoint, turn: number, stripe: string, seed: number) {
  const length = 12.4
  const bus = new Group()
  const wheels = wheelsets([-3.6, 3.9], 0.5)
  wheels.forEach((wheel) => { wheel.position.z *= 1.52 })
  addAll(bus, vehicleBody(length, 2.5, 2.95, 0.35, whiteBand).translateY(0.35), ...sidePanels(length - 0.1, 2.5, 0.42, 2.72, busSide(length - 0.1, stripe, seed)),
    box([length / 2 + 0.01, 2.1, 0], [0.05, 1.35, 2.3], darkGlass), box([length / 2 + 0.02, 3, 0], [0.05, 0.3, 1.7], destinationSign), box([length / 2 + 0.03, 0.55, 0], [0.07, 0.34, 2.46], slateMetal), box([-length / 2 - 0.01, 2.5, 0], [0.05, 0.8, 2.1], darkGlass),
    ...[-0.95, 0.95].map((z) => box([length / 2 + 0.03, 0.85, z], [0.09, 0.2, 0.34], paleMetal)), ...[-1.05, 1.05].map((z) => box([-length / 2 - 0.03, 1.2, z], [0.06, 0.4, 0.16], tailLens)), ...wheels)
  bus.position.copy(toWorld(at))
  bus.rotation.y = turn
  return bus
}

export const createParkedBuses = () => {
  const buses = new Group()
  addAll(buses, parkedBus([-68, -73], 1.68, '#b3271e', 1), parkedBus([-54.5, -71.5], 1.68, '#2450a8', 2), parkedBus([-48.5, -71], 1.68, '#b3271e', 3), parkedBus([-104, -55.5], 0.11, '#2450a8', 4))
  return buses
}

