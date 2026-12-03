import { expect, it } from 'vitest'
import { arrangeTouchLanes, touchBar, touchLaneAt, touchLaneKeys, touchLineY } from './touchBoard'

it('allocates independent targets for near-simultaneous notes including large chords', () => {
  const notes = [0, 0.01, 0.02, 0.03, 0.04, 1].map((time, i) => ({
    midi: 56 + i, time, duration: 1, velocity: 1, track: 0,
  }))
  const { lanes, count } = arrangeTouchLanes(notes)
  expect(count).toBe(5)
  expect(new Set(lanes.slice(0, 5)).size).toBe(5)
  expect(lanes.every((lane) => lane >= 0 && lane < count)).toBe(true)
})

it('uses each full lane as a target without spilling into the next lane', () => {
  expect(touchLaneAt(0, 768, 4)).toBe(0)
  expect(touchLaneAt(191, 768, 4)).toBe(0)
  expect(touchLaneAt(192, 768, 4)).toBe(1)
  expect(touchLaneAt(767, 768, 4)).toBe(3)
  expect(touchLaneAt(768, 768, 4)).toBeUndefined()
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

it('snaps a pressed head to the receptors and keeps the tail aligned to the song clock', () => {
  const note = { midi: 60, time: 1, duration: 0.6, velocity: 1, track: 0 }
  const lineY = touchLineY(660)
  const approach = touchBar(note, 0.9, lineY, 1.6)
  expect(approach.bottom).toBeCloseTo(580)
  expect(approach.top).toBeCloseTo(460)
  expect(touchBar(note, 0.9, lineY, 1.6, true)).toEqual({ top: approach.top, bottom: lineY })
  expect(touchBar(note, 1.45, lineY, 1.6, true).top).toBeCloseTo(570)
  expect(touchBar(note, 1.6, lineY, 1.6, true)).toEqual({ top: 578, bottom: lineY })
})

it('keeps tap notes readable and assigns independent PC chord keys', () => {
  const note = { midi: 60, time: 1, duration: 0.03, velocity: 1, track: 0 }
  expect(touchBar(note, 1.1, 600, null)).toEqual({ top: 578, bottom: 600 })
  expect(touchLaneKeys(4)).toEqual(['KeyD', 'KeyF', 'KeyJ', 'KeyK'])
  expect(new Set(touchLaneKeys(8)).size).toBe(8)
})
