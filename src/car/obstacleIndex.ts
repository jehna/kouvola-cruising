import type { MapPoint } from '../kouvola/map'
import type { Obstacle } from './driving'

const cell = 24

export function createObstacleIndex() {
  const byCell = new Map<string, Obstacle[]>()
  const cellOf = ([east, north]: MapPoint) => [Math.floor(east / cell), Math.floor(north / cell)] as const
  const add = (obstacle: Obstacle) => {
    const [from, to] = [cellOf(obstacle.wall[0]), cellOf(obstacle.wall[1])]
    for (let x = Math.min(from[0], to[0]) - 1; x <= Math.max(from[0], to[0]) + 1; x++) {
      for (let y = Math.min(from[1], to[1]) - 1; y <= Math.max(from[1], to[1]) + 1; y++) byCell.set(`${x},${y}`, [...(byCell.get(`${x},${y}`) ?? []), obstacle])
    }
  }
  const none: Obstacle[] = []
  const near = (position: MapPoint): readonly Obstacle[] => byCell.get(cellOf(position).join(',')) ?? none
  return { add, near }
}
