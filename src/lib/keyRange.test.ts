import { describe, expect, it } from 'vitest'
import {
  fitRange,
  FULL_RANGE,
  MAX_WHITE,
  midiOfWhite,
  MIN_WHITE,
  panRange,
  whiteIndex,
  zoomRange,
} from './keyRange'

describe('keyRange', () => {
  it('whiteIndex maps whites and blacks to white positions', () => {
    expect(whiteIndex(21)).toBe(0)
    expect(whiteIndex(108)).toBe(51)
    expect(whiteIndex(60)).toBe(23)
    expect(whiteIndex(61)).toBe(23)
  })

  it('midiOfWhite round-trips', () => {
    for (const midi of [21, 24, 48, 60, 72, 108]) {
      expect(midiOfWhite(whiteIndex(midi))).toBe(midi)
    }
  })

  it('panRange keeps the size and clamps at both ends', () => {
    const r = { low: 48, high: 84 }
    const size = whiteIndex(r.high) - whiteIndex(r.low)
    const p = panRange(r, 5)
    expect(whiteIndex(p.high) - whiteIndex(p.low)).toBe(size)
    expect(p.low).toBe(midiOfWhite(whiteIndex(48) + 5))
    expect(panRange(r, -100).low).toBe(21)
    expect(panRange(r, 100).high).toBe(108)
    expect(whiteIndex(panRange(r, 100).high) - whiteIndex(panRange(r, 100).low)).toBe(size)
  })

  it('zoomRange respects MIN/MAX and keeps the anchor', () => {
    const r = FULL_RANGE
    const z = zoomRange(r, 10, 0.5)
    expect(whiteIndex(z.high) - whiteIndex(z.low) + 1).toBe(MIN_WHITE)
    // anchor 0.5 → middle of the range (white index 25, midi 64) stays inside
    expect(whiteIndex(z.low)).toBeLessThanOrEqual(25)
    expect(whiteIndex(z.high)).toBeGreaterThanOrEqual(25)
    // anchor keeps the edge key in place (±1 white key)
    const zLeft = zoomRange(r, 30, 0)
    expect(Math.abs(whiteIndex(zLeft.low) - whiteIndex(r.low))).toBeLessThanOrEqual(1)
    const zMax = zoomRange(r, 100, 0.5)
    expect(whiteIndex(zMax.high) - whiteIndex(zMax.low) + 1).toBe(MAX_WHITE)
  })

  it('fitRange covers the notes with padding and MIN_WHITE', () => {
    const f = fitRange(60, 72)
    expect(whiteIndex(f.high) - whiteIndex(f.low) + 1).toBeGreaterThanOrEqual(MIN_WHITE)
    expect(f.low).toBeLessThanOrEqual(60)
    expect(f.high).toBeGreaterThanOrEqual(72)
  })

  it('fitRange of the whole keyboard is FULL_RANGE', () => {
    expect(fitRange(21, 108)).toEqual(FULL_RANGE)
  })
})
