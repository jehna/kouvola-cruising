import { CatmullRomCurve3, ConeGeometry, DoubleSide, MeshStandardMaterial, TubeGeometry, type Object3D } from 'three'
import { slateMetal } from '../../kouvola/buildingParts'
import { beam, paintedPanel, wallPanel } from '../../kouvola/facade'
import { along, spanLength, toWorld, type MapPoint } from '../../kouvola/map'
import { mouldedBarrier } from '../barrierMould'
import type { Land } from '../land'
import { spotsAlong } from '../map'
import { mastSpots, slogans, sponsorPanel } from '../raceway'
import { aluminium, block, flutterInWind, memoized, mesh, placeOn, plastic, rod, rubber, sheet, tube, write, type Point } from './parts'
import { archFeet, bannerFence, featherFlags, plasticBarriers, type ArrowBoard, type MarshalPost } from './plan'

const [barrierRed, barrierWhite] = [plastic('#b3261f'), plastic('#b5b2a8')]
const redAndWhite = { spacing: 2, height: 0.95, foot: 0.58, paints: [barrierWhite, barrierRed] }
export const wayBarriers = (land: Land) => plasticBarriers.flatMap((line) => mouldedBarrier(land, line, redAndWhite))

const arrowTips = { left: [[-1, 0], [-0.2, 0.7], [-0.2, 0.27], [1, 0.27], [1, -0.27], [-0.2, -0.27], [-0.2, -0.7]], right: [[1, 0], [0.2, 0.7], [0.2, 0.27], [-1, 0.27], [-1, -0.27], [0.2, -0.27], [0.2, -0.7]], ahead: [[0, -0.8], [0.7, 0], [0.27, 0], [0.27, 0.8], [-0.27, 0.8], [-0.27, 0], [-0.7, 0]] }

export function createArrowBoard(land: Land, { at, facing, pointsTo, size, bottom }: ArrowBoard) {
  const height = size * 0.52
  const face = paintedPanel({ width: size, height, pixelsPerMetre: 120 }, (wall, glow) => {
    glow.globalAlpha = 0.42
    for (const pen of [wall, glow]) {
      const [edge, corner] = [size * 0.02, size * 0.035]
      pen.fillStyle = '#17171a'
      pen.fillRect(0, 0, size, height)
      pen.fillStyle = '#ffc022'
      pen.beginPath()
      pen.roundRect(edge, edge, size - edge * 2, height - edge * 2, corner)
      pen.fill()
      pen.fillStyle = pen.strokeStyle = '#17171a'
      pen.lineWidth = size * 0.008
      pen.beginPath()
      pen.roundRect(edge * 2.1, edge * 2.1, size - edge * 4.2, height - edge * 4.2, corner * 0.7)
      pen.stroke()
      pen.lineJoin = 'round'
      pen.lineWidth = size * 0.014
      pen.beginPath()
      for (const [x, y] of arrowTips[pointsTo]) pen.lineTo(size * 0.5 + x * height * 0.62, height * 0.36 + y * height * 0.32)
      pen.closePath()
      pen.fill()
      pen.stroke()
      write(pen, 'RADALLE', { x: size / 2, y: height * 0.79, size: height * 0.25, width: size * 0.86 })
    }
  }, { roughness: 0.35 })
  const middle = bottom + height / 2
  return placeOn(land, at, ((facing + 90) * Math.PI) / 180, [
    block([size + 0.06, height + 0.06, 0.05], [0, middle, 0], plastic('#2a2b2e')), mesh(sheet(1, 1, (u, v) => [(u - 0.5) * size, (v - 0.5) * height, 0]), face, [0, middle, 0.03]),
    ...[-0.36, 0.36].flatMap((share) => [rod([share * size, -0.3, -0.07], [share * size, bottom + height + 0.08, -0.07], 0.04, aluminium, 12), rod([share * size, 0, -0.95], [share * size, middle, -0.09], 0.025, aluminium), block([0.4, 0.14, 0.32], [share * size, 0.07, -0.95], plastic('#3d3a35'), 0.05)]),
  ])
}

