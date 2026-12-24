import type { EngineVoice } from './engineVoice'

declare const sampleRate: number
declare class AudioWorkletProcessor { readonly port: MessagePort }
declare function registerProcessor(name: string, processor: new (options: { processorOptions: EngineVoice }) => AudioWorkletProcessor): void

class PipeResonance {
  private readonly delay: Float32Array
  private position = 0
  private damped = 0

  constructor(seconds: number, private readonly feedback: number, private readonly damping: number) {
    this.delay = new Float32Array(Math.round(seconds * sampleRate))
  }

  next(input: number) {
    const echo = this.delay[this.position]
    this.damped += (echo - this.damped) * this.damping
    this.delay[this.position] = input + this.damped * this.feedback
    this.position = (this.position + 1) % this.delay.length
    return echo
  }
}

class EngineProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'rpm', defaultValue: 870, minValue: 300, maxValue: 9000, automationRate: 'k-rate' },
      { name: 'load', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ]
  }

  private phase = 0
  private rpm = 870
  private load = 0
  private readonly variation: number[]
  private readonly wasFiring: boolean[]
  private readonly pipes = [new PipeResonance(0.0071, -0.62, 0.42), new PipeResonance(0.0043, 0.5, 0.5), new PipeResonance(0.0124, -0.38, 0.25)]
  private muffled = 0
  private muffledTwice = 0
  private rumble = 0
  private intake = 0
  private knock = 0
  private knockRing = 0
  private whistlePhase = 0
  private boost = 0

  private readonly voice: EngineVoice

  constructor({ processorOptions: voice }: { processorOptions: EngineVoice }) {
    super()
    this.voice = voice
    this.variation = voice.cylinders.map(() => 1)
    this.wasFiring = voice.cylinders.map(() => false)
  }

  private exhaustPulse() {
    return this.voice.cylinders.reduce((pressure, { offset, strength }, i) => {
      const sinceFiring = (this.phase - offset + 1) % 1
      const isFiring = sinceFiring < 0.2
      if (isFiring && !this.wasFiring[i]) {
        this.variation[i] = 1 + (Math.random() - 0.5) * (0.12 + 0.5 * (1 - this.load))
        this.knock = strength * this.variation[i]
      }
      this.wasFiring[i] = isFiring
      if (!isFiring) return pressure
      const t = sinceFiring / 0.2
      return pressure + strength * this.variation[i] * Math.sin(Math.PI * t) * Math.exp(-3.2 * t) * 2.6
    }, 0)
  }

  private dieselKnock() {
    this.knock *= 1 - 260 / sampleRate
    this.knockRing += ((Math.random() - 0.5) * this.knock - this.knockRing) * 0.3
    return this.knockRing * this.voice.knock * (1 - 0.35 * this.load)
  }

  private turbo(revs: number) {
    this.boost += (this.load * revs - this.boost) * (1.6 / sampleRate)
    this.whistlePhase = (this.whistlePhase + (1500 + 4200 * this.boost) / sampleRate) % 1
    return Math.sin(this.whistlePhase * Math.PI * 2) * this.boost * this.voice.turboWhistle
  }

  process(_inputs: Float32Array[][], [output]: Float32Array[][], parameters: Record<string, Float32Array>) {
    const samples = output[0]
    for (let i = 0; i < samples.length; i++) {
      this.rpm += (parameters.rpm[0] - this.rpm) * 0.0009
      this.load += (parameters.load[0] - this.load) * 0.0012
      this.phase = (this.phase + this.rpm / 120 / sampleRate) % 1
      const revs = Math.min(1, this.rpm / this.voice.fullRevs)
      const pulse = this.exhaustPulse() * (0.34 + 0.66 * this.load)
      const blast = pulse * (1 + (Math.random() - 0.5) * (0.12 + 0.24 * this.load))
      const [long, short, tail] = this.pipes.map((pipe) => pipe.next(blast))
      const raw = blast * 0.7 + long * 0.75 + short * 0.42 + tail * 0.4
      const openness = 0.05 + 0.17 * this.load + 0.12 * revs
      this.muffled += (raw - this.muffled) * openness
      this.muffledTwice += (this.muffled - this.muffledTwice) * (openness * 1.7)
      this.rumble += (raw - this.rumble) * 0.012
      this.intake += ((Math.random() - 0.5) * (0.4 + pulse) - this.intake) * (0.1 + 0.25 * revs)
      const rasp = (this.muffled - this.muffledTwice) * (0.5 + 1.5 * this.load * revs)
      const mix = this.muffledTwice * 1.15 + rasp + this.rumble * 0.9 + this.intake * this.load * (0.3 + revs) * 0.9
      samples[i] = (Math.tanh((mix - 0.32) * (1.1 + 0.9 * this.load)) * (0.2 + 0.5 * this.load + 0.42 * revs) + this.dieselKnock() + this.turbo(revs)) * this.voice.loudness
    }
    for (const channel of output.slice(1)) channel.set(samples)
    return true
  }
}

registerProcessor('engine', EngineProcessor)
