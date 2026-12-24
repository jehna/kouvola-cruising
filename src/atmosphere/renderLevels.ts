import { isLightScene, rememberHeavyScene } from './sceneDetail'

export type RenderLevel = { mostPixels: number; samples: number; mirrorShare: number; hasDepthOfField: boolean; hasContactShadows: boolean; hasSunShafts: boolean }

const levels: readonly RenderLevel[] = [
  { mostPixels: Infinity, samples: 4, mirrorShare: 1, hasDepthOfField: true, hasContactShadows: true, hasSunShafts: true },
  { mostPixels: 1_600_000, samples: 4, mirrorShare: 0.8, hasDepthOfField: false, hasContactShadows: true, hasSunShafts: true },
  { mostPixels: 900_000, samples: 4, mirrorShare: 0.6, hasDepthOfField: false, hasContactShadows: false, hasSunShafts: true },
  { mostPixels: 450_000, samples: 0, mirrorShare: 0.5, hasDepthOfField: false, hasContactShadows: false, hasSunShafts: false },
]
const lightestStart = 2

export const pixelRatioAt = ({ mostPixels }: RenderLevel, width: number, height: number) =>
  Math.min(window.devicePixelRatio, 1.5, Math.sqrt(mostPixels / (width * height)))

const slowestFrame = 1 / 28
const watched = { seconds: 2.5, frames: 10 }

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

export function createRenderLevels() {
  let current = isLightScene ? lightestStart : 0
  let recent: number[] = []
  let isWarmingUp = true

  const dropsAfter = (frameSeconds: number) => {
    if (current === levels.length - 1) return false
    recent.push(frameSeconds)
    if (recent.length < watched.frames || recent.reduce((sum, seconds) => sum + seconds, 0) < watched.seconds) return false
    const isSlow = median(recent) > slowestFrame && !isWarmingUp
    recent = []
    isWarmingUp = false
    if (!isSlow) return false
    current++
    if (current >= lightestStart && !isLightScene) rememberHeavyScene()
    return true
  }
  return { now: () => levels[current], dropsAfter }
}
