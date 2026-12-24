import { spanLength, type MapPoint } from '../kouvola/map'
import { createJunctionProbe, type JunctionPlan } from './junctionPlan'
import { createTerrainGrid, type TerrainPlan } from './terrainGrid'

export type SideRoad = { width: number; isPaved: boolean; isMarked: boolean; points: MapPoint[] }

type RouteFile = {
  finish: number
  pathEnd: number
  junction: JunctionPlan
  closure: [MapPoint, MapPoint]
  wallBehindClosure: MapPoint[]
  railway: { north: MapPoint[]; south: MapPoint[] }
  grid: TerrainPlan
  road: [east: number, north: number, height: number][]
  trees: number[]
  buildings: MapPoint[][]
  sideRoads: SideRoad[]
}

export type TreeSpot = { at: MapPoint; height: number; species: 'pine' | 'spruce' | 'birch' }
export type GroundKind = 'forest' | 'field' | 'meadow' | 'yard'
export type RoadPlace = { along: number; left: number; height: number }

const kinds: GroundKind[] = ['forest', 'field', 'meadow', 'yard']
const speciesOrder = ['pine', 'spruce', 'birch'] as const

const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x))
const smoothstep = (low: number, high: number, x: number) => {
  const t = clamp((x - low) / (high - low), 0, 1)
  return t * t * (3 - 2 * t)
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t

export const crossSection = { halfRoad: 3.5, shoulder: 4.3, path: { from: 8.2, to: 11 }, leftEdge: 11.6, rightEdge: 4.8 }

function profileAt(left: number, ditchDepth: number) {
  const crown = -0.02 * Math.abs(left)
  if (left <= crossSection.shoulder) return crown - 0.05 * smoothstep(3.6, 4.3, Math.abs(left))
  const ditch = -ditchDepth * smoothstep(4.3, 6, left) * (1 - smoothstep(6.4, 8, left))
  return -0.13 + ditch + 0.08 * smoothstep(7.4, 8.2, left)
}

function createSideRoadIndex(sideRoads: SideRoad[]) {
  const cell = 10
  const byCell = new Map<string, { at: MapPoint; road: SideRoad }[]>()
  const keyOf = ([east, north]: MapPoint) => `${Math.floor(east / cell)},${Math.floor(north / cell)}`
  for (const road of sideRoads) {
    for (const at of road.points) byCell.set(keyOf(at), [...(byCell.get(keyOf(at)) ?? []), { at, road }])
  }
  return ([east, north]: MapPoint) => {
    let nearest: { road: SideRoad; beyondEdge: number } | null = null
    for (let dx = -cell; dx <= cell; dx += cell) {
      for (let dy = -cell; dy <= cell; dy += cell) {
        for (const { at, road } of byCell.get(keyOf([east + dx, north + dy])) ?? []) {
          const beyondEdge = spanLength(at, [east, north]) - road.width / 2
          if (!nearest || beyondEdge < nearest.beyondEdge) nearest = { road, beyondEdge }
        }
      }
    }
    return nearest
  }
}

export async function loadLand() {
  const base = `${import.meta.env.BASE_URL}rantatie/`
  const [route, terrain] = await Promise.all([
    fetch(`${base}route.json`).then((response): Promise<RouteFile> => response.json()),
    fetch(`${base}terrain.bin`).then((response) => response.arrayBuffer()).then((buffer) => new Int16Array(buffer)),
  ])
  const { road } = route
  const grid = createTerrainGrid(route.grid, terrain)
  const roadPoints = road.map(([east, north]): MapPoint => [east, north])
  const spacing = 5

  const wildHeightAt = grid.smoothAt('height')
  const roughRoadDistanceAt = grid.smoothAt('roadDistance')
  const shoreDistanceAt = grid.smoothAt('shoreDistance')
  const nearestKindAt = grid.nearestAt('kind')
  const kindAt = (point: MapPoint) => kinds[nearestKindAt(point)]
  const sideRoadAt = createSideRoadIndex(route.sideRoads)

  const bucketSize = 25
  const buckets = new Map<string, number[]>()
  roadPoints.forEach(([east, north], i) => {
    const [x, y] = [Math.floor(east / bucketSize), Math.floor(north / bucketSize)]
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) buckets.set(`${x + dx},${y + dy}`, [...(buckets.get(`${x + dx},${y + dy}`) ?? []), i])
  })

  const roadPlaceAt = ([east, north]: MapPoint): RoadPlace | null => {
    const candidates = buckets.get(`${Math.floor(east / bucketSize)},${Math.floor(north / bucketSize)}`) ?? []
    let best: (RoadPlace & { distance: number }) | null = null
    for (const i of candidates) {
      if (i >= road.length - 1) continue
      const [[fromEast, fromNorth, fromHeight], [toEast, toNorth, toHeight]] = [road[i], road[i + 1]]
      const [legEast, legNorth] = [toEast - fromEast, toNorth - fromNorth]
      const length = Math.hypot(legEast, legNorth)
      const t = clamp(((east - fromEast) * legEast + (north - fromNorth) * legNorth) / length ** 2, 0, 1)
      const [awayEast, awayNorth] = [east - fromEast - legEast * t, north - fromNorth - legNorth * t]
      const distance = Math.hypot(awayEast, awayNorth)
      if (best && distance >= best.distance) continue
      const side = Math.sign(legEast * awayNorth - legNorth * awayEast) || 1
      best = { distance, along: (i + t) * spacing, left: distance * side, height: mix(fromHeight, toHeight, t) }
    }
    return best
  }

  const pointBeside = (along: number, left: number): MapPoint => {
    const position = clamp(along / spacing, 0, road.length - 1.001)
    const i = Math.floor(position)
    const directionAt = (index: number): MapPoint => {
      const [before, after] = [road[Math.max(0, index - 1)], road[Math.min(road.length - 1, index + 1)]]
      const length = Math.hypot(after[0] - before[0], after[1] - before[1])
      return [(after[0] - before[0]) / length, (after[1] - before[1]) / length]
    }
    const [from, to] = [directionAt(i), directionAt(i + 1)]
    const [forwardEast, forwardNorth] = [mix(from[0], to[0], position - i), mix(from[1], to[1], position - i)]
    const [east, north] = [mix(road[i][0], road[i + 1][0], position - i), mix(road[i][1], road[i + 1][1], position - i)]
    return [east - forwardNorth * left, north + forwardEast * left]
  }

  const junctionProbe = createJunctionProbe(route.junction)
  const openRoadHeightAt = (point: MapPoint) => {
    const wild = wildHeightAt(point)
    const place = roadPlaceAt(point)
    if (!place) return wild
    const edge = place.left > 0 ? crossSection.leftEdge : crossSection.rightEdge
    const reach = place.left > 0 ? 5 : 4.5
    const beyondSideRoad = place.left > 4 ? sideRoadAt(point)?.beyondEdge ?? Infinity : Infinity
    return mix(place.height + profileAt(place.left, 0.42 * smoothstep(0.4, 2.6, beyondSideRoad)), wild, smoothstep(edge, edge + reach, Math.abs(place.left)))
  }

  const surfaceHeightAt = (point: MapPoint) => mix(openRoadHeightAt(point), route.junction.level, junctionProbe.coverAt(point))

  const trees = Array.from({ length: route.trees.length / 4 }, (_, i): TreeSpot => {
    const [east, north, height, species] = route.trees.slice(i * 4, i * 4 + 4)
    return { at: [east, north], height, species: speciesOrder[species] }
  })

  return {
    grid, trees, buildings: route.buildings, sideRoads: route.sideRoads, sideRoadAt, roadPoints, length: (road.length - 1) * spacing, finish: route.finish, pathEnd: route.pathEnd, railway: route.railway, closure: route.closure, wallBehindClosure: route.wallBehindClosure, junction: route.junction, junctionProbe,
    wildHeightAt, roughRoadDistanceAt, shoreDistanceAt, kindAt, roadPlaceAt, pointBeside, surfaceHeightAt,
  }
}

export type Land = Awaited<ReturnType<typeof loadLand>>
