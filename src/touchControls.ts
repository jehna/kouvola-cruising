import type { Controls } from './car/driving'
import type { GameController } from './gameController'
import { isOnMobile } from './menu/mobileWarning'

type Pedal = 'throttle' | 'brake' | 'handbrake'

const keysOfDesktopPlay = /^(Key|Arrow|Space|Enter)/
const steeringDeadZone = 0.08
const releases = ['pointerup', 'pointercancel', 'lostpointercapture'] as const

const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x))

export function followInputMethod(controller: GameController) {
  const showTouchControls = (isTouching: boolean) => document.getElementById('hud')!.toggleAttribute('data-touch', isTouching)
  showTouchControls(isOnMobile())
  window.addEventListener('pointerdown', ({ pointerType }) => { if (pointerType === 'touch') showTouchControls(true) }, { capture: true })
  window.addEventListener('keydown', ({ code }) => { if (keysOfDesktopPlay.test(code)) showTouchControls(false) }, { capture: true })
  controller.onPress(() => showTouchControls(false))
}

function createSteeringPad(pad: HTMLElement) {
  let thumb: number | null = null
  let steer = 0

  const turnTo = (next: number) => {
    steer = Math.abs(next) < steeringDeadZone ? 0 : next
    pad.style.setProperty('--steer', String(next))
  }
  const release = () => {
    thumb = null
    turnTo(0)
  }
  const follow = ({ clientX }: PointerEvent) => {
    const { left, width } = pad.getBoundingClientRect()
    const reach = width * 0.4
    turnTo(clamp((left + width / 2 - clientX) / reach, -1, 1))
  }
  pad.addEventListener('pointerdown', (event) => {
    if (thumb !== null) return
    thumb = event.pointerId
    pad.setPointerCapture(thumb)
    follow(event)
  })
  pad.addEventListener('pointermove', (event) => { if (event.pointerId === thumb) follow(event) })
  releases.forEach((ending) => pad.addEventListener(ending, ({ pointerId }) => { if (pointerId === thumb) release() }))
  return { steer: () => steer, release }
}

function createPedals(area: HTMLElement) {
  const pressed = new Map<number, Pedal>()
  const pedals = [...area.querySelectorAll<HTMLElement>('[data-pedal]')]
  const isPressed = (pedal: Pedal) => [...pressed.values()].includes(pedal)
  const showPressed = () => pedals.forEach((pedal) => pedal.toggleAttribute('data-pressed', isPressed(pedal.dataset.pedal as Pedal)))

  const press = ({ pointerId, clientX, clientY }: PointerEvent) => {
    const pedal = pedals.find((candidate) => candidate.contains(document.elementFromPoint(clientX, clientY)))
    if (pedal) pressed.set(pointerId, pedal.dataset.pedal as Pedal)
    showPressed()
  }
  const release = () => {
    pressed.clear()
    showPressed()
  }
  area.addEventListener('pointerdown', (event) => {
    area.setPointerCapture(event.pointerId)
    press(event)
  })
  area.addEventListener('pointermove', (event) => { if (pressed.has(event.pointerId)) press(event) })
  releases.forEach((ending) => area.addEventListener(ending, ({ pointerId }) => {
    pressed.delete(pointerId)
    showPressed()
  }))
  return { isPressed, release }
}

function listenToCommands(controls: HTMLElement, onKey: (code: string) => void) {
  document.querySelectorAll<HTMLElement>('[data-key]').forEach((button) => {
    const command = () => onKey(button.dataset.key!)
    button.addEventListener('click', command)
    // Browsers skip the click of a second finger while the first one holds a pedal
    if (controls.contains(button)) button.addEventListener('pointerup', ({ pointerType, clientX, clientY }) => {
      if (pointerType !== 'mouse' && button.contains(document.elementFromPoint(clientX, clientY))) command()
    })
  })
}

export function createTouchControls(onKey: (code: string) => void) {
  const controls = document.getElementById('touch-controls')!
  const steering = createSteeringPad(document.getElementById('steering')!)
  const pedals = createPedals(document.getElementById('pedals')!)
  const releaseAll = () => {
    steering.release()
    pedals.release()
  }
  listenToCommands(controls, onKey)
  controls.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false })
  window.addEventListener('blur', releaseAll)
  document.addEventListener('visibilitychange', releaseAll)
  // The size changes when the controls are hidden or the device is turned
  new ResizeObserver(releaseAll).observe(controls)

  return {
    read: (): Controls => ({
      throttle: Number(pedals.isPressed('throttle')) - Number(pedals.isPressed('brake')),
      steer: steering.steer(),
      handbrake: pedals.isPressed('handbrake'),
    }),
  }
}
