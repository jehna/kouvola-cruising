import { BufferGeometry, CatmullRomCurve3, CircleGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace, Vector2 } from 'three'
import { createPainting } from '../atmosphere/painting'
import { sceneDetail } from '../atmosphere/sceneDetail'
import { prism } from '../kouvola/facade'
import { spanLength, toWorld, type MapPoint } from '../kouvola/map'
import { mergeByMaterial } from '../kouvola/mergeByMaterial'
import { photograph } from '../kouvola/wallMaterial'
import { groundMaterial } from './ground'
import { boundsOf, islandHeight, type JunctionPlan } from './junctionPlan'
import type { Land } from './land'
import { boardOnPosts, createPost, crossingFace, dividerFace, mounted, opposite, signBack, stripedSleeve, yieldFace } from './roadSigns'

type Pen = CanvasRenderingContext2D

const pixelsPerMetre = 22 * sceneDetail.groundPaint
const lineWidth = 0.13
const overlayLift = 0.08
const meshCell = 1.25
const throughLength = 62
const [markingInk, asphaltInk] = ['#ff0000', '#00ff00']

const smoothLine = (points: MapPoint[]) =>
  new CatmullRomCurve3(points.map((point) => toWorld(point)), false, 'centripetal').getPoints(points.length * 6).map(({ x, z }): MapPoint => [x, -z])

function shifted(line: MapPoint[], left: number) {
  return line.map((point, i): MapPoint => {
    const [before, after] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]
    const length = spanLength(before, after)
    return [point[0] - ((after[1] - before[1]) / length) * left, point[1] + ((after[0] - before[0]) / length) * left]
  })
}

const nearestIndex = (line: MapPoint[], to: MapPoint) => line.reduce((best, point, i) => (spanLength(point, to) < spanLength(line[best], to) ? i : best), 0)

function trace(pen: Pen, line: MapPoint[]) {
  pen.beginPath()
  line.forEach(([east, north]) => pen.lineTo(east, north))
}

function drawLine(pen: Pen, line: MapPoint[], dashes: number[] = [], width = lineWidth) {
  pen.lineWidth = width
  pen.setLineDash(dashes)
  trace(pen, line)
  pen.stroke()
}

function drawHatching(pen: Pen, outline: MapPoint[]) {
  const { west, east, south, north } = boundsOf(outline, 0)
  pen.save()
  trace(pen, outline)
  pen.closePath()
  pen.clip()
  for (let at = west - 20; at < east + 20; at += 2.1) drawLine(pen, [[at, north], [at + (north - south) * 0.12, south]], [], 0.45)
  pen.restore()
  drawLine(pen, [...outline, outline[0]])
}

function drawCrossing(pen: Pen, { centre, across, spans }: JunctionPlan['crossing']) {
  const ahead: MapPoint = [-across[1], across[0]]
  const pointAt = (sideways: number, forward: number): MapPoint => [centre[0] + across[0] * sideways + ahead[0] * forward, centre[1] + across[1] * sideways + ahead[1] * forward]
  for (const [from, to] of spans) {
    for (let at = from + 0.25; at < to; at += 1) {
      for (const [near, far] of [[-2.1, -0.25], [0.25, 2.1]]) drawLine(pen, [pointAt(at, near), pointAt(at, far)], [], 0.5)
    }
  }
}

