export type Mood = 'menu' | 'race'

const playlists: Record<Mood, { files: string[]; volume: number }> = {
  menu: { files: ['kesayo-98'], volume: 0.72 },
  race: { files: ['assan-rinksa', 'kahdeksikko', 'kouvola-by-night'], volume: 0.54 },
}

const fadeSeconds = 0.9

function createDeck(context: AudioContext, output: AudioNode, file: string) {
  const player = new Audio(`${import.meta.env.BASE_URL}music/${file}.m4a`)
  player.loop = true
  player.preload = 'metadata'
  const level = new GainNode(context, { gain: 0 })
  context.createMediaElementSource(player).connect(level).connect(output)
  const fadeTo = (volume: number) => level.gain.setTargetAtTime(volume, context.currentTime, fadeSeconds / 3)
  let isWanted = false

  return {
    start: (volume: number) => {
      isWanted = true
      player.currentTime = 0
      fadeTo(volume)
      player.play().catch((error: unknown) => console.warn('Musiikki ei soi', error))
    },
    stop: () => {
      isWanted = false
      fadeTo(0)
      window.setTimeout(() => { if (!isWanted) player.pause() }, fadeSeconds * 1500)
    },
  }
}

export function createMusic(context: AudioContext, output: AudioNode) {
  const decksFor = (mood: Mood) => playlists[mood].files.map((file) => createDeck(context, output, file))
  const decks = { menu: decksFor('menu'), race: decksFor('race') }
  const nextTrack: Record<Mood, number> = { menu: 0, race: Math.floor(Math.random() * decks.race.length) }
  let playing: { mood: Mood; stop: () => void } | null = null

  const play = (mood: Mood) => {
    if (mood === playing?.mood) return
    playing?.stop()
    const deck = decks[mood][nextTrack[mood]]
    nextTrack[mood] = (nextTrack[mood] + 1) % decks[mood].length
    deck.start(playlists[mood].volume)
    playing = { mood, stop: deck.stop }
  }
  return { play }
}
