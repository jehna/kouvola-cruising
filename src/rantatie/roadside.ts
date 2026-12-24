import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D, SphereGeometry, type Material } from 'three'
import { sceneDetail } from '../atmosphere/sceneDetail'
import { darkRecess, paleMetal, roofTile, slateMetal } from '../kouvola/buildingParts'
import { addAll, beam, Facade, gabledRoof, neon, tiledWall, type WallTile } from '../kouvola/facade'
import { spanLength, toWorld, type MapPoint } from '../kouvola/map'
import { mergeByMaterial } from '../kouvola/mergeByMaterial'
import { barricade } from '../kouvola/streetFurniture'
import { swayInWind } from '../kouvola/wind'
import { seededRandom } from '../seededRandom'
import { createSolidMaterial, type Rooms } from '../kouvola/wallMaterial'
import { createObstacleIndex } from '../car/obstacleIndex'
import { junctionPosts } from './junction'
import { embankmentWalls } from './railwayBridge'
import { createChunkStream } from './chunkStream'
import type { Land } from './land'

type GuardRail = { from: number; to: number; side: 'river' | 'far' }
const railOffsets = { river: -4.55, far: 4.55 }

export function railStretches(land: Land): GuardRail[] {
  const needsRail = (along: number) => land.shoreDistanceAt(land.pointBeside(along, -4)) < 12.5
  const stretches: { from: number; to: number }[] = []
  for (let along = 0; along < land.length; along += 5) {
    if (!needsRail(along)) continue
    const last = stretches.at(-1)
    if (last && along - last.to <= 45) last.to = along
    else stretches.push({ from: along, to: along })
  }
  const alongRiver = stretches.filter(({ from, to }) => to - from > 25).map((stretch): GuardRail => ({ ...stretch, side: 'river' }))
  const underBridge = { from: land.finish - 17, to: land.finish + 36 }
  return [...alongRiver, { ...underBridge, side: 'river' }, { ...underBridge, side: 'far' }]
}