function paintPlan(plan: JunctionPlan, through: MapPoint[]) {
  const bounds = boundsOf(plan.asphalt, 6)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round((bounds.east - bounds.west) * pixelsPerMetre)
  canvas.height = Math.round((bounds.north - bounds.south) * pixelsPerMetre)
  const pen = canvas.getContext('2d')!
  pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.setTransform(pixelsPerMetre, 0, 0, -pixelsPerMetre, -bounds.west * pixelsPerMetre, bounds.north * pixelsPerMetre)
  const [leftKerb, rightKerb] = [smoothLine(plan.leftKerb), smoothLine(plan.rightKerb)]
  pen.fillStyle = pen.strokeStyle = asphaltInk
  trace(pen, [...leftKerb, ...rightKerb, ...plan.asphalt.slice(plan.leftKerb.length + plan.rightKerb.length)])
  pen.fill()
  drawLine(pen, through, [], 7.5)

  pen.globalCompositeOperation = 'lighter'
  pen.strokeStyle = markingInk
  const mouth = shifted(through, 3.4)
  drawLine(pen, through, [1, 2])
  drawLine(pen, shifted(through, -3.2))
  drawLine(pen, mouth.slice(nearestIndex(mouth, plan.leftKerb[3]), nearestIndex(mouth, plan.rightKerb[9])), [1, 1])
  for (const kerb of [leftKerb, rightKerb]) drawLine(pen, shifted(kerb, -0.4))
  drawHatching(pen, plan.hatching)
  drawCrossing(pen, plan.crossing)
  return { canvas, bounds }
}

function createSurface(land: Land, through: MapPoint[]) {
  const { canvas, bounds } = paintPlan(land.junction, through)
  const texture = createPainting(canvas, { anisotropy: sceneDetail.anisotropy })
  const material = groundMaterial({
    uniforms: {
      uPlan: { value: texture }, uPlanOrigin: { value: new Vector2(bounds.west, bounds.south) }, uPlanSize: { value: new Vector2(bounds.east - bounds.west, bounds.north - bounds.south) },
      uAsphalt: { value: photograph('asphalt_04_diff', true) }, uAsphaltNormal: { value: photograph('asphalt_04_nor_gl', false) },
    },
    attributes: '', varyings: '', assignVaryings: '', finish: '', samplers: 'uniform sampler2D uPlan, uAsphalt, uAsphaltNormal; uniform vec2 uPlanOrigin, uPlanSize;',
    colour: /* glsl */ `
      vec2 metres = vPlace.xz;
      vec2 ragged = (vec2(valueNoise(metres * 2.3), valueNoise(metres * 2.3 + 40.0)) - 0.5) * 0.2;
      vec2 planPlace = vec2(vPlace.x, -vPlace.z) - uPlanOrigin;
      if (texture2D(uPlan, (planPlace + ragged) / uPlanSize).g < 0.5) discard;
      float marking = texture2D(uPlan, planPlace / uPlanSize).r;
      vec3 stones = relativeTone(uAsphalt, metres / 3.2);
      vec3 tar = vec3(0.075, 0.07, 0.072) * mix(1.0, brightness(stones) * brightness(relativeTone(uAsphalt, metres.yx / 1.3)), 0.9) * (0.85 + 0.3 * valueNoise(metres * 0.21));
      float crack = smoothstep(0.03, 0.0, abs(valueNoise(metres * 0.35 + 7.0) - 0.5)) * step(0.55, valueNoise(metres * 0.09));
      tar *= 1.0 - 0.6 * crack;
      float worn = 0.6 + 0.4 * smoothstep(0.25, 0.6, valueNoise(metres * 3.1));
      diffuseColor.rgb = mix(tar, vec3(0.62, 0.6, 0.55), marking * worn);
      surfaceRoughness = mix(0.62, 0.34, 0.5 + 0.5 * valueNoise(metres * 0.12));
      vec3 stoneSlope = (texture2D(uAsphaltNormal, metres / 3.2).xyz + texture2D(uAsphaltNormal, metres.yx / 1.3).xyz) * 2.0 - 2.0;
      bump = vec3(stoneSlope.x, 0.0, stoneSlope.y) * 0.75;`,
  })
  Object.assign(material, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 })

  const [columns, rows] = [Math.ceil((bounds.east - bounds.west) / meshCell) + 1, Math.ceil((bounds.north - bounds.south) / meshCell) + 1]
  const points = Array.from({ length: columns * rows }, (_, i): MapPoint => [bounds.west + (i % columns) * meshCell, bounds.south + Math.floor(i / columns) * meshCell])
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(points.flatMap((point) => [point[0], land.surfaceHeightAt(point) + overlayLift, -point[1]]), 3))
  geometry.setIndex(points.flatMap((_, i) => (i % columns === columns - 1 || i >= columns * (rows - 1) ? [] : [i, i + 1, i + columns + 1, i, i + columns + 1, i + columns])))
  geometry.computeVertexNormals()
  const surface = new Mesh(geometry, material)
  surface.receiveShadow = true
  return surface
}

