import { BufferAttribute, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Matrix4, Mesh, MeshStandardMaterial, ShaderChunk, type Texture } from 'three'
import { spanLength, type MapPoint } from '../kouvola/map'
import { puddleEdges } from '../kouvola/puddles'
import { photograph } from '../kouvola/wallMaterial'
import type { GroundKind, Land, SideRoad } from './land'
import { createRoadDampnessTexture, puddlePattern } from './roadPuddles'
import type { Sheet } from './terrainGrid'

const groundColours: Record<GroundKind, string> = { forest: '#3b3d1f', field: '#93853f', meadow: '#59702f', yard: '#5d7534' }
const palette = Object.values(groundColours).map((colour) => new Color(colour))
const fieldKind = Object.keys(groundColours).indexOf('field')
const shoreMud = new Color('#3a3222')

function encodeLand(kind: number, shore: number) {
  const { r, g, b } = palette[kind].clone().lerp(shoreMud, Math.min(1, Math.max(0, 1 - shore / 3.5)))
  return [...[r, g, b].map((light) => Math.sqrt(light) * 255), kind === fieldKind ? 255 : 0]
}

export const wrappingNoiseGlsl = /* glsl */ `
  float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float valueNoise(vec2 p) {
    vec2 cell = mod(floor(p), 512.0), next = mod(cell + 1.0, 512.0), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(cell), hash21(vec2(next.x, cell.y)), f.x), mix(hash21(vec2(cell.x, next.y)), hash21(next), f.x), f.y);
  }
`

const sharedGlsl = /* glsl */ `
  varying vec3 vPlace, vPlaceNormal;
  uniform sampler2D uMeadow, uMeadowNormal;
  ${wrappingNoiseGlsl}
  vec3 relativeTone(sampler2D photo, vec2 uv) { return texture2D(photo, uv).rgb / max(textureLod(photo, vec2(0.5), 11.0).rgb, 0.02); }
  float brightness(vec3 colour) { return dot(colour, vec3(0.3, 0.55, 0.15)); }
`

const moonlight = { gloss: 0.22, scatter: 0.88 }
const directionalLights = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'
const lampsGlossierThanMoon = /* glsl */ `
  ${ShaderChunk.lights_fragment_begin.replace(directionalLights, `
    vec3 lampGloss = reflectedLight.directSpecular;
    float lampScatter = material.roughness;
    material.roughness = max(material.roughness, ${moonlight.scatter});
    ${directionalLights}`)}
  material.roughness = lampScatter;
  reflectedLight.directSpecular = mix(lampGloss, reflectedLight.directSpecular, ${moonlight.gloss});
`

type Surface = { uniforms: Record<string, { value: unknown }>; attributes: string; varyings: string; assignVaryings: string; samplers: string; colour: string; finish: string }

export function groundMaterial({ uniforms, attributes, varyings, assignVaryings, samplers, colour, finish }: Surface) {
  const material = new MeshStandardMaterial({ roughness: 0.96 })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uMeadow: { value: photograph('leafy_grass_diff', true) }, uMeadowNormal: { value: photograph('leafy_grass_nor_gl', false) } }, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPlace, vPlaceNormal; ${attributes} ${varyings}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvPlace = position; vPlaceNormal = normal; ${assignVaryings}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${sharedGlsl}\n${varyings} ${samplers}`)
      .replace('#include <map_fragment>', `float surfaceRoughness = 0.96; vec3 bump = vec3(0.0);\n${colour}`)
      .replace('#include <lights_fragment_begin>', lampsGlossierThanMoon)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = surfaceRoughness;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(normalize(normalize(vPlaceNormal) + bump), 0.0)).xyz);')
      .replace('#include <opaque_fragment>', `${finish}\n#include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => colour + finish
  return material
}

const wildGlsl = /* glsl */ `
  float tone = brightness(relativeTone(uMeadow, vPlace.xz / 2.6)) * 0.6 + brightness(relativeTone(uMeadow, vPlace.zx / 11.0)) * 0.4;
  float drills = 0.86 + 0.14 * sin((vPlace.x * 0.55 + vPlace.z * 0.83) * 4.2);
  vec3 wild = vLand.rgb * vLand.rgb * tone * (0.78 + 0.44 * valueNoise(vPlace.xz * 0.05)) * mix(1.0, drills, vLand.a);
`

