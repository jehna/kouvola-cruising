import {
  Color, DepthTexture, HalfFloatType, Matrix4, NearestFilter, ShaderMaterial, UnsignedIntType, Vector2, Vector3, WebGLRenderTarget,
  type PerspectiveCamera, type Scene, type WebGLRenderer,
} from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { lightDirection } from './keyLight'
import { pixelRatioAt, type RenderLevel } from './renderLevels'
import type { Atmosphere } from './summerNight'

const fullScreenVertex = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`

const sharedGlsl = /* glsl */ `
  #include <common>
  #include <packing>
  varying vec2 vUv;
  uniform sampler2D uScene, uDepth, uShade;
  uniform vec2 uResolution, uLens;
  uniform float uNear, uFar, uExposure, uTime;
  float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float valueNoise(vec2 p) {
    vec2 cell = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(cell), hash21(cell + vec2(1, 0)), f.x), mix(hash21(cell + vec2(0, 1)), hash21(cell + vec2(1, 1)), f.x), f.y);
  }
  vec3 filmCurve(vec3 x) { x *= 0.72; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
  vec3 toDisplay(vec3 linear) { return mix(linear * 12.92, 1.055 * pow(linear, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, linear)); }
`

const contactShadowGlsl = /* glsl */ `
  ${sharedGlsl}
  vec3 viewPosition(vec2 anywhere) {
    vec2 uv = (floor(anywhere * uResolution) + 0.5) / uResolution;
    float z = perspectiveDepthToViewZ(texture2D(uDepth, uv).x, uNear, uFar);
    return vec3((uv * 2.0 - 1.0) * uLens * -z, z);
  }
  void main() {
    vec3 centre = viewPosition(vUv);
    if (-centre.z > 160.0) { gl_FragColor = vec4(1.0); return; }
    vec2 texel = 1.0 / uResolution;
    vec3 right = viewPosition(vUv + vec2(texel.x, 0.0)) - centre, left = centre - viewPosition(vUv - vec2(texel.x, 0.0));
    vec3 up = viewPosition(vUv + vec2(0.0, texel.y)) - centre, down = centre - viewPosition(vUv - vec2(0.0, texel.y));
    vec3 normal = normalize(cross(abs(right.z) < abs(left.z) ? right : left, abs(up.z) < abs(down.z) ? up : down));
    float worldRadius = 0.9;
    vec2 radius = worldRadius / (uLens * -centre.z) * 0.5;
    float turn = hash21(gl_FragCoord.xy) * 6.2831;
    float occlusion = 0.0;
    for (int i = 0; i < 18; i++) {
      float ring = (float(i) + 0.5) / 18.0;
      float angle = turn + float(i) * 2.39996;
      vec2 probe = vUv + vec2(cos(angle), sin(angle)) * sqrt(ring) * radius;
      if (any(lessThan(probe, vec2(0.0))) || any(greaterThan(probe, vec2(1.0)))) continue;
      vec3 toward = viewPosition(probe) - centre;
      float reach = length(toward);
      occlusion += max(dot(normal, toward / max(reach, 1e-4)) - 0.08, 0.0) * (1.0 - smoothstep(worldRadius * 0.6, worldRadius * 1.6, reach));
    }
    gl_FragColor = vec4(vec3(clamp(1.0 - occlusion / 18.0 * 2.5, 0.0, 1.0)), 1.0);
  }
`

const sunShaftsGlsl = /* glsl */ `
  ${sharedGlsl}
  uniform vec2 uSunOnScreen;
  uniform float uSunVisibility;
  void main() {
    vec2 stride = (uSunOnScreen - vUv) / 36.0;
    vec2 place = vUv + stride * hash21(gl_FragCoord.xy);
    vec3 shafts = vec3(0.0);
    float strength = 1.0;
    for (int i = 0; i < 36; i++) {
      float isSky = step(0.99995, texture2D(uDepth, place).x) * step(0.0, place.x) * step(place.x, 1.0) * step(0.0, place.y) * step(place.y, 1.0);
      shafts += min(texture2D(uScene, place).rgb, vec3(3.0)) * isSky * strength;
      strength *= 0.955;
      place += stride;
    }
    float aroundSun = exp(-2.6 * length((uSunOnScreen - vUv) * vec2(uLens.x / uLens.y, 1.0)));
    gl_FragColor = vec4(shafts / 36.0 * aroundSun * uSunVisibility, 1.0);
  }
`

const combineGlsl = /* glsl */ `
  ${sharedGlsl}
  uniform sampler2D uShafts;
  uniform bool uHasShade;
  uniform float uHazeDensity, uHazeFalloff;
  uniform mat4 uCameraWorld;
  uniform vec3 uSunDirection, uHazeColour, uHazeTowardLight;
  void main() {
    float shade = uHasShade ? 0.0 : 16.0;
    vec2 texel = 2.0 / uResolution;
    if (uHasShade) for (int x = -1; x <= 2; x++) for (int y = -1; y <= 2; y++) shade += texture2D(uShade, vUv + (vec2(float(x), float(y)) - 0.5) * texel).r;
    vec3 lit = min(texture2D(uScene, vUv).rgb, vec3(40.0)) * mix(0.28, 1.0, shade / 16.0);

    float depth = min(-perspectiveDepthToViewZ(texture2D(uDepth, vUv).x, uNear, uFar), 420.0);
    vec3 ray = mat3(uCameraWorld) * vec3((vUv * 2.0 - 1.0) * uLens, -1.0);
    float distance = depth * length(ray);
    vec3 sight = normalize(ray);
    float falloff = uHazeFalloff;
    float climb = sight.y * falloff;
    float hazeDepth = exp(-uCameraWorld[3].y * falloff) * (abs(climb) < 1e-4 ? distance : (1.0 - exp(-climb * distance)) / climb);
    float haze = 1.0 - exp(-hazeDepth * uHazeDensity);
    float towardSun = pow(max(dot(sight, uSunDirection), 0.0), 5.0);
    vec3 hazeColour = mix(uHazeColour, uHazeTowardLight, towardSun);
    gl_FragColor = vec4(mix(lit, hazeColour, haze * 0.82) + texture2D(uShafts, vUv).rgb * 0.62, 1.0);
  }
`

const depthOfFieldGlsl = /* glsl */ `
  ${sharedGlsl}
  uniform float uFocusDistance, uAperture;
  float blurRadius(vec2 uv) {
    float depth = min(-perspectiveDepthToViewZ(texture2D(uDepth, uv).x, uNear, uFar), 400.0);
    float inFocus = uFocusDistance + 16.0 / uAperture;
    float behind = clamp((depth - inFocus) / (depth + 38.0 / uAperture), 0.0, 1.0);
    float before = clamp((uFocusDistance * 0.45 - depth) / (uFocusDistance * 0.45), 0.0, 1.0);
    return max(behind, before * 0.7) * 3.4 * uAperture * uResolution.y / 900.0;
  }
  void main() {
    float radius = blurRadius(vUv);
    vec3 sum = texture2D(uScene, vUv).rgb;
    float total = 1.0;
    if (radius > 0.35) {
      float turn = hash21(gl_FragCoord.xy) * 6.2831;
      for (int i = 0; i < 24; i++) {
        float ring = sqrt((float(i) + 0.5) / 24.0) * radius;
        float angle = turn + float(i) * 2.39996;
        vec2 place = vUv + vec2(cos(angle), sin(angle)) * ring / uResolution;
        float weight = smoothstep(ring - 1.0, ring + 0.6, blurRadius(place));
        sum += min(texture2D(uScene, place).rgb, vec3(9.0)) * weight;
        total += weight;
      }
    }
    gl_FragColor = vec4(sum / total, 1.0);
  }
`

const filmFinishGlsl = /* glsl */ `
  ${sharedGlsl}
  float speck(vec2 pixel) {
    vec3 p = fract(pixel.xyx * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  void main() {
    vec2 fromCentre = vUv - 0.5;
    vec2 fringe = fromCentre * dot(fromCentre, fromCentre) * 0.006;
    vec3 light = vec3(texture2D(uScene, vUv - fringe).r, texture2D(uScene, vUv).g, texture2D(uScene, vUv + fringe).b) * uExposure;
    vec3 graded = toDisplay(filmCurve(light));
    float tone = luminance(graded);
    graded = mix(graded + vec3(-0.012, 0.004, 0.03) * (1.0 - tone), graded * vec3(1.035, 1.0, 0.95), smoothstep(0.1, 0.75, tone));
    graded = mix(vec3(tone), graded, 1.1);
    graded *= 1.0 - 0.62 * pow(length(fromCentre * vec2(0.92, 1.0)) * 1.22, 3.0);
    vec2 silver = floor(gl_FragCoord.xy / max(1.0, uResolution.y / 900.0)) + mod(floor(uTime * 24.0), 97.0) * vec2(37.0, 71.0);
    float grain = speck(silver) * 0.5 + (speck(silver + vec2(1.0, 0.0)) + speck(silver - vec2(1.0, 0.0)) + speck(silver + vec2(0.0, 1.0)) + speck(silver - vec2(0.0, 1.0))) * 0.125 - 0.5;
    float grainStrength = mix(0.085, 0.035, smoothstep(0.05, 0.8, tone));
    gl_FragColor = vec4(graded + grain * grainStrength, 1.0);
  }
`

export type Focus = { distance: number; aperture: number }

export function createRenderPipeline(renderer: WebGLRenderer, { haze, exposure, bloom: glow }: Atmosphere) {
  const uniforms = {
    uScene: { value: null as WebGLRenderTarget['texture'] | null }, uDepth: { value: null as DepthTexture | null }, uShade: { value: null as WebGLRenderTarget['texture'] | null }, uHasShade: { value: true },
    uResolution: { value: new Vector2(1, 1) }, uLens: { value: new Vector2(1, 1) },
    uNear: { value: 0.1 }, uFar: { value: 900 }, uExposure: { value: exposure }, uTime: { value: 0 },
    uShafts: { value: null as WebGLRenderTarget['texture'] | null }, uSunOnScreen: { value: new Vector2() }, uSunVisibility: { value: 0 }, uSunDirection: { value: lightDirection },
    uCameraWorld: { value: new Matrix4() }, uHazeColour: { value: new Vector3(...haze.colour) }, uHazeTowardLight: { value: new Vector3(...haze.towardLight) }, uHazeDensity: { value: haze.density }, uHazeFalloff: { value: haze.falloff }, uFocusDistance: { value: 8 }, uAperture: { value: 1 },
  }
  const screenPass = (fragmentShader: string) =>
    new FullScreenQuad(new ShaderMaterial({ vertexShader: fullScreenVertex, fragmentShader, uniforms, depthTest: false, depthWrite: false }))

  const depth = new DepthTexture(1, 1, UnsignedIntType)
  depth.minFilter = depth.magFilter = NearestFilter
  const sceneTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4, depthTexture: depth })
  const shadeTarget = new WebGLRenderTarget(1, 1, { depthBuffer: false })
  const combinedTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false })
  const bloom = new UnrealBloomPass(new Vector2(1, 1), glow.strength, 0.75, glow.threshold)
  const shaftsTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false })
  const focusedTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false })
  const sunShafts = screenPass(sunShaftsGlsl)
  const depthOfField = screenPass(depthOfFieldGlsl)
  const contactShadows = screenPass(contactShadowGlsl)
  const combine = screenPass(combineGlsl)
  const filmFinish = screenPass(filmFinishGlsl)
  uniforms.uDepth.value = depth
  renderer.setClearColor(new Color('#000'))

  let level: RenderLevel
  const resize = (width: number, height: number, nextLevel: RenderLevel) => {
    level = nextLevel
    sceneTarget.samples = level.samples
    uniforms.uHasShade.value = level.hasContactShadows
    for (const target of [sceneTarget, shadeTarget, shaftsTarget, focusedTarget]) target.dispose()
    const scale = pixelRatioAt(level, width, height)
    const [w, h] = [Math.round(width * scale), Math.round(height * scale)]
    sceneTarget.setSize(w, h)
    combinedTarget.setSize(w, h)
    focusedTarget.setSize(w, h)
    shaftsTarget.setSize(Math.ceil(w / 3), Math.ceil(h / 3))
    shadeTarget.setSize(Math.ceil(w / 2), Math.ceil(h / 2))
    bloom.setSize(w, h)
    uniforms.uResolution.value.set(w, h)
    return { width: w, height: h }
  }

  const draw = (quad: FullScreenQuad, target: WebGLRenderTarget | null) => {
    renderer.setRenderTarget(target)
    quad.render(renderer)
  }

  const render = (scene: Scene, camera: PerspectiveCamera, seconds: number, focus: Focus) => {
    const halfHeight = Math.tan((camera.fov * Math.PI) / 360)
    uniforms.uLens.value.set(halfHeight * camera.aspect, halfHeight)
    uniforms.uNear.value = camera.near
    uniforms.uFar.value = camera.far
    uniforms.uTime.value = seconds
    uniforms.uFocusDistance.value = focus.distance
    uniforms.uAperture.value = focus.aperture
    uniforms.uCameraWorld.value.copy(camera.matrixWorld)
    const sunInView = lightDirection.clone().multiplyScalar(500).add(camera.position).project(camera)
    const isSunAhead = camera.getWorldDirection(new Vector3()).dot(lightDirection) > 0.05
    uniforms.uSunOnScreen.value.set(sunInView.x * 0.5 + 0.5, sunInView.y * 0.5 + 0.5)
    uniforms.uSunVisibility.value = isSunAhead ? Math.max(0, 1 - Math.max(0, Math.hypot(sunInView.x, sunInView.y) - 1) / 0.9) : 0

    renderer.setRenderTarget(sceneTarget)
    renderer.clear()
    renderer.render(scene, camera)
    uniforms.uScene.value = sceneTarget.texture
    if (level.hasContactShadows) draw(contactShadows, shadeTarget)
    uniforms.uShade.value = level.hasContactShadows ? shadeTarget.texture : null
    if (level.hasSunShafts) draw(sunShafts, shaftsTarget)
    uniforms.uShafts.value = level.hasSunShafts ? shaftsTarget.texture : null
    draw(combine, combinedTarget)
    uniforms.uScene.value = combinedTarget.texture
    if (level.hasDepthOfField) draw(depthOfField, focusedTarget)
    const developed = level.hasDepthOfField ? focusedTarget : combinedTarget
    bloom.render(renderer, developed, developed, 0, false)
    uniforms.uScene.value = developed.texture
    draw(filmFinish, null)
  }
  return { resize, render }
}
