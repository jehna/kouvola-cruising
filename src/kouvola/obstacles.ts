import type { Obstacle, Surroundings } from '../car/driving'
import {
  barricades, bicycleShelterLine, busShelterLine, columbiaFootprint, closedLoop, lampPosts, parkedCars, signPosts, taxiPost, terraceColumns, trafficLightPosts, type MapPoint, type ParkedCar, type Wall,
} from './map'
import { nearPlantings } from './plantings'

const boundaries: Wall[] = [
  [[-143.2, 3.6], [-134, 4.6]], [[-134, 4.6], [-85, 8.6]], [[-85, 8.6], [-16, 14]], [[-1, 15.5], [13, 14.5]], [[14, 0], [16, -8]],
  [[16, -8], [35, -9.5]], [[35, -9.5], [36.5, -29]], [[36.5, -29], [39, -58]], [[39, -58], [-1.6, -61.5]], [[-1.6, -61.5], [-1.6, -57.4]],
  [[-12, -56], [-17, -45]], [[-142, -18], [-139, -39]], [[-127, -38], [-121, -33.5]], [[-121, -33.5], [-39, -24.2]], [[-39, -24.2], [-39, -37]],
]

const standingAt = (thickness: number) => (at: MapPoint): Obstacle => ({ wall: [at, at], thickness })

const carBody = ({ at: [east, north], heading }: ParkedCar): Obstacle => {
  const [reachEast, reachNorth] = [Math.cos(heading) * 1.25, Math.sin(heading) * 1.25]
  return { wall: [[east - reachEast, north - reachNorth], [east + reachEast, north + reachNorth]], thickness: 0.8 }
}

const isWithinReach = ([east, north]: MapPoint) => east > -146 && east < 42 && north > -64 && north < 18

const [shelterWest, shelterEast] = busShelterLine
const shelterCentre: Wall = [[shelterWest[0] - 0.08, shelterWest[1] + 0.75], [shelterEast[0] - 0.08, shelterEast[1] + 0.75]]

const obstacles: Obstacle[] = [
  ...[...barricades, ...closedLoop(columbiaFootprint), ...boundaries].map((wall) => ({ wall, thickness: 0 })),
  ...terraceColumns.map((wall) => ({ wall, thickness: 0.27 })),
  { wall: bicycleShelterLine, thickness: 0.85 },
  { wall: shelterCentre, thickness: 0.8 },
  ...lampPosts.filter(isWithinReach).map(standingAt(0.12)),
  ...[...signPosts, ...trafficLightPosts, taxiPost].map(standingAt(0.05)),
  ...nearPlantings.filter(({ at, species }) => species !== 'bush' && isWithinReach(at)).map(({ at }) => standingAt(0.28)(at)),
  ...parkedCars.filter(({ at }) => isWithinReach(at)).map(carBody),
]

export const kouvolaSurroundings: Surroundings = { obstaclesNear: () => obstacles, gripAt: () => 1, slopeAhead: () => 0 }
