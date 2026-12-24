import type { EngineState } from '../car/drivetrain'
import { rearSlide, type CarState } from '../car/driving'
import type { Vehicle } from '../car/vehicle'
import engineProcessorUrl from './engineProcessor.ts?worker&url'
import { createOneShots, noiseBuffer, streetEcho } from './oneShots'

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

function filteredNoise(context: BaseAudioContext, noise: AudioBuffer, output: AudioNode, options: BiquadFilterOptions) {
  const source = new AudioBufferSourceNode(context, { buffer: noise, loop: true })
  const filter = new BiquadFilterNode(context, options)
  const level = new GainNode(context, { gain: 0 })
  source.connect(filter).connect(level).connect(output)
  source.start(0, Math.random())
  return { filter, level }
}

function tyreSqueal(context: BaseAudioContext, noise: AudioBuffer, output: AudioNode) {
  const level = new GainNode(context, { gain: 0 })
  const roughness = new GainNode(context, { gain: 70 })
  const shaking = new BiquadFilterNode(context, { type: 'lowpass', frequency: 38 })
  const shaker = new AudioBufferSourceNode(context, { buffer: noise, loop: true })
  shaker.connect(shaking).connect(roughness)
  shaker.start()
  const voices = [612, 829, 1247].map((frequency, i) => {
    const voice = new OscillatorNode(context, { type: i ? 'triangle' : 'sawtooth', frequency })
    roughness.connect(voice.frequency)
    voice.connect(new GainNode(context, { gain: [0.22, 0.3, 0.13][i] })).connect(level)
    voice.start()
    return { voice, frequency }
  })
  level.connect(new BiquadFilterNode(context, { type: 'bandpass', frequency: 1050, Q: 0.8 })).connect(output)
  return { level, voices }
}

export async function createSoundscape(context: BaseAudioContext, speakers: AudioNode, { engineVoice, handling }: Vehicle) {
  await context.audioWorklet.addModule(engineProcessorUrl)
  const master = new DynamicsCompressorNode(context, { threshold: -14, ratio: 4, attack: 0.004, release: 0.18 })
  master.connect(new GainNode(context, { gain: 0.7 })).connect(speakers)
  const carBus = new GainNode(context, { gain: 0 })
  const echo = streetEcho(context)
  const echoLevel = new GainNode(context, { gain: 0.13 })
  carBus.connect(master)
  carBus.connect(echo).connect(echoLevel).connect(master)

  const noise = noiseBuffer(context, 3)
  const engine = new AudioWorkletNode(context, 'engine', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: engineVoice })
  const engineLevel = new GainNode(context, { gain: 0.95 })
  engine.connect(new BiquadFilterNode(context, { type: 'highpass', frequency: 42, Q: 0.6 })).connect(engineLevel).connect(carBus)
  const spray = filteredNoise(context, noise, carBus, { type: 'bandpass', frequency: 2600, Q: 0.45 })
  const rolling = filteredNoise(context, noise, carBus, { type: 'lowpass', frequency: 210 })
  const scrub = filteredNoise(context, noise, carBus, { type: 'bandpass', frequency: 1350, Q: 1.1 })
  const wind = filteredNoise(context, noise, master, { type: 'lowpass', frequency: 420 })
  const night = filteredNoise(context, noise, master, { type: 'lowpass', frequency: 170 })
  const squeal = tyreSqueal(context, noise, carBus)
  night.level.gain.value = 0.035
  const trainBody = filteredNoise(context, noise, master, { type: 'lowpass', frequency: 130, Q: 1.2 })
  const trainWheels = filteredNoise(context, noise, master, { type: 'bandpass', frequency: 900, Q: 0.7 })
  const joints = new OscillatorNode(context, { type: 'square', frequency: 1.75 })
  const jointDepth = new GainNode(context, { gain: 0 })
  joints.connect(jointDepth).connect(trainWheels.level.gain)
  joints.start()

  const glide = (parameter: AudioParam, value: number, seconds = 0.04) => parameter.setTargetAtTime(value, context.currentTime, seconds)

  const follow = (car: CarState, { rpm, load }: EngineState, listenerDistance: number, puddleDepth: number) => {
    const speed = Math.hypot(car.forwardSpeed, car.sidewaysSpeed)
    const slide = clamp01((Math.abs(rearSlide(car, handling)) - 1.4) / 6) * clamp01(speed / 5)
    glide(engine.parameters.get('rpm')!, rpm, 0.012)
    glide(engine.parameters.get('load')!, load, 0.02)
    glide(carBus.gain, 1 / (1 + Math.max(0, listenerDistance - 6) / 9), 0.1)
    glide(spray.level.gain, (0.09 + 0.3 * puddleDepth) * clamp01(speed / 22) ** 1.2)
    glide(spray.filter.frequency, 1900 + speed * 55)
    glide(rolling.level.gain, 0.5 * clamp01(speed / 28))
    glide(wind.level.gain, 0.16 * clamp01((speed - 9) / 22) ** 1.5)
    glide(scrub.level.gain, 0.42 * slide)
    glide(squeal.level.gain, 0.17 * slide ** 1.3, 0.05)
    for (const { voice, frequency } of squeal.voices) glide(voice.frequency, frequency * (0.86 + 0.2 * slide + speed * 0.004), 0.08)
  }
  const passTrain = (closeness: number) => {
    glide(trainBody.level.gain, 1.5 * closeness, 0.15)
    glide(trainWheels.level.gain, 0.2 * closeness, 0.15)
    glide(jointDepth.gain, 0.11 * closeness, 0.15)
  }
  return { follow, passTrain, ...createOneShots(context, master, carBus, noise) }
}

export type Soundscape = Awaited<ReturnType<typeof createSoundscape>>
