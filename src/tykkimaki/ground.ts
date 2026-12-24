import { BufferAttribute, BufferGeometry, Float32BufferAttribute, Group, Mesh, Vector2, Vector3, type Material } from 'three'
import { lightDirection } from '../atmosphere/keyLight'
import { createPainting } from '../atmosphere/painting'
import { sceneDetail } from '../atmosphere/sceneDetail'
import { along, spanLength, type MapPoint, type Wall } from '../kouvola/map'
import { puddleEdges } from '../kouvola/puddles'
import { photograph } from '../kouvola/wallMaterial'
import { groundMaterial, type RoadMirror } from '../rantatie/ground'
import { createDampnessPattern, patternSize } from './puddleMap'
import { paintGroundPlan } from './groundPlan'
import { groundKinds, type Land } from './land'
import {
  circuit, circuitWidth, crossings, eastParkingLane, huvipuistonraitti, innerKerbs, karjalankatu, karjalankatuHalfWidth, narrowsAt, paintedBounds, shifted, startLine, tehontie,
} from './map'

const meshCell = 2.5
const tileCells = 40

const planBlur = (level: number) => (level + Math.log2(sceneDetail.groundPaint)).toFixed(1)

const surfaceGlsl = /* glsl */ `
  vec2 metres = vPlace.xz;
  vec2 planPlace = (vec2(vPlace.x, -vPlace.z) - uPlanOrigin) / uPlanSize;
  float isPainted = step(0.0, planPlace.x) * step(planPlace.x, 1.0) * step(0.0, planPlace.y) * step(planPlace.y, 1.0);
  vec2 ragged = (vec2(valueNoise(metres * 2.3), valueNoise(metres * 2.3 + 40.0)) - 0.5) * 0.3 / uPlanSize;
  vec3 plan = texture2D(uPlan, planPlace + ragged).rgb * isPainted;
  float onAsphalt = smoothstep(0.35, 0.65, plan.r);
  float onGravelPlan = smoothstep(0.35, 0.65, plan.g) * (1.0 - onAsphalt);
  float nearRoad = smoothstep(0.02, 0.4, textureLod(uPlan, planPlace, ${planBlur(4)}).r) * isPainted * (1.0 - onAsphalt);

  float moss = brightness(relativeTone(uMeadow, metres / 2.6)) * 0.6 + brightness(relativeTone(uMeadow, metres.yx / 11.0)) * 0.4;
  float patches = valueNoise(metres * 0.05), clumps = valueNoise(metres * 0.6);
  vec3 forestFloor = mix(vec3(0.075, 0.062, 0.03), vec3(0.055, 0.085, 0.022), smoothstep(0.3, 0.7, clumps * 0.6 + patches * 0.4)) * moss * 1.15;
  vec3 turf = mix(vec3(0.1, 0.15, 0.035), vec3(0.2, 0.19, 0.065), valueNoise(metres * 0.21)) * moss * (0.75 + 0.5 * patches);
  float pebbles = brightness(relativeTone(uGravel, metres / 1.9)) * 0.7 + brightness(relativeTone(uGravel, metres.yx / 5.3)) * 0.3;
  vec3 sand = mix(vec3(0.36, 0.25, 0.15), vec3(0.29, 0.2, 0.125), valueNoise(metres * 0.09)) * mix(1.0, pebbles, 0.75);
  vec3 grit = mix(vec3(0.21, 0.165, 0.125), vec3(0.27, 0.215, 0.16), patches) * pebbles;
  vec4 blend = vKinds / max(dot(vKinds, vec4(1.0)), 0.01);
  vec3 wild = forestFloor * blend.r + turf * blend.g + sand * blend.b + grit * blend.a;
  float wheelRuts = 0.82 + 0.18 * smoothstep(0.35, 0.6, valueNoise(metres * vec2(0.5, 0.16)));
  wild = mix(wild, grit * wheelRuts, onGravelPlan);
  wild = mix(wild, mix(turf, grit, smoothstep(0.35, 0.65, nearRoad + 0.35 * (clumps - 0.5))), smoothstep(0.02, 0.3, nearRoad) * (1.0 - onGravelPlan));

  vec3 stones = relativeTone(uAsphalt, metres / 3.2);
  vec3 tar = vec3(0.086, 0.081, 0.075) * mix(1.0, brightness(stones) * brightness(relativeTone(uAsphalt, metres.yx / 1.3)), 0.9) * (0.82 + 0.36 * valueNoise(metres * 0.21));
  float crack = smoothstep(0.035, 0.0, abs(valueNoise(metres * 0.45) - 0.5)) * step(0.6, valueNoise(metres * 0.07));
  tar *= 1.0 - 0.6 * crack;
  float dust = smoothstep(0.62, 0.35, textureLod(uPlan, planPlace, ${planBlur(3)}).r) * onAsphalt;
  tar = mix(tar, grit * 0.8, dust * 0.45 * smoothstep(0.3, 0.6, valueNoise(metres * 1.1)));
  float dampness = texture2D(uDampness, vec2(vPlace.x, -vPlace.z) / ${patternSize.toFixed(1)}).r;
  float puddle = smoothstep(${puddleEdges.from}, ${puddleEdges.to}, dampness + 0.05 * valueNoise(metres * 1.7)) * onAsphalt;
  tar *= mix(1.0, 0.42, puddle);
  diffuseColor.rgb = mix(wild, tar, onAsphalt);

  float bakedShade = plan.b * smoothstep(38.0, 56.0, distance(vPlace.xz, uShadowsAround.xz));
  float damp = 0.5 + 0.5 * valueNoise(metres * 0.12);
  surfaceRoughness = mix(mix(0.96, mix(0.68, 0.42, damp), onAsphalt), 0.2, puddle);
  vec3 grassSlope = texture2D(uMeadowNormal, metres / 2.6).xyz * 2.0 - 1.0;
  vec3 stoneSlope = (texture2D(uAsphaltNormal, metres / 3.2).xyz + texture2D(uAsphaltNormal, metres.yx / 1.3).xyz) * 2.0 - 2.0;
  vec2 slope = mix(grassSlope.xy * 0.85, stoneSlope.xy * 0.75, onAsphalt) * (1.0 - puddle);
  bump = vec3(slope.x, 0.0, slope.y);
`

