import { CylinderGeometry, Group, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, SphereGeometry, type BufferGeometry, type Material } from 'three'
import { sceneDetail } from '../atmosphere/sceneDetail'
import type { Obstacle } from '../car/driving'
import { createObstacleIndex } from '../car/obstacleIndex'
import { paleMetal, slateMetal } from '../kouvola/buildingParts'
import { addAll, beam, neon, paintedPanel, prism } from '../kouvola/facade'
import { closedLoop, spanLength, toWorld, type MapPoint, type ParkedCar, type Wall } from '../kouvola/map'
import { mergeByMaterial } from '../kouvola/mergeByMaterial'
import { swayInWind } from '../kouvola/wind'
import { createChunkStream } from '../rantatie/chunkStream'
import type { Placed } from '../rantatie/junctionPlan'
import { boardOnPosts, createPost, crossingFace, dividerFace, mounted, signBack, opposite, stripedSleeve, yieldFace } from '../rantatie/roadSigns'
import { bladeTuft } from '../rantatie/roadside'
import { seededRandom } from '../seededRandom'
import type { Land } from './land'
import {
  concreteBarriers, eastParkingLane, fences, flagpoles, gatePosts, gateWings, houses, huvipuistonraitti, junctionIsland, kanuunakuja, karjalankatu, karjalankatuHalfWidth, pipeBarriers, pitRoof, roadIsland, shifted, sponsorBoards, spotsAlong, tehontie, towerCorner,
} from './map'
import { raceDayCars, raceDaySolids } from './raceDay/plan'
import { gantryFeet, mastSpots } from './raceway'

type Lamp = { foot: MapPoint; head: MapPoint }
export const lampHeight = 9

function lampsBeside(land: Land, line: MapPoint[], left: number, spacing: number, first: number): Lamp[] {
  const reach = Math.sign(left) * 2.2
  return spotsAlong(line, spacing, first).map(({ at, heading }): Lamp => {
    const beside = (metres: number): MapPoint => [at[0] - Math.sin(heading) * metres, at[1] + Math.cos(heading) * metres]
    return { foot: beside(left), head: beside(left - reach) }
  }).filter(({ foot }) => land.pavingAt(foot) === 'none')
}

export const lampSpots = (land: Land): Lamp[] => [
  ...lampsBeside(land, shifted(karjalankatu, karjalankatuHalfWidth), 2.2, 46, 20), ...lampsBeside(land, tehontie, -6.4, 48, 40),
  ...lampsBeside(land, huvipuistonraitti, -5.6, 34, 14), ...lampsBeside(land, kanuunakuja, -6.4, 38, 20), ...lampsBeside(land, eastParkingLane, 8.6, 34, 16),
]

function createLamps(land: Land) {
  const glowing = neon('#ffb765', 8)
  return lampSpots(land).flatMap(({ foot, head }) => {
    const ground = land.surfaceHeightAt(foot)
    const post = new Mesh(new CylinderGeometry(0.06, 0.12, lampHeight, 10), paleMetal)
    post.position.copy(toWorld(foot, ground + lampHeight / 2))
    const reach = spanLength(foot, head)
    const tip: MapPoint = [head[0] + ((head[0] - foot[0]) / reach) * 0.7, head[1] + ((head[1] - foot[1]) / reach) * 0.7]
    return [post, beam(foot, head, ground + lampHeight - 0.05, 0.07, 0.07, paleMetal), beam(head, tip, ground + lampHeight - 0.06, 0.13, 0.28, slateMetal), beam(head, tip, ground + lampHeight - 0.11, 0.05, 0.2, glowing)]
  })
}

const facingAlong = (degrees: number): MapPoint => [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)]

const signs = {
  dividers: [{ at: [98.9, -134.2], facing: facingAlong(103) }, { at: [122.6, -142], facing: facingAlong(202) }, { at: [145.2, -132.4], facing: facingAlong(24) }] as Placed[],
  crossings: [{ at: [90.6, -129.4], facing: facingAlong(103) }, { at: [104.6, -124.6], facing: facingAlong(283) }, { at: [32.6, -91.8], facing: facingAlong(75) }] as Placed[],
  townBoard: { at: [107, -157], facing: facingAlong(105) } as Placed,
  racewayBoard: { at: [893, 44.6], facing: facingAlong(190) } as Placed,
  yields: [{ at: [94.4, -146.6], facing: facingAlong(103) }] as Placed[],
}

