import { BufferGeometry, Float32BufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D } from 'three'
import { sceneDetail } from '../atmosphere/sceneDetail'
import { seededRandom } from '../seededRandom'
import { splitIntoDistricts } from './districts'
import { isInside, type MapPoint } from './map'
import { createSolidMaterial } from './wallMaterial'
import { swayInWind } from './wind'

type Hill = { centre: MapPoint; reach: [east: number, north: number]; height: number }

const hills: Hill[] = [
  { centre: [-160, -31.8], reach: [17.6, 11.6], height: 1.75 },
  { centre: [-197, -35], reach: [21, 11], height: 1.2 },
  { centre: [-150, 12.5], reach: [18, 7], height: 0.75 },
  { centre: [-188, 14], reach: [21, 12], height: 1.3 },
  { centre: [-146, -98], reach: [88, 11], height: 2.3 },
  { centre: [-83, 20], reach: [7, 9], height: 1.2 },
]

export function terrainHeightAt([east, north]: MapPoint) {
  return hills.reduce((height, { centre, reach, height: top }) => {
    const edge = 1 - ((east - centre[0]) / reach[0]) ** 4 - ((north - centre[1]) / reach[1]) ** 2
    const swell = Math.min(1, Math.max(0, edge)) ** 0.8
    const lumps = 0.86 + 0.14 * Math.sin(east * 0.31 + centre[0]) * Math.cos(north * 0.42)
    return Math.max(height, swell * top * lumps)
  }, 0)
}

const meadow = createSolidMaterial('#5c7a35', 'meadow', { roughness: 0.95 })
const sunkBelowGround = 0.06

export function createHills() {
  const step = 1.25
  const [west, east, south, north] = [-240, -58, -112, 32]
  const positions: number[] = []
  const corner = (column: number, row: number) => {
    const at: MapPoint = [west + column * step, south + row * step]
    return [at[0], terrainHeightAt(at) - sunkBelowGround, -at[1]]
  }
  for (let row = 0; row < (north - south) / step; row++) {
    for (let column = 0; column < (east - west) / step; column++) {
      const [sw, se, ne, nw] = [corner(column, row), corner(column + 1, row), corner(column + 1, row + 1), corner(column, row + 1)]
      if (Math.max(sw[1], se[1], ne[1], nw[1]) > 0) positions.push(...sw, ...se, ...ne, ...sw, ...ne, ...nw)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  const normals = Array.from({ length: positions.length / 3 }, (_, i) => {
    const at: MapPoint = [positions[i * 3], -positions[i * 3 + 2]]
    const slope = (offset: MapPoint) => terrainHeightAt([at[0] + offset[0], at[1] + offset[1]]) - terrainHeightAt([at[0] - offset[0], at[1] - offset[1]])
    const [slopeEast, slopeNorth] = [slope([0.8, 0]) / 1.6, slope([0, 0.8]) / 1.6]
    const length = Math.hypot(slopeEast, slopeNorth, 1)
    return [-slopeEast / length, 1 / length, slopeNorth / length]
  }).flat()
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  const mesh = new Mesh(geometry, meadow)
  mesh.receiveShadow = true
  return mesh
}

const lawns: { outline: MapPoint[]; tufts: number }[] = [
  { outline: [[-215, -13], [-136, -3.2], [-134, -0.6], [-215, -10.4]], tufts: 2600 },
  { outline: [[-134, -2.7], [-127.4, -2], [-127.4, 0.3], [-134, -0.4]], tufts: 300 },
  { outline: [[-133, 5], [-127.2, 5.6], [-127.4, 7.4], [-132.6, 14.4], [-134, 14]], tufts: 900 },
  { outline: [[-119.6, 5.6], [-115.4, 6], [-115.4, 8], [-119.6, 7.6]], tufts: 260 },
  { outline: [[-119.6, -1.1], [-85, 3.0], [-85, 5.4], [-119.6, 1.3]], tufts: 1500 },
  { outline: [[-177, -20.8], [-142.4, -20.4], [-142.4, -43], [-177, -43]], tufts: 7000 },
  { outline: [[-168, 5.6], [-133, 7.6], [-133, 19], [-168, 19]], tufts: 4500 },
  { outline: [[9.6, -5.5], [16, -8.1], [31, -9], [34.4, -13.6], [38, -18], [38, -5], [28, -4.2], [10, -5.4]], tufts: 1900 },
  { outline: [[0.2, 16.6], [5.9, 21.6], [4.6, 24.4], [-0.6, 42], [-2, 42]], tufts: 1100 },
  { outline: [[7.4, 33.4], [12.6, 33.6], [13.2, 39.4], [8, 41]], tufts: 500 },
  { outline: [[9.8, 27], [16.4, 26.6], [17, 29.4], [11, 30.4]], tufts: 420 },
  { outline: [[-34, 80], [-22.2, 81], [-26, 113], [-35, 112]], tufts: 1800 },
  { outline: [[18, 15.4], [104, 25.6], [104, 29], [18, 19]], tufts: 2600 },
  { outline: [[-90, 9.5], [-76, 11], [-76, 13.5], [-90, 12]], tufts: 700 },
]

function tuftGeometry() {
  const random = seededRandom(5)
  const positions: number[] = []
  const normals: number[] = []
  for (let blade = 0; blade < 7; blade++) {
    const [x, z, turn] = [(random() - 0.5) * 0.34, (random() - 0.5) * 0.34, random() * Math.PI]
    const [sideX, sideZ, height, lean] = [Math.cos(turn) * 0.014, Math.sin(turn) * 0.014, 0.1 + random() * 0.17, (random() - 0.5) * 0.12]
    positions.push(x - sideX, 0, z - sideZ, x + sideX, 0, z + sideZ, x + lean, height, z + lean * 0.6)
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  return geometry
}

export function createGrass() {
  const random = seededRandom(55)
  const placement = new Object3D()
  const tufts = lawns.flatMap(({ outline, tufts }) => {
    const [easts, norths] = [outline.map(([east]) => east), outline.map(([, north]) => north)]
    const [west, south] = [Math.min(...easts), Math.min(...norths)]
    const [width, depth] = [Math.max(...easts) - west, Math.max(...norths) - south]
    return Array.from({ length: Math.round(tufts * 1.6 * sceneDetail.growth) }, (): Matrix4 | null => {
      const at: MapPoint = [west + random() * width, south + random() * depth]
      if (!isInside(at, outline)) return null
      placement.position.set(at[0], Math.max(0, terrainHeightAt(at) - sunkBelowGround), -at[1])
      placement.rotation.y = random() * 6
      placement.scale.setScalar(0.5 + random() * 0.75)
      placement.updateMatrix()
      return placement.matrix.clone()
    }).filter((matrix) => matrix !== null)
  })
  const blades = new MeshStandardMaterial({ color: '#647f38', roughness: 0.85, side: 2 })
  swayInWind(blades, 0.05)
  const grass = new InstancedMesh(tuftGeometry(), blades, tufts.length)
  tufts.forEach((matrix, i) => grass.setMatrixAt(i, matrix))
  grass.receiveShadow = true
  return splitIntoDistricts(grass)
}

