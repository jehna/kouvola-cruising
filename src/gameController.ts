import type { Controls } from './car/driving'

const buttonIndices = {
  a: 0, b: 1, x: 2, y: 3, rightBumper: 5, leftTrigger: 6, rightTrigger: 7, view: 8, menu: 9, up: 12, down: 13, left: 14, right: 15,
} as const

export type Button = keyof typeof buttonIndices

const allButtons = Object.keys(buttonIndices) as Button[]
const stickDeadzone = 0.15
const triggerDeadzone = 0.05
const tiltThatCountsAsPress = 0.6

const beyondDeadzone = (value: number, deadzone: number) => (Math.sign(value) * Math.max(0, Math.abs(value) - deadzone)) / (1 - deadzone)

// getGamepads is missing without https and throws in frames that are not allowed to use it.
function connectedPad() {
  try {
    return navigator.getGamepads().find((pad) => pad?.connected && pad.mapping === 'standard') ?? null
  } catch {
    return null
  }
}

function stickDirection({ axes: [x, y] }: Gamepad): Button | null {
  if (Math.max(Math.abs(x), Math.abs(y)) < tiltThatCountsAsPress) return null
  if (Math.abs(x) > Math.abs(y)) return x < 0 ? 'left' : 'right'
  return y < 0 ? 'up' : 'down'
}

function readPad(pad: Gamepad): Controls {
  const isPressed = (button: Button) => pad.buttons[buttonIndices[button]].pressed
  const pedal = (button: Button) => beyondDeadzone(pad.buttons[buttonIndices[button]].value, triggerDeadzone)
  return {
    throttle: pedal('rightTrigger') - pedal('leftTrigger'),
    steer: Number(isPressed('left')) - Number(isPressed('right')) - beyondDeadzone(pad.axes[0], stickDeadzone),
    handbrake: isPressed('x') || isPressed('rightBumper'),
  }
}

export function createGameController() {
  const listeners: ((button: Button) => void)[] = []
  let previous: { index: number; pressed: Button[] } | null = null

  const poll = () => {
    requestAnimationFrame(poll)
    const pad = connectedPad()
    if (!pad) {
      previous = null
      return
    }
    const tilted = stickDirection(pad)
    const pressed = allButtons.filter((button) => pad.buttons[buttonIndices[button]].pressed || button === tilted)
    // The press that makes the browser reveal the controller is not a command.
    const alreadyPressed = previous?.index === pad.index ? previous.pressed : pressed
    previous = { index: pad.index, pressed }
    pressed.filter((button) => !alreadyPressed.includes(button)).forEach((button) => listeners.forEach((listener) => listener(button)))
  }
  poll()

  return {
    read: (): Controls => {
      const pad = connectedPad()
      return pad ? readPad(pad) : { throttle: 0, steer: 0, handbrake: false }
    },
    onPress: (listener: (button: Button) => void) => { listeners.push(listener) },
  }
}

export type GameController = ReturnType<typeof createGameController>
