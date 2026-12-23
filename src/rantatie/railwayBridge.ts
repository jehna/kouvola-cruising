import {
  BoxGeometry, BufferGeometry, CatmullRomCurve3, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, Shape, Vector2, type Material,
} from 'three'
import { paleMetal, slateMetal } from '../kouvola/buildingParts'
import { addAll, beam } from '../kouvola/facade'
import { spanLength, toWorld, type MapPoint, type Wall } from '../kouvola/map'
import { mergeByMaterial } from '../kouvola/mergeByMaterial'
import { createSolidMaterial } from '../kouvola/wallMaterial'
import { coverWithMeadow, createMeadowMaterial } from './ground'
import type { Land } from './land'

const opening = { left: 6.2, right: -5.4 }
const deck = { aboveRoad: 6.4, halfWidth: 5.2, thickness: 0.9, haunch: 0.75, haunchLength: 2.2 }
const slope = 1.6
const trackCentres = [-2.25, 2.25]
const halfGauge = 0.762
const levelFor = 90
const runsDownBy = 420
const aboveGround = 1.5
const smoothedOver = 12
const stationSpacing = 6
const stationsPerPiece = 80

type Station = { at: MapPoint; sideways: MapPoint; top: number; ground: number }
type Section = [across: number, height: number][]
type Direction = 'north' | 'south'

const beside = ({ at, sideways }: Station, across: number): MapPoint => [at[0] + sideways[0] * across, at[1] + sideways[1] * across]
const footOf = ({ top, ground }: Station) => deck.halfWidth + Math.max(0.5, top - ground) * slope

function headingOfRoad(land: Land, along: number) {
  const [from, to] = [land.pointBeside(along - 2, 0), land.pointBeside(along + 2, 0)]
  return Math.atan2(to[1] - from[1], to[0] - from[0])
}

const deckTopOf = (land: Land) => land.surfaceHeightAt(land.pointBeside(land.finish, 0)) + deck.aboveRoad

function whereRailwayCrosses(land: Land, left: number): MapPoint {
  const middle = land.pointBeside(land.finish, 0)
  const heading = headingOfRoad(land, land.finish)
  const leftOf = ([east, north]: MapPoint) => (north - middle[1]) * Math.cos(heading) - (east - middle[0]) * Math.sin(heading)
  const [north, south] = [land.railway.north[0], land.railway.south[0]]
  const t = (left - leftOf(south)) / (leftOf(north) - leftOf(south))
  return [south[0] + (north[0] - south[0]) * t, south[1] + (north[1] - south[1]) * t]
}

function stationsTowards(land: Land, direction: Direction): Station[] {
  const start = whereRailwayCrosses(land, direction === 'north' ? opening.left : opening.right)
  const curve = new CatmullRomCurve3([start, ...land.railway[direction]].map((point) => toWorld(point)), false, 'centripetal')
  curve.arcLengthDivisions = 3000
  const count = Math.round(curve.getLength() / stationSpacing)
  const points = curve.getSpacedPoints(count).map(({ x, z }): MapPoint => [x, -z])
  const roadHeading = headingOfRoad(land, land.finish)
  const deckTop = deckTopOf(land)
  const grounds = points.map(land.wildHeightAt)
  const gradeAt = (i: number) => {
    const nearby = grounds.slice(Math.max(0, i - smoothedOver), i + smoothedOver + 1)
    return nearby.reduce((sum, ground) => sum + ground, 0) / nearby.length + aboveGround
  }
  return points.map((at, i) => {
    const [before, after] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]]
    const length = spanLength(before, after)
    const [east, north] = [(after[0] - before[0]) / length, (after[1] - before[1]) / length]
    const turned: MapPoint = direction === 'north' ? [north, -east] : [-north, east]
    const progress = Math.min(1, Math.max(0, (i * stationSpacing - levelFor) / (runsDownBy - levelFor)))
    return {
      at, sideways: i === 0 ? [Math.cos(roadHeading), Math.sin(roadHeading)] : turned,
      top: deckTop + (gradeAt(i) - deckTop) * progress * progress * (3 - 2 * progress), ground: grounds[i],
    }
  })
}