function createPavers() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#3d342c'
  pen.fillRect(0, 0, 256, 256)
  for (let row = 0; row < 8; row++) {
    for (let column = -1; column < 4; column++) {
      pen.fillStyle = `hsl(24 ${14 + ((row * 7 + column * 5) % 8)}% ${40 + ((row * 5 + column * 11 + 11) % 12)}%)`
      pen.fillRect(column * 64 + (row % 2) * 32 + 2, row * 32 + 2, 60, 28)
    }
  }
  const map = createPainting(canvas, { wrapS: RepeatWrapping, wrapT: RepeatWrapping, colorSpace: SRGBColorSpace, anisotropy: Math.min(8, sceneDetail.anisotropy) })
  return new MeshStandardMaterial({ map, roughness: 0.9 })
}

function createIslands({ islands, level }: JunctionPlan) {
  const kerb = new MeshStandardMaterial({ color: '#8b857c', roughness: 0.9 })
  const pavers = createPavers()
  return islands.flatMap((outline) => {
    const centre: MapPoint = [0, 1].map((axis) => outline.reduce((sum, point) => sum + point[axis], 0) / outline.length) as [number, number]
    const inset = outline.map(([east, north]): MapPoint => [centre[0] + (east - centre[0]) * 0.88, centre[1] + (north - centre[1]) * 0.88])
    return [prism(outline, level, overlayLift + islandHeight - 0.02, kerb), prism(inset, level, overlayLift + islandHeight, pavers)]
  })
}

function createSigns({ signs, level }: JunctionPlan) {
  const [divider, sleeve, crossing, yieldSign] = [dividerFace(), stripedSleeve(), crossingFace(), yieldFace()]
  const dividers = signs.dividers.flatMap((place) => [
    createPost(place.at, level + 0.2, 1.1, 0.1, sleeve), createPost(place.at, level + 1.2, 0.95),
    mounted(new PlaneGeometry(0.7, 0.7), place, level + 1.82, divider, 0.05), mounted(new CircleGeometry(0.34, 28), opposite(place), level + 1.82, signBack, -0.04),
  ])
  const crossings = signs.crossings.flatMap((place) => [
    createPost(place.at, level, 3.1),
    mounted(new PlaneGeometry(0.64, 0.64), place, level + 2.75, crossing, 0.045), mounted(new PlaneGeometry(0.64, 0.64), opposite(place), level + 2.75, place.yields ? crossing : signBack, 0.045),
    ...(place.yields ? [mounted(new PlaneGeometry(0.8, 0.72), place, level + 2.02, yieldSign, 0.045)] : []),
  ])
  return [
    ...dividers, ...crossings,
    ...boardOnPosts(signs.rautakorpi, level + 0.2, [{ text: 'RAUTAKORPI 2', pointsTo: 'right' }], 2.3, 1.35, { text: '2 RAUTAKORPI', pointsTo: 'left' }),
    ...boardOnPosts(signs.directions, level, [{ text: '1 MYLLYKOSKI', pointsTo: 'left' }, { text: 'KOUVOLA 13', pointsTo: 'right' }], 2.3, 1.1),
  ]
}

export function createJunction(land: Land) {
  const through = land.sideRoads.find(({ isMarked }) => isMarked)!.points.slice(0, Math.floor(throughLength / 1.5))
  const furniture = new Group()
  furniture.add(...createIslands(land.junction), ...createSigns(land.junction))
  return { surface: createSurface(land, through), furniture: mergeByMaterial(furniture) }
}

export const junctionPosts = ({ signs }: JunctionPlan): MapPoint[] => [...signs.dividers, ...signs.crossings, signs.rautakorpi, signs.directions].map(({ at }) => at)
