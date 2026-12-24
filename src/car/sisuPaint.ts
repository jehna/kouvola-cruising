import { createCabinGlsl, type Skin } from './corollaPaint'

export const sisuParts = { bodywork: 0, cab: 1, tailLamp: 2, headlamp: 3, indicator: 4 } as const

const surfaceGlsl = /* glsl */ `
  vec3 p = vBody;
  vec2 side = p.xy;
  float facing = normalize(vBodyNormal).x;
  float sideways = 1.0 - smoothstep(0.62, 0.7, abs(facing));
  float forward = smoothstep(0.4, 0.5, facing);
  float isCab = 1.0 - step(0.5, abs(vPart - 1.0));
  float isTailLamp = 1.0 - step(0.5, abs(vPart - 2.0));
  float isHeadlamp = 1.0 - step(0.5, abs(vPart - 3.0));
  float isIndicator = 1.0 - step(0.5, abs(vPart - 4.0));

  float windscreenWidth = 1.12 - 0.09 * clamp((p.y - 2.1) / 0.8, 0.0, 1.0);
  float windscreen = boxShape(vec2(p.z / windscreenWidth, p.y), vec2(0.0, 2.495), vec2(0.94, 0.375), 0.1);
  float sideWindow = max(boxShape(side, vec2(2.68, 2.52), vec2(0.5, 0.33), 0.07), below(side, vec2(3.24, 2.19), vec2(2.92, 2.88)));
  float quarterPost = abs(p.x - 2.97 + (p.y - 2.2) * 0.12) - 0.018;
  float front = isCab * forward;
  float flank = isCab * sideways * step(0.8, abs(p.z));
  float glass = max(inked(windscreen) * front, inked(max(sideWindow + 0.022, -quarterPost)) * flank);
  float blackTrim = max(inked(windscreen - 0.03) * front, inked(sideWindow) * flank);
  blackTrim = max(blackTrim, inked(boxShape(vec2(p.z, p.y), vec2(0.0, 2.075), vec2(1.02, 0.035), 0.01)) * front);

  float gap = seam(boxShape(side, vec2(2.69, 2.2), vec2(0.55, 0.77), 0.07), 0.007) * flank;
  gap = max(gap, seam(boxShape(vec2(p.z, p.y), vec2(0.0, 1.735), vec2(1.1, 0.27), 0.05), 0.006) * front);
  float handle = inked(boxShape(side, vec2(2.3, 1.76), vec2(0.075, 0.024), 0.012)) * flank;
  blackTrim = max(blackTrim, handle);

  float fluting = 0.7 + 0.3 * abs(sin(p.z * 90.0));
  vec3 lens = isTailLamp * vec3(0.42, 0.008, 0.012) + isHeadlamp * vec3(0.62, 0.65, 0.68) * fluting + isIndicator * vec3(0.8, 0.28, 0.02);
  float lensMask = max(max(isTailLamp, isHeadlamp), isIndicator);
  vec3 lensGlow = isTailLamp * vec3(1.0, 0.03, 0.02) * (uTailLight * 1.8 + uBrake * 8.0)
    + isHeadlamp * step(0.5, facing) * vec3(1.0, 0.9, 0.7) * uHeadlight * (0.7 + 9.0 * exp(-16.0 * distance(vec2(abs(p.z), p.y), vec2(0.98, 0.87))));

  float grime = (1.0 - smoothstep(0.55, 1.7, p.y)) * 0.5;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.085, 0.065), grime);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.018), blackTrim);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.004, 0.005, 0.007), glass);
  diffuseColor.rgb = mix(diffuseColor.rgb, lens, lensMask);
  diffuseColor.rgb *= 1.0 - 0.9 * gap;
  float mattness = max(blackTrim * (1.0 - glass), gap) * (1.0 - lensMask);
  float shine = mix(0.12, 1.0, max(glass, lensMask)) * (1.0 - 0.8 * mattness);
  totalEmissiveRadiance += lensGlow;
`

export const sisuSkin: Skin = {
  name: 'sisu', roughness: 0.62, metalness: 0.04, surfaceGlsl,
  cabinGlsl: createCabinGlsl({ halfWidth: 1.12, front: 3.3, rear: 2.12, glassFrom: 2.18, glassTo: 2.86, pillar: 2.97, seatRow: 2.55, seatSpacing: 0.62, rise: 1.36 }),
}
