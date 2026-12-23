import type { Channel, SoundSettings } from './soundSettings'

const loudness = (level: number) => level ** 2

export function createMixer(context: AudioContext, settings: SoundSettings) {
  const fader = (channel: Channel, output: AudioNode) => {
    const gain = new GainNode(context, { gain: loudness(settings.levelOf(channel)) })
    gain.connect(output)
    settings.onChange(() => gain.gain.setTargetAtTime(loudness(settings.levelOf(channel)), context.currentTime, 0.05))
    return gain
  }
  const limiter = new DynamicsCompressorNode(context, { threshold: -5, knee: 0, ratio: 20, attack: 0.001, release: 0.09 })
  limiter.connect(fader('master', context.destination))
  return { music: fader('music', limiter), effects: fader('effects', limiter) }
}
