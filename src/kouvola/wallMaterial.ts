import { Color, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Texture, TextureLoader, Vector2, Vector3 } from 'three'
import { forgetImageAfterUpload } from '../atmosphere/painting'
import { sceneDetail } from '../atmosphere/sceneDetail'

const photographedWalls = {
  creamPlaster: { file: 'beige_wall_001', metres: 3 },
  wornPlaster: { file: 'red_plaster_weathered', metres: 2.6 },
  paintedConcrete: { file: 'painted_plaster_wall', metres: 2.4 },
  rawConcrete: { file: 'concrete_wall_008', metres: 2.7 },
  meadow: { file: 'leafy_grass', metres: 2.4 },
  ballast: { file: 'gravel_road', metres: 2.2 },
  paintedMetal: { file: 'blue_metal_plate', metres: 2.5 },
} as const

export type Photograph = keyof typeof photographedWalls

export type Rooms = {
  size: [width: number, height: number, depth: number]
  floorOffset: number
  litShare: number
  brightness: number
  light: string
  glassTint: string
  curtains: boolean
  shelves: boolean
}

export type FacadeSheets = { size: [width: number, height: number]; colour: Texture; glow: Texture; relief: Texture }

const loader = new TextureLoader()
const loaded = new Map<string, Texture>()

export function photograph(path: string, isColour: boolean) {
  const existing = loaded.get(path)
  if (existing) return existing
  const texture = forgetImageAfterUpload(loader.load(`${import.meta.env.BASE_URL}${sceneDetail.materials}/${path}.jpg`))
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = Math.min(8, sceneDetail.anisotropy)
  if (isColour) texture.colorSpace = SRGBColorSpace
  loaded.set(path, texture)
  return texture
}

const photographUniforms = (name: Photograph) => {
  const { file, metres } = photographedWalls[name]
  return { uPhoto: { value: photograph(`${file}_diff`, true) }, uPhotoNormal: { value: photograph(`${file}_nor_gl`, false) }, uPhotoMetres: { value: metres } }
}

const wallVertexPars = 'varying vec3 vWallPosition, vWallNormal;'
const wallVertex = 'vWallPosition = (modelMatrix * vec4(position, 1.0)).xyz; vWallNormal = mat3(modelMatrix) * normal;'

const noiseGlsl = /* glsl */ `
  float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float valueNoise(vec2 p) {
    vec2 cell = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(cell), hash21(cell + vec2(1, 0)), f.x), mix(hash21(cell + vec2(0, 1)), hash21(cell + vec2(1, 1)), f.x), f.y);
  }
`

const photoGlsl = /* glsl */ `
  uniform sampler2D uPhoto, uPhotoNormal;
  uniform float uPhotoMetres;
  vec3 photoTone(vec2 metres) {
    vec2 near = metres / uPhotoMetres, far = metres.yx / (uPhotoMetres * 2.7) + 0.37;
    vec3 average = textureLod(uPhoto, vec2(0.5), 11.0).rgb;
    vec3 blended = mix(texture2D(uPhoto, near).rgb, texture2D(uPhoto, far).rgb, 0.25 + 0.4 * valueNoise(metres * 0.35));
    vec3 tone = clamp(blended / max(average, 0.02), 0.0, 2.2);
    return mix(vec3(dot(tone, vec3(0.3, 0.5, 0.2))), tone, 0.4);
  }
  vec2 photoSlope(vec2 metres) { vec3 n = texture2D(uPhotoNormal, metres / uPhotoMetres).xyz * 2.0 - 1.0; return n.xy / max(n.z, 0.3); }
`

const reflectedCityGlsl = /* glsl */ `
  vec3 reflectedCity(vec3 direction, vec3 viewNormal, vec3 viewDirection) {
    vec3 sky = getIBLRadiance(viewDirection, viewNormal, 0.03);
    float bearing = atan(direction.z, direction.x) * 9.0;
    float skyline = 0.05 + 0.13 * hash21(vec2(floor(bearing), 3.0)) + 0.05 * valueNoise(vec2(bearing * 7.0, 1.0));
    float behindCity = 1.0 - smoothstep(skyline - 0.008, skyline + 0.008, direction.y);
    return mix(sky, sky * mix(vec3(0.3, 0.28, 0.32), vec3(0.16, 0.15, 0.18), smoothstep(0.05, -0.3, direction.y)), behindCity);
  }
`

