import { CylinderGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, TorusGeometry, type Material, type Object3D } from 'three'
import { splitIntoDistricts } from '../kouvola/districts'
import { paleMetal, rawConcrete, slateMetal } from '../kouvola/buildingParts'
import { addAll, beam, neon, paintedPanel, prism, wallPanel } from '../kouvola/facade'
import { along, spanLength, toWorld, type MapPoint, type Wall } from '../kouvola/map'
import { mergeByMaterial } from '../kouvola/mergeByMaterial'
import { createSolidMaterial } from '../kouvola/wallMaterial'
import { mouldedBarrier } from './barrierMould'
import type { Land } from './land'
import { concreteBarriers, fences, gatePosts, pipeBarriers, pitRoof, sponsorBoards, spotsAlong, startLine } from './map'

const pipeBlue = createSolidMaterial('#23409a', 'paintedMetal', { roughness: 0.45 })
const pipeWhite = createSolidMaterial('#bdbab0', 'paintedMetal', { roughness: 0.45 })

const blueAndWhite = { spacing: 2.4, height: 0.88, foot: 0.52, paints: [pipeWhite, pipeBlue] }

function concreteBarrier(land: Land, line: MapPoint[]) {
  const joints = spotsAlong(line, 3).map(({ at }) => at)
  return joints.slice(1).flatMap((to, i) => {
    const ground = land.surfaceHeightAt(joints[i]) - 0.1
    return [beam(joints[i], to, ground, 0.35, 0.6, rawConcrete), beam(joints[i], to, ground + 0.35, 0.6, 0.28, rawConcrete)]
  })
}

function tyreStacks(land: Land) {
  const spots = concreteBarriers.flatMap((line) => spotsAlong(line, 0.72, 0.4)).map(({ at, heading }): MapPoint => [at[0] - Math.sin(heading) * 0.75, at[1] + Math.cos(heading) * 0.75])
  const layers = [0, 1, 2]
  const [black, white] = ['#17171a', '#c9c6be'].map((color) => new MeshStandardMaterial({ color, roughness: 0.9 }))
  const tyre = new TorusGeometry(0.24, 0.115, 8, 14).rotateX(Math.PI / 2)
  const stacks = new Group()
  for (const [material, isMine] of [[black, (i: number) => i % 6 < 4], [white, (i: number) => i % 6 >= 4]] as const) {
    const mine = spots.filter((_, i) => isMine(i))
    const tyres = new InstancedMesh(tyre, material, mine.length * layers.length)
    mine.forEach((at, i) => layers.forEach((layer) => tyres.setMatrixAt(i * layers.length + layer, new Matrix4().setPosition(toWorld(at, land.surfaceHeightAt(at) + 0.1 + layer * 0.23)))))
    tyres.castShadow = tyres.receiveShadow = true
    stacks.add(splitIntoDistricts(tyres))
  }
  return stacks
}

export type Slogan = { text: string; ink: string; ground: string }
export const slogans: Slogan[] = [
  { text: 'ASSAN BAARI', ink: '#ffd23a', ground: '#7a1420' }, { text: 'RENGASRINKI', ink: '#d2cdbf', ground: '#14459a' }, { text: 'KESÄ -98', ink: '#1a1a1a', ground: '#f2b61f' },
  { text: 'KYMEN HUOLTO', ink: '#d2cdbf', ground: '#1d7a48' }, { text: 'RANTATIEN KATSASTUS', ink: '#e6362e', ground: '#b9b5a9' }, { text: 'TYKKIMÄKI', ink: '#d2cdbf', ground: '#6d57cf' },
]

export function sponsorPanel({ text, ink, ground }: Slogan, width: number, height = 1) {
  return paintedPanel({ width, height, pixelsPerMetre: 70 }, (wall, glow) => {
    glow.globalAlpha = 0.08
    for (const pen of [wall, glow]) {
      pen.fillStyle = ground
      pen.fillRect(0, 0, width, height)
      pen.save()
      pen.scale(0.01, 0.01)
      pen.fillStyle = ink
      pen.font = `400 ${height * 62}px "Archivo Black"`
      pen.textAlign = 'center'
      pen.textBaseline = 'middle'
      pen.fillText(text, width * 50, height * 53, width * 92)
      pen.restore()
    }
  })
}

function sponsorWalls(land: Land) {
  return sponsorBoards.flatMap(([from, to], line) => {
    const count = Math.max(1, Math.round(spanLength(from, to) / 6))
    const width = spanLength(from, to) / count
    return Array.from({ length: count }, (_, i) => {
      const [left, right] = [along(from, to, i * width), along(from, to, (i + 1) * width - 0.1)]
      const ground = Math.min(land.surfaceHeightAt(left), land.surfaceHeightAt(right))
      const panel = sponsorPanel(slogans[(line * 2 + i) % slogans.length], width)
      return [wallPanel(along(left, right, 0, 0.05), along(left, right, width - 0.1, 0.05), ground + 0.25, 1, panel), wallPanel(along(right, left, 0, 0.05), along(right, left, width - 0.1, 0.05), ground + 0.25, 1, panel), beam(left, right, ground, 1.25, 0.06, slateMetal)]
    }).flat()
  })
}

export const gantryFeet: MapPoint[] = [along(...startLine, -1.6), along(...startLine, spanLength(...startLine) + 1.6)]

