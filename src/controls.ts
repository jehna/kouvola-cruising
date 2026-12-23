import type { Controls } from './car/driving'
import { isReadingStory } from './menu/story'

const drivingKeys = {
  forward: ['KeyW', 'ArrowUp'], backward: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], handbrake: ['Space'],
} as const

const keysOfMenuControls = ['Enter', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
const isOperatingMenu = ({ target, code }: KeyboardEvent) => target instanceof HTMLElement && target.matches('a, button, input') && keysOfMenuControls.includes(code)

type Command = keyof typeof drivingKeys

export function createKeyboard(onKey: (code: string) => void) {
  const held = new Set<string>()
  const allDrivingKeys: readonly string[] = Object.values(drivingKeys).flat()
  window.addEventListener('keydown', (event) => {
    if (isReadingStory() || isOperatingMenu(event)) return
    if (allDrivingKeys.includes(event.code)) event.preventDefault()
    if (!event.repeat) onKey(event.code)
    held.add(event.code)
  })
  window.addEventListener('keyup', (event) => held.delete(event.code))
  window.addEventListener('blur', () => held.clear())

  const isHeld = (command: Command) => drivingKeys[command].some((code) => held.has(code))
  const axis = (positive: Command, negative: Command) => Number(isHeld(positive)) - Number(isHeld(negative))
  return {
    read: (): Controls => ({ throttle: axis('forward', 'backward'), steer: axis('left', 'right'), handbrake: isHeld('handbrake') }),
  }
}
