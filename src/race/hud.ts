import type { CarState } from '../car/driving'
import type { Course } from './course'
import { finishTimes, formatTime, lapTimes, medalFor, nextMedal, type Race, type Splits } from './race'

const element = <Found extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as Found

const setText = (target: HTMLElement, text: string) => { if (target.textContent !== text) target.textContent = text }

const upcomingDots = [{ radius: 5.5, opacity: 1 }, { radius: 4, opacity: 0.75 }, { radius: 3.4, opacity: 0.5 }]

function createMinimap(canvas: HTMLCanvasElement, { minimap: { track, isLoop, turn, place }, checkpoints, laps }: Course) {
  const pen = canvas.getContext('2d')!
  const drawTrack = (width: number, colour: string) => {
    pen.beginPath()
    track.forEach((point, i) => {
      const next = track[isLoop ? (i + 1) % track.length : Math.min(i + 1, track.length - 1)]
      const [x, y] = place(point)
      const [nextX, nextY] = place(next)
      pen.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2)
    })
    if (isLoop) pen.closePath()
    pen.lineWidth = width
    pen.strokeStyle = colour
    pen.stroke()
  }
  return (car: CarState, passed: number) => {
    pen.setTransform(2, 0, 0, 2, 0, 0)
    pen.clearRect(0, 0, canvas.width, canvas.height)
    drawTrack(9, 'rgba(12,10,22,0.6)')
    drawTrack(4, 'rgba(255,255,255,0.88)')
    upcomingDots.forEach(({ radius, opacity }, ahead) => {
      if (passed + ahead >= checkpoints.length * laps) return
      pen.beginPath()
      pen.arc(...place(checkpoints[(passed + ahead) % checkpoints.length].at), radius, 0, Math.PI * 2)
      pen.lineWidth = 3
      pen.strokeStyle = '#0c0a16'
      pen.stroke()
      pen.fillStyle = '#0c0a16'
      pen.fill()
      pen.fillStyle = `rgba(255,181,46,${opacity})`
      pen.fill()
    })
    pen.save()
    pen.translate(...place(car.position))
    pen.rotate(turn - car.heading)
    pen.beginPath()
    ;[[8, 0], [-5, 5], [-2.5, 0], [-5, -5]].forEach(([x, y]) => pen.lineTo(x, y))
    pen.closePath()
    pen.fillStyle = '#19d3df'
    pen.strokeStyle = '#0c0a16'
    pen.lineWidth = 1.5
    pen.stroke()
    pen.fill()
    pen.restore()
  }
}

const capitalised = (word: string) => `${word[0].toUpperCase()}${word.slice(1)}`

function describeResult(splits: Splits, previousBest: Splits | null, { checkpoints, medals, laps, topMedalPraise }: Course) {
  const total = splits.at(-1)!
  const medal = medalFor(total, medals)
  const target = nextMedal(total, medals)
  const improvement = previousBest ? previousBest.at(-1)! - total : null
  const record = improvement === null ? 'Ensimmäinen aika taululla' : improvement > 0 ? `Uusi ennätys, ${improvement.toFixed(2)} s parempi` : `Ennätyksestä ${(-improvement).toFixed(2)} s`
  return {
    total: formatTime(total),
    medal: medal ? capitalised(medal) : 'Ei mitalia',
    medalClass: medal ?? 'none',
    record,
    target: target ? `${capitalised(target[0])} vaatii ajan ${formatTime(target[1])}` : topMedalPraise,
    laps: laps > 1 ? lapTimes(splits, checkpoints.length) : [],
  }
}

type Pace = 'ahead' | 'behind' | 'neutral'

const splitVisibleFor = 1.7
const lapVisibleFor = 3

const gapAt = (splits: Splits, personalBest: Splits | null, passed: number) => (personalBest ? splits[passed] - personalBest[passed] : null)

function paceAt(splits: Splits, personalBest: Splits | null, passed: number): Pace {
  const gap = gapAt(splits, personalBest, passed)
  return gap === null ? 'neutral' : gap <= 0 ? 'ahead' : 'behind'
}

const formatGap = (gap: number) => `${gap <= 0 ? '−' : '+'}${Math.abs(gap).toFixed(2)}`

