import type { Channel, SoundSettings } from '../audio/soundSettings'

const labels: Record<Channel, string> = { master: 'Kaikki äänet', music: 'Musiikki', effects: 'Auto ja ympäristö' }

function createSlider(channel: Channel, settings: SoundSettings) {
  const row = document.createElement('label')
  const name = document.createElement('span')
  const slider = document.createElement('input')
  const reading = document.createElement('output')
  name.textContent = labels[channel]
  Object.assign(slider, { type: 'range', min: '0', max: '100', step: '5' })

  const show = () => {
    const percent = Math.round(settings.levelOf(channel) * 100)
    slider.value = String(percent)
    slider.style.setProperty('--level', `${percent}%`)
    reading.textContent = percent ? `${percent} %` : 'Pois'
  }
  slider.addEventListener('input', () => settings.setLevel(channel, slider.valueAsNumber / 100))
  settings.onChange(show)
  show()
  row.append(name, slider, reading)
  return row
}

export function presentSoundControls(settings: SoundSettings) {
  const sliders = (['master', 'music', 'effects'] as const).map((channel) => createSlider(channel, settings))
  document.getElementById('sounds')!.append(...sliders)
}
