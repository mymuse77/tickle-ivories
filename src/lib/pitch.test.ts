import { describe, expect, it } from 'vitest'
import { isBlackKey, midiToFreq, midiToName } from './pitch'

describe('midiToFreq', () => {
  it('maps A4 to 440', () => expect(midiToFreq(69)).toBe(440))
  it('maps C4 to ~261.6256', () => expect(midiToFreq(60)).toBeCloseTo(261.6256, 3))
  it('maps A0 to 27.5', () => expect(midiToFreq(21)).toBe(27.5))
  it('maps C8 to ~4186.009', () => expect(midiToFreq(108)).toBeCloseTo(4186.009, 2))
})

describe('midiToName', () => {
  it('names keys', () => {
    expect(midiToName(60)).toBe('C4')
    expect(midiToName(61)).toBe('C#4')
    expect(midiToName(21)).toBe('A0')
    expect(midiToName(108)).toBe('C8')
    expect(midiToName(69)).toBe('A4')
  })
})

describe('isBlackKey', () => {
  it('detects black and white keys', () => {
    expect(isBlackKey(61)).toBe(true)
    expect(isBlackKey(60)).toBe(false)
  })
})
