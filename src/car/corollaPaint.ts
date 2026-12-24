import { Color, MeshStandardMaterial, type CubeTexture } from 'three'
import { brightestCarGlint } from '../atmosphere/keyLight'
import { cabinHalfWidthGlsl } from './corollaBody'

export type Skin = { name: string; cabinGlsl: string; surfaceGlsl: string; roughness: number; metalness: number }

export type CarLights = { uDriver: { value: number }; uTailLight: { value: number }; uBrake: { value: number }; uHeadlight: { value: number } }

export const createCarLights = (): CarLights => ({ uDriver: { value: 1 }, uTailLight: { value: 1 }, uBrake: { value: 0 }, uHeadlight: { value: 1 } })

const shapesGlsl = /* glsl */ `
  float boxShape(vec2 p, vec2 centre, vec2 halfSize, float radius) {
    vec2 q = abs(p - centre) - halfSize + radius;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
  }
  float ellipseShape(vec2 p, vec2 centre, vec2 radii) { return (length((p - centre) / radii) - 1.0) * min(radii.x, radii.y); }
  float below(vec2 p, vec2 a, vec2 b) { vec2 d = normalize(b - a); return dot(p - a, vec2(d.y, -d.x)); }
  float inked(float shape) { float w = fwidth(shape); return 1.0 - smoothstep(-w, w, shape); }
  float seam(float shape, float width) { float w = max(fwidth(shape), 0.0008); return 1.0 - smoothstep(width - w, width + w, abs(shape)); }
`

const glsl = (value: number) => value.toFixed(4)

type Cabin = { halfWidth: number; front: number; rear: number; glassFrom: number; glassTo: number; pillar: number; seatRow: number; seatSpacing: number; rise: number }

export const createCabinGlsl = ({ halfWidth, front, rear, glassFrom, glassTo, pillar, seatRow, seatSpacing, rise }: Cabin) => /* glsl */ `
  float occupant(vec3 at, float seat, float isDriver) {
    vec2 q = at.zy - vec2(seat, ${glsl(rise)});
    float headrest = boxShape(q, vec2(0.0, 1.075), vec2(0.115, 0.075), 0.05);
    float backrest = boxShape(q, vec2(0.0, 0.8), vec2(0.23, 0.2), 0.08);
    float person = min(ellipseShape(q, vec2(0.0, 1.165), vec2(0.082, 0.11)), ellipseShape(q, vec2(0.0, 0.93), vec2(0.235, 0.13)));
    return min(min(headrest, backrest), mix(9.0, person, isDriver));
  }
  vec3 throughGlass(vec3 from, vec3 sight) {
    float exitSide = (sign(sight.z) * ${glsl(halfWidth)} - from.z) / (abs(sight.z) < 1e-3 ? 1e-3 : sight.z);
    float exitEnd = ((sight.x > 0.0 ? ${glsl(front)} : ${glsl(rear)}) - from.x) / (abs(sight.x) < 1e-3 ? 1e-3 : sight.x);
    vec3 exit = from + sight * min(exitSide, exitEnd);
    float daylight = smoothstep(${glsl(glassFrom)}, ${glsl(glassFrom + 0.015)}, exit.y) * smoothstep(${glsl(glassTo)}, ${glsl(glassTo - 0.025)}, exit.y) * smoothstep(0.03, 0.05, abs(exit.x - ${glsl(pillar)}) + step(exitEnd, exitSide));
    float reachFront = (${glsl(seatRow)} - from.x) / (abs(sight.x) < 1e-3 ? 1e-3 : sight.x);
    vec3 atSeats = from + sight * reachFront;
    float isCrossed = step(0.0, reachFront) * step(reachFront, min(exitSide, exitEnd));
    float seats = min(occupant(atSeats, -${glsl(seatSpacing)}, uDriver), occupant(atSeats, ${glsl(seatSpacing)}, 0.0));
    float clear = mix(1.0, smoothstep(-0.006, 0.006, seats), isCrossed);
    return vec3(0.34, 0.2, 0.21) * daylight * clear + vec3(0.012, 0.01, 0.013);
  }
`

