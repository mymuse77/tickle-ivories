import { describe, expect, it } from 'vitest'
import { computeLayout, keyAt, keyRect, snapRange } from './keyboardLayout'
import { isBlackKey } from './pitch'

describe('computeLayout', () => {
  const layout = computeLayout(21, 108, 1040)

  it('covers all 88 keys with 52 white keys', () => {
    expect(layout.keys).toHaveLength(88)
    expect(layout.keys.filter((k) => !k.black)).toHaveLength(52)
    expect(layout.whiteW).toBe(20)
  })

  it('positions edge white keys', () => {
    expect(keyRect(layout, 21)).toMatchObject({ x: 0, w: 20 })
    expect(keyRect(layout, 108)).toMatchObject({ x: 1020, w: 20 })
  })

  it('centres black keys on the boundary between white keys', () => {
    const k = keyRect(layout, 22)!
    expect(k.w).toBeCloseTo(11.6)
    expect(k.x + k.w / 2).toBeCloseTo(20)
  })

  it('counts 22 white keys in 48..84', () => {
    expect(computeLayout(48, 84, 440).keys.filter((k) => !k.black)).toHaveLength(22)
  })
})

describe('keyAt', () => {
  const layout = computeLayout(21, 108, 1040)

  it('black keys win in the top 62%', () => {
    expect(keyAt(layout, 20, 0.3)).toBe(22)
  })

  it('returns a white key below the black zone', () => {
    const midi = keyAt(layout, 20, 0.9)!
    expect(midi).toBeDefined()
    expect(isBlackKey(midi)).toBe(false)
  })
})

describe('snapRange', () => {
  it('moves black edges outward by one semitone', () => {
    expect(snapRange(49, 82)).toEqual({ low: 48, high: 83 })
  })

  it('leaves white edges alone', () => {
    expect(snapRange(48, 84)).toEqual({ low: 48, high: 84 })
  })

  it('clamps to the piano range', () => {
    expect(snapRange(0, 200)).toEqual({ low: 21, high: 108 })
  })
})