const finishGlsl = /* glsl */ `
  outgoingLight *= mix(vec3(1.0), vec3(0.24, 0.29, 0.38), bakedShade * step(0.5, vPlaceNormal.y));
  if (puddle > 0.01) {
    vec2 mirrorUv = vMirror.xy / vMirror.w + stoneSlope.xy * 0.02 * (1.0 - puddle);
    vec3 mirrored = vec3(0.0);
    for (int i = -2; i <= 2; i++) mirrored += min(textureLod(uRoadMirror, mirrorUv + vec2(0.0, float(i) * mix(0.012, 0.0015, puddle)), mix(3.0, 0.3, puddle)).rgb, vec3(7.0)) * 0.2;
    float facing = clamp(dot(normalize(cameraPosition - vPlace), vec3(0.0, 1.0, 0.0)), 0.0, 1.0);
    outgoingLight = mix(outgoingLight, mirrored, clamp((0.03 + 0.97 * pow(1.0 - facing, 4.2)) * 1.15 * puddle, 0.0, 0.92));
  }
`

function createSurfaceMaterial(land: Land, mirror: RoadMirror, shadowsAround: { value: Vector3 }) {
  const flat = Math.hypot(lightDirection.x, lightDirection.z)
  const plan = createPainting(paintGroundPlan(land.trees, { away: [-lightDirection.x / flat, lightDirection.z / flat], lengthPerMetre: flat / lightDirection.y }), { anisotropy: sceneDetail.anisotropy })
  return groundMaterial({
    uniforms: {
      uPlan: { value: plan }, uPlanOrigin: { value: new Vector2(paintedBounds.west, paintedBounds.south) }, uPlanSize: { value: new Vector2(paintedBounds.east - paintedBounds.west, paintedBounds.north - paintedBounds.south) },
      uAsphalt: { value: photograph('asphalt_04_diff', true) }, uAsphaltNormal: { value: photograph('asphalt_04_nor_gl', false) }, uGravel: { value: photograph('gravel_road_diff', true) },
      uDampness: { value: createDampnessPattern() }, uShadowsAround: shadowsAround, ...mirror,
    },
    attributes: 'attribute vec4 aKinds; uniform mat4 uRoadMirrorMatrix;',
    varyings: 'varying vec4 vKinds, vMirror;',
    assignVaryings: 'vKinds = aKinds; vMirror = uRoadMirrorMatrix * vec4(position, 1.0);',
    samplers: 'uniform sampler2D uPlan, uAsphalt, uAsphaltNormal, uGravel, uDampness, uRoadMirror; uniform vec2 uPlanOrigin, uPlanSize; uniform vec3 uShadowsAround;',
    colour: surfaceGlsl, finish: finishGlsl,
  })
}

