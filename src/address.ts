import { chosenCar } from './cars'
import { chosenTrack, tracks } from './tracks'

export function addressOf({ track = chosenTrack, car = chosenCar }) {
  const choices = new URLSearchParams()
  if (track !== tracks[0]) choices.set('rata', track.name)
  choices.set('auto', car.name)
  return `./?${choices}`
}