function createSigns(land: Land) {
  const [divider, sleeve, crossing, yieldSign] = [dividerFace(), stripedSleeve(), crossingFace(), yieldFace()]
  const level = land.surfaceHeightAt
  return [
    ...signs.dividers.flatMap((place) => [createPost(place.at, level(place.at), 1.2, 0.1, sleeve), createPost(place.at, level(place.at) + 1.2, 0.95), mounted(new PlaneGeometry(0.7, 0.7), place, level(place.at) + 1.82, divider, 0.05), mounted(new PlaneGeometry(0.66, 0.66), opposite(place), level(place.at) + 1.82, signBack, -0.04)]),
    ...signs.crossings.flatMap((place) => [createPost(place.at, level(place.at), 3.1), ...[place, opposite(place)].map((side) => mounted(new PlaneGeometry(0.64, 0.64), side, level(place.at) + 2.75, crossing, 0.045))]),
    ...signs.yields.flatMap((place) => [createPost(place.at, level(place.at), 2.6), mounted(new PlaneGeometry(0.8, 0.72), place, level(place.at) + 2.3, yieldSign, 0.045)]),
    ...boardOnPosts(signs.townBoard, level(signs.townBoard.at), [{ text: 'MOOTTORIRATA', pointsTo: 'left' }, { text: 'KESKUSTA 3', pointsTo: 'right' }], 2.7, 1.2),
    ...boardOnPosts(signs.racewayBoard, level(signs.racewayBoard.at), [{ text: 'MOOTTORIRATA', pointsTo: 'right' }], 2.7, 1.5),
  ]
}

function createIslands(land: Land) {
  const kerb = new MeshStandardMaterial({ color: '#8b857c', roughness: 0.9 })
  return [junctionIsland, roadIsland].map((outline) => prism(outline, Math.min(...outline.map(land.surfaceHeightAt)) - 0.1, 0.26, kerb))
}

const parkingNotice = () => paintedPanel({ width: 0.7, height: 0.7, pixelsPerMetre: 160 }, (wall, glow) => {
  glow.globalAlpha = 0.16
  for (const pen of [wall, glow]) {
    pen.fillStyle = '#1550b0'
    pen.fillRect(0, 0, 0.7, 0.7)
    pen.save()
    pen.scale(0.01, 0.01)
    pen.fillStyle = '#f4f5f3'
    pen.font = '700 56px "Fira Sans"'
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    pen.fillText('P', 35, 37)
    pen.restore()
  }
})

const parkingSign: Placed = { at: [81.4, -72], facing: facingAlong(20) }

export function createRoadFurniture(land: Land) {
  const furniture = new Group()
  addAll(furniture, ...createLamps(land), ...createSigns(land), ...createIslands(land), createPost(parkingSign.at, land.surfaceHeightAt(parkingSign.at), 2.6), mounted(new PlaneGeometry(0.7, 0.7), parkingSign, land.surfaceHeightAt(parkingSign.at) + 2.3, parkingNotice(), 0.045))
  return mergeByMaterial(furniture)
}

const colours = ['#8d1a1c', '#c9ccd0', '#1f2f57', '#d8d4c8', '#1d3a2a', '#a3a6aa', '#7a1d24', '#20242b', '#4b5a68', '#e6e4dc', '#6a5b3c', '#2f5c86']

function rowOfCars(line: MapPoint[], spacing: number, turn: number, isEmpty: (spot: number) => boolean): ParkedCar[] {
  return spotsAlong(line, spacing, spacing / 2).filter((_, spot) => !isEmpty(spot)).map(({ at, heading }, i) => ({ at, heading: heading + turn, colour: colours[(i * 7 + line.length) % colours.length] }))
}

export const parkedCars: ParkedCar[] = [
  ...rowOfCars([[22, -74], [71, -54.4]], 2.7, Math.PI / 2, (spot) => spot % 6 === 3), ...rowOfCars([[74, -71.6], [32.8, -88.8]], 2.7, Math.PI / 2, (spot) => spot % 5 === 2 || spot > 14),
  ...rowOfCars(shifted(eastParkingLane, 5.2).slice(5), 2.8, Math.PI / 2 - 0.5, (spot) => spot % 7 === 5), ...rowOfCars(shifted(eastParkingLane, -5.2).slice(8), 2.8, -Math.PI / 2 + 0.5, (spot) => spot % 4 === 1),
  ...rowOfCars([[876, -60], [881, -112]], 4.6, Math.PI / 2 + 0.3, (spot) => spot % 4 === 2), ...rowOfCars([[930, -84], [946, -112]], 5.2, 0.6, (spot) => spot % 3 === 1),
  ...raceDayCars,
]

const growthChunk = 50

