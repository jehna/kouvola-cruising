export type EngineVoice = {
  cylinders: readonly { offset: number; strength: number }[]
  fullRevs: number
  loudness: number
  knock: number
  turboWhistle: number
}
