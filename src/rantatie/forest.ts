import {
  Color, DoubleSide, Group, HalfFloatType, InstancedMesh, LinearMipmapLinearFilter, Matrix4, Mesh, MeshStandardMaterial, NoBlending, OrthographicCamera, PlaneGeometry, Quaternion,
  Scene, ShaderMaterial, UnsignedByteType, Vector3, WebGLRenderTarget, type BufferGeometry, type Texture, type WebGLRenderer,
} from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { markAsFineDetail } from '../atmosphere/fineDetail'
import { groupedBy } from '../kouvola/districts'
import { toWorld, type MapPoint } from '../kouvola/map'
import { growVariant } from '../kouvola/trees'
import { seededRandom } from '../seededRandom'
import type { Land, TreeSpot } from './land'

const modelReach = 58
const variantsPerSpecies = 2
const nearCapacity = 170
const cardReach = 1050

type Model = ReturnType<typeof growVariant>
type Placed = { spot: TreeSpot; matrix: Matrix4 }

const captureGlsl = {
  vertex: /* glsl */ `varying vec2 vUv; varying vec3 vNormalInView; void main() { vUv = uv; vNormalInView = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  colour: /* glsl */ `uniform sampler2D uMap; uniform vec3 uTint; varying vec2 vUv; void main() { vec4 texel = texture2D(uMap, vUv); if (texel.a < 0.4) discard; gl_FragColor = vec4(texel.rgb * uTint, 1.0); }`,
  screen: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  copy: /* glsl */ `uniform sampler2D uMap; varying vec2 vUv; void main() { gl_FragColor = texture2D(uMap, vUv); }`,
  normal: /* glsl */ `uniform sampler2D uMap; varying vec2 vUv; varying vec3 vNormalInView; void main() { if (texture2D(uMap, vUv).a < 0.4) discard; gl_FragColor = vec4(normalize(vNormalInView) * 0.5 + 0.5, 1.0); }`,
}

function develop(renderer: WebGLRenderer, negative: WebGLRenderTarget) {
  const { width, height, texture: { type } } = negative
  const print = new WebGLRenderTarget(width, height, { type, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter })
  const copy = new FullScreenQuad(new ShaderMaterial({ vertexShader: captureGlsl.screen, fragmentShader: captureGlsl.copy, uniforms: { uMap: { value: negative.texture } }, depthTest: false, depthWrite: false, blending: NoBlending }))
  renderer.setRenderTarget(print)
  copy.render(renderer)
  copy.material.dispose()
  copy.dispose()
  negative.dispose()
  return print.texture
}

function photographTree(renderer: WebGLRenderer, { branches, leaves, bark, foliage, height }: Model) {
  const { min, max } = leaves.boundingBox!
  const halfWidth = Math.max(-min.x, max.x, -min.z, max.z) * 1.02
  const camera = new OrthographicCamera(-halfWidth, halfWidth, height * 1.01, 0, 0.1, halfWidth * 6)
  camera.position.set(0, 0, halfWidth * 3)
  const shoot = (fragmentShader: string, background: Color, type: typeof HalfFloatType | typeof UnsignedByteType) => {
    const scene = new Scene()
    const part = (geometry: BufferGeometry, map: Texture, tint: Color) =>
      new Mesh(geometry, new ShaderMaterial({ vertexShader: captureGlsl.vertex, fragmentShader, uniforms: { uMap: { value: map }, uTint: { value: tint } }, side: DoubleSide }))
    scene.add(part(branches, bark.map!, bark.color), part(leaves, foliage.map!, foliage.color))
    const target = new WebGLRenderTarget(384, 768, { type, samples: 4 })
    const clearedBefore = renderer.getClearColor(new Color())
    renderer.setClearColor(background, 0)
    renderer.setRenderTarget(target)
    renderer.clear()
    renderer.render(scene, camera)
    const picture = develop(renderer, target)
    renderer.setRenderTarget(null)
    renderer.setClearColor(clearedBefore, 1)
    return picture
  }
  return {
    colour: shoot(captureGlsl.colour, foliage.color.clone().multiplyScalar(0.35), HalfFloatType),
    normal: shoot(captureGlsl.normal, new Color(0.5, 0.5, 1), UnsignedByteType),
    aspect: (halfWidth * 2) / height,
  }
}

function createCardMaterial({ colour, normal, aspect }: ReturnType<typeof photographTree>, viewer: { value: Vector3 }) {
  const modelsFrom = { value: modelReach }
  const material = new MeshStandardMaterial({ map: colour, alphaTest: 0.38, roughness: 0.85, side: DoubleSide, alphaToCoverage: true })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uCardNormal: { value: normal }, uAspect: { value: aspect }, uViewer: viewer, uModelsFrom: modelsFrom })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uAspect, uModelsFrom; uniform vec3 uViewer; varying vec3 vCardRight, vCardOut;')
      .replace('#include <begin_vertex>', /* glsl */ `
        vec3 root = instanceMatrix[3].xyz;
        vec3 towards = cameraPosition - root; towards.y = 0.0; towards = normalize(towards);
        vCardRight = normalize(cross(vec3(0.0, 1.0, 0.0), towards)); vCardOut = towards;
        float isFar = step(uModelsFrom, distance(root.xz, uViewer.xz));
        vec3 transformed = (vCardRight * position.x * uAspect + vec3(0.0, position.y + 0.5, 0.0)) * isFar;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uCardNormal; varying vec3 vCardRight, vCardOut;')
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        vec3 leafward = texture2D(uCardNormal, vMapUv).xyz * 2.0 - 1.0;
        normal = normalize((viewMatrix * vec4(vCardRight * leafward.x + vec3(0.0, 1.0, 0.0) * leafward.y + vCardOut * leafward.z, 0.0)).xyz);`)
      .replace('#include <opaque_fragment>', /* glsl */ `
        #if NUM_DIR_LIGHTS > 0
          float behindLeaf = pow(max(dot(-normalize(vViewPosition), directionalLights[0].direction), 0.0), 3.0);
          outgoingLight += diffuseColor.rgb * vec3(1.25, 1.3, 0.5) * mix(directionalLights[0].color, vec3(luminance(directionalLights[0].color)), 0.72) * (0.03 + 0.2 * behindLeaf);
        #endif
        #include <opaque_fragment>`)
  }
  return { material, showAllWhen: (isEveryTreeCard: boolean) => { modelsFrom.value = isEveryTreeCard ? 0 : modelReach } }
}

