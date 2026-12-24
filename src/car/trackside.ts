import { PerspectiveCamera, Vector3 } from 'three'
import { toWorld, type MapPoint } from '../kouvola/map'

export type Tripod = { at: MapPoint; height: number }

export function createTracksideCamera(camera: PerspectiveCamera, tripods: readonly Tripod[], aimHeight: number) {
  const places = tripods.map(({ at, height }) => toWorld(at, height))
  const aim = new Vector3()
  let chosen = places[0]
  let heldFor = 0

  return (car: Vector3, dt: number) => {
    heldFor += dt
    const nearest = places.reduce((best, place) => (place.distanceToSquared(car) < best.distanceToSquared(car) ? place : best))
    if (nearest !== chosen && ((heldFor > 3.2 && chosen.distanceTo(car) > nearest.distanceTo(car) + 5) || chosen.distanceTo(car) > 150)) {
      chosen = nearest
      heldFor = 0
    }
    aim.copy(car).setY(car.y + aimHeight)
    camera.position.copy(chosen)
    camera.lookAt(aim)
    camera.fov = Math.min(62, Math.max(24, 640 / (chosen.distanceTo(car) + 5)))
    camera.updateProjectionMatrix()
  }
}