function ribbon(land: Land, { from, to, side }: GuardRail, corners: [outward: number, height: number][], material: Material) {
  const step = 2.5
  const offset = railOffsets[side]
  const towardsRoad = -Math.sign(offset)
  const count = Math.ceil((to - from) / step) + 1
  const positions = Array.from({ length: count }, (_, i) => {
    const along = Math.min(to, from + i * step)
    return corners.flatMap(([outward, height]) => {
      const at = land.pointBeside(along, offset + outward * towardsRoad)
      return [at[0], land.surfaceHeightAt(land.pointBeside(along, offset)) + height, -at[1]]
    })
  }).flat()
  const indices = Array.from({ length: count - 1 }, (_, i) => corners.slice(1).map((_, edge) => {
    const [a, b] = [i * corners.length + edge, (i + 1) * corners.length + edge]
    return [a, b, b + 1, a, b + 1, a + 1]
  })).flat(2)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const mesh = new Mesh(geometry, material)
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

export function createGuardRails(land: Land) {
  const zinc = new MeshStandardMaterial({ color: '#9ba0a3', roughness: 0.36, metalness: 0.7, side: 2 })
  const rails = new Group()
  for (const stretch of railStretches(land)) {
    const { from, to, side } = stretch
    const offset = railOffsets[side]
    rails.add(ribbon(land, stretch, [[0.02, 0.46], [0.09, 0.52], [0.02, 0.59], [0.02, 0.62], [0.09, 0.69], [0.02, 0.76]], zinc))
    const posts = new InstancedMesh(new CylinderGeometry(0.05, 0.05, 0.95, 8), zinc, Math.floor((to - from) / 4) + 1)
    for (let i = 0; i < posts.count; i++) posts.setMatrixAt(i, new Matrix4().setPosition(toWorld(land.pointBeside(from + i * 4, offset * 1.015), land.surfaceHeightAt(land.pointBeside(from + i * 4, offset)) + 0.28)))
    rails.add(posts)
  }
  return rails
}

export function lampSpots(land: Land) {
  const roadside = Array.from({ length: Math.floor((land.length - 40) / 48) }, (_, i) => 30 + i * 48)
    .filter((along) => Math.abs(along - land.finish) > 16)
    .map((along) => ({ foot: land.pointBeside(along, 6.9), head: land.pointBeside(along, 4.9) }))
    .filter(({ foot }) => land.junctionProbe.coverAt(foot) < 0.05)
  return [...roadside, ...land.junction.lamps]
}
export const lampHeight = 7.6

export function createLamps(land: Land) {
  const timber = createSolidMaterial('#5d5145', 'rawConcrete', { roughness: 0.95 })
  const glowing = neon('#ffb163', 8)
  const lamps = new Group()
  for (const { foot, head } of lampSpots(land)) {
    const ground = land.surfaceHeightAt(foot)
    const post = new Mesh(new CylinderGeometry(0.1, 0.14, 8.4, 10), timber)
    post.position.copy(toWorld(foot, ground + 4.1))
    const reach = spanLength(foot, head)
    const headTo: MapPoint = [head[0] + ((head[0] - foot[0]) / reach) * 0.5, head[1] + ((head[1] - foot[1]) / reach) * 0.5]
    addAll(lamps, post, beam(foot, head, ground + lampHeight + 0.25, 0.06, 0.06, paleMetal), beam(head, headTo, ground + lampHeight + 0.2, 0.13, 0.26, slateMetal), beam(head, headTo, ground + lampHeight + 0.15, 0.05, 0.18, glowing))
  }
  return lamps
}

const cottageRooms: Rooms = { size: [3.4, 2.8, 3.6], floorOffset: 0.2, litShare: 0.45, brightness: 1.5, light: '#ffb673', glassTint: '#ffffff', curtains: true, shelves: false }

export function boardWall(colour: string, trim: string, hasWindows: boolean, seed: number): WallTile {
  const [width, height] = [6.8, 3.2]
  const wall = new Facade(width, height, { colour, roughness: 0.9 }, 56)
  for (let x = 0; x < width; x += 0.17) wall.panel({ x, y: 0, width: 0.035, height }, { colour: 'rgba(20,10,8,0.32)', relief: 0.45, roughness: 0.9 })
  if (hasWindows) {
    for (const x of [1, 4.4]) {
      wall.panel({ x: x - 0.12, y: 0.6, width: 1.54, height: 1.5 }, { colour: trim, relief: 0.5, roughness: 0.7 })
      wall.window({ x, y: 0.72, width: 1.3, height: 1.26, frame: trim, columns: [0.5, 0.5], rows: [0.36, 0.64], frameWidth: 0.05 })
    }
  }
  wall.panel({ x: 0, y: 2.92, width, height: 0.28 }, { colour: '#77736c', relief: 0.2, roughness: 0.95 })
  return { width, height, material: wall.build('paintedConcrete', cottageRooms, { seed, dirt: 0.8, isTiled: true, photoStrength: 0.5 }) }
}

function enclosingRectangle(corners: MapPoint[]) {
  const edges = corners.map((from, i) => [from, corners[(i + 1) % corners.length]] as const)
  const [from, to] = edges.reduce((longest, edge) => (spanLength(...edge) > spanLength(...longest) ? edge : longest))
  const length = spanLength(from, to)
  const [forward, sideways]: MapPoint[] = [[(to[0] - from[0]) / length, (to[1] - from[1]) / length], [-(to[1] - from[1]) / length, (to[0] - from[0]) / length]]
  const project = (axis: MapPoint) => corners.map(([east, north]) => (east - from[0]) * axis[0] + (north - from[1]) * axis[1])
  const [alongs, acrosses] = [project(forward), project(sideways)]
  const corner = (a: number, b: number): MapPoint => [from[0] + forward[0] * a + sideways[0] * b, from[1] + forward[1] * a + sideways[1] * b]
  const grow = (margin: number) => {
    const [a0, a1, b0, b1] = [Math.min(...alongs) - margin, Math.max(...alongs) + margin, Math.min(...acrosses) - margin, Math.max(...acrosses) + margin]
    return [corner(a0, b0), corner(a1, b0), corner(a1, b1), corner(a0, b1)]
  }
  return { grow, width: Math.max(...acrosses) - Math.min(...acrosses), length: Math.max(...alongs) - Math.min(...alongs) }
}

export function createCottages(land: Land) {
  const styles = [['#8a2f22', '#ded8ca'], ['#8a2f22', '#ded8ca'], ['#c9a457', '#e4dfd2'], ['#c4c2b8', '#6b655c']].map(([colour, trim], i) => ({ home: boardWall(colour, trim, true, 200 + i), shed: boardWall(colour, trim, false, 220 + i) }))
  const districts = new Map<string, Group>()
  const districtOf = ([east, north]: MapPoint) => {
    const key = `${Math.floor(east / 350)},${Math.floor(north / 350)}`
    const district = districts.get(key) ?? new Group()
    districts.set(key, district)
    return district
  }
  land.buildings.forEach((corners, i) => {
    const cottages = districtOf(corners[0])
    const { grow, width, length } = enclosingRectangle(corners)
    if (width < 1.8) return
    const isHome = width * length > 48
    const style = styles[(i * 7) % styles.length]
    const walls = grow(0)
    const ground = Math.min(...walls.map(land.surfaceHeightAt)) - 0.1
    const eaves = ground + (isHome ? 3.3 + (i % 3) * 0.7 : 2.4)
    walls.forEach((from, side) => addAll(cottages, tiledWall(from, walls[(side + 1) % 4], ground, eaves - ground, isHome ? style.home : style.shed)))
    const rise = Math.min(3.4, width * 0.36)
    addAll(cottages, gabledRoof(grow(0.45), eaves - 0.05, rise + 0.16, i % 3 ? roofTile : darkRecess, { hasGables: false }), gabledRoof(walls, eaves, rise, style.shed.material))
    if (isHome) addAll(cottages, beam([walls[0][0] * 0.6 + walls[2][0] * 0.4, walls[0][1] * 0.6 + walls[2][1] * 0.4], [walls[0][0] * 0.56 + walls[2][0] * 0.44, walls[0][1] * 0.56 + walls[2][1] * 0.44], eaves + rise * 0.6, 1.5, 0.6, roofTile))
  })
  const cottages = new Group()
  districts.forEach((district) => cottages.add(mergeByMaterial(district)))
  return cottages
}

export function bladeTuft(blades: number, spread: number, seed: number) {
  const random = seededRandom(seed)
  const [positions, normals]: [number[], number[]] = [[], []]
  for (let blade = 0; blade < blades; blade++) {
    const [x, z, turn] = [(random() - 0.5) * spread, (random() - 0.5) * spread, random() * Math.PI]
    const [sideX, sideZ, height, lean] = [Math.cos(turn) * 0.016, Math.sin(turn) * 0.016, 0.1 + random() * 0.19, (random() - 0.5) * 0.15]
    positions.push(x - sideX, 0, z - sideZ, x + sideX, 0, z + sideZ, x + lean, height, z + lean * 0.6)
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  return geometry
}

const growthChunk = 50

export function createRoadsideGrowth(land: Land) {
  const random = seededRandom(33)
  const placement = new Object3D()
  const grass = new MeshStandardMaterial({ color: '#66803a', roughness: 0.85, side: 2 })
  const reed = new MeshStandardMaterial({ color: '#8d8a4c', roughness: 0.85, side: 2 })
  const flower = new MeshStandardMaterial({ color: '#d8d4e4', roughness: 0.8 })
  swayInWind(grass, 0.06)
  swayInWind(reed, 0.02)
  const [grassShape, reedShape, flowerShape] = [bladeTuft(11, 0.5, 5), bladeTuft(9, 0.7, 6), new SphereGeometry(0.016, 5, 4)]

  const scatter = (from: number, count: number, shape: BufferGeometry, material: Material, pick: () => { left: number; size: [number, number] } | null, lift = 0) => () => {
    const matrices = Array.from({ length: count * sceneDetail.growth }, () => {
      const choice = pick()
      if (!choice) return null
      const at = land.pointBeside(from + random() * 50, choice.left)
      const shore = land.shoreDistanceAt(at)
      const isReed = material === reed
      if (isReed ? shore < -3.4 || shore > 0.8 : shore < 0.6) return null
      if (land.junctionProbe.coverAt(at) > 0.55) return null
      if (!isReed && (land.sideRoadAt(at)?.beyondEdge ?? 1) < 0.3) return null
      placement.position.copy(toWorld(at, Math.max(isReed ? -0.3 : -9, land.surfaceHeightAt(at) - 0.03) + lift * (0.6 + random())))
      placement.rotation.y = random() * 6
      placement.scale.set(choice.size[0], choice.size[1], choice.size[0])
      placement.updateMatrix()
      return placement.matrix.clone()
    }).filter((matrix) => matrix !== null)
    if (!matrices.length) return null
    const mesh = new InstancedMesh(shape, material, matrices.length)
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
    mesh.receiveShadow = true
    return mesh
  }
  return createChunkStream(growthChunk, land.length, { behind: 90, ahead: 380 }, (from) => [
    scatter(from, 3600, grassShape, grass, () => {
      const left = random() < 0.42 ? 4.5 + random() * 3.5 : random() < 0.6 ? -4.5 - random() * 11 : 11.4 + random() * 9
      const size = 0.65 + random() * 0.85
      return { left, size: [size, size * (left < -7 || left > 13 ? 1.5 : 1)] }
    }),
    scatter(from, 420, flowerShape, flower, () => ({ left: random() < 0.5 ? 5 + random() * 3 : -5 - random() * 5, size: [1, 1] }), 0.24),
    scatter(from, 3200, reedShape, reed, () => ({ left: -6 - random() * 34, size: [1 + random(), 6 + random() * 5] })),
  ])
}

export function createRoadClosure(land: Land) {
  const closure = new Group()
  closure.position.y = land.surfaceHeightAt(land.closure[0])
  closure.add(...barricade(land.closure))
  return mergeByMaterial(closure)
}

export function createObstacles(land: Land) {
  const { add, near } = createObstacleIndex()
  const fence = (leftAt: (along: number) => number, from: number, to: number) => {
    const postAt = (along: number) => {
      const left = leftAt(along)
      const at = land.pointBeside(along, left)
      return { at, isBesideOwnRoad: land.roughRoadDistanceAt(at) > Math.abs(left) - 5 }
    }
    for (let along = from; along < to; along += 5) {
      const [post, next] = [postAt(along), postAt(Math.min(to, along + 5))]
      if (post.isBesideOwnRoad && next.isBesideOwnRoad) add({ wall: [post.at, next.at], thickness: 0.05 })
    }
  }
  const shoreLeft = (along: number) => {
    for (let left = -5; left > -60; left -= 1) if (land.shoreDistanceAt(land.pointBeside(along, left)) < 1.6) return left
    return -60
  }
  fence(shoreLeft, 0, land.length)
  fence(() => 60, 0, land.length)
  railStretches(land).forEach(({ from, to, side }) => fence(() => railOffsets[side], from, to))
  embankmentWalls(land).forEach((wall) => add({ wall, thickness: 0.2 }))
  add({ wall: land.closure, thickness: 0.1 })
  land.wallBehindClosure.slice(1).forEach((to, i) => add({ wall: [land.wallBehindClosure[i], to], thickness: 0.1 }))
  junctionPosts(land.junction).forEach((at) => add({ wall: [at, at], thickness: 0.06 }))
  for (const along of [2, land.length - 2]) add({ wall: [land.pointBeside(along, -60), land.pointBeside(along, 60)], thickness: 0.1 })
  lampSpots(land).forEach(({ foot }) => add({ wall: [foot, foot], thickness: 0.14 }))
  land.trees.filter(({ at }) => land.roughRoadDistanceAt(at) < 62).forEach(({ at, height }) => add({ wall: [at, at], thickness: 0.08 + height * 0.008 }))
  land.buildings.forEach((corners) => corners.forEach((from, i) => add({ wall: [from, corners[(i + 1) % corners.length]], thickness: 0.1 })))
  return near
}