const roomGlsl = /* glsl */ `
  uniform vec3 uRoomSize, uRoomLight, uGlassTint;
  uniform vec2 uRoomOrigin;
  uniform float uLitShare, uRoomBrightness, uCurtains, uShelves, uRoomSeed;

  vec3 roomSurface(vec3 hit, vec2 cell, float side) {
    float pick = hash21(cell + uRoomSeed + 4.0);
    vec3 wallpaper = mix(vec3(0.62, 0.55, 0.44), mix(vec3(0.42, 0.5, 0.52), vec3(0.6, 0.42, 0.34), step(0.7, pick)), step(0.45, pick));
    vec3 fromFloor = hit / uRoomSize;
    if (side > 2.5) return vec3(0.75, 0.73, 0.68);
    if (side > 1.5) return vec3(0.24, 0.15, 0.09) * (0.8 + 0.4 * hash21(floor(hit.xz * vec2(7.0, 1.0))));
    if (side > 0.5) return wallpaper * 0.85;
    vec2 picture = abs(fromFloor.xy - vec2(0.3 + 0.4 * pick, 0.62)) - vec2(0.09, 0.1);
    wallpaper = mix(wallpaper, vec3(0.16, 0.12, 0.13), step(max(picture.x, picture.y), 0.0) * (1.0 - uShelves));
    float cupboard = step(fromFloor.x, 0.32 + 0.2 * pick) * step(fromFloor.y, 0.3 + 0.35 * hash21(cell + 9.0));
    wallpaper = mix(wallpaper, vec3(0.12, 0.08, 0.055), cupboard * (1.0 - uShelves));
    float shelfRow = floor(hit.y * 1.9);
    float along = hit.x * (2.6 + 2.0 * hash21(vec2(shelfRow, pick))) + 3.0 * hash21(vec2(shelfRow, 7.0));
    vec2 goods = vec2(floor(along), shelfRow);
    vec3 product = mix(vec3(0.42, 0.38, 0.33), vec3(hash21(goods), hash21(goods + 5.0), hash21(goods + 11.0)), 0.38) * (0.4 + 0.7 * hash21(goods + 17.0));
    float shelfHeight = fract(hit.y * 1.9);
    float shelfEdge = smoothstep(0.08, 0.12, shelfHeight) * smoothstep(0.02, 0.07, fract(along)) * smoothstep(0.03, 0.0, shelfHeight - 0.45 - 0.4 * hash21(goods + 2.0));
    return mix(wallpaper, mix(vec3(0.12, 0.1, 0.085), product, shelfEdge), uShelves * step(fromFloor.y, 0.72) * step(0.3, hash21(vec2(floor(fromFloor.x * 3.0), pick))));
  }

  vec3 lookIntoRoom(vec2 metres, vec3 into) {
    vec2 grid = (metres - uRoomOrigin) / uRoomSize.xy;
    vec2 cell = floor(grid);
    vec3 start = vec3(fract(grid) * uRoomSize.xy, 0.0);
    vec3 towardWalls = (step(0.0, into) * uRoomSize - start) / (into + vec3(1e-5));
    float reach = min(min(towardWalls.x, towardWalls.y), towardWalls.z);
    vec3 hit = start + into * reach;
    float side = reach == towardWalls.z ? 0.0 : reach == towardWalls.x ? 1.0 : into.y < 0.0 ? 2.0 : 3.0;
    float isLit = step(hash21(cell + uRoomSeed), uLitShare);
    float mood = hash21(cell + uRoomSeed + 21.0);
    vec3 lampColour = mix(uRoomLight, mix(vec3(1.0, 0.86, 0.68), vec3(0.5, 0.6, 0.85), step(0.9, mood)), uCurtains * step(0.5, mood));
    vec3 lamp = uRoomSize * vec3(0.5, 0.86, 0.5);
    float falloff = 1.0 / (0.35 + dot(hit - lamp, hit - lamp) * 0.32);
    float lampGlare = smoothstep(0.3, 0.12, distance(hit.xz, lamp.xz)) * step(2.5, side) * 1.2;
    vec3 light = lampColour * (isLit * uRoomBrightness * (0.5 + 0.8 * mood) * (falloff + lampGlare) + 0.012);
    vec3 seen = roomSurface(hit, cell, side) * light;

    float drawn = 0.1 + 0.32 * hash21(cell + uRoomSeed + 31.0);
    vec2 atCurtain = start.xy + into.xy / max(into.z, 0.05) * 0.18;
    float acrossWindow = atCurtain.x / uRoomSize.x;
    float hanging = step(0.02, drawn - min(acrossWindow, 1.0 - acrossWindow)) * uCurtains;
    float folds = 0.68 + 0.32 * sin(atCurtain.x * 42.0 + sin(atCurtain.y * 1.3) * 1.5);
    vec3 fabric = mix(vec3(0.8, 0.74, 0.62), vec3(0.62, 0.36, 0.26), step(0.72, mood));
    vec3 curtain = fabric * folds * (lampColour * isLit * uRoomBrightness * 0.34 + 0.05);
    return mix(seen, curtain, hanging) * uGlassTint;
  }
`