const wildSurface: Surface = {
  uniforms: {}, attributes: 'attribute vec4 aLand;', varyings: 'varying vec4 vLand;', assignVaryings: 'vLand = aLand;', samplers: '', finish: '',
  colour: /* glsl */ `
    ${wildGlsl}
    diffuseColor.rgb = wild;
    vec3 meadowSlope = texture2D(uMeadowNormal, vPlace.xz / 2.6).xyz * 2.0 - 1.0;
    bump = vec3(meadowSlope.x, 0.0, meadowSlope.y) * 0.8;`,
}

export function createMeadowMaterial() {
  const material = groundMaterial(wildSurface)
  material.side = DoubleSide
  return material
}

export function coverWithMeadow(geometry: BufferGeometry) {
  const colour = encodeLand(Object.keys(groundColours).indexOf('meadow'), Infinity)
  geometry.setAttribute('aLand', new BufferAttribute(Uint8Array.from({ length: geometry.getAttribute('position').count * 4 }, (_, i) => colour[i % 4]), 4, true))
  return geometry
}

const deepWater = -9
const farGroundDrop = 1.1

function createSheetMesh(land: Land, sheet: Sheet, material: MeshStandardMaterial, isFar: boolean) {
  const { grid, wildHeightAt, roadPlaceAt } = land
  const count = sheet.columns * sheet.rows
  const [positions, normals, colours] = [new Float32Array(count * 3), new Float32Array(count * 3), new Uint8Array(count * 4)]
  const pointAt = (column: number, row: number): MapPoint => [sheet.west + column * sheet.cell, sheet.south + row * sheet.cell]
  for (let row = 0; row < sheet.rows; row++) {
    for (let column = 0; column < sheet.columns; column++) {
      const i = row * sheet.columns + column
      const [east, north] = pointAt(column, row)
      const place = grid.valueIn(sheet, column, row, 'roadDistance') < 18 ? roadPlaceAt([east, north]) : null
      const isUnderRoad = place !== null && place.left > -11 && place.left < 17
      const drop = isFar ? farGroundDrop : isUnderRoad ? 0.9 : 0
      const junctionCover = isFar ? 0 : land.junctionProbe.coverAt([east, north])
      const height = grid.valueIn(sheet, column, row, 'height')
      positions.set([east, height + (land.junction.level - 0.1 - height) * junctionCover - drop, -north], i * 3)
      const slopeEast = (wildHeightAt([east + sheet.cell, north]) - wildHeightAt([east - sheet.cell, north])) / (2 * sheet.cell)
      const slopeNorth = (wildHeightAt([east, north + sheet.cell]) - wildHeightAt([east, north - sheet.cell])) / (2 * sheet.cell)
      const steepness = Math.hypot(slopeEast, slopeNorth, 1)
      normals.set([-slopeEast / steepness, 1 / steepness, slopeNorth / steepness], i * 3)
      colours.set(encodeLand(grid.valueIn(sheet, column, row, 'kind'), grid.valueIn(sheet, column, row, 'shoreDistance')), i * 4)
    }
  }
  const indices: number[] = []
  for (let row = 0; row < sheet.rows - 1; row++) {
    for (let column = 0; column < sheet.columns - 1; column++) {
      const corners = [[column, row], [column + 1, row], [column, row + 1], [column + 1, row + 1]] as const
      const isDeep = corners.every(([x, y]) => grid.valueIn(sheet, x, y, 'shoreDistance') < deepWater)
      const isCovered = isFar && corners.every(([x, y]) => grid.hasDetailAt(pointAt(x, y)))
      if (isDeep || isCovered) continue
      const i = row * sheet.columns + column
      indices.push(i, i + 1, i + sheet.columns + 1, i, i + sheet.columns + 1, i + sheet.columns)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new BufferAttribute(normals, 3))
  geometry.setAttribute('aLand', new BufferAttribute(colours, 4, true))
  geometry.setIndex(indices)
  const mesh = new Mesh(geometry, material)
  mesh.receiveShadow = !isFar
  return mesh
}

export function createTerrain(land: Land) {
  const material = groundMaterial(wildSurface)
  const terrain = new Group()
  terrain.add(createSheetMesh(land, land.grid.far, material, true), ...land.grid.tiles.map((tile) => createSheetMesh(land, tile, material, false)))
  return terrain
}

export type RoadMirror = { uRoadMirror: { value: Texture }; uRoadMirrorMatrix: { value: Matrix4 } }

const roadSurface = (mirror: RoadMirror, pathEnd: number): Surface => ({
  uniforms: {
    uAsphalt: { value: photograph('asphalt_04_diff', true) }, uAsphaltNormal: { value: photograph('asphalt_04_nor_gl', false) }, uGravel: { value: photograph('gravel_road_diff', true) },
    uDampness: { value: createRoadDampnessTexture() }, ...mirror,
  },
  attributes: 'attribute vec4 aLand; attribute vec2 aRoad; uniform mat4 uRoadMirrorMatrix;',
  varyings: 'varying vec4 vLand, vMirror; varying vec2 vRoad;',
  assignVaryings: 'vLand = aLand; vRoad = aRoad; vMirror = uRoadMirrorMatrix * vec4(position, 1.0);',
  samplers: 'uniform sampler2D uAsphalt, uAsphaltNormal, uGravel, uDampness, uRoadMirror;',
  colour: /* glsl */ `
    ${wildGlsl}
    float left = vRoad.x, along = vRoad.y;
    vec2 metres = vPlace.xz;
    float ragged = (valueNoise(metres * 2.3) - 0.5) * 0.35;
    float onRoad = 1.0 - smoothstep(3.55, 3.75, abs(left) + ragged * 0.5);
    float onPath = smoothstep(8.1, 8.25, left + ragged * 0.4) * (1.0 - smoothstep(10.95, 11.1, left + ragged * 0.4)) * step(along, ${pathEnd.toFixed(1)});
    float onGravel = (1.0 - smoothstep(4.15, 4.75, abs(left) + ragged)) * (1.0 - onRoad);

    vec3 grass = mix(vec3(0.1, 0.15, 0.035), vec3(0.19, 0.2, 0.06), valueNoise(metres * 0.35)) * brightness(relativeTone(uMeadow, metres / 2.2)) * 1.1;
    grass = mix(grass, wild, left > 0.0 ? smoothstep(12.0, 15.8, left) : smoothstep(6.0, 9.4, -left));
    vec3 stones = relativeTone(uAsphalt, metres / 3.2);
    float tracks = exp(-pow((abs(abs(left) - 1.75) - 0.72) / 0.3, 2.0));
    vec3 tar = vec3(0.075, 0.07, 0.072) * mix(1.0, brightness(stones) * brightness(relativeTone(uAsphalt, metres.yx / 1.3)), 0.9) * (0.85 + 0.3 * valueNoise(metres * 0.21)) * (1.0 - 0.18 * tracks);
    float crack = smoothstep(0.035, 0.0, abs(valueNoise(metres * 0.55) - 0.5)) * step(0.62, valueNoise(metres * 0.07));
    tar *= 1.0 - 0.6 * crack;
    float worn = 0.55 + 0.45 * smoothstep(0.25, 0.6, valueNoise(metres * 3.1));
    float edgeLine = 1.0 - smoothstep(0.05, 0.075, abs(abs(left) - 3.2));
    float dash = (1.0 - smoothstep(0.05, 0.075, abs(left))) * step(fract(along / 12.0), 0.27);
    tar = mix(tar, vec3(0.62, 0.6, 0.55), max(edgeLine, dash) * worn);
    float dampness = texture2D(uDampness, vec2(along / ${puddlePattern.length.toFixed(1)}, left / ${puddlePattern.width.toFixed(1)} + 0.5)).r;
    float puddle = smoothstep(${puddleEdges.from}, ${puddleEdges.to}, dampness + 0.05 * valueNoise(metres * 1.7)) * onRoad;
    tar *= mix(1.0, 0.42, puddle);
    vec3 gravel = vec3(0.21, 0.165, 0.125) * brightness(relativeTone(uGravel, metres / 1.9));
    vec3 pathway = vec3(0.115, 0.106, 0.1) * mix(1.0, brightness(stones), 0.8);

    diffuseColor.rgb = mix(mix(mix(grass, gravel, onGravel), pathway, onPath), tar, onRoad);
    float damp = 0.5 + 0.5 * valueNoise(metres * 0.12);
    surfaceRoughness = mix(mix(0.95, mix(0.62, 0.34, damp), max(onRoad, onPath * 0.6)), 0.2, puddle);
    vec3 grassSlope = texture2D(uMeadowNormal, metres / 2.2).xyz * 2.0 - 1.0;
    vec3 stoneSlope = (texture2D(uAsphaltNormal, metres / 3.2).xyz + texture2D(uAsphaltNormal, metres.yx / 1.3).xyz) * 2.0 - 2.0;
    vec2 slope = mix(grassSlope.xy * 0.9, stoneSlope.xy * 0.75, max(onRoad, onPath)) * (1.0 - puddle);
    bump = vec3(slope.x, 0.0, slope.y);`,
  finish: /* glsl */ `
    if (puddle > 0.01) {
      vec2 mirrorUv = vMirror.xy / vMirror.w + stoneSlope.xy * 0.02 * (1.0 - puddle);
      vec3 mirrored = vec3(0.0);
      for (int i = -2; i <= 2; i++) mirrored += min(textureLod(uRoadMirror, mirrorUv + vec2(0.0, float(i) * mix(0.012, 0.0015, puddle)), mix(3.0, 0.3, puddle)).rgb, vec3(7.0)) * 0.2;
      float facing = clamp(dot(normalize(cameraPosition - vPlace), vec3(0.0, 1.0, 0.0)), 0.0, 1.0);
      outgoingLight = mix(outgoingLight, mirrored, clamp((0.03 + 0.97 * pow(1.0 - facing, 4.2)) * 1.15 * puddle, 0.0, 0.92));
    }`,
})

const crossCuts = [-11, -9.6, -8.4, -7.2, -6, -5.2, -4.8, -4.3, -3.9, -3.5, -1.8, 0, 1.8, 3.5, 3.9, 4.3, 5, 5.8, 6.4, 7.2, 8, 8.2, 9.6, 11, 11.2, 12.4, 14, 15.6, 17]
const rowSpacing = 2.5
const roadPieceLength = 250

function stripIndices(rows: number, columns: number) {
  return Array.from({ length: rows - 1 }, (_, i) => Array.from({ length: columns - 1 }, (_, cut) => {
    const [a, b] = [i * columns + cut, (i + 1) * columns + cut]
    return [a, b, b + 1, a, b + 1, a + 1]
  })).flat(2)
}

function createRoadPiece(land: Land, from: number, to: number, material: MeshStandardMaterial) {
  const count = Math.round((to - from) / rowSpacing) + 1
  const [positions, places, colours]: [number[], number[], number[]] = [[], [], []]
  for (let i = 0; i < count; i++) {
    crossCuts.forEach((left, cut) => {
      const along = from + i * rowSpacing
      const at = land.pointBeside(along, left)
      const isSkirt = cut === 0 || cut === crossCuts.length - 1
      positions.push(at[0], land.surfaceHeightAt(at) - (isSkirt ? 0.5 : 0), -at[1])
      places.push(left, along)
      colours.push(...encodeLand(land.grid.nearestAt('kind')(at), land.shoreDistanceAt(at)))
    })
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('aRoad', new Float32BufferAttribute(places, 2))
  geometry.setAttribute('aLand', new BufferAttribute(Uint8Array.from(colours), 4, true))
  geometry.setIndex(stripIndices(count, crossCuts.length))
  geometry.computeVertexNormals()
  const mesh = new Mesh(geometry, material)
  mesh.receiveShadow = true
  return mesh
}

export function createRoad(land: Land, mirror: RoadMirror) {
  const material = groundMaterial(roadSurface(mirror, land.pathEnd))
  const road = new Group()
  for (let from = 0; from < land.length; from += roadPieceLength) road.add(createRoadPiece(land, from, Math.min(land.length, from + roadPieceLength), material))
  return road
}

const sideRoadSurface = (photo: string, tint: string, scale: number): Surface => ({
  uniforms: { uSurface: { value: photograph(photo, true) } }, attributes: 'attribute float aAcross;', varyings: 'varying float vAcross;', assignVaryings: 'vAcross = aAcross;', finish: '',
  samplers: 'uniform sampler2D uSurface;',
  colour: /* glsl */ `
    float ragged = (valueNoise(vPlace.xz * 1.9) - 0.5) * 0.3;
    if (abs(vAcross) + ragged > 0.93) discard;
    float ridge = exp(-pow(vAcross / 0.22, 2.0)) * smoothstep(0.35, 0.7, valueNoise(vPlace.xz * 0.6));
    diffuseColor.rgb = ${tint} * brightness(relativeTone(uSurface, vPlace.xz / ${scale.toFixed(1)})) * (0.8 + 0.4 * valueNoise(vPlace.xz * 0.3)) * (1.0 - 0.3 * ridge);
    surfaceRoughness = 0.85;`,
})

const sideRoadSpacing = 1.5
const junctionLength = 62

const markedRoadSurface: Surface = {
  uniforms: { uAsphalt: { value: photograph('asphalt_04_diff', true) }, uAsphaltNormal: { value: photograph('asphalt_04_nor_gl', false) } },
  attributes: 'attribute float aAcross, aAlong;', varyings: 'varying float vAcross, vAlong;', assignVaryings: 'vAcross = aAcross; vAlong = aAlong;', finish: '',
  samplers: 'uniform sampler2D uAsphalt, uAsphaltNormal;',
  colour: /* glsl */ `
    vec2 metres = vPlace.xz;
    float left = vAcross * 4.1;
    if (abs(left) + (valueNoise(metres * 2.3) - 0.5) * 0.3 > 3.75) discard;
    vec3 stones = relativeTone(uAsphalt, metres / 3.2);
    vec3 tar = vec3(0.075, 0.07, 0.072) * mix(1.0, brightness(stones) * brightness(relativeTone(uAsphalt, metres.yx / 1.3)), 0.9) * (0.85 + 0.3 * valueNoise(metres * 0.21));
    float worn = 0.55 + 0.45 * smoothstep(0.25, 0.6, valueNoise(metres * 3.1));
    float beyondJunction = step(${junctionLength.toFixed(1)}, vAlong);
    float rightEdge = 1.0 - smoothstep(0.05, 0.075, abs(left + 3.2));
    float leftEdge = (1.0 - smoothstep(0.05, 0.075, abs(left - 3.2))) * beyondJunction;
    float guide = (1.0 - smoothstep(0.05, 0.075, abs(left))) * step(fract(vAlong / mix(3.0, 12.0, beyondJunction)), mix(0.35, 0.27, beyondJunction));
    diffuseColor.rgb = mix(tar, vec3(0.62, 0.6, 0.55), max(max(rightEdge, leftEdge), guide) * worn);
    surfaceRoughness = mix(0.62, 0.34, 0.5 + 0.5 * valueNoise(metres * 0.12));
    vec3 stoneSlope = (texture2D(uAsphaltNormal, metres / 3.2).xyz + texture2D(uAsphaltNormal, metres.yx / 1.3).xyz) * 2.0 - 2.0;
    bump = vec3(stoneSlope.x, 0.0, stoneSlope.y) * 0.75;`,
}

function createSideRoad(land: Land, { width, points }: SideRoad, material: MeshStandardMaterial) {
  const cuts = [-1, -0.5, 0, 0.5, 1]
  const [positions, across, alongs]: [number[], number[], number[]] = [[], [], []]
  points.forEach((point, i) => {
    const [before, after] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]]
    const length = spanLength(before, after) || 1
    const sideways: MapPoint = [-(after[1] - before[1]) / length, (after[0] - before[0]) / length]
    for (const cut of cuts) {
      const at: MapPoint = [point[0] + sideways[0] * cut * width * 0.54, point[1] + sideways[1] * cut * width * 0.54]
      positions.push(at[0], land.surfaceHeightAt(at) + 0.06, -at[1])
      across.push(cut)
      alongs.push(i * sideRoadSpacing)
    }
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('aAcross', new Float32BufferAttribute(across, 1))
  geometry.setAttribute('aAlong', new Float32BufferAttribute(alongs, 1))
  geometry.setIndex(stripIndices(points.length, cuts.length))
  geometry.computeVertexNormals()
  const mesh = new Mesh(geometry, material)
  mesh.receiveShadow = true
  return mesh
}

export function createSideRoads(land: Land) {
  const paved = groundMaterial(sideRoadSurface('asphalt_04_diff', 'vec3(0.085, 0.08, 0.08)', 3.2))
  const gravel = groundMaterial(sideRoadSurface('gravel_road_diff', 'vec3(0.21, 0.17, 0.13)', 1.9))
  const marked = groundMaterial(markedRoadSurface)
  for (const material of [paved, gravel, marked]) Object.assign(material, { polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -2 })
  const sideRoads = new Group()
  sideRoads.add(...land.sideRoads.map((road) => createSideRoad(land, road, road.isMarked ? marked : road.isPaved ? paved : gravel)))
  return sideRoads
}
