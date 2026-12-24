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

  float turnedAway = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.45, 1.2), smoothstep(0.25, 0.95, turnedAway));

  float glass = 0.0, blackTrim = 0.0, gap = 0.0;
  vec3 lens = vec3(0.0), lensGlow = vec3(0.0);
  float lensMask = 0.0;

  float cabinWidth = ${cabinHalfWidthGlsl};
  float upright = cabin * step(p.y, 1.35);
  float frontPane = max(boxShape(vec2(p.z / cabinWidth, p.y), vec2(0.0, 1.125), vec2(0.925, 0.2), 0.03), 0.93 - p.y);
  float rearPane = boxShape(vec2(p.z / cabinWidth, p.y), vec2(0.0, 1.15), vec2(0.9, 0.148), 0.05);
  float windowLine = max(max(below(side, vec2(0.7, 0.94), vec2(0.0, 1.315)), below(side, vec2(-0.99, 1.31), vec2(-1.21, 0.96))), max(0.944 - p.y, p.y - 1.308 + 0.03 * (p.x + 0.15) * (p.x + 0.15)));
  float pillarB = abs(p.x + 0.2 + (p.y - 1.0) * 0.1) - 0.042;
  float quarterBar = abs(p.x + 0.86 + (p.y - 0.96) * 0.08) - 0.015;
  float mirrorSail = below(side, vec2(0.52, 1.1), vec2(0.5, 0.9));
  float sidePane = max(windowLine, -pillarB);
  glass = max(max(inked(frontPane) * forward, inked(rearPane) * rearward), inked(max(sidePane + 0.016, -min(quarterBar, mirrorSail))) * sideways) * upright;
  blackTrim = max(max(inked(frontPane - 0.02) * forward, inked(rearPane - 0.016) * rearward), inked(sidePane) * sideways) * upright;
  float cabinBrakeLight = inked(boxShape(across, vec2(0.0, 1.035), vec2(0.075, 0.017), 0.004)) * rearward * upright;
  lens = mix(lens, vec3(0.3, 0.008, 0.01), cabinBrakeLight);
  lensMask = max(lensMask, cabinBrakeLight);
  lensGlow += cabinBrakeLight * vec3(1.0, 0.03, 0.02) * uBrake * 7.0;
  gap = max(gap, max(seam(windowLine - 0.03, 0.003), seam(p.x + 0.2 + (p.y - 1.0) * 0.1, 0.003) * step(windowLine, 0.03)) * sideways * upright);

  float lower = 1.0 - cabin;
  float onSide = lower * sideways * step(0.52, abs(p.z));
  float frontDoor = max(boxShape(side, vec2(0.24, 0.7), vec2(0.44, 0.44), 0.06), below(side, vec2(0.73, 0.6), vec2(0.64, 0.94)));
  float rearDoor = max(boxShape(side, vec2(-0.72, 0.7), vec2(0.51, 0.44), 0.06), 0.4 - length(side - vec2(-1.17, 0.28)));
  gap = max(gap, max(seam(frontDoor, 0.0045), seam(rearDoor, 0.0045)) * onSide);
  gap = max(gap, max(seam(boxShape(side, vec2(-1.455, 0.79), vec2(0.082, 0.08), 0.015), 0.003), inked(length(side - vec2(-1.49, 0.8)) - 0.01)) * onSide * step(p.z, 0.0));
  float rubbingStrip = inked(boxShape(side, vec2(0.0, 0.485), vec2(0.86, 0.031), 0.01)) * (1.0 - seam(p.y - 0.505, 0.002) * 0.6);
  float handle = inked(min(boxShape(side, vec2(-0.05, 0.825), vec2(0.075, 0.023), 0.014), boxShape(side, vec2(-1.05, 0.825), vec2(0.075, 0.023), 0.014)));
  handle = max(handle, inked(length(side - vec2(-0.095, 0.765)) - 0.012));
  blackTrim = max(blackTrim, max(rubbingStrip, handle) * onSide);
  float sideMarker = inked(boxShape(side, vec2(0.88, 0.69), vec2(0.04, 0.02), 0.006)) * onSide;
  float sill = inked(p.y - 0.222) * lower;

  float atEnds = lower * step(1.49, abs(p.x));
  float bumperTop = p.x > 0.0 ? 0.492 : 0.555;
  float bumper = inked(p.y - bumperTop - 0.004) * lower * step(1.4, abs(p.x));
  gap = max(gap, max(seam(p.y - 0.508, 0.004), seam(p.y - 0.42, 0.004)) * lower * step(p.x, -1.49));

  float onRear = lower * rearward;
  float wrapsRear = lower * step(p.x, -1.6);
  float aroundRear = abs(p.z) + max(0.0, p.x + 1.95);
  float lampBand = boxShape(vec2(aroundRear, p.y), vec2(0.0, 0.727), vec2(0.855, 0.076), aroundRear > 0.7 ? 0.03 : 0.008);
  float centrePanel = abs(p.z) - 0.49;
  float lampArea = inked(lampBand) * wrapsRear;
  float amberBand = smoothstep(0.708, 0.712, aroundRear);
  float reversing = inked(boxShape(face, vec2(0.55, 0.692), vec2(0.036, 0.026), 0.005));
  float panelMask = inked(centrePanel);
  vec2 ribs = abs(fract(vec2(p.z * 34.0, p.y * 52.0)) - 0.5);
  float prism = 0.74 + 0.5 * max(ribs.x, ribs.y);
  vec3 lampColour = mix(mix(mix(vec3(0.62, 0.012, 0.012), vec3(0.8, 0.27, 0.015), amberBand), vec3(0.6, 0.56, 0.53), reversing) * prism, vec3(0.008), panelMask);
  lens = mix(lens, lampColour, lampArea);
  lensMask = max(lensMask, lampArea);
  float bulb = exp(-16.0 * distance(face, vec2(0.63, 0.73)));
  float lit = lampArea * (1.0 - amberBand) * (1.0 - reversing) * (1.0 - panelMask);
  lensGlow += lit * vec3(1.0, 0.03, 0.02) * (0.3 + bulb * 1.5) * (uTailLight * 1.6 + uBrake * 7.0) * prism;
  blackTrim = max(blackTrim, inked(lampBand - 0.011) * wrapsRear * (1.0 - lampArea));
  gap = max(gap, seam(centrePanel, 0.006) * lampArea);
  float fogLamp = inked(boxShape(across, vec2(-0.31, 0.352), vec2(0.065, 0.036), 0.008)) * onRear;
  lens = mix(lens, vec3(0.5, 0.01, 0.012) * prism, fogLamp);
  lensMask = max(lensMask, fogLamp);
  float upward = step(0.5, normalize(vBodyNormal).y) * lower;
  gap = max(gap, seam(centrePanel, 0.005) * onRear * step(p.y, 0.655) * step(0.56, p.y));
  gap = max(gap, seam(abs(p.z) - 0.67, 0.004) * step(0.812, p.y) * max(onRear, upward * step(p.x, -1.5)));
  float rearLock = inked(length(across - vec2(0.0, 0.868)) - 0.015) * onRear;
  blackTrim = max(blackTrim, rearLock);

  float onFront = lower * step(1.5, p.x);
  float aroundFront = abs(p.z) + max(0.0, 1.8 - p.x);
  vec2 wrapped = vec2(aroundFront, p.y);
  float headlamp = max(boxShape(wrapped, vec2(0.665, 0.58), vec2(0.31, 0.074), aroundFront > 0.7 && p.y > 0.58 ? 0.07 : 0.012), 0.4 + (p.y - 0.58) * 0.3 - aroundFront);
  float lampGlass = inked(headlamp) * onFront;
  float lampJoint = aroundFront - 0.745;
  float cornerLens = smoothstep(-0.002, 0.002, lampJoint);
  float fluting = 0.62 + 0.38 * abs(sin(p.z * 150.0));
  float reflector = mix(1.0, 0.45, smoothstep(0.54, 0.65, p.y));
  float cornerPrism = 0.75 + 0.25 * abs(sin(aroundFront * 260.0)) * abs(sin(p.y * 200.0));
  lens = mix(lens, mix(vec3(0.6, 0.64, 0.68) * fluting * reflector, vec3(0.34, 0.36, 0.38) * cornerPrism, cornerLens), lampGlass);
  lensMask = max(lensMask, lampGlass);
  lensGlow += lampGlass * (1.0 - cornerLens) * vec3(1.0, 0.9, 0.7) * uHeadlight * (0.7 + 9.0 * exp(-24.0 * distance(face, vec2(0.56, 0.575))));
  float lampRim = max(inked(headlamp - 0.009), inked(boxShape(wrapped, vec2(0.0, 0.506), vec2(0.96, 0.012), 0.006)));
  blackTrim = max(blackTrim, lampRim * onFront * (1.0 - lampGlass));
  float lampSeal = inked(abs(lampJoint) - 0.006) * lampGlass;
  lensMask *= 1.0 - lampSeal;
  blackTrim = max(blackTrim, lampSeal);

  float grille = max(boxShape(across, vec2(0.0, 0.548), vec2(0.5, 0.05), 0.01), abs(p.z) - 0.4 - (p.y - 0.58) * 0.3);
  blackTrim = max(blackTrim, inked(grille) * onFront * (1.0 - lampGlass));
  gap = max(gap, inked(max(grille + 0.012, 0.017 - abs(p.y - 0.551))) * onFront);
  gap = max(gap, seam(p.y - 0.661, 0.004) * onFront * step(0.41, abs(p.z)) * step(aroundFront, 0.75));

  float airStrip = boxShape(wrapped, vec2(0.0, 0.379), vec2(0.58, 0.023), 0.006);
  float indicator = inked(boxShape(wrapped, vec2(0.765, 0.379), vec2(0.165, 0.026), 0.006)) * onFront;
  gap = max(gap, inked(max(airStrip, 0.0055 - abs(p.y - 0.379))) * onFront);
  blackTrim = max(blackTrim, inked(boxShape(wrapped, vec2(0.765, 0.379), vec2(0.172, 0.033), 0.008)) * onFront * (1.0 - indicator));
  lens = mix(lens, vec3(0.78, 0.25, 0.015) * mix(1.0, 0.7 + 0.3 * abs(sin(p.z * 170.0)), indicator), max(indicator, sideMarker));
  lensMask = max(lensMask, max(indicator, sideMarker));
  gap = max(gap, seam(abs(p.z) - 0.695 + (p.x - 0.9) * 0.02, 0.004) * lower * step(0.86, p.x) * step(p.x, 1.74) * upward);
  blackTrim = max(blackTrim, inked(max(p.x - 0.945 + 0.35 * pow(abs(p.z), 4.0), abs(p.z) - 0.68)) * step(0.7, p.x) * upward);

  float grime = (1.0 - smoothstep(0.18, 0.55, p.y)) * 0.36;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.1, 0.085), grime * lower);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.032, 0.033, 0.036), bumper);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02), max(blackTrim, sill));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.004, 0.005, 0.007), glass);
  diffuseColor.rgb = mix(diffuseColor.rgb, lens, lensMask);
  diffuseColor.rgb *= 1.0 - 0.93 * gap;
  float mattness = max(max(max(blackTrim, bumper), sill) * (1.0 - glass), gap) * (1.0 - lensMask);
  float shine = (1.0 - 0.85 * mattness) * (1.0 - 0.45 * grime);
  totalEmissiveRadiance += lensGlow;
`

export const charadeSkin: Skin = {
  name: 'charade', roughness: 0.3, metalness: 0.45, surfaceGlsl,
  cabinGlsl: createCabinGlsl({ halfWidth: 0.61, front: 0.55, rear: -1.2, glassFrom: 0.95, glassTo: 1.305, pillar: -0.2, seatRow: 0.06, seatSpacing: 0.34, rise: 0.03 }),
}
