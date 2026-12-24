import { addressOf } from '../address'
import { chosenTrack, tracks, type TrackEntry } from '../tracks'
import { createChoiceCard } from './choiceCard'

const startButton = () => document.getElementById('start') as HTMLButtonElement

const createTrackCard = (track: TrackEntry) => createChoiceCard({
  address: addressOf({ track }), picture: `tracks/${track.name}.jpg`, title: track.title, detail: track.place, isChosen: track === chosenTrack,
})

export function presentTracks() {
  document.getElementById('tracks')!.append(...tracks.map(createTrackCard))
  document.getElementById('credits')!.textContent = chosenTrack.credits
}

export function showMenu() {
  document.getElementById('menu')!.hidden = false
}

export function allowStart() {
  startButton().textContent = chosenTrack.start
  startButton().disabled = false
}