function describePassing(elapsed: number, splits: Splits, personalBest: Splits | null, checkpointsPerLap: number) {
  const passed = splits.length - 1
  const isLap = splits.length % checkpointsPerLap === 0
  if (passed < 0 || elapsed - splits[passed] > (isLap ? lapVisibleFor : splitVisibleFor)) return null
  const gap = gapAt(splits, personalBest, passed)
  if (gap === null && !isLap) return null
  return {
    pace: paceAt(splits, personalBest, passed),
    time: isLap ? formatTime(lapTimes(splits, checkpointsPerLap).at(-1)!) : '',
    gap: gap === null ? '' : formatGap(gap),
  }
}

export function createHud(course: Course) {
  const checkpointsPerLap = course.checkpoints.length
  const screens = { menu: element('menu'), racing: element('racing'), finished: element('results') }
  const [clock, lap, best, countdown, split, speed] = ['clock', 'lap', 'best', 'countdown', 'split', 'kmh'].map((id) => element(id))
  const [splitTime, splitGap] = [...split.querySelectorAll<HTMLElement>('span')]
  const sectors = Array.from({ length: checkpointsPerLap }, () => document.createElement('i'))
  element('sectors').replaceChildren(...sectors)
  const drawMinimap = createMinimap(element<HTMLCanvasElement>('minimap'), course)

  const showScreen = (phase: Race['phase']) => {
    screens.menu.hidden = phase !== 'menu'
    screens.finished.hidden = phase !== 'finished'
    screens.racing.hidden = phase === 'menu' || phase === 'finished'
  }

  const showSplit = (elapsed: number, splits: Splits, personalBest: Splits | null) => {
    const passing = describePassing(elapsed, splits, personalBest, checkpointsPerLap)
    split.dataset.visible = String(passing !== null)
    if (!passing) return
    split.dataset.pace = passing.pace
    setText(splitTime, passing.time)
    setText(splitGap, passing.gap)
  }

  const showSectors = (elapsed: number, splits: Splits) => {
    const isLapFresh = splits.length > 0 && splits.length % checkpointsPerLap === 0 && elapsed - splits.at(-1)! < lapVisibleFor
    const lapStart = Math.floor((splits.length - (isLapFresh ? 1 : 0)) / checkpointsPerLap) * checkpointsPerLap
    sectors.forEach((sector, i) => { sector.dataset.passed = String(lapStart + i < splits.length) })
  }

  const showResults = (splits: Splits, previousBest: Splits | null) => {
    const result = describeResult(splits, previousBest, course)
    setText(element('total'), result.total)
    setText(element('medal'), result.medal)
    element('medal').className = result.medalClass
    setText(element('record'), result.record)
    setText(element('target'), result.target)
    const fastest = Math.min(...result.laps)
    element('laps').replaceChildren(...result.laps.map((time, i) => {
      const row = document.createElement('li')
      row.textContent = `Kierros ${i + 1}   ${formatTime(time)}`
      row.classList.toggle('fastest', time === fastest)
      return row
    }))
  }

  const showTarget = (personalBest: Splits | null) => {
    const limits = course.medals.map(([medal, limit]) => `${capitalised(medal)} ${formatTime(limit)}`)
    const record = personalBest ? `Ennätyksesi ${formatTime(personalBest.at(-1)!)}` : 'Ei vielä ennätystä'
    setText(element('to-beat'), [record, ...limits].join(' · '))
  }

  const update = (race: Race, car: CarState, personalBest: Splits | null) => {
    showScreen(race.phase)
    if (race.phase === 'menu' || race.phase === 'finished') return
    const elapsed = race.phase === 'racing' ? race.elapsed : 0
    const splits = race.phase === 'racing' ? race.splits : []
    const isJustStarted = race.phase === 'racing' && race.elapsed < 0.9
    setText(clock, formatTime(elapsed))
    setText(lap, course.laps > 1 ? `Kierros ${finishTimes(splits, checkpointsPerLap).length + 1}/${course.laps}` : `Väli ${splits.length + 1}/${checkpointsPerLap}`)
    setText(best, personalBest ? `Ennätys ${formatTime(personalBest.at(-1)!)}` : '')
    setText(speed, String(Math.round(Math.hypot(car.forwardSpeed, car.sidewaysSpeed) * 3.6)))
    countdown.hidden = race.phase === 'racing' && !isJustStarted
    setText(countdown, race.phase === 'countdown' ? String(Math.min(3, Math.ceil(race.remaining))) : 'Aja!')
    showSplit(elapsed, splits, personalBest)
    showSectors(elapsed, splits)
    drawMinimap(car, splits.length)
  }
  return { update, showResults, showTarget }
}