const surfaceGlsl = /* glsl */ `
  #ifdef USE_COLOR
    diffuseColor.rgb *= vColor.rgb;
  #endif
  vec3 p = vBody;
  vec2 side = p.xy;
  vec2 face = vec2(abs(p.z), p.y);
  float cabin = step(0.5, vPart);
  float facing = normalize(vBodyNormal).x;
  float sideways = 1.0 - smoothstep(0.62, 0.7, abs(facing));
  float rearward = 1.0 - smoothstep(-0.36, -0.28, facing);
  float forward = smoothstep(0.28, 0.36, facing);

  float glass = 0.0, blackTrim = 0.0, gap = 0.0, chrome = 0.0;
  vec3 lens = vec3(0.0);
  float lensMask = 0.0;
  vec3 lensGlow = vec3(0.0);

  float cabinWidth = ${cabinHalfWidthGlsl};
  float upright = cabin * step(p.y, 1.323);
  float frontPane = max(max(abs(p.z) - cabinWidth + 0.075, 0.955 - p.y), p.y - 1.312);
  float rearPane = max(max(abs(p.z) - cabinWidth + 0.095, 0.985 - p.y), p.y - 1.285);
  float sidePane = max(max(below(side, vec2(0.86, 0.955), vec2(0.12, 1.33)), below(side, vec2(-1.17, 1.33), vec2(-1.52, 0.975))), max(0.968 - p.y, p.y - 1.29));
  float pillarB = abs(p.x + 0.36 + (p.y - 1.0) * 0.12) - 0.035;
  float quarterFrame = sidePane + 0.012;
  float sideGlass = inked(max(quarterFrame, -pillarB)) * sideways;
  glass = max(max(inked(frontPane) * forward, inked(rearPane) * rearward), sideGlass) * upright;
  blackTrim = max(max(inked(frontPane - 0.018) * forward, inked(rearPane - 0.02) * rearward), inked(sidePane - 0.014) * sideways) * upright;

  float lower = 1.0 - cabin;
  float onSide = lower * sideways * step(0.55, abs(p.z));
  float door = max(boxShape(side, vec2(0.2, 0.72), vec2(0.62, 0.46), 0.09), below(side, vec2(0.98, 0.5), vec2(0.72, 0.98)));
  gap = max(gap, seam(door, 0.0045) * onSide * step(p.y, 0.95));
  gap = max(gap, seam(p.x - 1.60 + (p.y - 0.6) * 0.1, 0.0035) * onSide * step(0.42, p.y) * step(p.y, 0.6));
  gap = max(gap, seam(boxShape(side, vec2(-1.45, 0.78), vec2(0.075, 0.07), 0.02), 0.003) * onSide * step(p.z, 0.0));
  blackTrim = max(blackTrim, inked(boxShape(side, vec2(0.0, 0.505), vec2(1.62, 0.026), 0.012)) * onSide);
  blackTrim = max(blackTrim, inked(boxShape(side, vec2(-0.24, 0.83), vec2(0.085, 0.021), 0.018)) * onSide);
  gap = max(gap, seam(boxShape(side, vec2(-0.24, 0.835), vec2(0.105, 0.04), 0.03), 0.003) * onSide);
  float sill = inked(p.y - 0.245) * lower;

  float onRear = lower * rearward;
  float hatch = boxShape(vec2(p.z, p.y), vec2(0.0, 0.86), vec2(0.6, 0.27), 0.05);
  gap = max(gap, seam(hatch, 0.005) * onRear);
  gap = max(gap, seam(p.y - 0.555, 0.005) * lower * step(1.6, abs(p.x)));
  float lamp = max(boxShape(face, vec2(0.735, 0.765), vec2(0.165, 0.128), 0.045), below(face, vec2(0.53, 0.62), vec2(0.62, 0.92)) * -1.0);
  float lampArea = inked(lamp) * lower * step(p.x, -1.72);
  float lampRim = inked(lamp - 0.008) * lower * step(p.x, -1.72);
  float amberBand = smoothstep(0.782, 0.786, p.y) * (1.0 - smoothstep(0.838, 0.842, p.y));
  float whiteBand = smoothstep(0.728, 0.732, p.y) * (1.0 - amberBand) * step(p.y, 0.786);
  vec2 ribs = abs(fract(vec2(p.z, p.y) * vec2(60.0, 46.0)) - 0.5);
  float prism = 0.72 + 0.56 * max(ribs.x, ribs.y);
  vec3 lampColour = mix(mix(vec3(0.42, 0.008, 0.012), vec3(0.75, 0.24, 0.02), amberBand), vec3(0.62, 0.58, 0.55), whiteBand) * prism;
  lens = mix(lens, lampColour, lampArea);
  lensMask = max(lensMask, lampArea);
  float bulb = exp(-22.0 * distance(face, vec2(0.7, 0.68))) + 0.8 * exp(-24.0 * distance(face, vec2(0.71, 0.87)));
  lensGlow += lampArea * (1.0 - amberBand) * (1.0 - whiteBand) * vec3(1.0, 0.03, 0.02) * (0.3 + bulb * 2.4) * (uTailLight * 1.6 + uBrake * 7.0) * prism;
  blackTrim = max(blackTrim, lampRim * (1.0 - lampArea));
  float plateRecess = inked(boxShape(vec2(p.z, p.y), vec2(0.0, 0.69), vec2(0.36, 0.085), 0.03)) * onRear;
  blackTrim = max(blackTrim, plateRecess * 0.9);
  blackTrim = max(blackTrim, inked(boxShape(vec2(p.z, p.y), vec2(0.0, 0.475), vec2(0.78, 0.03), 0.02)) * lower * step(p.x, -1.75));
  blackTrim = max(blackTrim, inked(boxShape(vec2(p.z, p.y), vec2(0.0, 0.2), vec2(0.5, 0.06), 0.03)) * onRear);

  float onFront = lower * smoothstep(1.55, 1.6, p.x);
  float headlamp = ellipseShape(face, vec2(0.6, 0.64), vec2(0.135, 0.092));
  float innerLamp = ellipseShape(face, vec2(0.385, 0.63), vec2(0.07, 0.068));
  float lampGlass = max(inked(headlamp), inked(innerLamp)) * onFront;
  float reflector = 0.55 + 0.45 * sin(length((face - vec2(0.6, 0.64)) * vec2(1.0, 1.4)) * 190.0);
  lens = mix(lens, vec3(0.62, 0.66, 0.7) * (0.55 + 0.45 * reflector), lampGlass);
  lensMask = max(lensMask, lampGlass);
  lensGlow += lampGlass * vec3(1.0, 0.9, 0.7) * uHeadlight * (0.6 + 9.0 * exp(-26.0 * min(distance(face, vec2(0.6, 0.64)), distance(face, vec2(0.385, 0.63)))));
  blackTrim = max(blackTrim, max(inked(headlamp - 0.012), inked(innerLamp - 0.012)) * onFront * (1.0 - lampGlass));
  blackTrim = max(blackTrim, inked(boxShape(vec2(p.z, p.y), vec2(0.0, 0.625), vec2(0.27, 0.05), 0.04)) * onFront);
  blackTrim = max(blackTrim, inked(boxShape(vec2(p.z, p.y), vec2(0.0, 0.33), vec2(0.5, 0.065), 0.04)) * onFront);
  float marker = inked(boxShape(face, vec2(0.6, 0.475), vec2(0.13, 0.026), 0.02)) * onFront;
  lens = mix(lens, vec3(0.8, 0.3, 0.03), marker);
  lensMask = max(lensMask, marker);
  gap = max(gap, seam(abs(p.z) - 0.7 + (p.x - 0.9) * 0.05, 0.004) * lower * step(0.95, p.x) * step(p.x, 1.86) * step(0.5, normalize(vBodyNormal).y));

  float grime = (1.0 - smoothstep(0.18, 0.62, p.y)) * 0.42;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.1, 0.085), grime * lower);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.018), max(blackTrim, sill));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.004, 0.005, 0.007), glass);
  diffuseColor.rgb = mix(diffuseColor.rgb, lens, lensMask);
  diffuseColor.rgb *= 1.0 - 0.93 * gap;
  float mattness = max(max(blackTrim, sill) * (1.0 - glass), gap) * (1.0 - lensMask);
  float shine = (1.0 - 0.85 * mattness) * (1.0 - 0.45 * grime);
  totalEmissiveRadiance += lensGlow;
`

