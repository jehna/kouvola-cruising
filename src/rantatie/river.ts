import {
  HalfFloatType, InstancedMesh, LinearMipmapLinearFilter, Matrix4, Mesh, MirroredRepeatWrapping, PlaneGeometry, ShaderMaterial, UniformsLib, UniformsUtils, WebGLRenderTarget,
} from 'three'
import { lightDirection } from '../atmosphere/keyLight'
import { createMirrorRenderer } from '../kouvola/wetGround'
import type { MapPoint } from '../kouvola/map'
import { seededRandom } from '../seededRandom'
import { wrappingNoiseGlsl } from './ground'
import type { Land } from './land'

export function createRiver() {
  const mirror = new WebGLRenderTarget(4, 4, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, wrapS: MirroredRepeatWrapping, wrapT: MirroredRepeatWrapping })
  const uniforms = { ...UniformsUtils.clone(UniformsLib.fog), uMirror: { value: mirror.texture }, uMirrorMatrix: { value: new Matrix4() }, uSeconds: { value: 0 }, uSun: { value: lightDirection } }
  const water = new Mesh(new PlaneGeometry(16000, 16000).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms, fog: true,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform mat4 uMirrorMatrix; varying vec3 vPlace; varying vec4 vMirror;
      void main() {
        vPlace = position; vMirror = uMirrorMatrix * vec4(position, 1.0);
        vec4 mvPosition = viewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      ${wrappingNoiseGlsl}
      uniform sampler2D uMirror; uniform float uSeconds; uniform vec3 uSun; varying vec3 vPlace; varying vec4 vMirror;
      float swell(vec2 p) {
        vec2 stream = vec2(0.32, 0.4) * uSeconds;
        return valueNoise(p * 0.22 + stream * 0.35) * 0.5 + valueNoise(p * vec2(0.9, 0.6) + stream) * 0.3 + valueNoise(p * 2.6 - stream * 1.4) * 0.2;
      }
      void main() {
        vec3 sight = normalize(vPlace - cameraPosition);
        float distance = length(vPlace - cameraPosition);
        float calm = smoothstep(0.35, 0.62, valueNoise(vPlace.xz * 0.018 + uSeconds * 0.004));
        vec2 step = vec2(0.22, 0.0);
        float here = swell(vPlace.xz);
        vec2 slope = vec2(swell(vPlace.xz + step.xy) - here, swell(vPlace.xz + step.yx) - here) / 0.22 * mix(0.3, 0.09, calm) / (1.0 + distance * 0.012);
        vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
        float facing = clamp(dot(-sight, normal), 0.0, 1.0);
        float fresnel = 0.025 + 0.975 * pow(1.0 - facing, 5.0);
        vec2 mirrorUv = vMirror.xy / vMirror.w + slope * vec2(0.16, 0.5);
        vec3 reflected = min(textureLod(uMirror, mirrorUv, mix(2.2, 0.7, calm)).rgb, vec3(7.0));
        vec3 halfway = normalize(uSun - sight);
        vec2 missing = halfway.xz / halfway.y - normal.xz / normal.y;
        float moonBridge = exp(-dot(missing, missing) / 0.013);
        float facets = valueNoise(vPlace.xz * vec2(2.1, 3.4) + uSeconds * vec2(0.9, 1.3)) * valueNoise(vPlace.xz * vec2(5.3, 4.1) - uSeconds * vec2(1.7, 0.8));
        float sparkle = mix(0.8, 0.5 + 6.5 * smoothstep(0.3, 0.6, facets), exp(-distance * 0.006));
        vec3 deep = vec3(0.012, 0.018, 0.02);
        gl_FragColor = vec4(mix(deep, reflected, clamp(fresnel * 1.15, 0.0, 1.0)) + vec3(1.0, 0.93, 0.78) * moonBridge * sparkle, 1.0);
        #include <fog_fragment>
      }`,
  }))
  return { water, mirror, uniforms, renderMirror: createMirrorRenderer(water, mirror, uniforms.uMirrorMatrix.value) }
}

const mistinessAt = (along: number) => 0.5 + 0.38 * Math.sin(along / 83) + 0.3 * Math.sin(along / 31 + 1.3) + 0.18 * Math.sin(along / 13 + 4)

export function createRiverMist(land: Land) {
  const random = seededRandom(5)
  const places: MapPoint[] = []
  for (let attempt = 0; attempt < land.length * 0.5; attempt++) {
    const along = random() * land.length
    const at = land.pointBeside(along, -13 - random() * 210)
    if (land.shoreDistanceAt(at) < 5 && mistinessAt(along) > 0.45 + random() * 0.5) places.push(at)
  }
  const uniforms = { uSeconds: { value: 0 }, uSun: { value: lightDirection } }
  const material = new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uSeconds; varying vec2 vAcross; varying float vFade, vSeed; varying vec3 vSight;
      void main() {
        vec3 origin = instanceMatrix[3].xyz;
        vSeed = fract(origin.x * 0.137 + origin.z * 0.311);
        origin.xz += vec2(sin(uSeconds * 0.05 + vSeed * 40.0), cos(uSeconds * 0.04 + vSeed * 30.0)) * 7.0;
        vec3 toCamera = cameraPosition - origin;
        vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCamera));
        vec2 size = vec2(26.0 + 22.0 * vSeed, 3.4 + 3.4 * fract(vSeed * 7.0));
        vec3 place = origin + right * position.x * size.x + vec3(0.0, (position.y + 0.42) * size.y, 0.0);
        vAcross = uv; vSight = normalize(place - cameraPosition);
        vFade = smoothstep(7.0, 30.0, length(toCamera)) * smoothstep(420.0, 260.0, length(toCamera));
        gl_Position = vFade > 0.001 ? projectionMatrix * viewMatrix * vec4(place, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${wrappingNoiseGlsl}
      uniform float uSeconds; uniform vec3 uSun; varying vec2 vAcross; varying float vFade, vSeed; varying vec3 vSight;
      void main() {
        vec2 p = vAcross * vec2(4.0, 1.4) + vec2(uSeconds * 0.03, vSeed * 50.0);
        float wisps = valueNoise(p) * 0.6 + valueNoise(p * 2.3 + uSeconds * 0.02) * 0.4;
        float body = smoothstep(0.0, 0.32, vAcross.x) * smoothstep(1.0, 0.68, vAcross.x) * smoothstep(0.0, 0.22, vAcross.y) * smoothstep(1.0, 0.25, vAcross.y);
        float towardSun = pow(max(dot(vSight, uSun), 0.0), 4.0);
        vec3 colour = mix(vec3(0.075, 0.11, 0.18), vec3(0.3, 0.38, 0.52), towardSun);
        gl_FragColor = vec4(colour, body * smoothstep(0.2, 0.75, wisps) * vFade * 0.34);
      }`,
  })
  const mist = new InstancedMesh(new PlaneGeometry(1, 1), material, places.length)
  places.forEach(([east, north], i) => mist.setMatrixAt(i, new Matrix4().setPosition(east, 0, -north)))
  mist.frustumCulled = false
  mist.renderOrder = 6
  return { mist, drift: (seconds: number) => { uniforms.uSeconds.value = seconds } }
}
