import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Group, Points, ShaderMaterial, Vector2, Vector3 } from 'three'
import { backlightTint, lightDirection } from '../atmosphere/keyLight'

const uniforms = { uSeconds: { value: 0 }, uCentre: { value: new Vector3() }, uSun: { value: lightDirection }, uBacklightTint: { value: backlightTint }, uPixelsPerUnit: { value: 450 } }

const softDotShader = /* glsl */ `
  varying vec3 vLight;
  void main() { gl_FragColor = vec4(vLight * smoothstep(1.0, 0.1, length(gl_PointCoord - 0.5) * 2.0), 1.0); }
`

const driftingFluffShader = /* glsl */ `
  attribute vec3 aSeed;
  uniform float uSeconds, uPixelsPerUnit;
  uniform vec3 uCentre, uSun, uBacklightTint;
  varying vec3 vLight;
  void main() {
    vec3 room = vec3(44.0, 9.0, 44.0);
    vec3 wandering = position + vec3(uSeconds * 0.55, uSeconds * 0.05, uSeconds * 0.2) + 0.7 * vec3(sin(uSeconds * 0.5 + aSeed.x * 40.0), sin(uSeconds * 0.8 + aSeed.y * 40.0), cos(uSeconds * 0.6 + aSeed.z * 40.0));
    vec3 corner = vec3(uCentre.x - 22.0, uCentre.y - 1.6, uCentre.z - 22.0);
    vec3 place = corner + mod(wandering - corner, room);
    vec4 inView = viewMatrix * vec4(place, 1.0);
    gl_Position = projectionMatrix * inView;
    gl_PointSize = max((0.012 + 0.026 * aSeed.x) * uPixelsPerUnit * projectionMatrix[1][1] / max(-inView.z, 0.4), 1.2);
    float towardSun = pow(max(dot(normalize(place - cameraPosition), uSun), 0.0), 3.0);
    vLight = vec3(1.0, 0.62, 0.38) * uBacklightTint * (0.07 + 1.5 * towardSun) * smoothstep(1.0, 3.0, -inView.z) * smoothstep(22.0, 14.0, -inView.z);
  }
`

const lampMothShader = /* glsl */ `
  attribute vec3 aSeed;
  uniform float uSeconds, uPixelsPerUnit;
  varying vec3 vLight;
  void main() {
    float pace = uSeconds * (1.6 + 2.6 * aSeed.x);
    float reach = 0.35 + 1.15 * aSeed.y;
    vec3 flutter = vec3(sin(pace + aSeed.z * 50.0), 0.55 * sin(pace * 1.7 + aSeed.x * 30.0), cos(pace * 1.2 + aSeed.y * 40.0)) * reach + 0.12 * vec3(sin(pace * 9.0), cos(pace * 11.0), sin(pace * 8.0));
    vec4 inView = viewMatrix * vec4(position + flutter, 1.0);
    gl_Position = projectionMatrix * inView;
    gl_PointSize = max(0.05 * uPixelsPerUnit * projectionMatrix[1][1] / max(-inView.z, 0.4), 1.4);
    vLight = vec3(2.2, 1.25, 0.55) * (0.5 + 0.5 * sin(pace * 23.0)) * smoothstep(75.0, 25.0, -inView.z);
  }
`

function glowingDots(places: Vector3[], vertexShader: string) {
  const geometry = new BufferGeometry().setFromPoints(places)
  geometry.setAttribute('aSeed', new Float32BufferAttribute(places.flatMap(() => [Math.random(), Math.random(), Math.random()]), 3))
  const material = new ShaderMaterial({ uniforms, vertexShader, fragmentShader: softDotShader, blending: AdditiveBlending, transparent: true, depthWrite: false })
  const dots = new Points(geometry, material)
  dots.frustumCulled = false
  dots.onBeforeRender = (renderer) => {
    uniforms.uPixelsPerUnit.value = (renderer.getRenderTarget()?.height ?? renderer.getDrawingBufferSize(new Vector2()).y) / 2
  }
  return dots
}

export function createSummerAir(lampHeads: Vector3[]) {
  const fluff = Array.from({ length: 650 }, () => new Vector3(Math.random() * 44, Math.random() * 9, Math.random() * 44))
  const moths = lampHeads.flatMap((head) => Array.from({ length: 16 }, () => head.clone()))
  const air = new Group()
  air.add(glowingDots(fluff, driftingFluffShader), glowingDots(moths, lampMothShader))
  const drift = (seconds: number, around: Vector3) => {
    uniforms.uSeconds.value = seconds
    uniforms.uCentre.value.copy(around)
  }
  return { air, drift }
}