type Sheet = { west: number; south: number; cell: number; columns: number; rows: number; drop: number }

function kindWeights({ bounds, kindCell, kindIn }: Land, [east, north]: MapPoint) {
  const [column, row] = [Math.round((east - bounds.west) / kindCell), Math.round((north - bounds.south) / kindCell)]
  const weights = [0, 0, 0, 0]
  for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) weights[kindIn(column + dx, row + dy)] += 255 / 4
  return weights
}

function createSheet(land: Land, { west, south, cell, columns, rows, drop }: Sheet, material: Material) {
  const [positions, normals, kinds]: [number[], number[], number[]] = [[], [], []]
  const { bounds, surfaceHeightAt } = land
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const [east, north] = [west + column * cell, south + row * cell]
      const isInRegion = east >= bounds.west && east <= bounds.east && north >= bounds.south && north <= bounds.north
      positions.push(east, surfaceHeightAt([east, north]) - drop, -north)
      const slopeEast = (surfaceHeightAt([east + 5, north]) - surfaceHeightAt([east - 5, north])) / 10
      const slopeNorth = (surfaceHeightAt([east, north + 5]) - surfaceHeightAt([east, north - 5])) / 10
      const steepness = Math.hypot(slopeEast, slopeNorth, 1)
      normals.push(-slopeEast / steepness, 1 / steepness, slopeNorth / steepness)
      kinds.push(...(isInRegion ? kindWeights(land, [east, north]) : groundKinds.map((kind) => (kind === 'forest' ? 255 : 0))))
    }
  }
  const stride = columns + 1
  const indices = Array.from({ length: rows * columns }, (_, i) => {
    const corner = Math.floor(i / columns) * stride + (i % columns)
    return [corner, corner + 1, corner + stride + 1, corner, corner + stride + 1, corner + stride]
  }).flat()
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geometry.setAttribute('aKinds', new BufferAttribute(Uint8Array.from(kinds), 4, true))
  geometry.setIndex(indices)
  const sheet = new Mesh(geometry, material)
  sheet.receiveShadow = true
  return sheet
}

const farReach = 1300

function createFarGround(land: Land, material: Material) {
  const { west, south, east, north } = land.bounds
  const around = (from: MapPoint, to: MapPoint): Sheet => ({ west: from[0], south: from[1], cell: 50, columns: Math.ceil((to[0] - from[0]) / 50), rows: Math.ceil((to[1] - from[1]) / 50), drop: 0.3 })
  return [
    around([west - farReach, south - farReach], [east + farReach, south]), around([west - farReach, north - 10], [east + farReach, north + farReach]),
    around([west - farReach, south - 50], [west, north + 50]), around([east - 10, south - 50], [east + farReach, north + 50]),
  ].map((sheet) => createSheet(land, sheet, material))
}

