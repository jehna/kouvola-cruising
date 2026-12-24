import type { MapPoint } from '../kouvola/map'
import type { CarState } from './driving'
import type { Stance } from './vehicle'

export function wheelPlaces({ position: [east, north], heading }: CarState, { wheelbaseHalf, halfTrack }: Stance) {
  const [cos, sin] = [Math.cos(heading), Math.sin(heading)]
  const place = (forward: number, left: number): MapPoint => [east + cos * forward - sin * left, north + sin * forward + cos * left]
  return {
    front: [place(wheelbaseHalf, halfTrack), place(wheelbaseHalf, -halfTrack)],
    rear: [place(-wheelbaseHalf, halfTrack), place(-wheelbaseHalf, -halfTrack)],
  }
}