const corollaSkin: Skin = {
  name: 'corolla', roughness: 0.34, metalness: 0.42, surfaceGlsl,
  cabinGlsl: createCabinGlsl({ halfWidth: 0.62, front: 0.62, rear: -1.5, glassFrom: 0.985, glassTo: 1.285, pillar: -0.36, seatRow: 0.02, seatSpacing: 0.36, rise: 0 }),
}

const softenedGlintGlsl = /* glsl */ `
  reflectedLight.directSpecular /= 1.0 + luminance(reflectedLight.directSpecular) / uBrightestGlint;
`

const liveReflectionGlsl = /* glsl */ `
  vec3 worldNormal = inverseTransformDirection(normal, viewMatrix);
  vec3 lookDirection = normalize(vWorldBody - cameraPosition);
  vec3 bounce = reflect(lookDirection, worldNormal);
  float glancing = pow(1.0 - clamp(dot(-lookDirection, worldNormal), 0.0, 1.0), 4.0);
  vec3 surroundings = min(textureCube(uSurroundings, bounce).rgb, vec3(6.0));
  outgoingLight += throughGlass(vBody, normalize(vCabinSight)) * glass * (1.0 - glancing);
  outgoingLight += surroundings * shine * (0.07 + 0.75 * glancing + 0.1 * glass);
`

