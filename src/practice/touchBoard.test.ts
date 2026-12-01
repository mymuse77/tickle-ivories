import { expect, it } from 'vitest'
import { arrangeTouchLanes, tileAt, touchBar } from './touchBoard'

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
  expect(tileAt([a, b], 30, 70, 200, 52)).toBe(b)
  expect(tileAt([a, b], 30, 95, 200, 52)).toBe(a)
  expect(tileAt([a, b], 100, 70, 200, 52)).toBeUndefined()
})

it('keeps the lane of a bass sustain free while the melody crosses several beats', () => {
  const notes = [0, 0.2, 0.4, 0.6, 2].map((time, i) => ({
    midi: 60, time, duration: i === 0 ? 2 : 0.1, velocity: 1, track: 0,
  }))
  const { lanes, count } = arrangeTouchLanes(notes)
  expect(lanes.slice(1, 4)).not.toContain(lanes[0])
  expect(lanes[4]).toBe(lanes[0])
  expect(count).toBe(4)
})

it('uses listening geometry, consumes the held tail without a jump and leaves a contact mark', () => {
  const note = { midi: 60, time: 1, duration: 0.6, velocity: 1, track: 0 }
  const before = touchBar(note, 0.25, 600)
  expect(before).toEqual({ top: 330, bottom: 450 })
  expect(touchBar(note, 0.25, 600, 0.25)).toEqual(before)
  expect(touchBar(note, 0.55, 600, 0.25)).toEqual({ top: 390, bottom: 450 })
  expect(touchBar(note, 1.25, 600, 0.25)).toEqual({ top: 446, bottom: 450 })
})

it('chooses the nearest visible short bar within finger reach, including at the edge', () => {
  const a = { x: 40, w: 34, top: 50, bottom: 54 }
  const b = { ...a, top: 70, bottom: 74 }
  expect(tileAt([a, b], 38, 56, 100, 52)).toBe(a)
  expect(tileAt([a, b], 50, 68, 100, 52)).toBe(b)
  expect(tileAt([a, b], 25, 68, 100, 52)).toBeUndefined()
  const edge = { ...a, top: -50, bottom: 3 }
  expect(tileAt([edge], 50, 45, 100, 52)).toBe(edge)
  expect(tileAt([edge], 50, 55, 100, 52)).toBeUndefined()
})
