import { isInside, nearestOffset, closedLoop, type MapPoint } from '../kouvola/map'

export type Placed = { at: MapPoint; facing: MapPoint }

export type JunctionPlan = {
  level: number
  asphalt: MapPoint[]
  leftKerb: MapPoint[]
  rightKerb: MapPoint[]
  islands: MapPoint[][]
  crossing: { centre: MapPoint; across: MapPoint; spans: [from: number, to: number][] }
  hatching: MapPoint[]
  lane: MapPoint[]
  lamps: { foot: MapPoint; head: MapPoint }[]
  signs: { dividers: Placed[]; rautakorpi: Placed; directions: Placed; crossings: (Placed & { yields: boolean })[] }
}

export const islandHeight = 0.13
const blendDistance = 5

export function boundsOf(points: MapPoint[], margin: number) {
  const [easts, norths] = [points.map(([east]) => east), points.map(([, north]) => north)]
  return { west: Math.min(...easts) - margin, east: Math.max(...easts) + margin, south: Math.min(...norths) - margin, north: Math.max(...norths) + margin }
}

export function createJunctionProbe({ asphalt, islands }: JunctionPlan) {
  const { west, east, south, north } = boundsOf(asphalt, blendDistance)
  const edges = closedLoop(asphalt)
  const coverAt = (point: MapPoint) => {
    if (point[0] < west || point[0] > east || point[1] < south || point[1] > north) return 0
    if (isInside(point, asphalt)) return 1
    const distance = Math.min(...edges.map((edge) => Math.hypot(...nearestOffset(point, edge))))
    const t = Math.max(0, 1 - distance / blendDistance)
    return t * t * (3 - 2 * t)
  }
  return { coverAt, isOnIsland: (point: MapPoint) => islands.some((island) => isInside(point, island)) }
}