type Woodland = Pick<Land, 'trees' | 'surfaceHeightAt'>

export function createForest(land: Woodland, renderer: WebGLRenderer, pineBark = '#d9bda8') {
  const forest = new Group()
  const viewer = { value: new Vector3() }
  const random = seededRandom(1998)
  const up = new Vector3(0, 1, 0)

  const kinds = (['pine', 'spruce', 'birch'] as const).flatMap((species) => {
    const spots = land.trees.filter((tree) => tree.species === species)
    return Array.from({ length: variantsPerSpecies }, (_, variant) => {
      const model = growVariant(species, 400 + variant * 61, true)
      if (species === 'pine') model.bark.color.set(pineBark)
      const placed = spots.filter((_, i) => i % variantsPerSpecies === variant).map((spot): Placed => {
        const scale = spot.height / model.height
        const matrix = new Matrix4().compose(toWorld(spot.at, land.surfaceHeightAt(spot.at) - 0.12), new Quaternion().setFromAxisAngle(up, random() * 6.28), new Vector3(scale, scale, scale))
        return { spot, matrix }
      })
      return { model, placed }
    })
  })

  const nearSets = kinds.map(({ model, placed }) => {
    const [trunks, crowns] = [new InstancedMesh(model.branches, model.bark, nearCapacity), new InstancedMesh(model.leaves, model.foliage, nearCapacity)]
    for (const mesh of [trunks, crowns]) {
      mesh.count = 0
      mesh.castShadow = mesh.receiveShadow = true
      mesh.frustumCulled = false
    }
    forest.add(markAsFineDetail(trunks), markAsFineDetail(crowns))
    return { trunks, crowns, placed }
  })

  const districts: { cards: InstancedMesh; centre: Vector3; radius: number }[] = []

  const plantCards = () => kinds.forEach(({ model, placed }) => {
    const card = createCardMaterial(photographTree(renderer, model), viewer)
    const byDistrict = groupedBy(placed, ({ spot: { at: [east, north] } }) => `${Math.floor(east / 220)},${Math.floor(north / 220)}`)
    byDistrict.forEach((trees) => {
      const cards = new InstancedMesh(new PlaneGeometry(1, 1), card.material, trees.length)
      trees.forEach(({ spot }, i) => cards.setMatrixAt(i, new Matrix4().makeScale(spot.height, spot.height, spot.height).setPosition(toWorld(spot.at, land.surfaceHeightAt(spot.at) - 0.15))))
      cards.computeBoundingSphere()
      cards.boundingSphere!.radius += 25
      districts.push({ cards, centre: cards.boundingSphere!.center, radius: cards.boundingSphere!.radius })
      cards.onBeforeRender = (_renderer, _scene, camera) => card.showAllWhen(!camera.layers.isEnabled(1))
      forest.add(cards)
    })
  })

  let lastSorted = new Vector3(Infinity, 0, 0)
  const follow = (position: Vector3) => {
    viewer.value.copy(lastSorted)
    if (position.distanceTo(lastSorted) < 3) return
    lastSorted = position.clone()
    viewer.value.copy(position)
    for (const { cards, centre, radius } of districts) cards.visible = centre.distanceTo(position) - radius < cardReach
    const here: MapPoint = [position.x, -position.z]
    for (const { trunks, crowns, placed } of nearSets) {
      const near = placed.filter(({ spot: { at } }) => Math.abs(at[0] - here[0]) < modelReach && Math.abs(at[1] - here[1]) < modelReach && Math.hypot(at[0] - here[0], at[1] - here[1]) < modelReach)
        .slice(0, nearCapacity)
      for (const mesh of [trunks, crowns]) {
        near.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix))
        mesh.count = near.length
        mesh.instanceMatrix.needsUpdate = true
      }
    }
  }
  return { forest, follow, plantCards }
}
