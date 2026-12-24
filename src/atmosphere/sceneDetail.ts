type SceneDetail = {
  materials: string; anisotropy: number; wallPaint: number; groundPaint: number; shadowMapSize: number
  framesPerReflection: number; growth: number; hasNearTrees: boolean
}

const full: SceneDetail = {
  materials: 'materials', anisotropy: 16, wallPaint: 1, groundPaint: 1, shadowMapSize: 4096,
  framesPerReflection: 2, growth: 1, hasNearTrees: true,
}
const light: SceneDetail = {
  materials: 'materials/light', anisotropy: 4, wallPaint: 0.4, groundPaint: 0.5, shadowMapSize: 2048,
  framesPerReflection: 4, growth: 0.4, hasNearTrees: false,
}

const storageKey = 'assan-rinksa/heavy-at'
const rememberedDays = 7

export function rememberHeavyScene() {
  try {
    localStorage.setItem(storageKey, String(Date.now()))
  } catch (error) {
    console.warn('Kevyttä grafiikkaa ei voitu muistaa', error)
  }
}

function wasTooHeavy() {
  try {
    return Date.now() - Number(localStorage.getItem(storageKey) ?? 0) < rememberedDays * 86_400_000
  } catch {
    return false
  }
}

const isTouchDevice = () => window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 1 && /^(Mac|iP)/.test(navigator.platform))
const isShortOfMemory = () => 'deviceMemory' in navigator && Number(navigator.deviceMemory) <= 4

function hasCapableGraphics() {
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
  const isCapable = gl !== null && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 16384
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return isCapable
}

export const isLightScene = isTouchDevice() || isShortOfMemory() || wasTooHeavy() || !hasCapableGraphics()
export const sceneDetail = isLightScene ? light : full