function startGantry(land: Land) {
  const [north, south] = gantryFeet
  const ground = Math.max(...gantryFeet.map(land.surfaceHeightAt))
  const parts: Object3D[] = gantryFeet.flatMap((foot) => [-0.35, 0.35].map((shift) => beam([foot[0] + shift - 0.08, foot[1]], [foot[0] + shift + 0.08, foot[1]], land.surfaceHeightAt(foot) - 0.2, 6.6, 0.16, paleMetal)))
  const banner = sponsorPanel({ text: 'TYKKIMÄEN MOOTTORIRATA', ink: '#ffffff', ground: '#c2241c' }, spanLength(north, south), 1.3)
  const back = sponsorPanel({ text: 'MAALI', ink: '#f2c81f', ground: '#20232a' }, spanLength(north, south), 1.3)
  parts.push(beam(north, south, ground + 5, 1.3, 0.5, slateMetal), wallPanel(along(south, north, 0, 0.28), along(south, north, spanLength(north, south), 0.28), ground + 5, 1.3, back), wallPanel(along(north, south, 0, 0.28), along(north, south, spanLength(north, south), 0.28), ground + 5, 1.3, banner))
  const startLights = neon('#4dff7a', 5)
  for (let i = 0; i < 5; i++) parts.push(beam(along(north, south, 7 + i * 0.9, 0.32), along(north, south, 7.4 + i * 0.9, 0.32), ground + 4.5, 0.4, 0.1, startLights))
  return parts
}

function pitShelter(land: Land) {
  const ground = Math.min(...pitRoof.map(land.surfaceHeightAt))
  const posts = pitRoof.map((corner) => beam([corner[0] - 0.12, corner[1]], [corner[0] + 0.12, corner[1]], ground - 0.2, 4.4, 0.24, paleMetal))
  const tubes = neon('#dfeaff', 3)
  const [a, b, c, d] = pitRoof
  const light = [0.3, 0.7].map((t) => beam([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [d[0] + (c[0] - d[0]) * t, d[1] + (c[1] - d[1]) * t], ground + 4.02, 0.08, 0.16, tubes))
  return [...posts, ...light, prism(pitRoof, ground + 4.15, 0.45, slateMetal), beam(c, d, ground + 3.55, 0.6, 0.08, sponsorPanel(slogans[4], spanLength(c, d), 0.6))]
}

export const mastSpots: MapPoint[] = [[893, -126], [948, -60], [1015, -30], [1108, -14], [1196, -78], [1196, -152], [1078, -108], [1034, -186]]
const mastHeight = 17

function lightMasts(land: Land) {
  const flood = neon('#fff1d6', 9)
  return mastSpots.flatMap((at) => {
    const ground = land.surfaceHeightAt(at)
    const mast = new Mesh(new CylinderGeometry(0.1, 0.2, mastHeight, 10), paleMetal)
    mast.position.copy(toWorld(at, ground + mastHeight / 2))
    const [left, right]: Wall = [[at[0] - 1.4, at[1]], [at[0] + 1.4, at[1]]]
    const lamps = [0.1, 0.8, 1.5, 2.2].map((metre) => beam(along(left, right, metre), along(left, right, metre + 0.5), ground + mastHeight + 0.1, 0.34, 0.4, flood))
    return [mast, beam(left, right, ground + mastHeight, 0.12, 0.16, slateMetal), ...lamps]
  })
}

export const floodlights = (land: Land) => mastSpots.map((at) => toWorld(at, land.surfaceHeightAt(at) + mastHeight))

function wireFence(land: Land, line: MapPoint[], wire: Material) {
  const joints = spotsAlong(line, 3).map(({ at }) => at)
  return joints.slice(1).flatMap((to, i) => {
    const from = joints[i]
    const ground = land.surfaceHeightAt(from)
    return [beam([from[0] - 0.03, from[1]], [from[0] + 0.03, from[1]], ground - 0.1, 2, 0.06, paleMetal), beam(from, to, ground + 1.82, 0.05, 0.05, paleMetal), wallPanel(from, to, ground, 1.84, wire)]
  })
}

function gate(land: Land) {
  const ground = Math.min(...gatePosts.map(land.surfaceHeightAt))
  const posts = gatePosts.flatMap((at) => beam([at[0] - 0.14, at[1]], [at[0] + 0.14, at[1]], ground - 0.2, 2.6, 0.28, pipeBlue))
  const [north, south] = gatePosts
  const openLeaf = (hinge: MapPoint, tip: MapPoint) => [0.35, 1.1, 1.9].map((up) => beam(hinge, tip, ground + up, 0.07, 0.07, paleMetal))
  return [
    ...posts, ...openLeaf(north, [north[0] + 6, north[1] + 2.4]), ...openLeaf(south, [south[0] + 6, south[1] - 2]),
    wallPanel([north[0] + 6.6, north[1] + 3.4], [north[0] + 0.6, north[1] + 3.4], ground + 1.1, 1.4, sponsorPanel({ text: 'MOOTTORIRATA', ink: '#1a1a1a', ground: '#f2c81f' }, 6, 1.4)),
  ]
}

export function createRaceway(land: Land) {
  const wire = new MeshStandardMaterial({ color: '#9ba0a0', transparent: true, opacity: 0.16, roughness: 0.6, side: DoubleSide, depthWrite: false })
  const furniture = new Group()
  addAll(furniture, ...pipeBarriers.flatMap((line) => mouldedBarrier(land, line, blueAndWhite)), ...concreteBarriers.flatMap((line) => concreteBarrier(land, line)), ...sponsorWalls(land),
    ...startGantry(land), ...pitShelter(land), ...lightMasts(land), ...fences.flatMap((line) => wireFence(land, line, wire)), ...gate(land))
  const raceway = new Group()
  raceway.add(mergeByMaterial(furniture), tyreStacks(land))
  return raceway
}