export function createUndergrowth(land: Land, route: MapPoint[]) {
  const random = seededRandom(41)
  const marks = spotsAlong(route, 2)
  const routeLength = marks.length * 2
  const placement = new Object3D()
  const plant = (color: string, sway: number) => {
    const material = new MeshStandardMaterial({ color, roughness: 0.85, side: 2 })
    swayInWind(material, sway)
    return material
  }
  const [grass, dryGrass, twigs] = [plant('#6c8238', 0.06), plant('#9a8a4a', 0.06), plant('#3f5a26', 0.02)]
  const flower = new MeshStandardMaterial({ color: '#c86fb4', roughness: 0.8 })
  const [blades, tallBlades, bush, blossom] = [bladeTuft(11, 0.5, 5), bladeTuft(8, 0.35, 9), bladeTuft(26, 0.8, 7), new SphereGeometry(0.03, 5, 4)]

  const scatter = (from: number, count: number, shape: BufferGeometry, material: Material, kinds: string[], reach: number, size: () => [number, number], lift = 0) => () => {
    const matrices = Array.from({ length: count * sceneDetail.growth }, () => {
      const { at, heading } = marks[Math.min(marks.length - 1, Math.floor((from + random() * growthChunk) / 2))]
      const left = (random() < 0.5 ? -1 : 1) * (3.5 + random() ** 1.4 * reach)
      const spot: MapPoint = [at[0] - Math.sin(heading) * left + random(), at[1] + Math.cos(heading) * left + random()]
      if (land.pavingAt(spot) !== 'none' || !kinds.includes(land.kindAt(spot))) return null
      const [wide, tall] = size()
      placement.position.copy(toWorld(spot, land.surfaceHeightAt(spot) - 0.02 + lift * (0.7 + random() * 0.6)))
      placement.rotation.y = random() * 6
      placement.scale.set(wide, tall, wide)
      placement.updateMatrix()
      return placement.matrix.clone()
    }).filter((matrix) => matrix !== null)
    if (!matrices.length) return null
    const mesh = new InstancedMesh(shape, material, matrices.length)
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
    mesh.receiveShadow = true
    return mesh
  }
  const stream = createChunkStream(growthChunk, routeLength, { behind: 70, ahead: 260 }, (from) => [
    scatter(from, 3400, blades, grass, ['grass', 'gravel', 'forest'], 16, () => [0.7 + random() * 0.8, 0.8 + random()]),
    scatter(from, 900, tallBlades, dryGrass, ['grass', 'gravel', 'sand'], 18, () => [1 + random(), 1.8 + random() * 1.6]),
    scatter(from, 1500, bush, twigs, ['forest'], 30, () => [0.9 + random() * 0.7, 0.8 + random() * 0.7]),
    scatter(from, 60, blossom, flower, ['grass', 'gravel'], 12, () => [0.8, 1.6], 0.35),
  ])
  let along = 0
  const follow = ([east, north]: MapPoint) => {
    const distanceAt = (i: number) => Math.hypot(marks[i].at[0] - east, marks[i].at[1] - north)
    along = 2 * marks.reduce((best, _, i) => (distanceAt(i) < distanceAt(best) ? i : best), 0)
    stream.follow(along)
  }
  return { group: stream.group, follow }
}

const carBody = ({ at: [east, north], heading }: ParkedCar): Obstacle => {
  const [reachEast, reachNorth] = [Math.cos(heading) * 1.25, Math.sin(heading) * 1.25]
  return { wall: [[east - reachEast, north - reachNorth], [east + reachEast, north + reachNorth]], thickness: 0.8 }
}

export function createObstacles(land: Land) {
  const { add, near } = createObstacleIndex()
  const wallsOf = (line: MapPoint[]): Wall[] => line.slice(1).map((to, i) => [line[i], to])
  const post = (thickness: number) => (at: MapPoint) => add({ wall: [at, at], thickness })
  const { west, south, east, north } = land.bounds
  const edge: MapPoint[] = [[west + 12, south + 12], [east - 12, south + 12], [east - 12, north - 12], [west + 12, north - 12]]
  const solids = [...houses.map(({ corners }) => corners), ...Object.values(gateWings), edge].flatMap(closedLoop)
  solids.forEach((wall) => add({ wall, thickness: 0.1 }))
  pipeBarriers.flatMap(wallsOf).forEach((wall) => add({ wall, thickness: 0.25 }))
  concreteBarriers.flatMap(wallsOf).forEach((wall) => add({ wall, thickness: 0.8 }))
  ;[...fences.flatMap(wallsOf), ...sponsorBoards].forEach((wall) => add({ wall, thickness: 0.08 }))
  raceDaySolids.forEach(add)
  parkedCars.map(carBody).forEach(add)
  ;[...pitRoof, ...gantryFeet, ...gatePosts].forEach(post(0.2))
  mastSpots.forEach(post(0.2))
  flagpoles.forEach(post(0.09))
  post(2)(towerCorner)
  lampSpots(land).forEach(({ foot }) => post(0.13)(foot))
  ;[...signs.dividers, ...signs.crossings, ...signs.yields, signs.townBoard, signs.racewayBoard, parkingSign].forEach(({ at }) => post(0.06)(at))
  land.trees.forEach(({ at, height }) => post(0.08 + height * 0.008)(at))
  return near
}