export function createArch(land: Land): Object3D[] {
  const [left, right] = archFeet
  const span = spanLength(left, right)
  const base = Math.min(...archFeet.map(land.surfaceHeightAt)) - 0.15
  const spine = new CatmullRomCurve3([[0, 0], [0.04, 2.2], [0.35, 3.9], [1.5, 5.05], [span / 2, 5.5], [span - 1.5, 5.05], [span - 0.35, 3.9], [span - 0.04, 2.2], [span, 0]].map(([metre, up]) => toWorld(along(left, right, metre), base + up)), false, 'catmullrom', 0.45)
  const [red, cream] = [new MeshStandardMaterial({ color: '#b01f22', roughness: 0.36 }), new MeshStandardMaterial({ color: '#b9b5a8', roughness: 0.36 })]
  const chambers = 17
  const rings = 8
  const inflated = Array.from({ length: chambers }, (_, chamber) => {
    const part = new CatmullRomCurve3(Array.from({ length: 5 }, (_, i) => spine.getPointAt((chamber + i / 4) / chambers)))
    const tubeOf = new TubeGeometry(part, rings, 0.56, 20)
    const [position, centre] = [tubeOf.getAttribute('position'), part.getSpacedPoints(rings)]
    for (let i = 0; i < position.count; i++) {
      const ring = Math.floor(i / 21)
      const swell = 0.9 + 0.12 * Math.sin((ring / rings) * Math.PI) ** 0.5
      position.setXYZ(i, ...([['x', position.getX(i)], ['y', position.getY(i)], ['z', position.getZ(i)]] as const).map(([axis, value]) => centre[ring][axis] + (value - centre[ring][axis]) * swell) as Point)
    }
    tubeOf.computeVertexNormals()
    return mesh(tubeOf, chamber % 4 === 2 ? cream : red)
  })
  const banner = sponsorPanel({ text: '↑  RADALLE  ↑', ink: '#17171a', ground: '#ffc022' }, 7.4, 1.15)
  const middle = span / 2
  const [from, to] = [along(left, right, middle - 3.7, 0.66), along(left, right, middle + 3.7, 0.66)]
  const guys = [[left, -1.6], [right, 1.6]] as const
  return [
    ...inflated, wallPanel(from, to, base + 4.72, 1.15, banner), beam(along(from, to, 0, -0.03), along(from, to, 7.4, -0.03), base + 4.7, 1.19, 0.04, slateMetal),
    ...guys.flatMap(([foot, side]) => [-2.6, 2.6].map((out) => {
      const peg = along(left, right, (foot === left ? 0 : span) + side * 0.6, out)
      return rod(toWorld(foot, base + 3.4).toArray(), toWorld(peg, land.surfaceHeightAt(peg)).toArray(), 0.012, rubber, 4)
    })),
  ]
}

const sailHeight = 3.3
const sailPrints = [{ ink: '#f3efe2', ground: '#b91f26', edge: '#ffc022' }, { ink: '#17181c', ground: '#ffc022', edge: '#b91f26' }, { ink: '#f3efe2', ground: '#1a4197', edge: '#7fc4ee' }].map(({ ink, ground, edge }) => {
  const print = paintedPanel({ width: 0.85, height: sailHeight, pixelsPerMetre: 130 }, (wall, glow) => {
    glow.globalAlpha = 0.1
    for (const pen of [wall, glow]) {
      pen.fillStyle = ground
      pen.fillRect(0, 0, 0.85, sailHeight)
      pen.fillStyle = edge
      for (const [y, tall] of [[2.62, 0.5], [2.46, 0.08], [0.42, 0.06]]) {
        pen.beginPath()
        for (const [x, lift] of [[0, 0], [0.85, -0.3], [0.85, tall - 0.3], [0, tall]]) pen.lineTo(x, y + lift)
        pen.fill()
      }
      pen.fillStyle = ink
      pen.save()
      pen.translate(0.4, 1.4)
      pen.rotate(-Math.PI / 2)
      write(pen, 'RALLICROSS', { x: 0, y: 0, size: 0.36, width: 1.85 })
      pen.restore()
    }
  })
  return flutterInWind(Object.assign(print, { side: DoubleSide }), 0.09)
})

