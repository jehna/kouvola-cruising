import {
  ExtrudeGeometry, Group, HalfFloatType, LinearMipmapLinearFilter, Matrix4, Mesh, MeshStandardMaterial, MirroredRepeatWrapping, PerspectiveCamera,
  PlaneGeometry, Shape, SRGBColorSpace, Vector2, Vector3, WebGLRenderTarget, type Object3D, type Scene, type WebGLRenderer,
} from 'three'
import { showReflectionStandIns } from '../atmosphere/fineDetail'
import { createPainting } from '../atmosphere/painting'
import { sceneDetail } from '../atmosphere/sceneDetail'
import { paintGround, paintGroundLight } from './groundPainting'
import { createDampnessTexture, puddleEdges } from './puddles'
import { photograph } from './wallMaterial'
import { kerbHeight, kerbIslands, mapBounds } from './map'

const noiseGlsl = /* glsl */ `
  float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float valueNoise(vec2 p) {
    vec2 cell = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(cell), hash21(cell + vec2(1, 0)), f.x), mix(hash21(cell + vec2(0, 1)), hash21(cell + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { return valueNoise(p) * 0.5 + valueNoise(p * 2.03 + 7.1) * 0.25 + valueNoise(p * 4.1 + 3.7) * 0.125 + valueNoise(p * 8.3) * 0.0625; }
`

const wetSurfaceGlsl = /* glsl */ `
  float lawn = smoothstep(1.12, 1.35, diffuseColor.g / max(diffuseColor.r, 0.001));
  float dry = 1.0 - lawn;
  vec2 stoneUv = vGround.xz / 3.1;
  vec3 stones = texture2D(uStones, stoneUv).rgb / max(textureLod(uStones, vec2(0.5), 11.0).rgb, 0.02);
  float grain = clamp(dot(stones, vec3(0.333)) * 0.5, 0.0, 1.0);
  vec3 stoneSlope = texture2D(uStoneNormal, stoneUv).xyz * 2.0 - 1.0;
  float grainFade = 1.0 - smoothstep(10.0, 48.0, length(vGround - cameraPosition));
  float puddle = smoothstep(${puddleEdges.from.toFixed(2)}, ${puddleEdges.to.toFixed(2)}, texture2D(uDampness, groundUv).r + 0.05 * valueNoise(vGround.xz * 1.7)) * uWetness * (1.0 - smoothstep(90.0, 200.0, length(vGround.xz)));
  float damp = uWetness * (1.0 - 0.8 * smoothstep(90.0, 200.0, length(vGround.xz))) * (0.55 + 0.45 * smoothstep(0.25, 0.6, fbm(vGround.xz * 0.4 + 9.0)));
  puddle *= dry;
  damp *= dry;
  diffuseColor.rgb *= mix(1.0, 0.45 + grain * 1.1, grainFade);
  diffuseColor.rgb *= mix(vec3(1.0), 0.55 + 0.9 * vec3(fbm(vGround.xz * 0.9), fbm(vGround.xz * 0.9 + 3.0), fbm(vGround.xz * 1.3)), lawn);
  diffuseColor.rgb *= mix(1.0, 0.42, max(damp * 0.8, puddle));
`

const reflectionGlsl = /* glsl */ `
  vec2 mirrorUv = vMirror.xy / vMirror.w;
  vec2 ripple = (stoneSlope.xy * 0.034 + (vec2(valueNoise(vGround.xz * 9.0), valueNoise(vGround.xz * 9.0 + 31.0)) - 0.5) * 0.02) * (1.0 - puddle) * grainFade;
  float blur = mix(4.4, 0.6, puddle);
  float stretch = mix(0.05, 0.004, puddle);
  vec3 mirrored = vec3(0.0);
  float weightSum = 0.0;
  for (int i = -4; i <= 4; i++) {
    float offset = float(i) / 4.0;
    float weight = 1.0 - 0.72 * abs(offset);
    vec2 jitter = vec2((hash21(gl_FragCoord.xy + float(i)) - 0.5) * 0.008 * (1.0 - puddle), offset * stretch);
    mirrored += min(textureLod(uMirror, mirrorUv + ripple + jitter, blur).rgb, vec3(7.0)) * weight;
    weightSum += weight;
  }
  mirrored /= weightSum;
  float facing = clamp(dot(normalize(cameraPosition - vGround), vec3(0, 1, 0)), 0.0, 1.0);
  float fresnel = 0.03 + 0.97 * pow(1.0 - facing, 4.2);
  float mirrorStrength = clamp(fresnel * mix(0.62 * damp, 1.15, puddle), 0.0, 0.92) * step(0.001, uWetness);
  vec3 lampLight = texture2D(uLampLight, groundUv).rgb;
  outgoingLight += diffuseColor.rgb * lampLight * lampLight * uLampBrightness;
  outgoingLight = mix(outgoingLight, mirrored, mirrorStrength);
`

