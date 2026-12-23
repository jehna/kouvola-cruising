import { backlightTint, lightDirection } from '../atmosphere/keyLight'
import { BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, Points, ShaderMaterial, Vector2, Vector3 } from 'three'

export type Puff = {
  position: Vector3; velocity: Vector3; colour: Color; opacity: number
  size: number; growth: number; life: number; lift: number; drag: number
}

type LivingPuff = Puff & { age: number }

const vertexShader = /* glsl */ `
  attribute float aSize, aSpin;
  attribute vec4 aColour;
  uniform float uPixelsPerUnit;
  varying vec4 vColour;
  varying float vSize, vHeight, vSpin;
  varying vec3 vSight;
  void main() {
    vec4 inView = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * inView;
    gl_PointSize = aSize * uPixelsPerUnit * projectionMatrix[1][1] / max(-inView.z, 0.1);
    vColour = aColour * vec4(1.0, 1.0, 1.0, smoothstep(0.5, 2.2, -inView.z));
    vSize = aSize; vHeight = position.y; vSpin = aSpin;
    vSight = normalize(position - cameraPosition);
  }
`

const fragmentShader = /* glsl */ `
  varying vec4 vColour;
  varying float vSize, vHeight, vSpin;
  varying vec3 vSight;
  uniform vec3 uSun, uBacklightTint;
  float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float valueNoise(vec2 p) {
    vec2 cell = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(cell), hash21(cell + vec2(1, 0)), f.x), mix(hash21(cell + vec2(0, 1)), hash21(cell + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    vec2 fromCentre = gl_PointCoord - 0.5;
    float distance = length(fromCentre) * 2.0;
    vec2 turned = mat2(cos(vSpin), -sin(vSpin), sin(vSpin), cos(vSpin)) * fromCentre;
    float wisps = 0.45 + 0.8 * valueNoise(turned * 5.0 + vSpin * 9.0) * valueNoise(turned * 11.0 + 4.0) * 2.0;
    float isTiny = step(vSize, 0.12);
    float body = smoothstep(1.0, 0.0, distance) * mix(wisps, 1.0, isTiny);
    float aboveGround = smoothstep(0.0, 0.22, vHeight - fromCentre.y * vSize + isTiny);
    float backlight = pow(max(dot(vSight, uSun), 0.0), 5.0);
    gl_FragColor = vec4(vColour.rgb * (1.0 + vec3(3.4, 1.7, 0.8) * uBacklightTint * backlight), vColour.a * body * aboveGround);
  }
`

export function createParticlePool(capacity: number) {
  const geometry = new BufferGeometry()
  const attribute = (name: string, itemSize: number) => {
    const values = new Float32BufferAttribute(new Float32Array(capacity * itemSize), itemSize).setUsage(DynamicDrawUsage)
    geometry.setAttribute(name, values)
    return values
  }
  const [positions, sizes, spins, colours] = [attribute('position', 3), attribute('aSize', 1), attribute('aSpin', 1), attribute('aColour', 4)]
  const uniforms = { uPixelsPerUnit: { value: 450 }, uSun: { value: lightDirection }, uBacklightTint: { value: backlightTint } }
  const material = new ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false })
  const points = new Points(geometry, material)
  points.frustumCulled = false
  points.renderOrder = 5
  points.onBeforeRender = (renderer) => {
    uniforms.uPixelsPerUnit.value = (renderer.getRenderTarget()?.height ?? renderer.getDrawingBufferSize(new Vector2()).y) / 2
  }
  let living: LivingPuff[] = []

  const spawn = (puff: Puff) => { if (living.length < capacity) living.push({ ...puff, age: 0 }) }

  const advance = (dt: number) => {
    living = living.filter((puff) => (puff.age += dt) < puff.life)
    living.forEach((puff, i) => {
      puff.velocity.multiplyScalar(Math.exp(-puff.drag * dt))
      puff.velocity.y += puff.lift * dt
      puff.position.addScaledVector(puff.velocity, dt)
      const progress = puff.age / puff.life
      positions.setXYZ(i, puff.position.x, puff.position.y, puff.position.z)
      sizes.setX(i, puff.size + puff.growth * puff.age)
      spins.setX(i, (i % 17) + puff.life * 20 + puff.age * 0.7)
      colours.setXYZW(i, puff.colour.r, puff.colour.g, puff.colour.b, puff.opacity * Math.min(1, progress * 9) * (1 - progress) ** 1.4)
    })
    geometry.setDrawRange(0, living.length)
    for (const values of [positions, sizes, spins, colours]) values.needsUpdate = true
  }
  return { points, spawn, advance }
}