function sweep(stations: Station[], sectionAt: (station: Station) => Section) {
  const sections = stations.map(sectionAt)
  const corners = sections[0].length
  const positions = stations.flatMap((station, i) => sections[i].flatMap(([across, height]) => {
    const [east, north] = beside(station, across)
    return [east, height, -north]
  }))
  const indices = stations.slice(1).flatMap((_, i) => Array.from({ length: corners - 1 }, (_, corner) => {
    const [a, b] = [i * corners + corner, (i + 1) * corners + corner]
    return [a, b, b + 1, a, b + 1, a + 1]
  }).flat())
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

const embankmentSection = (station: Station): Section => {
  const foot = footOf(station)
  return [[-foot - 1, station.ground - 1.2], [-deck.halfWidth, station.top], [-deck.halfWidth, station.top], [deck.halfWidth, station.top], [deck.halfWidth, station.top], [foot + 1, station.ground - 1.2]]
}
const bar = (across: number, bottom: number, width: number, height: number) => ({ top }: Station): Section => [
  [across - width / 2, top + bottom], [across - width / 2, top + bottom + height], [across + width / 2, top + bottom + height], [across + width / 2, top + bottom],
]

function litFromAbove(geometry: BufferGeometry) {
  const normals = geometry.getAttribute('normal')
  for (let i = 0; i < normals.count; i++) if (normals.getY(i) < 0) normals.setXYZ(i, -normals.getX(i), -normals.getY(i), -normals.getZ(i))
  return geometry
}

function solid(geometry: BufferGeometry, material: Material) {
  const mesh = new Mesh(geometry, material)
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

function createTracks(line: Station[]) {
  const ballast = createSolidMaterial('#6d625a', 'ballast', { roughness: 0.95 })
  const steel = new MeshStandardMaterial({ color: '#8f8279', roughness: 0.32, metalness: 0.8 })
  for (const material of [ballast, steel]) material.side = DoubleSide
  const tracks = new Group()
  tracks.add(solid(sweep(line, ({ top }) => [[-4.7, top], [-4, top + 0.3], [4, top + 0.3], [4.7, top]]), ballast))
  for (const centre of trackCentres) {
    for (const side of [-halfGauge, halfGauge]) tracks.add(solid(sweep(line, bar(centre + side, 0.36, 0.07, 0.17)), steel))
  }
  return tracks
}

function createSleepers(land: Land, line: Station[]) {
  const perStation = 9
  const nearRoad = line.slice(1).flatMap((station, i) => (land.roughRoadDistanceAt(station.at) < 75 ? [{ station, previous: line[i] }] : []))
  const sleepers = new InstancedMesh(new BoxGeometry(0.24, 0.12, 2.5), createSolidMaterial('#5a524a', 'rawConcrete'), nearRoad.length * perStation * trackCentres.length)
  const placement = new Object3D()
  nearRoad.forEach(({ station, previous }, i) => {
    placement.rotation.y = Math.atan2(station.sideways[1], station.sideways[0]) + Math.PI / 2
    trackCentres.forEach((centre, track) => {
      for (let n = 0; n < perStation; n++) {
        const at: MapPoint = [previous.at[0] + ((station.at[0] - previous.at[0]) * n) / perStation, previous.at[1] + ((station.at[1] - previous.at[1]) * n) / perStation]
        placement.position.copy(toWorld(beside({ ...station, at }, centre), station.top + 0.32))
        placement.updateMatrix()
        sleepers.setMatrixAt((i * trackCentres.length + track) * perStation + n, placement.matrix)
      }
    })
  })
  return sleepers
}

const inPieces = (stations: Station[]) => Array.from({ length: Math.ceil((stations.length - 1) / stationsPerPiece) }, (_, i) => stations.slice(i * stationsPerPiece, (i + 1) * stationsPerPiece + 1))

function createCatenary(line: Station[]) {
  const wire = new MeshStandardMaterial({ color: '#1d1d22', roughness: 0.7, side: DoubleSide })
  const catenary = new Group()
  for (const centre of trackCentres) catenary.add(new Mesh(sweep(line, bar(centre, 5.9, 0.025, 0.025)), wire), new Mesh(sweep(line, bar(centre, 7, 0.03, 0.03)), wire))
  line.filter((_, i) => i % 9 === 4).forEach((station) => {
    for (const side of [-1, 1]) {
      const [foot, tip] = [beside(station, side * 4.9), beside(station, side * 2)]
      addAll(catenary, beam(foot, beside(station, side * 4.68), station.top - 0.4, 8.4, 0.22, slateMetal), beam(foot, tip, station.top + 7.05, 0.09, 0.09, paleMetal), beam(foot, tip, station.top + 6, 0.06, 0.06, paleMetal))
    }
  })
  return catenary
}

function createGirder(land: Land, deckTop: number, concrete: Material) {
  const halfSpan = (opening.left - opening.right) / 2 + 0.7
  const { thickness, haunch, haunchLength, halfWidth } = deck
  const outline = new Shape([[-halfSpan, 0], [-halfSpan, -thickness - haunch], [-halfSpan + 0.7, -thickness - haunch], [-halfSpan + haunchLength + 0.7, -thickness], [halfSpan - haunchLength - 0.7, -thickness], [halfSpan - 0.7, -thickness - haunch], [halfSpan, -thickness - haunch], [halfSpan, 0]]
    .map(([x, y]) => new Vector2(x, y)))
  const girder = solid(new ExtrudeGeometry(outline, { depth: halfWidth * 2 + 0.5, bevelEnabled: false }), concrete)
  girder.position.copy(toWorld(land.pointBeside(land.finish, (opening.left + opening.right) / 2), deckTop))
  girder.rotation.y = headingOfRoad(land, land.finish) + Math.PI / 2
  girder.translateZ(-halfWidth - 0.25)
  return girder
}

function createAbutment(land: Land, station: Station, left: number, concrete: Material) {
  const wallThickness = 0.7
  const foot = footOf(station) + 0.5
  const outline = new Shape([[-foot, station.ground - 1], [-deck.halfWidth, station.top + 0.12], [deck.halfWidth, station.top + 0.12], [foot, station.ground - 1]].map(([x, y]) => new Vector2(x, y)))
  const wall = solid(new ExtrudeGeometry(outline, { depth: wallThickness, bevelEnabled: false }), concrete)
  wall.position.copy(toWorld(land.pointBeside(land.finish, left > 0 ? left + wallThickness : left)))
  wall.rotation.y = headingOfRoad(land, land.finish)
  return wall
}

function createParapets(land: Land, deckTop: number, concrete: Material) {
  const parapets = new Group()
  const [far, near] = [opening.left + 5, opening.right - 5]
  const heading = headingOfRoad(land, land.finish)
  for (const side of [-1, 1]) {
    const ahead = side * (deck.halfWidth + 0.15)
    const pointAt = (left: number): MapPoint => {
      const [east, north] = land.pointBeside(land.finish, left)
      return [east + Math.cos(heading) * ahead, north + Math.sin(heading) * ahead]
    }
    addAll(parapets, beam(pointAt(far), pointAt(near), deckTop - 0.12, 0.42, 0.42, concrete))
    for (const height of [0.72, 1.28]) addAll(parapets, beam(pointAt(far), pointAt(near), deckTop + height, 0.05, 0.05, paleMetal))
    for (let left = near; left <= far; left += 1.85) addAll(parapets, beam(pointAt(left), pointAt(left + 0.06), deckTop + 0.3, 1.03, 0.06, paleMetal))
  }
  return parapets
}

function createPermanentWay(line: Station[]) {
  const way = new Group()
  way.add(createTracks(line), createCatenary(line))
  return mergeByMaterial(way)
}

export function createRailwayBridge(land: Land) {
  const concrete = createSolidMaterial('#99958c', 'rawConcrete', { roughness: 0.92 })
  const meadow = createMeadowMaterial()
  const deckTop = deckTopOf(land)
  const [north, south] = [stationsTowards(land, 'north'), stationsTowards(land, 'south')]
  const line = trackLine(north, south)
  const structure = new Group()
  structure.add(createGirder(land, deckTop, concrete), createAbutment(land, north[0], opening.left, concrete), createAbutment(land, south[0], opening.right, concrete), createParapets(land, deckTop, concrete))
  const bridge = new Group()
  bridge.add(mergeByMaterial(structure), createSleepers(land, line), ...inPieces(line).map((piece) => createPermanentWay(piece)), ...[north, south].flatMap(inPieces).map((stations) => solid(coverWithMeadow(litFromAbove(sweep(stations, embankmentSection))), meadow)))
  return bridge
}

const trackLine = (north: Station[], south: Station[]) => [...north.slice(1).toReversed(), ...south.slice(1)]

export type Track = 'southbound' | 'northbound'

export function railwayTrack(land: Land, track: Track) {
  const [north, south] = [stationsTowards(land, 'north'), stationsTowards(land, 'south')]
  const points = trackLine(north, south).map((station) => ({ at: beside(station, track === 'southbound' ? trackCentres[0] : trackCentres[1]), top: station.top + 0.53 }))
  const bridgeAt = points.slice(1, north.length - 1).reduce((sum, { at }, i) => sum + spanLength(points[i].at, at), 0)
  return { points, bridgeAt }
}

export function embankmentWalls(land: Land): Wall[] {
  return (['north', 'south'] as const).flatMap((direction) => {
    const stations = stationsTowards(land, direction).filter(({ at }) => land.roughRoadDistanceAt(at) < 72)
    const [first] = stations
    const feet = stations.slice(1).filter((station, i) => spanLength(station.at, stations[i].at) < stationSpacing * 2).flatMap((station) => {
      const previous = stations[stations.indexOf(station) - 1]
      return [-1, 1].map((side): Wall => [beside(previous, side * footOf(previous)), beside(station, side * footOf(station))])
    })
    return [[beside(first, -footOf(first)), beside(first, footOf(first))], ...feet]
  })
}
