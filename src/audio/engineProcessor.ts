declare const sampleRate: number
declare class AudioWorkletProcessor { readonly port: MessagePort }
declare function registerProcessor(name: string, processor: new () => AudioWorkletProcessor): void

const cylinders = [
  { offset: 0, strength: 1 }, { offset: 0.253, strength: 0.88 }, { offset: 0.498, strength: 1.07 }, { offset: 0.754, strength: 0.93 },
]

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
  private readonly variation = [1, 1, 1, 1]
  private readonly wasFiring = [false, false, false, false]
  private readonly pipes = [new PipeResonance(0.0071, -0.62, 0.42), new PipeResonance(0.0043, 0.5, 0.5), new PipeResonance(0.0124, -0.38, 0.25)]
  private muffled = 0
  private muffledTwice = 0
  private rumble = 0
  private intake = 0

  private exhaustPulse() {
    return cylinders.reduce((pressure, { offset, strength }, i) => {
      const sinceFiring = (this.phase - offset + 1) % 1
      const isFiring = sinceFiring < 0.2
      if (isFiring && !this.wasFiring[i]) this.variation[i] = 1 + (Math.random() - 0.5) * (0.12 + 0.5 * (1 - this.load))
      this.wasFiring[i] = isFiring
      if (!isFiring) return pressure
      const t = sinceFiring / 0.2
      return pressure + strength * this.variation[i] * Math.sin(Math.PI * t) * Math.exp(-3.2 * t) * 2.6
    }, 0)
  }

  process(_inputs: Float32Array[][], [output]: Float32Array[][], parameters: Record<string, Float32Array>) {
    const samples = output[0]
    for (let i = 0; i < samples.length; i++) {
      this.rpm += (parameters.rpm[0] - this.rpm) * 0.0009
      this.load += (parameters.load[0] - this.load) * 0.0012
      this.phase = (this.phase + this.rpm / 120 / sampleRate) % 1
      const revs = Math.min(1, this.rpm / 7000)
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
      samples[i] = Math.tanh((mix - 0.32) * (1.1 + 0.9 * this.load)) * (0.2 + 0.5 * this.load + 0.42 * revs)
    }
    for (const channel of output.slice(1)) channel.set(samples)
    return true
  }
}

registerProcessor('engine', EngineProcessor)
