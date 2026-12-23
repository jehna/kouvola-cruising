import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three'
import type { Sky } from './summerNight'

export function createSky() {
  const uniforms = {
    uZenith: { value: new Color() }, uHorizon: { value: new Color() }, uSunGlow: { value: new Color() },
    uCloudLit: { value: new Color() }, uCloudShade: { value: new Color() }, uSun: { value: new Vector3() },
    uAfterglow: { value: new Color() }, uDisc: { value: new Color() }, uCraters: { value: 0 }, uStars: { value: 0 },
    uCover: { value: 0.5 }, uBrightness: { value: 1 },
  }
  const material = new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        gl_Position.z = gl_Position.w * 0.99999;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDirection;
      uniform vec3 uZenith, uHorizon, uSunGlow, uCloudLit, uCloudShade, uSun, uAfterglow, uDisc;
      uniform float uCover, uBrightness, uCraters, uStars;
      float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float valueNoise(vec2 p) {
        vec2 cell = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash21(cell), hash21(cell + vec2(1, 0)), f.x), mix(hash21(cell + vec2(0, 1)), hash21(cell + vec2(1, 1)), f.x), f.y);
      }
      float cloudNoise(vec2 p) {
        float sum = 0.0, amplitude = 0.5;
        for (int i = 0; i < 6; i++) { sum += valueNoise(p) * amplitude; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; amplitude *= 0.5; }
        return sum;
      }
      float moonFace(vec3 direction) {
        vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), uSun));
        vec2 face = vec2(dot(direction, right), dot(direction, cross(uSun, right))) / 0.0374;
        float seas = smoothstep(0.42, 0.62, valueNoise(face * 1.9 + 5.3) * 0.65 + valueNoise(face * 4.7 + 1.7) * 0.35);
        return 1.0 - 0.5 * seas - 0.12 * valueNoise(face * 11.0);
      }
      float starlight(vec3 direction) {
        vec3 grid = direction * 190.0;
        vec3 cell = floor(grid);
        float chance = hash21(cell.xy + cell.z * 17.31);
        float size = fract(chance * 913.7);
        return step(0.9945, chance) * smoothstep(0.5, 0.05, length(fract(grid) - 0.5)) * (0.15 + 1.1 * size * size * size);
      }
      void main() {
        vec3 direction = normalize(vDirection);
        float height = max(direction.y, 0.0);
        float towardSun = max(dot(direction, uSun), 0.0);
        float sunSide = clamp(0.5 + 0.5 * dot(normalize(direction.xz + 1e-5), normalize(uSun.xz)), 0.0, 1.0);
        vec3 horizon = mix(mix(uZenith, uHorizon, 0.32), uHorizon, pow(sunSide, 1.6));
        vec3 colour = mix(horizon, uZenith, 1.0 - exp(-height * 4.6));
        colour += uSunGlow * (pow(towardSun, 9.0) * 0.5 + pow(towardSun, 90.0) * 1.1);
        colour += uAfterglow * pow(1.0 - sunSide, 2.0) * exp(-height * 7.0);
        float disc = smoothstep(0.9993, mix(0.9997, 0.99934, uCraters), towardSun);
        colour += uStars * starlight(direction) * smoothstep(0.03, 0.35, height) * (1.0 - disc);
        colour += uDisc * disc * mix(1.0, moonFace(direction), uCraters);
        vec2 sheet = direction.xz / (height + 0.13);
        float density = cloudNoise(sheet * vec2(0.75, 1.3) + 4.0);
        float cloud = smoothstep(1.0 - uCover, 1.22 - uCover, density) * smoothstep(0.015, 0.16, height);
        float thickness = smoothstep(0.0, 0.16, density - cloudNoise((sheet + uSun.xz * 0.22) * vec2(0.75, 1.3) + 4.0) + 0.05);
        vec3 cloudColour = mix(uCloudShade, uCloudLit * (0.75 + 1.1 * pow(towardSun, 3.0)), thickness * (0.35 + 0.65 * sunSide));
        colour = mix(colour, cloudColour, cloud * 0.88);
        gl_FragColor = vec4(colour * uBrightness, 1.0);
      }`,
  })
  const dome = new Mesh(new SphereGeometry(500, 48, 32), material)
  dome.frustumCulled = false
  dome.renderOrder = 1

  const paint = (sky: Sky, lightDirection: Vector3) => {
    uniforms.uZenith.value.set(sky.zenith)
    uniforms.uHorizon.value.set(sky.horizon)
    uniforms.uSunGlow.value.set(sky.sunGlow)
    uniforms.uCloudLit.value.set(sky.cloudLit)
    uniforms.uCloudShade.value.set(sky.cloudShade)
    uniforms.uAfterglow.value.set(sky.afterglow)
    uniforms.uDisc.value.set(sky.disc.colour).multiplyScalar(sky.disc.brightness)
    uniforms.uCraters.value = Number(sky.disc.hasCraters)
    uniforms.uStars.value = sky.stars
    uniforms.uCover.value = sky.cloudCover
    uniforms.uBrightness.value = sky.brightness
    uniforms.uSun.value.copy(lightDirection)
  }
  return { dome, paint }
}
