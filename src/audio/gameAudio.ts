import type { EngineState } from '../car/drivetrain'
import type { CarState } from '../car/driving'
import type { Vehicle } from '../car/vehicle'
import type { Race } from '../race/race'
import { createMixer } from './mixer'
import { createMusic } from './music'
import { cueBetween } from './raceCues'
import { createSoundscape, type Soundscape } from './soundscape'
import type { SoundSettings } from './soundSettings'

export type HeardMoment = { car: CarState; engine: EngineState; race: Race; impact: number; listenerDistance: number; puddleDepth: number; trainRumble: number }

export function createGameAudio(checkpointsPerLap: number, settings: SoundSettings, vehicle: Vehicle) {
  let context: AudioContext | null = null
  let soundscape: Soundscape | null = null
  let music: ReturnType<typeof createMusic> | null = null
  let previousRace: Race | null = null

  const startUp = () => {
    context = new AudioContext({ latencyHint: 'interactive' })
    const mixer = createMixer(context, settings)
    music = createMusic(context, mixer.music)
    createSoundscape(context, mixer.effects, vehicle).then((ready) => { soundscape = ready }, (error: unknown) => console.error('Äänet eivät käynnistyneet', error))
  }
  const wake = () => {
    if (!context) startUp()
    context?.resume().catch((error: unknown) => console.warn('Äänet odottavat kosketusta', error))
  }
  for (const gesture of ['pointerdown', 'touchend', 'keydown']) window.addEventListener(gesture, wake)

  const hear = ({ car, engine, race, impact, listenerDistance, puddleDepth, trainRumble }: HeardMoment) => {
    const cue = previousRace && cueBetween(previousRace, race, checkpointsPerLap)
    previousRace = race
    if (context?.state === 'running') music?.play(race.phase === 'countdown' || race.phase === 'racing' ? 'race' : 'menu')
    if (!soundscape || context?.state !== 'running') return
    soundscape.follow(car, engine, listenerDistance, puddleDepth)
    soundscape.passTrain(trainRumble)
    if (cue) soundscape.cue(cue)
    if (engine.pops > 0) soundscape.pop()
    if (impact > 0) soundscape.impact(impact)
  }
  return { hear, wake }
}
