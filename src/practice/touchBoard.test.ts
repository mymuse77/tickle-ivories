import { expect, it } from 'vitest'
import { arrangeTouchLanes, tileAt } from './touchBoard'

it('allocates independent targets for near-simultaneous notes including large chords', () => {
  const notes = [0, 0.01, 0.02, 0.03, 0.04, 1].map((time, i) => ({
    midi: 56 + i, time, duration: 1, velocity: 1, track: 0,
  }))
  const { lanes, count } = arrangeTouchLanes(notes)
  expect(count).toBe(5)
  expect(new Set(lanes.slice(0, 5)).size).toBe(5)
  expect(lanes.every((lane) => lane >= 0 && lane < count)).toBe(true)
})

it('hits the visible foreground tile and ignores the gutters', () => {
  const a = { x: 5, w: 90, top: 50, bottom: 100 }
  const b = { x: 5, w: 90, top: 40, bottom: 90 }
  expect(tileAt([a, b], 30, 70)).toBe(b)
  expect(tileAt([a, b], 30, 95)).toBe(a)
  expect(tileAt([a, b], 100, 70)).toBeUndefined()
})
