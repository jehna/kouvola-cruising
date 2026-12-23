import { BoxGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D, SphereGeometry, TorusGeometry, Vector3, type BufferGeometry, type Material } from 'three'
import { neon } from '../kouvola/facade'
import { toWorld, type MapPoint } from '../kouvola/map'
import type { Land } from './land'

const white = new MeshStandardMaterial({ color: '#e4e2dc', roughness: 0.45 })
const orange = new MeshStandardMaterial({ color: '#e8742a', roughness: 0.5 })
const steel = new MeshStandardMaterial({ color: '#8d9296', roughness: 0.4, metalness: 0.6 })
const [redGlow, amberGlow, blueGlow, pinkGlow, greenGlow] = [neon('#ff3326', 7), neon('#ffb44a', 6), neon('#3f9bff', 6), neon('#ff4fc0', 6), neon('#4dff9a', 5)]

function repeated(shape: BufferGeometry, material: Material, places: Matrix4[]) {
  const copies = new InstancedMesh(shape, material, places.length)
  places.forEach((place, i) => copies.setMatrixAt(i, place))
  copies.computeBoundingSphere()
  return copies
}

function strut(from: Vector3, to: Vector3) {
  const place = new Object3D()
  place.position.copy(from).lerp(to, 0.5)
  place.lookAt(to)
  place.scale.set(1, 1, from.distanceTo(to))
  place.updateMatrix()
  return place.matrix
}

function latticeMast(height: number, halfWidth: number, bay: number) {
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => new Vector3(x * halfWidth, 0, z * halfWidth))
  const raised = (corner: Vector3, up: number) => corner.clone().setY(up)
  const struts = corners.flatMap((corner, i) => {
    const next = corners[(i + 1) % 4]
    const braces = Array.from({ length: Math.floor(height / bay) }, (_, level) => {
      const up = level * bay
      return [strut(raised(level % 2 ? corner : next, up), raised(level % 2 ? next : corner, up + bay)), strut(raised(corner, up), raised(next, up))]
    }).flat()
    return [strut(raised(corner, 0), raised(corner, height)), ...braces]
  })
  return struts
}

const lightsUpMast = (height: number, halfWidth: number, spacing: number) =>
  Array.from({ length: Math.floor(height / spacing) }, (_, i) => [[-1, -1], [1, 1], [1, -1], [-1, 1]].map(([x, z]) => new Matrix4().setPosition(x * halfWidth * 1.15, i * spacing + 2, z * halfWidth * 1.15))).flat()

function around(count: number, radius: number, up: number) {
  return Array.from({ length: count }, (_, i) => {
    const turn = (i / count) * Math.PI * 2
    return new Matrix4().makeRotationY(-turn).setPosition(Math.cos(turn) * radius, up, Math.sin(turn) * radius)
  })
}

const barShape = new BoxGeometry(0.16, 0.16, 1)
const lampShape = new SphereGeometry(0.17, 6, 5)

function createStarFlyer() {
  const [height, armReach, chainLength] = [72, 7, 9]
  const ride = new Group()
  ride.add(repeated(barShape, white, latticeMast(height, 0.9, 2)), repeated(lampShape, redGlow, lightsUpMast(height, 0.9, 3)))
  const crown = new Mesh(new CylinderGeometry(0.2, 1.4, 3, 8), orange)
  crown.position.y = height + 1.5
  const beacon = new Mesh(new SphereGeometry(0.45, 10, 8), redGlow)
  beacon.position.y = height + 3.4
  const carousel = new Group()
  const hub = new Mesh(new CylinderGeometry(armReach * 0.55, 1.6, 2.2, 16), orange)
  const [seatOut, seatDown] = [armReach + chainLength * 0.62, -chainLength * 0.78]
  const seats = around(16, seatOut, seatDown)
  const chains = around(16, 1, 0).map((_, i) => {
    const turn = (i / 16) * Math.PI * 2
    return strut(new Vector3(Math.cos(turn) * armReach, 0, Math.sin(turn) * armReach), new Vector3(Math.cos(turn) * seatOut, seatDown, Math.sin(turn) * seatOut))
  })
  carousel.add(hub, new Mesh(new TorusGeometry(armReach, 0.12, 6, 40).rotateX(Math.PI / 2), white), repeated(lampShape, amberGlow, around(32, armReach, 0.2)), repeated(lampShape, pinkGlow, around(20, armReach * 0.56, 1.2)),
    repeated(new BoxGeometry(0.05, 0.05, 1), steel, chains), repeated(new BoxGeometry(0.7, 0.7, 1.1), orange, seats))
  ride.add(crown, beacon, carousel)
  const run = (seconds: number) => {
    const cycle = 0.5 - 0.5 * Math.cos(seconds * 0.11)
    carousel.position.y = 14 + 48 * Math.min(1, cycle * 1.25)
    carousel.rotation.y = seconds * 0.85
  }
  return { ride, run }
}