const facadeSurfaceGlsl = /* glsl */ `
  vec3 outward = normalize(vWallNormal);
  vec3 rightward = normalize(cross(vec3(0.0, 1.0, 0.0), outward));
  vec3 sight = normalize(vWallPosition - cameraPosition);
  vec3 into = vec3(dot(sight, rightward), sight.y, max(-dot(sight, outward), 0.02));
  vec2 flatUv = vMapUv;
  float opening = smoothstep(0.2, 0.3, texture2D(uRelief, flatUv).b);
  vec2 recess = clamp(into.xy / into.z, -3.0, 3.0) * 0.13 / uFacadeSize;
  vec2 recessedUv = flatUv + recess;
  float stillOpen = smoothstep(0.2, 0.3, texture2D(uRelief, recessedUv).b);
  float reveal = opening * (1.0 - stillOpen);
  vec2 surfaceUv = mix(flatUv, recessedUv, step(0.5, opening * stillOpen));
  vec4 relief = texture2D(uRelief, surfaceUv);
  float glassPane = smoothstep(0.7, 0.85, relief.b) * opening * stillOpen;
  vec2 metres = surfaceUv * uFacadeSize;

  vec2 pixel = 1.0 / vec2(textureSize(uRelief, 0));
  vec2 slope = vec2(
    texture2D(uRelief, surfaceUv + vec2(pixel.x, 0.0)).r - texture2D(uRelief, surfaceUv - vec2(pixel.x, 0.0)).r,
    texture2D(uRelief, surfaceUv + vec2(0.0, pixel.y)).r - texture2D(uRelief, surfaceUv - vec2(0.0, pixel.y)).r) * 2.4;
  slope -= photoSlope(metres) * uPhotoStrength * (1.0 - glassPane);
  float pane = hash21(floor(metres * vec2(1.1, 0.8)) + 2.0);
  vec2 warp = (vec2(valueNoise(metres * 1.6 + pane * 30.0), valueNoise(metres * 1.6 + 50.0 + pane * 30.0)) - 0.5) * 0.028 + (vec2(pane, fract(pane * 7.0)) - 0.5) * 0.022;
  slope = mix(slope, warp, glassPane);
  vec3 surfaceNormal = normalize(outward - rightward * slope.x - vec3(0.0, 1.0, 0.0) * slope.y);
  surfaceNormal = normalize(mix(surfaceNormal, normalize(outward + rightward * sign(-into.x) * 1.5), reveal));

  vec3 painted = texture2D(map, surfaceUv).rgb;
  vec3 tone = mix(vec3(1.0), photoTone(metres), uPhotoStrength);
  float drip = 0.0;
  for (int i = 1; i <= 4; i++) drip += smoothstep(0.2, 0.5, texture2D(uRelief, flatUv + vec2(0.0, float(i) * 0.28 / uFacadeSize.y)).b) * (1.0 - float(i) * 0.2);
  float streaks = smoothstep(0.42, 0.85, valueNoise(vec2(metres.x * 9.0, metres.y * 0.35))) * (0.02 + 0.4 * min(drip, 1.0));
  float splash = (1.0 - smoothstep(0.0, 1.3, vWallPosition.y + valueNoise(metres * 2.0) * 0.5)) * 0.42;
  float stains = smoothstep(0.52, 0.8, valueNoise(metres * 0.4 + 8.0)) * 0.13;
  float dirt = clamp((streaks + splash + stains) * uDirt, 0.0, 0.8) * (1.0 - glassPane);
  diffuseColor.rgb *= painted * tone * mix(vec3(1.0), vec3(0.36, 0.32, 0.29), dirt);
  diffuseColor.rgb *= 1.0 - 0.55 * reveal;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.0), glassPane);
`