export const createFeatherFlags = (land: Land) => featherFlags.map((at, i) => {
  const lean = (v: number) => 0.55 * v ** 5
  const sail = sheet(8, 26, (u, v) => {
    const widthHere = 0.78 * Math.min(1, 0.45 + v * 1.6) * Math.sqrt(Math.max(0, 1 - v ** 7))
    return [lean(v) + u * widthHere, 0.65 + v * sailHeight, 0]
  })
  const pole = tube([[0, 0, 0], [0, 1.4, 0], ...[0.4, 0.6, 0.8, 0.92, 1].map((v): Point => [lean(v), 0.65 + v * sailHeight, 0])], 0.014, plastic('#1b1c1f'), 24)
  const foot = [0, 1, 2, 3].map((arm) => rod([0, 0.03, 0], [Math.cos((arm * Math.PI) / 2) * 0.45, 0.03, Math.sin((arm * Math.PI) / 2) * 0.45], 0.014, aluminium))
  return placeOn(land, at, -0.35 + (i % 3) * 0.25, [mesh(sail, sailPrints[i % sailPrints.length]), pole, ...foot])
})

export function createCrowdFence(land: Land) {
  const banners = slogans.map((slogan) => sponsorPanel(slogan, 5.8, 0.9))
  const joints = spotsAlong(bannerFence, 6).map(({ at }) => at)
  return joints.slice(1).flatMap((to, i) => {
    const from = joints[i]
    const ground = Math.min(land.surfaceHeightAt(from), land.surfaceHeightAt(to))
    const railAt = (at: MapPoint, up: number) => toWorld(at, ground + up).toArray()
    return [
      wallPanel(along(from, to, 0.05, 0.05), along(from, to, 5.85, 0.05), ground + 0.12, 0.9, banners[(i * 5) % banners.length]), beam(from, to, ground + 0.12, 0.9, 0.02, slateMetal), rod(railAt(from, 1.12), railAt(to, 1.12), 0.024, aluminium), rod(railAt(from, 0.08), railAt(to, 0.08), 0.024, aluminium),
      ...[0, 3].map((metre) => rod(railAt(along(from, to, metre), -0.25), railAt(along(from, to, metre), 1.12), 0.024, aluminium)),
    ]
  })
}

const signalFlag = memoized((color: string) => flutterInWind(new MeshStandardMaterial({ color, roughness: 0.8, side: DoubleSide, emissive: color, emissiveIntensity: 0.06 }), 0.1))

export function createMarshalPost(land: Land, { at, facing, flag }: MarshalPost) {
  const heading = (facing * Math.PI) / 180
  const place = (ahead: number, left: number): MapPoint => [at[0] + Math.cos(heading) * ahead - Math.sin(heading) * left, at[1] + Math.sin(heading) * ahead + Math.cos(heading) * left]
  const extinguisher = [rod([0, 0.05, 0], [0, 0.5, 0], 0.08, plastic('#b01c1c'), 14), rod([0, 0.5, 0], [0, 0.6, 0], 0.025, rubber)]
  return [
    ...mouldedBarrier(land, [place(0.9, -1.9), place(0.9, 2.2)], redAndWhite), placeOn(land, place(0.35, 1.1), 0, extinguisher), placeOn(land, place(0.35, 0.8), 0, extinguisher.map((part) => part.clone())),
    placeOn(land, place(0.1, 0.3), heading + 1.2, [rod([0, 1.78, 0], [0, 2.75, 0], 0.012, aluminium), mesh(sheet(10, 6, (u, v) => [u * 0.85, 2.08 + v * 0.62, 0]), signalFlag(flag))]),
  ]
}

export function createLoudspeakers(land: Land) {
  const horn = new MeshStandardMaterial({ color: '#7f807b', roughness: 0.5, side: DoubleSide })
  return [mastSpots[1], mastSpots[2], mastSpots[3], mastSpots[6]].flatMap((at) => [-1, 1].map((side) => {
    const cone = mesh(new ConeGeometry(0.34, 0.6, 20, 4, true).rotateX(-Math.PI / 2 + 0.15).rotateY(side * 0.7).translate(side * 0.3, 0, 0.35), horn)
    cone.position.copy(toWorld(at, land.surfaceHeightAt(at) + 5.6))
    return cone
  }))
}
