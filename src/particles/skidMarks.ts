import { BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three'
import { rearSlide, type CarState, type Controls } from '../car/driving'
import { wheelPlaces } from '../car/wheelPlaces'
import type { Vehicle } from '../car/vehicle'
import type { MapPoint } from '../kouvola/map'

const capacity = 2400
const shortestSegment = 0.16
const visibleSeconds = 14

type Trail = { at: MapPoint; edges: [MapPoint, MapPoint]; strength: number }

export function createSkidMarks(groundHeightAt: (point: MapPoint) => number, { stance, handling }: Vehicle) {
  const halfWidth = stance.tyreWidth / 2
  const geometry = new BufferGeometry()
  const attribute = (name: string, itemSize: number) => {
    const values = new Float32BufferAttribute(new Float32Array(capacity * 4 * itemSize), itemSize).setUsage(DynamicDrawUsage)
    geometry.setAttribute(name, values)
    return values
  }
  const [positions, marks, across] = [attribute('position', 3), attribute('aMark', 2), attribute('aAcross', 1)]
  for (let i = 0; i < marks.count; i++) marks.setXY(i, -1000, 0)
  geometry.setIndex(Array.from({ length: capacity }, (_, i) => [0, 1, 2, 1, 3, 2].map((corner) => i * 4 + corner)).flat())
  const uniforms = { uSeconds: { value: 0 } }
  const material = new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: 2,
    vertexShader: /* glsl */ `
      attribute vec2 aMark; attribute float aAcross; varying vec2 vMark; varying float vAcross;
      void main() { vMark = aMark; vAcross = aAcross; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vMark; varying float vAcross; uniform float uSeconds;
      void main() {
        float fading = 1.0 - smoothstep(${(visibleSeconds * 0.35).toFixed(1)}, ${visibleSeconds.toFixed(1)}, uSeconds - vMark.x);
        float tread = 0.72 + 0.28 * smoothstep(0.1, 0.35, abs(fract(vAcross * 1.5 + 0.25) - 0.5));
        float edge = 1.0 - smoothstep(0.75, 1.0, abs(vAcross));
        gl_FragColor = vec4(vec3(0.008, 0.007, 0.01), vMark.y * fading * tread * edge * 0.78);
      }`,
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  const trails = new Map<string, Trail>()
  let next = 0

  const layRubber = (from: Trail, to: Trail, seconds: number) => {
    const corners = [[from.edges[0], from.strength, -1], [from.edges[1], from.strength, 1], [to.edges[0], to.strength, -1], [to.edges[1], to.strength, 1]] as const
    corners.forEach(([[east, north], strength, side], corner) => {
      const vertex = next * 4 + corner
      positions.setXYZ(vertex, east, groundHeightAt([east, north]) + 0.014, -north)
      marks.setXY(vertex, seconds, strength)
      across.setX(vertex, side)
    })
    next = (next + 1) % capacity
    for (const values of [positions, marks, across]) values.needsUpdate = true
  }

  const followWheel = (wheel: string, at: MapPoint, travel: MapPoint, strength: number, seconds: number) => {
    const previous = trails.get(wheel)
    if (strength <= 0) return void trails.delete(wheel)
    const [east, north] = previous ? [at[0] - previous.at[0], at[1] - previous.at[1]] : travel
    const length = Math.hypot(east, north)
    if (previous && length < shortestSegment) return
    const [sideEast, sideNorth] = [(-north / length) * halfWidth, (east / length) * halfWidth]
    const current: Trail = { at, strength, edges: [[at[0] + sideEast, at[1] + sideNorth], [at[0] - sideEast, at[1] - sideNorth]] }
    trails.set(wheel, current)
    if (!previous || length > 3) return
    layRubber(previous, current, seconds)
  }

  const mark = (car: CarState, controls: Controls, seconds: number) => {
    uniforms.uSeconds.value = seconds
    const { front, rear } = wheelPlaces(car, stance)
    const [cos, sin] = [Math.cos(car.heading), Math.sin(car.heading)]
    const travel: MapPoint = [cos * car.forwardSpeed - sin * car.sidewaysSpeed + cos * 0.01, sin * car.forwardSpeed + cos * car.sidewaysSpeed + sin * 0.01]
    const speed = Math.hypot(car.forwardSpeed, car.sidewaysSpeed)
    const lockedRear = controls.handbrake && speed > 2 ? 0.75 : 0
    const rearStrength = Math.min(1, Math.max(lockedRear, (Math.abs(rearSlide(car, handling)) - 1.5) / 3))
    const isBrakingHard = controls.throttle * car.forwardSpeed < -5
    const isSpinning = handling.spinsAtLaunch && controls.throttle > 0.8 && car.forwardSpeed > 0.2 && car.forwardSpeed < 5
    const frontStrength = Math.max(isSpinning ? 0.7 : 0, isBrakingHard ? 0.4 : 0, rearStrength > 0.3 ? rearStrength * 0.55 : 0)
    rear.forEach((at, i) => followWheel(`rear${i}`, at, travel, rearStrength, seconds))
    front.forEach((at, i) => followWheel(`front${i}`, at, travel, frontStrength, seconds))
  }
  return { mesh, mark }
}
