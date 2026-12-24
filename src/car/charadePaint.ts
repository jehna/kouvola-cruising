import { cabinHalfWidthGlsl } from './charadeBody'
import { createCabinGlsl, type Skin } from './corollaPaint'

const surfaceGlsl = /* glsl */ `
  vec3 p = vBody;
  vec2 side = p.xy;
  vec2 face = vec2(abs(p.z), p.y);
  vec2 across = vec2(p.z, p.y);
  float cabin = step(0.5, vPart);
  float facing = normalize(vBodyNormal).x;
  float sideways = 1.0 - smoothstep(0.62, 0.7, abs(facing));
  float rearward = 1.0 - smoothstep(-0.36, -0.28, facing);
  float forward = smoothstep(0.28, 0.36, facing);

  float glass = 0.0, blackTrim = 0.0, gap = 0.0;
  vec3 lens = vec3(0.0), lensGlow = vec3(0.0);
  float lensMask = 0.0;

  float cabinWidth = ${cabinHalfWidthGlsl};
  float upright = cabin * step(p.y, 1.349);
  float frontPane = max(max(abs(p.z) - cabinWidth + 0.065, 0.925 - p.y), p.y - 1.335);
  float rearPane = max(max(abs(p.z) - cabinWidth + 0.08, 1.005 - p.y), p.y - 1.315);
  float sidePane = max(max(below(side, vec2(0.8, 0.93), vec2(0.05, 1.345)), below(side, vec2(-0.93, 1.33), vec2(-1.27, 0.95))), max(0.936 - p.y, p.y - 1.31));
  float pillarB = abs(p.x + 0.2 + (p.y - 1.0) * 0.08) - 0.045;
  float quarterBar = abs(p.x + 0.92 - (p.y - 1.0) * 0.22) - 0.014;
  glass = max(max(inked(frontPane) * forward, inked(rearPane) * rearward), inked(max(sidePane + 0.014, -min(pillarB, quarterBar))) * sideways) * upright;
  blackTrim = max(max(inked(frontPane - 0.016) * forward, inked(rearPane - 0.018) * rearward), inked(sidePane - 0.01) * sideways) * upright;

  float lower = 1.0 - cabin;
  float onSide = lower * sideways * step(0.52, abs(p.z));
  float frontDoor = max(boxShape(side, vec2(0.24, 0.7), vec2(0.44, 0.44), 0.06), below(side, vec2(0.86, 0.5), vec2(0.62, 0.94)));
  float rearDoor = max(boxShape(side, vec2(-0.645, 0.7), vec2(0.435, 0.44), 0.06), 0.4 - length(side - vec2(-1.17, 0.28)));
  gap = max(gap, max(seam(frontDoor, 0.0045), seam(rearDoor, 0.0045)) * onSide);
  gap = max(gap, seam(boxShape(side, vec2(-1.36, 0.76), vec2(0.07, 0.07), 0.02), 0.003) * onSide * step(0.0, p.z));
  float rubbingStrip = inked(boxShape(side, vec2(0.0, 0.45), vec2(1.7, 0.026), 0.01));
  float handle = inked(min(boxShape(side, vec2(-0.1, 0.8), vec2(0.07, 0.022), 0.012), boxShape(side, vec2(-0.96, 0.82), vec2(0.07, 0.022), 0.012)));
  blackTrim = max(blackTrim, max(rubbingStrip, handle) * onSide);
  float sideMarker = inked(boxShape(side, vec2(0.8, 0.6), vec2(0.032, 0.02), 0.006)) * onSide;
  float sill = inked(p.y - 0.235) * lower;

  float atEnds = lower * step(1.49, abs(p.x));
  float bumperTop = p.x > 0.0 ? 0.492 : 0.556;
  blackTrim = max(blackTrim, inked(abs(p.y - bumperTop + 0.045) - 0.012) * atEnds);
  gap = max(gap, seam(p.y - bumperTop, 0.006) * atEnds);

  float onRear = lower * rearward;
  float wrapsRear = lower * step(p.x, -1.79);
  float lampBand = boxShape(vec2(p.y, 0.0), vec2(0.73, 0.0), vec2(0.078, 1.0), 0.012);
  float centrePanel = abs(p.z) - 0.4;
  float lampArea = inked(lampBand) * wrapsRear;
  float amberBand = smoothstep(0.753, 0.757, p.y) * smoothstep(0.5, 0.504, abs(p.z));
  float reversing = inked(boxShape(face, vec2(0.45, 0.692), vec2(0.045, 0.03), 0.01));
  float panelMask = inked(centrePanel);
  vec2 ribs = abs(fract(vec2(p.z * 34.0, p.y * 52.0)) - 0.5);
  float prism = 0.74 + 0.5 * max(ribs.x, ribs.y);
  vec3 lampColour = mix(mix(mix(vec3(0.42, 0.01, 0.014), vec3(0.78, 0.26, 0.02), amberBand), vec3(0.6, 0.56, 0.53), reversing) * prism, vec3(0.3, 0.012, 0.018), panelMask);
  lens = mix(lens, lampColour, lampArea);
  lensMask = max(lensMask, lampArea);
  float bulb = exp(-16.0 * distance(face, vec2(0.61, 0.7)));
  float lit = lampArea * (1.0 - amberBand) * (1.0 - reversing) * (1.0 - panelMask);
  lensGlow += lit * vec3(1.0, 0.03, 0.02) * (0.3 + bulb * 2.2) * (uTailLight * 1.6 + uBrake * 7.0) * prism;
  gap = max(gap, seam(p.y - 0.722, 0.002) * (1.0 - panelMask) * lampArea);
  blackTrim = max(blackTrim, inked(lampBand - 0.01) * wrapsRear * (1.0 - lampArea));
  float upward = step(0.5, normalize(vBodyNormal).y) * lower;
  gap = max(gap, seam(centrePanel, 0.005) * onRear * step(p.y, 0.81) * step(0.556, p.y));
  gap = max(gap, seam(abs(p.z) - 0.635, 0.004) * step(0.812, p.y) * max(onRear, upward * step(p.x, -1.5)));
  gap = max(gap, seam(p.y - 0.812, 0.003) * onRear * step(0.4, abs(p.z)) * step(abs(p.z), 0.635));
  float rearLock = inked(length(across - vec2(0.0, 0.872)) - 0.014) * onRear;
  blackTrim = max(blackTrim, rearLock);

  float onFront = lower * smoothstep(1.47, 1.53, p.x);
  float headlamp = boxShape(face, vec2(0.565, 0.6), vec2(0.185, 0.064), 0.014);
  float lampGlass = inked(headlamp) * onFront;
  float cornerLens = smoothstep(0.618, 0.622, abs(p.z));
  float fluting = 0.62 + 0.38 * abs(sin(p.z * 150.0));
  lens = mix(lens, mix(vec3(0.66, 0.69, 0.72) * fluting, vec3(0.55, 0.57, 0.6), cornerLens), lampGlass);
  lensMask = max(lensMask, lampGlass);
  lensGlow += lampGlass * (1.0 - cornerLens) * vec3(1.0, 0.9, 0.7) * uHeadlight * (0.7 + 9.0 * exp(-24.0 * distance(face, vec2(0.5, 0.6))));
  gap = max(gap, seam(abs(p.z) - 0.62, 0.004) * lampGlass);
  blackTrim = max(blackTrim, inked(headlamp - 0.01) * onFront * (1.0 - lampGlass));
  float grille = inked(min(boxShape(face, vec2(0.215, 0.627), vec2(0.125, 0.014), 0.01), boxShape(face, vec2(0.215, 0.582), vec2(0.125, 0.014), 0.01))) * onFront;
  gap = max(gap, grille);
  float indicator = inked(boxShape(face, vec2(0.57, 0.4), vec2(0.115, 0.024), 0.01)) * onFront;
  lens = mix(lens, vec3(0.8, 0.28, 0.02), max(indicator, sideMarker));
  lensMask = max(lensMask, max(indicator, sideMarker));
  float intake = inked(boxShape(across, vec2(0.0, 0.4), vec2(0.43, 0.02), 0.01)) * onFront + inked(boxShape(across, vec2(0.0, 0.265), vec2(0.42, 0.024), 0.01)) * onFront;
  gap = max(gap, min(intake, 1.0));
  gap = max(gap, seam(abs(p.z) - 0.67 + (p.x - 0.9) * 0.05, 0.004) * lower * step(0.86, p.x) * step(p.x, 1.75) * upward);

  float grime = (1.0 - smoothstep(0.18, 0.55, p.y)) * 0.36;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.1, 0.085), grime * lower);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02), max(blackTrim, sill));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.004, 0.005, 0.007), glass);
  diffuseColor.rgb = mix(diffuseColor.rgb, lens, lensMask);
  diffuseColor.rgb *= 1.0 - 0.93 * gap;
  float mattness = max(max(blackTrim, sill) * (1.0 - glass), gap) * (1.0 - lensMask);
  float shine = (0.75 - 0.6 * mattness) * (1.0 - 0.45 * grime);
  totalEmissiveRadiance += lensGlow;
`

export const charadeSkin: Skin = {
  name: 'charade', roughness: 0.36, metalness: 0.08, surfaceGlsl,
  cabinGlsl: createCabinGlsl({ halfWidth: 0.61, front: 0.55, rear: -1.2, glassFrom: 0.95, glassTo: 1.305, pillar: -0.2, seatRow: 0.06, seatSpacing: 0.34, rise: 0.03 }),
}