export function createWetGround() {
  const mirror = new WebGLRenderTarget(4, 4, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, wrapS: MirroredRepeatWrapping, wrapT: MirroredRepeatWrapping })
  const paint = createPainting(paintGround(), { colorSpace: SRGBColorSpace, anisotropy: sceneDetail.anisotropy })
  const lampLight = createPainting(paintGroundLight())
  const uniforms = {
    uMirror: { value: mirror.texture },
    uMirrorMatrix: { value: new Matrix4() },
    uLampLight: { value: lampLight },
    uPaint: { value: paint },
    uMapOrigin: { value: new Vector2(mapBounds.west, mapBounds.south) },
    uMapSize: { value: new Vector2(mapBounds.east - mapBounds.west, mapBounds.north - mapBounds.south) },
    uDampness: { value: createDampnessTexture() },
    uStones: { value: photograph('asphalt_04_diff', true) },
    uStoneNormal: { value: photograph('asphalt_04_nor_gl', false) },
    uWetness: { value: 1 },
    uLampBrightness: { value: 1 },
  }

  const surface = new MeshStandardMaterial({ roughness: 0.93 })
  surface.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGround, vGroundNormal; varying vec4 vMirror; uniform mat4 uMirrorMatrix;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = (modelMatrix * vec4(position, 1.0)).xyz; vGroundNormal = normal; vMirror = uMirrorMatrix * vec4(vGround, 1.0);')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vGround, vGroundNormal; varying vec4 vMirror;
        uniform sampler2D uDampness, uStones, uStoneNormal, uMirror, uLampLight, uPaint; uniform vec2 uMapOrigin, uMapSize; uniform float uWetness, uLampBrightness;
        ${noiseGlsl}`)
      .replace('#include <map_fragment>', `
        vec2 groundUv = (vec2(vGround.x, -vGround.z) - uMapOrigin) / uMapSize;
        diffuseColor.rgb *= texture2D(uPaint, groundUv).rgb;
        ${wetSurfaceGlsl}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(roughness, 0.7, damp), 0.24, puddle);')
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        if (normalize(vGroundNormal).y > 0.5) normal = normalize((viewMatrix * vec4(normalize(vec3(stoneSlope.x, 1.0, stoneSlope.y) * vec3(1.0 - puddle, 1.0, 1.0 - puddle) * vec3(grainFade, 1.0, grainFade)), 0.0)).xyz);`)
      .replace('#include <opaque_fragment>', `${reflectionGlsl}\n#include <opaque_fragment>`)
  }

  const ground = new Group()
  const plane = new Mesh(new PlaneGeometry(1200, 1200).rotateX(-Math.PI / 2), surface)
  plane.position.set((mapBounds.west + mapBounds.east) / 2, 0, -(mapBounds.south + mapBounds.north) / 2)
  ground.add(plane)

  const kerbStone = new MeshStandardMaterial({ color: '#8a7a72', roughness: 0.7 })
  for (const island of kerbIslands) {
    const outline = new Shape(island.map(([east, north]) => new Vector2(east, north)))
    ground.add(new Mesh(new ExtrudeGeometry(outline, { depth: kerbHeight, bevelEnabled: false }).rotateX(-Math.PI / 2), [surface, kerbStone]))
  }
  ground.traverse((part) => { part.receiveShadow = true })

  return { ground, mirror, uniforms, renderMirror: createMirrorRenderer(ground, mirror, uniforms.uMirrorMatrix.value) }
}

export function createMirrorRenderer(ground: Object3D, target: WebGLRenderTarget, mirrorMatrix: Matrix4) {
  const mirrorCamera = new PerspectiveCamera()
  showReflectionStandIns(mirrorCamera)
  const clipToTexture = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
  const forward = new Vector3()

  return (renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, surfaceHeight = 0) => {
    camera.updateMatrixWorld()
    camera.getWorldDirection(forward)
    mirrorCamera.position.copy(camera.position).setY(2 * surfaceHeight - camera.position.y)
    mirrorCamera.lookAt(mirrorCamera.position.clone().add(forward.setY(-forward.y)))
    mirrorCamera.projectionMatrix.copy(camera.projectionMatrix)
    mirrorCamera.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
    mirrorCamera.updateMatrixWorld()
    mirrorMatrix.copy(clipToTexture).multiply(mirrorCamera.projectionMatrix).multiply(mirrorCamera.matrixWorldInverse)

    ground.visible = false
    renderer.setRenderTarget(target)
    renderer.clear()
    renderer.render(scene, mirrorCamera)
    renderer.setRenderTarget(null)
    ground.visible = true
  }
}