function createDropTower() {
  const height = 38
  const ride = new Group()
  ride.add(repeated(barShape, steel, latticeMast(height, 0.8, 1.9)), repeated(lampShape, blueGlow, lightsUpMast(height, 0.8, 1.6)))
  const cap = new Mesh(new CylinderGeometry(1.8, 1.2, 1.8, 12), redGlow)
  cap.position.y = height + 0.9
  const gondola = new Group()
  gondola.add(new Mesh(new CylinderGeometry(2.6, 2.6, 1.3, 16, 1, true), orange), repeated(lampShape, amberGlow, around(18, 2.7, 0.8)))
  ride.add(cap, gondola)
  const run = (seconds: number) => {
    const phase = (seconds % 26) / 26
    const lifted = phase < 0.6 ? phase / 0.6 : phase < 0.75 ? 1 : Math.max(0, 1 - ((phase - 0.75) / 0.09) ** 2)
    gondola.position.y = 2 + lifted * (height - 5)
  }
  return { ride, run }
}

function createBigWheel() {
  const [radius, hubHeight, spokes] = [13.5, 16, 18]
  const ride = new Group()
  const wheel = new Group()
  wheel.position.y = hubHeight
  const rim = (turn: number, distance: number, side: number) => new Vector3(Math.cos(turn) * distance, Math.sin(turn) * distance, side)
  const turns = Array.from({ length: spokes }, (_, i) => (i / spokes) * Math.PI * 2)
  const bars = turns.flatMap((turn, i) => [-1, 1].flatMap((side) => [strut(rim(turn, 0.8, side), rim(turn, radius, side)), strut(rim(turn, radius, side), rim(turns[(i + 1) % spokes] , radius, side))]))
  const lampsOn = (colour: Material, distances: number[]) => repeated(lampShape, colour, turns.flatMap((turn) => distances.map((distance) => new Matrix4().setPosition(rim(turn, distance, 1.15)))))
  wheel.add(repeated(barShape, white, bars), lampsOn(pinkGlow, [3, 6, 9]), lampsOn(blueGlow, [4.5, 7.5, 10.5]), lampsOn(amberGlow, [12, radius]))
  const cabins = turns.map((turn, i) => {
    const cabin = new Mesh(new CylinderGeometry(0.95, 0.75, 1.5, 10), [orange, white, steel][i % 3])
    return { cabin, turn }
  })
  const legs = [-2.2, 2.2].flatMap((side) => [-6, 6].map((foot) => strut(new Vector3(foot, 0, side), new Vector3(0, hubHeight, side * 0.7))))
  ride.add(wheel, repeated(new BoxGeometry(0.4, 0.4, 1), white, legs), ...cabins.map(({ cabin }) => cabin))
  const run = (seconds: number) => {
    const spin = seconds * 0.16
    wheel.rotation.z = spin
    for (const { cabin, turn } of cabins) cabin.position.set(Math.cos(turn + spin) * radius, hubHeight + Math.sin(turn + spin) * radius - 1, 0)
  }
  return { ride, run }
}

function createCarousel(radius: number, height: number, glow: Material) {
  const ride = new Group()
  const canopy = new Mesh(new CylinderGeometry(0.3, radius, 2.4, 20), orange)
  canopy.position.y = height + 1.2
  const pillar = new Mesh(new CylinderGeometry(0.7, 0.9, height, 12), white)
  pillar.position.y = height / 2
  const lamps = repeated(lampShape, glow, around(28, radius, height + 0.1))
  ride.add(canopy, pillar, lamps)
  return { ride, run: (seconds: number) => { lamps.rotation.y = canopy.rotation.y = seconds * 0.6 } }
}

const rides: { at: MapPoint; turn: number; create: () => { ride: Group; run: (seconds: number) => void } }[] = [
  { at: [113, 50], turn: 0, create: createStarFlyer },
  { at: [-29, 27], turn: 0.4, create: createDropTower },
  { at: [31, 77], turn: 0.25, create: createBigWheel },
  { at: [40, 42], turn: 0, create: () => createCarousel(6.5, 9, amberGlow) },
  { at: [-57, 92], turn: 0, create: () => createCarousel(7, 11, blueGlow) },
  { at: [147, 34], turn: 0, create: () => createCarousel(6, 6, greenGlow) },
]

export function createRides(land: Land) {
  const group = new Group()
  const running = rides.map(({ at, turn, create }) => {
    const { ride, run } = create()
    ride.position.copy(toWorld(at, land.surfaceHeightAt(at)))
    ride.rotation.y = turn
    group.add(ride)
    return run
  })
  return { group, run: (seconds: number) => running.forEach((run) => run(seconds)) }
}