export function createGround(land: Land, mirror: RoadMirror) {
  const shadowsAround = { value: new Vector3() }
  const material = createSurfaceMaterial(land, mirror, shadowsAround)
  const { bounds } = land
  const ground = new Group()
  const size = tileCells * meshCell
  for (let west = bounds.west; west < bounds.east; west += size) {
    for (let south = bounds.south; south < bounds.north; south += size) {
      const [columns, rows] = [Math.min(size, bounds.east - west) / meshCell, Math.min(size, bounds.north - south) / meshCell]
      ground.add(createSheet(land, { west, south, cell: meshCell, columns, rows, drop: 0 }, material))
    }
  }
  ground.add(...createFarGround(land, material))
  return { ground, shadowsAround }
}

type Ribbon = { line: MapPoint[]; width: number; lift?: number; crown?: number }

function ribbonGeometry(land: Land, { line, width, lift = 0.025, crown = 0 }: Ribbon) {
  const [positions, places]: [number[], number[]] = [[], []]
  const cuts = [-0.5, 0, 0.5]
  const edges = cuts.map((cut) => shifted(line, cut * width))
  let metre = 0
  line.forEach((point, i) => {
    if (i) metre += spanLength(line[i - 1], point)
    cuts.forEach((cut, side) => {
      const at = edges[side][i]
      positions.push(at[0], land.surfaceHeightAt(at) + lift + (cut === 0 ? crown : 0), -at[1])
      places.push(cut * 2, metre)
    })
  })
  const indices = Array.from({ length: line.length - 1 }, (_, i) => [0, 1].map((side) => {
    const [a, b] = [i * 3 + side, (i + 1) * 3 + side]
    return [a, b, b + 1, a, b + 1, a + 1]
  })).flat(2)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('aStrip', new Float32BufferAttribute(places, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

const stripMaterial = (colour: string) => {
  const material = groundMaterial({ uniforms: {}, attributes: 'attribute vec2 aStrip;', varyings: 'varying vec2 vStrip;', assignVaryings: 'vStrip = aStrip;', samplers: '', finish: '', colour })
  return Object.assign(material, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 })
}

const paintedLine = (dash: number, gap: number) => stripMaterial(/* glsl */ `
  if (fract(vStrip.y / ${(dash + gap).toFixed(2)}) > ${(dash / (dash + gap)).toFixed(4)}) discard;
  if (valueNoise(vPlace.xz * 7.0) * 0.6 + valueNoise(vPlace.xz * 1.3) * 0.4 < 0.24) discard;
  diffuseColor.rgb = vec3(0.6, 0.575, 0.52) * (0.7 + 0.4 * valueNoise(vPlace.xz * 3.1));
  surfaceRoughness = 0.6;`)

const kerbPaint = stripMaterial(/* glsl */ `
  float isRed = step(0.5, fract(vStrip.y / 2.4));
  diffuseColor.rgb = mix(vec3(0.68, 0.65, 0.6), vec3(0.5, 0.05, 0.035), isRed) * (0.65 + 0.45 * valueNoise(vPlace.xz * 2.7));
  surfaceRoughness = 0.55;`)

const rubber = stripMaterial(/* glsl */ `
  float across = 1.0 - abs(vStrip.x);
  diffuseColor = vec4(vec3(0.018), across * (0.25 + 0.4 * valueNoise(vec2(vStrip.x * 4.0, vStrip.y * 0.05))));
  surfaceRoughness = 0.5;`)
rubber.transparent = true
rubber.depthWrite = false

const between = (from: MapPoint, to: MapPoint): MapPoint[] => {
  const steps = Math.ceil(spanLength(from, to) / 2)
  return Array.from({ length: steps + 1 }, (_, i) => along(from, to, (spanLength(from, to) * i) / steps))
}
const partOf = (line: MapPoint[], isWanted: (metre: number) => boolean) => {
  let metre = 0
  return line.filter((point, i) => {
    if (i) metre += spanLength(line[i - 1], point)
    return isWanted(metre)
  })
}

function crossingStripes() {
  return crossings.flatMap(({ from, to, depth }) => Array.from({ length: Math.floor(spanLength(from, to)) }, (_, i): MapPoint[] => [along(from, to, i + 0.5, -depth / 2), along(from, to, i + 0.5, depth / 2)]))
}

const parkingRows: { line: Wall; depth: number }[] = [
  { line: [[23, -76.4], [72, -56.6]], depth: 5 }, { line: [[73, -69.6], [32, -86.6]], depth: 4.6 },
]

function parkingStalls() {
  return parkingRows.flatMap(({ line: [from, to], depth }) => Array.from({ length: Math.floor(spanLength(from, to) / 2.7) + 1 }, (_, i): MapPoint[] => [along(from, to, i * 2.7, 0.2), along(from, to, i * 2.7, depth)]))
}

const pitGrid: MapPoint[][] = [0, 1, 2, 3].map((row) => between([972 + row * 5, -42.4], [971 + row * 5, -56.6]))
const startGrid = Array.from({ length: 5 }, (_, i): MapPoint[] => {
  const [front, left]: [number, number] = [1053 - i * 7, i % 2 ? -44.6 : -37.6]
  return [[front - 0.3, left + 1.2 - i * 0.7], [front, left - 1.4 - i * 0.7]]
})

export function createMarkings(land: Land) {
  const markings = new Group()
  const lay = (material: Material, ribbons: Ribbon[]) => ribbons.forEach((ribbon) => {
    const mesh = new Mesh(ribbonGeometry(land, ribbon), material)
    mesh.receiveShadow = true
    markings.add(mesh)
  })
  const [solid, longDash, shortDash] = [paintedLine(1, 0), paintedLine(3, 9), paintedLine(1, 2)]
  const isClearOfTehontie = ([east]: MapPoint) => east < 920 || east > 950
  const northEdge = shifted(karjalankatu, (metre) => karjalankatuHalfWidth(metre) - 0.45)
  const southEdge = shifted(karjalankatu, (metre) => 0.45 - karjalankatuHalfWidth(metre))
  const upTo = (line: MapPoint[], isWanted: (point: MapPoint) => boolean) => line.filter(isWanted)
  const solids = [
    upTo(northEdge, ([east]) => east < 86), upTo(northEdge, ([east]) => east > 116), upTo(southEdge, ([east]) => east < 918), upTo(southEdge, ([east]) => east > 958),
    partOf(shifted(tehontie, 3.6), (metre) => metre > 26), partOf(shifted(tehontie, -3.6), (metre) => metre > 26 && metre < 1000),
  ]
  lay(solid, solids.map((line) => ({ line, width: 0.12 })))
  lay(longDash, [{ line: partOf(karjalankatu, (metre) => metre > narrowsAt.to).filter(isClearOfTehontie), width: 0.12 }, { line: partOf(tehontie, (metre) => metre > 30), width: 0.12 }])
  lay(shortDash, [{ line: huvipuistonraitti, width: 0.12 }, { line: shifted(eastParkingLane, 0), width: 0.1 }])
  lay(solid, crossingStripes().map((line) => ({ line, width: 0.5 })))
  lay(solid, [...parkingStalls(), ...pitGrid].map((line) => ({ line, width: 0.1 })))
  lay(solid, startGrid.map((line) => ({ line, width: 0.16 })))
  lay(solid, [{ line: between(...startLine), width: 0.6 }])
  lay(solid, [circuitWidth / 2 - 0.35, 0.35 - circuitWidth / 2].map((left) => ({ line: shifted(circuit, left), width: 0.1 })))
  lay(rubber, [0.75, -0.75].map((left) => ({ line: shifted(circuit, left), width: 0.9, lift: 0.015 })))
  lay(kerbPaint, innerKerbs.map((line) => ({ line, width: 1, lift: 0.03, crown: 0.05 })))
  return markings
}