const facadeLightGlsl = /* glsl */ `
  vec3 mirroredSight = reflect(sight, surfaceNormal);
  float glancing = 0.06 + 0.94 * pow(1.0 - clamp(dot(-sight, surfaceNormal), 0.0, 1.0), 4.0);
  vec3 cityInGlass = reflectedCity(mirroredSight, normal, normalize(vViewPosition));
  vec3 behindGlass = lookIntoRoom(metres, into);
  outgoingLight = mix(outgoingLight, behindGlass * (1.0 - glancing) + cityInGlass * (glancing + 0.16), glassPane);
  float gloss = (1.0 - glassPane) * smoothstep(0.35, 0.05, relief.g);
  outgoingLight += cityInGlass * glancing * gloss * 0.9 + totalEmissiveRadiance * glassPane;
`

export function createFacadeMaterial(sheets: FacadeSheets, photo: Photograph, rooms: Rooms, { dirt = 1, photoStrength = 0.8, seed = 1 } = {}) {
  const [roomWidth, roomHeight, roomDepth] = rooms.size
  const material = new MeshStandardMaterial({ map: sheets.colour, emissiveMap: sheets.glow, emissive: new Color('#fff') })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, photographUniforms(photo), {
      uRelief: { value: sheets.relief }, uFacadeSize: { value: new Vector2(...sheets.size) }, uDirt: { value: dirt }, uPhotoStrength: { value: photoStrength },
      uRoomSize: { value: new Vector3(roomWidth, roomHeight, roomDepth) }, uRoomOrigin: { value: new Vector2(0, rooms.floorOffset) },
      uRoomLight: { value: new Color(rooms.light) }, uGlassTint: { value: new Color(rooms.glassTint) }, uLitShare: { value: rooms.litShare },
      uRoomBrightness: { value: rooms.brightness }, uCurtains: { value: Number(rooms.curtains) }, uShelves: { value: Number(rooms.shelves) },
      uRoomSeed: { value: seed },
    })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${wallVertexPars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${wallVertex}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>
        ${wallVertexPars} uniform sampler2D uRelief; uniform vec2 uFacadeSize; uniform float uDirt, uPhotoStrength;
        ${noiseGlsl} ${photoGlsl} ${reflectedCityGlsl} ${roomGlsl}`)
      .replace('#include <map_fragment>', facadeSurfaceGlsl)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(clamp(relief.g + dirt * 0.2, 0.08, 1.0), 1.0, glassPane);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(surfaceNormal, 0.0)).xyz);')
      .replace('#include <opaque_fragment>', `${facadeLightGlsl}\n#include <opaque_fragment>`)
  }
  return material
}

const solidSurfaceGlsl = /* glsl */ `
  vec3 solidNormal = normalize(vWallNormal);
  vec3 dominance = abs(solidNormal);
  bool isFlat = dominance.y > max(dominance.x, dominance.z);
  vec3 across = isFlat ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), solidNormal));
  vec3 upward = isFlat ? vec3(0.0, 0.0, -1.0) : normalize(cross(solidNormal, across));
  vec2 metres = vec2(dot(vWallPosition, across), dot(vWallPosition, upward));
  float grime = smoothstep(0.45, 0.85, valueNoise(vec2(metres.x * 3.0, metres.y * 0.6))) * 0.1 + smoothstep(0.5, 0.8, valueNoise(metres * 0.6)) * 0.16;
  diffuseColor.rgb *= photoTone(metres) * mix(vec3(1.0), vec3(0.36, 0.32, 0.29), grime);
  vec2 bump = photoSlope(metres) * 0.8;
  vec3 bumpedNormal = normalize(solidNormal + across * bump.x + upward * bump.y);
`

export function createSolidMaterial(colour: string, photo: Photograph, { roughness = 0.85, metalness = 0 } = {}) {
  const material = new MeshStandardMaterial({ color: colour, roughness, metalness })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, photographUniforms(photo))
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${wallVertexPars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${wallVertex}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${wallVertexPars}\n${noiseGlsl}\n${photoGlsl}`)
      .replace('#include <map_fragment>', solidSurfaceGlsl)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(bumpedNormal, 0.0)).xyz);')
  }
  return material
}
