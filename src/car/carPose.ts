import { toWorld, type MapPoint } from '../kouvola/map'
import { wheelPlaces } from './wheelPlaces'
import type { Corolla } from './corolla'
import { wheelRadius } from './corollaBody'
import type { CarState, Controls } from './driving'

function createSuspension(stiffness: number, damping: number, initial = 0) {
  let [lean, leanRate] = [initial, 0]
  return (target: number, dt: number) => {
    const steps = Math.max(1, Math.ceil(dt / 0.008))
    for (let i = 0; i < steps; i++) {
      leanRate += ((target - lean) * stiffness - leanRate * damping) * (dt / steps)
      lean += leanRate * (dt / steps)
    }
    return lean
  }
}

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length

export function createCarPose({ model, body, steeredWheels, rollingWheels, lights }: Corolla, groundHeightAt: (point: MapPoint) => number) {
  const [climb, bank] = [createSuspension(420, 30), createSuspension(420, 30)]
  const [roll, pitch] = [createSuspension(190, 13), createSuspension(170, 13)]
  const settledAt = (height: number) => createSuspension(420, 30, height)
  let heave = settledAt(0)
  let lastGround = 0

  return (car: CarState, controls: Controls, dt: number) => {
    const { front, rear } = wheelPlaces(car)
    const [frontLeft, frontRight, rearLeft, rearRight] = [...front, ...rear].map(groundHeightAt)
    const ground = average([frontLeft, frontRight, rearLeft, rearRight])
    if (Math.abs(ground - lastGround) > 1) heave = settledAt(ground)
    lastGround = ground
    model.position.copy(toWorld(car.position, heave(ground, dt)))
    model.rotation.set(
      bank((rearRight + frontRight - rearLeft - frontLeft) / 2 / -1.496, dt), car.heading, climb((frontLeft + frontRight - rearLeft - rearRight) / 2 / 2.465, dt), 'YZX')
    body.rotation.x = roll(car.acceleration.sideways * 0.0062, dt)
    body.rotation.z = pitch(car.acceleration.forward * 0.0042, dt)
    steeredWheels.forEach((wheel) => { wheel.rotation.y = car.steerAngle })
    rollingWheels.forEach((wheel, i) => {
      const isLocked = controls.handbrake && i >= 2
      if (!isLocked) wheel.rotation.z -= (car.forwardSpeed / wheelRadius) * dt
    })
    lights.uBrake.value = controls.throttle * car.forwardSpeed < -0.5 || controls.handbrake ? 1 : 0
  }
}
