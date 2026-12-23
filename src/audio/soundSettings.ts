export type Channel = 'master' | 'music' | 'effects'
type Volume = { level: number; isOn: boolean }
type Volumes = Record<Channel, Volume>

const storageKey = 'assan-rinksa/sound'
const channels: readonly Channel[] = ['master', 'music', 'effects']
const everythingOn: Volumes = { master: { level: 1, isOn: true }, music: { level: 1, isOn: true }, effects: { level: 1, isOn: true } }

const isVolume = (value: unknown): value is Volume =>
  typeof value === 'object' && value !== null
  && 'level' in value && typeof value.level === 'number' && value.level >= 0 && value.level <= 1
  && 'isOn' in value && typeof value.isOn === 'boolean'

const isVolumes = (value: unknown): value is Volumes =>
  typeof value === 'object' && value !== null && channels.every((channel) => isVolume((value as Partial<Record<Channel, unknown>>)[channel]))

function loadVolumes(): Volumes {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    return isVolumes(stored) ? stored : everythingOn
  } catch {
    return everythingOn
  }
}

function saveVolumes(volumes: Volumes) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(volumes))
  } catch (error) {
    console.warn('Ääniasetuksia ei voitu tallentaa', error)
  }
}

export function createSoundSettings() {
  let volumes = loadVolumes()
  const listeners: (() => void)[] = []

  const change = (channel: Channel, volume: Volume) => {
    volumes = { ...volumes, [channel]: volume }
    saveVolumes(volumes)
    listeners.forEach((listener) => listener())
  }
  return {
    levelOf: (channel: Channel) => (volumes[channel].isOn ? volumes[channel].level : 0),
    setLevel: (channel: Channel, level: number) => change(channel, level > 0 ? { level, isOn: true } : { ...volumes[channel], isOn: false }),
    toggle: (channel: Channel) => change(channel, { ...volumes[channel], isOn: !volumes[channel].isOn }),
    onChange: (listener: () => void) => { listeners.push(listener) },
  }
}

export type SoundSettings = ReturnType<typeof createSoundSettings>
