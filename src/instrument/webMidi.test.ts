import { describe, expect, test } from 'vitest'
import { parseMidiMessage } from './webMidi'

describe('parseMidiMessage', () => {
  test('note on', () => {
    expect(parseMidiMessage(new Uint8Array([0x90, 60, 100]))).toEqual({
      type: 'on',
      midi: 60,
      velocity: 100 / 127,
    })
  })

  test('note on with velocity 0 is an off', () => {
    expect(parseMidiMessage(new Uint8Array([0x93, 60, 0]))).toEqual({
      type: 'off',
      midi: 60,
      velocity: 0,
    })
  })

  test('note off', () => {
    expect(parseMidiMessage(new Uint8Array([0x80, 60, 64]))).toEqual({
      type: 'off',
      midi: 60,
      velocity: 0,
    })
  })

  test('cc and realtime messages are ignored', () => {
    expect(parseMidiMessage(new Uint8Array([0xb0, 64, 127]))).toBeNull()
    expect(parseMidiMessage(new Uint8Array([0xf8]))).toBeNull()
  })
})