export function createCarPaint(colour: string, surroundings: CubeTexture, lights: CarLights, { name, cabinGlsl, surfaceGlsl, roughness, metalness }: Skin = corollaSkin) {
  const paint = new MeshStandardMaterial({ color: new Color(colour), roughness, metalness })
  paint.customProgramCacheKey = () => name
  paint.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, lights, { uSurroundings: { value: surroundings }, uBrightestGlint: brightestCarGlint })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float part; varying float vPart; varying vec3 vBody, vBodyNormal, vWorldBody, vCabinSight;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = part; vBody = position; vBodyNormal = normal; vWorldBody = (modelMatrix * vec4(position, 1.0)).xyz;\n#ifdef USE_INSTANCING\n  vWorldBody = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;\n  vCabinSight = transpose(mat3(modelMatrix * instanceMatrix)) * (vWorldBody - cameraPosition);\n#else\n  vCabinSight = transpose(mat3(modelMatrix)) * (vWorldBody - cameraPosition);\n#endif')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vPart; varying vec3 vBody, vBodyNormal, vWorldBody, vCabinSight;
        uniform float uDriver, uTailLight, uBrake, uHeadlight, uBrightestGlint; uniform samplerCube uSurroundings; ${shapesGlsl} ${cabinGlsl}`)
      .replace('#include <map_fragment>', surfaceGlsl)
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(roughness, 0.75, mattness), 0.06, max(glass, lensMask));')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * (1.0 - max(max(mattness, glass), lensMask));')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${softenedGlintGlsl}`)
      .replace('#include <opaque_fragment>', `${liveReflectionGlsl}\n#include <opaque_fragment>`)
  }
  return paint
}
