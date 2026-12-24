import { Tree } from '@dgreenheck/ez-tree'
import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, Vector3,
  type MeshPhongMaterial,
} from 'three'
import { markAsFineDetail, markAsReflectionOnly } from '../atmosphere/fineDetail'
import { forgetImageAfterUpload } from '../atmosphere/painting'
import { isLightScene, sceneDetail } from '../atmosphere/sceneDetail'
import { seededRandom } from '../seededRandom'
import { splitIntoDistricts } from './districts'
import { toWorld } from './map'
import { distantPlantings, nearPlantings, type Planting, type Species } from './plantings'
import { terrainHeightAt } from './terrain'
import { wind } from './wind'

const appearance = {
  maple: { preset: 'Ash Medium', leafCount: 20, leafSize: 2.7, foliage: '#8fae5a', slimness: 1 },
  linden: { preset: 'Oak Medium', leafCount: 18, leafSize: 3.1, foliage: '#86a552', slimness: 0.95 },
  birch: { preset: 'Aspen Medium', leafCount: 34, leafSize: 2.6, foliage: '#86b365', slimness: 1 },
  columnarAspen: { preset: 'Aspen Medium', leafCount: 20, leafSize: 4.6, foliage: '#7f9c52', slimness: 0.66 },
  bush: { preset: 'Bush 1', leafCount: 26, leafSize: 1.6, foliage: '#6f8f4a', slimness: 1 },
  spruce: { preset: 'Pine Medium', leafCount: 21, leafSize: 1.4, foliage: '#6d8560', slimness: 1 },
  pine: { preset: 'Pine Large', leafCount: 18, leafSize: 2.2, foliage: '#7d9468', slimness: 0.8 },
} as const satisfies Record<Species, object>

function foliageMaterial({ map }: MeshPhongMaterial, colour: string) {
  forgetImageAfterUpload(map!)
  const material = new MeshStandardMaterial({ map, color: colour, alphaTest: 0.42, side: DoubleSide, roughness: 0.62, alphaToCoverage: true })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = wind
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        float gust = uWind * 1.3 + instanceMatrix[3].x * 0.4 + position.y * 0.09;
        transformed += vec3(sin(gust), 0.35 * sin(gust * 2.3 + position.x), cos(gust * 0.8 + position.z * 0.2)) * (0.14 + 0.1 * sin(uWind * 5.0 + position.x * 1.7 + position.z));`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
      #if NUM_DIR_LIGHTS > 0
        vec3 towardSun = directionalLights[0].direction;
        float behindLeaf = pow(max(dot(-normalize(vViewPosition), towardSun), 0.0), 3.0);
        outgoingLight += diffuseColor.rgb * vec3(1.25, 1.35, 0.45) * mix(directionalLights[0].color, vec3(luminance(directionalLights[0].color)), 0.72) * (0.03 + 0.24 * behindLeaf);
      #endif
      #include <opaque_fragment>`)
  }
  return material
}

function barkMaterial({ map, normalMap }: MeshPhongMaterial) {
  for (const texture of [map!, normalMap!]) forgetImageAfterUpload(texture)
  return new MeshStandardMaterial({ map, normalMap: isLightScene ? null : normalMap, roughness: 0.95 })
}

function roundCrownNormals(leaves: BufferGeometry) {
  leaves.computeBoundingBox()
  const crownCentre = leaves.boundingBox!.getCenter(new Vector3())
  const [positions, normals] = [leaves.getAttribute('position'), leaves.getAttribute('normal')]
  for (let i = 0; i < positions.count; i++) {
    const outward = new Vector3().fromBufferAttribute(positions, i).sub(crownCentre).normalize()
    const rounded = new Vector3().fromBufferAttribute(normals, i).multiplyScalar(0.45).add(outward).add(new Vector3(0, 0.25, 0)).normalize()
    normals.setXYZ(i, rounded.x, rounded.y, rounded.z)
  }
}

function simplifyBranches({ options: { branch } }: Tree) {
  for (const level of [0, 1, 2, 3] as const) {
    branch.sections[level] = Math.ceil(branch.sections[level] / 2)
    branch.segments[level] = Math.max(3, Math.ceil(branch.segments[level] / 2))
  }
}

