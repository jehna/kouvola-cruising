import type { Button, GameController } from '../gameController'
import { closeStory, isReadingStory } from './story'

const openScreen = () => document.querySelector<HTMLElement>(isReadingStory() ? '#story' : '#hud > section:not([hidden], #racing)')

// Links to other sites are left out because browsers open new tabs only for a touch, a click or a key.
const controlsOn = (screen: HTMLElement) => [...screen.querySelectorAll<HTMLElement>('a:not([target]), button:enabled, input')]

function moveFocus(screen: HTMLElement, step: number) {
  const controls = controlsOn(screen)
  const current = controls.findIndex((control) => control === document.activeElement)
  const mainButton = screen.querySelector<HTMLElement>('button:enabled:not(.quiet)')
  const next = current < 0 ? mainButton ?? controls[0] : controls[Math.min(controls.length - 1, Math.max(0, current + step))]
  next.focus()
}

function choose(screen: HTMLElement) {
  const focused = controlsOn(screen).find((control) => control === document.activeElement)
  const chosen = focused ?? screen.querySelector('button')
  chosen?.click()
}

function slide(steps: number) {
  const slider = document.activeElement
  if (!(slider instanceof HTMLInputElement)) return
  slider.stepUp(steps)
  slider.dispatchEvent(new Event('input'))
}

export function operateMenusWith(controller: GameController) {
  controller.onPress((button: Button) => {
    const screen = openScreen()
    if (!screen) return
    document.documentElement.dataset.controller = 'true'
    if (button === 'up') moveFocus(screen, -1)
    if (button === 'down') moveFocus(screen, 1)
    if (button === 'left') slide(-2)
    if (button === 'right') slide(2)
    if (button === 'a') choose(screen)
    if (button === 'b' && isReadingStory()) closeStory()
  })
}
