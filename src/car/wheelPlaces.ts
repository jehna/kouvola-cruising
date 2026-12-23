import type { MapPoint } from '../kouvola/map'
import type { CarState } from './driving'
import { wheelbaseHalf } from './corollaBody'

const halfTrack = 0.748

export function wheelPlaces({ position: [east, north], heading }: CarState) {
  const [cos, sin] = [Math.cos(heading), Math.sin(heading)]
  const place = (forward: number, left: number): MapPoint => [east + cos * forward - sin * left, north + sin * forward + cos * left]
  return {
    front: [place(wheelbaseHalf, halfTrack), place(wheelbaseHalf, -halfTrack)],
    rear: [place(-wheelbaseHalf, halfTrack), place(-wheelbaseHalf, -halfTrack)],
  }
}
