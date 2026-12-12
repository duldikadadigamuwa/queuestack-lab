import { useEffect, useState } from 'react'
import { ready, trace, type Frame, type Operation } from './engine'
import type { Strategy } from './java'

export type Moment = {
  frames: Frame[]
  restartIndex: number
}

export const idle = (frames: Frame[]): Moment => ({
  frames, restartIndex: 0,
})

export function timeline(strategies: Strategy[], initial: Frame[], operations: Operation[]): Moment[] {
  const moments: Moment[] = [idle(initial)]
  let previous = initial
  operations.forEach(operation => {
    const traces = strategies.map((strategy, lane) => trace(strategy, previous[lane].state, operation))
    const length = Math.max(...traces.map(result => result.length))
    const restartIndex = moments.length - 1
    for (let step = 0; step < length; step++) {
      moments.push({
        frames: traces.map(result => result[Math.min(step, result.length - 1)]),
        restartIndex,
      })
    }
    previous = moments.at(-1)!.frames
  })
  return moments
}

export const starter = (strategy: Strategy, values = [10, 20, 30]) => {
  let frame = ready()
  for (const value of values) frame = trace(strategy, frame.state, { method: 'push', value }).at(-1)!
  return frame
}

export const speeds = [0.25, 0.5, 0.75, 1, 1.5, 2, 3]

export function usePlayback(initial: () => Moment[]) {
  const [moments, setMoments] = useState(initial)
  const [index, setIndex] = useState(() => moments.length - 1)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [restartTarget, setRestartTarget] = useState<number | null>(null)
  const end = moments.length - 1
  const moment = moments[index]

  useEffect(() => {
    if (!playing || index >= end) return
    const interval = index === 0 ? 120 : 760
    const timer = window.setTimeout(() => {
      const next = index + 1
      setIndex(next)
      setRestartTarget(null)
      if (next === end) setPlaying(false)
    }, interval / speed)
    return () => window.clearTimeout(timer)
  }, [end, index, playing, speed])

  function replace(next: Moment[], autoplay = false) {
    setMoments(next)
    setIndex(0)
    setPlaying(autoplay && next.length > 1)
    setRestartTarget(null)
  }

  function move(offset: number) {
    setPlaying(false)
    setRestartTarget(null)
    setIndex(current => Math.max(0, Math.min(end, current + offset)))
  }

  function restart() {
    setPlaying(false)
    const target = restartTarget ?? moment.restartIndex
    setRestartTarget(target)
    setIndex(target)
  }

  return {
    index, end, moment, playing, speed, setSpeed, replace, restart, move,
    canOperate: !playing && index === end,
    pause: () => setPlaying(false),
    toggle: () => { if (index < end) setPlaying(!playing) },
  }
}

export type Playback = ReturnType<typeof usePlayback>
