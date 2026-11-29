import { describe, expect, test } from 'vitest'
import { PlayedNotes } from './playedNotes'

describe('PlayedNotes', () => {
  test('on/off bookkeeping', () => {
    const p = new PlayedNotes()
    p.noteOn(60, 'rh', 1)
    p.noteOn(62, 'rh', 1.5)
    p.noteOff(60, 2)
    expect(p.list).toEqual([
      { midi: 60, hand: 'rh', on: 1, off: 2 },
      { midi: 62, hand: 'rh', on: 1.5, off: null },
    ])
    p.noteOff(62, 2.5)
    expect(p.list[1].off).toBe(2.5)
  })

  test('noteOff closes the latest open entry of that pitch', () => {
    const p = new PlayedNotes()
    p.noteOn(60, 'rh', 0)
    p.noteOn(60, 'rh', 1)
    p.noteOff(60, 2)
    expect(p.list[0].off).toBeNull()
    expect(p.list[1].off).toBe(2)
    p.noteOff(99, 3) // unknown pitch is a no-op
    expect(p.list[0].off).toBeNull()
  })

  test('prune drops released notes older than keepSec and keeps held notes', () => {
    const p = new PlayedNotes()
    p.noteOn(50, 'lh', 0)
    p.noteOff(50, 0.5)
    p.noteOn(60, 'rh', 0) // held
    p.noteOn(64, 'rh', 8)
    p.noteOff(64, 8.5)
    p.prune(10, 3)
    expect(p.list.map((n) => n.midi)).toEqual([60, 64])
    p.clear()
    expect(p.list).toEqual([])
  })
})
