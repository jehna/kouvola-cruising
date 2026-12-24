import { PerspectiveCamera, Vector3 } from 'three'
import { showFineDetail } from '../atmosphere/fineDetail'
import type { CarState } from './driving'
import type { Viewpoint } from './vehicle'

const blend = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)

const narrowestView = Math.PI / 4
const fovInPortrait = (aspect: number) => (Math.atan(Math.tan(narrowestView / 2) / aspect) * 360) / Math.PI

export function createChaseCamera({ distance: closest, height, focusHeight }: Viewpoint, viewDistance = 900) {
  const camera = new PerspectiveCamera(50, 1, 0.1, viewDistance)
  showFineDetail(camera)
  const position = new Vector3()
  const focus = new Vector3()
  let heading: number | null = null

  const follow = (car: CarState, carPosition: Vector3, dt: number) => {
    heading ??= car.heading
    const travel = car.heading + Math.atan2(car.sidewaysSpeed, Math.max(6, car.forwardSpeed)) * 0.6
    const lag = Math.atan2(Math.sin(travel - heading), Math.cos(travel - heading))
    heading += lag * blend(4.2, dt)
    const speed = Math.abs(car.forwardSpeed)
    const distance = closest + speed * 0.045
    position.set(carPosition.x - Math.cos(heading) * distance, carPosition.y + height + speed * 0.012, carPosition.z + Math.sin(heading) * distance)
    focus.set(carPosition.x + Math.cos(heading) * 4, carPosition.y + focusHeight, carPosition.z - Math.sin(heading) * 4)
    camera.position.copy(position)
    camera.lookAt(focus)
    camera.fov += (Math.max(50 + speed * 0.75, fovInPortrait(camera.aspect)) - camera.fov) * blend(3, dt)
    camera.updateProjectionMatrix()
  }
  const snap = () => { heading = null }
  return { camera, follow, snap }
}
