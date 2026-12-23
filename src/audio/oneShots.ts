export type Cue = 'tick' | 'go' | 'checkpoint' | 'lap' | 'finish'

type Note = { frequency: number; at: number; length: number; gain: number; wave: OscillatorType }

const melodies: Record<Cue, Note[]> = {
  tick: [{ frequency: 392, at: 0, length: 0.2, gain: 0.3, wave: 'triangle' }],
  go: [{ frequency: 784, at: 0, length: 0.55, gain: 0.32, wave: 'triangle' }, { frequency: 1175, at: 0, length: 0.5, gain: 0.12, wave: 'sine' }],
  checkpoint: [{ frequency: 1319, at: 0, length: 0.14, gain: 0.1, wave: 'sine' }, { frequency: 1976, at: 0.07, length: 0.3, gain: 0.1, wave: 'sine' }],
  lap: [659, 988, 1319].map((frequency, i) => ({ frequency, at: i * 0.09, length: 0.4, gain: 0.15, wave: 'triangle' })),
  finish: [523, 659, 784, 1047, 1319].map((frequency, i) => ({ frequency, at: i * 0.11, length: 1.1, gain: 0.15, wave: 'triangle' })),
}

export function noiseBuffer(context: BaseAudioContext, seconds: number) {
  const buffer = context.createBuffer(1, seconds * context.sampleRate, context.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  return buffer
}

export function streetEcho(context: BaseAudioContext) {
  const length = 1.5 * context.sampleRate
  const buffer = context.createBuffer(2, length, context.sampleRate)
  for (const channel of [0, 1]) {
    const samples = buffer.getChannelData(channel)
    for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3.2
    for (const [milliseconds, strength] of [[47 + channel * 9, 3.2], [92 - channel * 7, 2.1], [161, 1.4]]) samples[Math.round((milliseconds / 1000) * context.sampleRate)] = strength
  }
  const echo = context.createConvolver()
  echo.buffer = buffer
  return echo
}

function fadingGain(context: BaseAudioContext, peak: number, length: number, at: number) {
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(peak, at + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  return gain
}

function playTone(context: BaseAudioContext, output: AudioNode, { frequency, at, length, gain, wave }: Note, slideTo = frequency) {
  const start = context.currentTime + at
  const tone = new OscillatorNode(context, { type: wave, frequency })
  tone.frequency.exponentialRampToValueAtTime(slideTo, start + length)
  tone.connect(fadingGain(context, gain, length, start)).connect(output)
  tone.start(start)
  tone.stop(start + length)
}

function playNoise(context: BaseAudioContext, output: AudioNode, noise: AudioBuffer, filter: BiquadFilterOptions, gain: number, length: number) {
  const source = new AudioBufferSourceNode(context, { buffer: noise })
  source.connect(new BiquadFilterNode(context, filter)).connect(fadingGain(context, gain, length, context.currentTime)).connect(output)
  source.start(context.currentTime, Math.random() * (noise.duration - length), length)
}

export function createOneShots(context: BaseAudioContext, dry: AudioNode, echoing: AudioNode, noise: AudioBuffer) {
  return {
    cue: (cue: Cue) => melodies[cue].forEach((note) => playTone(context, dry, note)),
    pop: () => {
      const strength = 0.6 + Math.random() * 0.5
      playNoise(context, echoing, noise, { type: 'bandpass', frequency: 700 + Math.random() * 900, Q: 0.7 }, 1.5 * strength, 0.07)
      playTone(context, echoing, { frequency: 190, at: 0, length: 0.11, gain: 0.7 * strength, wave: 'sine' }, 55)
    },
    impact: (strength: number) => {
      playNoise(context, echoing, noise, { type: 'lowpass', frequency: 260 + 900 * strength }, 1.6 * strength, 0.24)
      playTone(context, echoing, { frequency: 120, at: 0, length: 0.2, gain: 0.9 * strength, wave: 'sine' }, 42)
      for (const frequency of [430, 683, 1130]) playTone(context, dry, { frequency: frequency * (0.95 + Math.random() * 0.1), at: 0.004, length: 0.16, gain: 0.05 * strength, wave: 'square' })
    },
  }
}