export function growVariant(kind: Species, seed: number, isDistant: boolean) {
  const { preset, leafCount, leafSize, foliage } = appearance[kind]
  const tree = new Tree()
  tree.loadPreset(preset)
  tree.options.seed = seed
  tree.options.leaves.count = isDistant ? Math.ceil(leafCount * 0.45) : leafCount
  tree.options.leaves.size = isDistant ? leafSize * 1.5 : leafSize
  if (isLightScene) simplifyBranches(tree)
  if (kind === 'pine') tree.options.branch.start[1] = 0.62
  if (kind === 'columnarAspen') {
    tree.options.branch.start[1] = 0.05
    tree.options.branch.children[0] = 15
    tree.options.branch.angle[1] = 34
  }
  tree.generate()
  const [branches, leaves] = [tree.branchesMesh.geometry, tree.leavesMesh.geometry]
  roundCrownNormals(leaves)
  return {
    branches, leaves, height: leaves.boundingBox!.max.y,
    bark: barkMaterial(tree.branchesMesh.material as MeshPhongMaterial),
    foliage: foliageMaterial(tree.leavesMesh.material as MeshPhongMaterial, foliage),
  }
}

function plantVariant(kind: Species, plantings: Planting[], seed: number, isDistant: boolean, castsShadow: boolean) {
  const variant = growVariant(kind, seed, isDistant)
  const random = seededRandom(seed)
  const branches = new InstancedMesh(variant.branches, variant.bark, plantings.length)
  const leaves = new InstancedMesh(variant.leaves, variant.foliage, plantings.length)
  const placement = new Object3D()
  plantings.forEach(({ at, height }, i) => {
    const scale = height / variant.height
    const girth = scale * appearance[kind].slimness * (0.92 + random() * 0.16)
    placement.position.copy(toWorld(at, Math.max(0, terrainHeightAt(at) - 0.12)))
    placement.rotation.y = random() * Math.PI * 2
    placement.scale.set(girth, scale, girth)
    placement.updateMatrix()
    branches.setMatrixAt(i, placement.matrix)
    leaves.setMatrixAt(i, placement.matrix)
    leaves.setColorAt(i, new Color().setHSL(0.2 + random() * 0.07, 0.25, 0.78 + random() * 0.14))
  })
  for (const mesh of [branches, leaves]) {
    mesh.castShadow = castsShadow
    mesh.receiveShadow = true
  }
  return [branches, leaves].map(splitIntoDistricts)
}

function plantAll(plantings: Planting[], variantsPerSpecies: number, isDistant: boolean, castsShadow = !isDistant) {
  return [...new Set(plantings.map(({ species }) => species))].flatMap((kind) => {
    const sameKind = plantings.filter(({ species }) => species === kind)
    return Array.from({ length: variantsPerSpecies }, (_, variant) => sameKind.filter((_, i) => i % variantsPerSpecies === variant))
      .flatMap((share, variant) => (share.length ? plantVariant(kind, share, 1000 * variant + kind.length * 77, isDistant, castsShadow) : []))
  })
}

export function createTrees() {
  const trees = new Group()
  const nearTrees = sceneDetail.hasNearTrees
    ? [...plantAll(nearPlantings, 2, false).map(markAsFineDetail), ...plantAll(nearPlantings, 1, true).map(markAsReflectionOnly)]
    : plantAll(nearPlantings, 1, true, true)
  trees.add(...nearTrees, ...plantAll(distantPlantings, 1, true))
  return trees
}

export function createForestHorizon({ radius = 235, centreEast = -45 } = {}) {
  const random = seededRandom(31)
  const positions: number[] = []
  const treesAround = Math.round(radius * 4.7)
  for (let i = 0; i < treesAround; i++) {
    const angle = (i / treesAround) * Math.PI * 2
    const distance = radius * (1 + random() * 0.19)
    const width = 2.6 + random() * 2.6
    const height = 9 + random() * 9 + 4 * Math.sin(angle * 5) + 3 * Math.sin(angle * 13)
    const [x, z] = [Math.cos(angle) * distance + centreEast, Math.sin(angle) * distance]
    const [sideX, sideZ] = [-Math.sin(angle) * width, Math.cos(angle) * width]
    positions.push(x - sideX, 0, z - sideZ, x, height, z, x + sideX, 0, z + sideZ)
    positions.push(x - sideX * 1.6, 0, z - sideZ * 1.6, x + sideX * 0.4, height * 0.7, z, x + sideX * 1.8, 0, z + sideZ * 1.8)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.computeVertexNormals()
  return new Mesh(geometry, new MeshStandardMaterial({ color: '#2c3f2a', roughness: 1, side: 2 }))
}
