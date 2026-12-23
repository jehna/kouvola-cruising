import type { MeshStandardMaterial } from 'three'

export const wind = { value: 0 }
export const blowWind = (seconds: number) => { wind.value = seconds }

export function swayInWind(material: MeshStandardMaterial, reach: number) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = wind
    shader.uniforms.uSwayReach = { value: reach }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind, uSwayReach;')
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        float bend = position.y * 6.0 * uSwayReach;
        transformed.xz += bend * vec2(sin(uWind * 1.9 + instanceMatrix[3].x * 0.5), cos(uWind * 1.5 + instanceMatrix[3].z * 0.4));`)
  }
}
