import { DepthTexture, DirectionalLight, LessEqualCompare, LinearFilter, PointLight, RedFormat, SpotLight, UnsignedIntType, Vector3, WebGLRenderTarget, type Scene } from 'three'
import type { CarModel } from '../car/vehicle'
import type { Atmosphere } from './summerNight'
import { lightDirection } from './keyLight'
import { sceneDetail } from './sceneDetail'

function createShadowMap(size: number) {
  const depthTexture = new DepthTexture(size, size, UnsignedIntType)
  depthTexture.compareFunction = LessEqualCompare
  depthTexture.minFilter = depthTexture.magFilter = LinearFilter
  return new WebGLRenderTarget(size, size, { format: RedFormat, depthTexture })
}

function createKeyLight({ colour, intensity }: Atmosphere['light']) {
  const sun = new DirectionalLight(colour, intensity)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(sceneDetail.shadowMapSize)
  sun.shadow.map = createShadowMap(sceneDetail.shadowMapSize)
  sun.shadow.needsUpdate = true
  Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 420 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.06
  sun.shadow.bias = -0.0004
  sun.shadow.radius = 2.5
  return sun
}

export function createHeadlights(car: CarModel, { power, reach }: Atmosphere['headlights']) {
  const beam = new SpotLight('#ffe3b0', power, reach, 0.5, 0.75, 1.7)
  const { headlights, tailLights, underglow: glowColour } = car.lamps
  beam.position.set(...headlights, 0)
  beam.target.position.set(12, -0.4, 0)
  const tailGlow = new PointLight('#ff1c10', 0.6, 5, 1.8)
  tailGlow.position.set(...tailLights, 0)
  car.model.add(beam, beam.target, tailGlow)
  if (!glowColour) return
  const underglow = new PointLight(glowColour, 3, 1.5, 1.2)
  underglow.position.set(0, 0.12, 0)
  car.model.add(underglow)
}

const lampPower = 60
const lampReach = 24

export function createLightsAround(scene: Scene, lampHeads: Vector3[], light: Atmosphere['light']) {
  const sun = createKeyLight(light)
  const nearbyLamps = Array.from({ length: 3 }, () => new PointLight('#ff9c4a', 0, lampReach, 1.5))
  scene.add(sun, sun.target, ...nearbyLamps)
  const follow = (position: Vector3) => {
    sun.target.position.copy(position)
    sun.position.copy(position).addScaledVector(lightDirection, 200)
    const nearest = [...lampHeads].sort((a, b) => a.distanceToSquared(position) - b.distanceToSquared(position))
    nearbyLamps.forEach((lamp, i) => {
      if (!nearest[i]) return
      lamp.position.copy(nearest[i])
      const distance = Math.hypot(nearest[i].x - position.x, nearest[i].z - position.z)
      lamp.intensity = lampPower * Math.max(0, 1 - distance / lampReach)
    })
  }
  return { sun, follow }
}
