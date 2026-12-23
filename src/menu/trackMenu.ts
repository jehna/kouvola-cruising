import { chosenTrack, tracks, type TrackEntry } from '../tracks'

const startButton = () => document.getElementById('start') as HTMLButtonElement

function createTrackCard(track: TrackEntry) {
  const card = document.createElement('a')
  const picture = document.createElement('img')
  const [title, place] = [document.createElement('strong'), document.createElement('span')]
  card.href = track.address
  if (track === chosenTrack) card.setAttribute('aria-current', 'true')
  Object.assign(picture, { src: `${import.meta.env.BASE_URL}tracks/${track.name}.jpg`, alt: '' })
  title.textContent = track.title
  place.textContent = track.place
  card.append(picture, title, place)
  card.addEventListener('click', (event) => {
    if (track === chosenTrack) event.preventDefault()
  })
  return card
}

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
