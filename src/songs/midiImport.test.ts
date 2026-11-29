import { Midi } from '@tonejs/midi'
import { describe, expect, test } from 'vitest'
import { ImportError, parseMidi } from './midiImport'

let uuid = 0
;(globalThis as { crypto?: Crypto }).crypto ??= {
  randomUUID: () => `test-${uuid++}`,
} as unknown as Crypto

function toBuffer(midi: Midi): ArrayBuffer {
  const arr = midi.toArray()
  return arr.buffer.slice(arr.byteOffset, arr.byteOffset + arr.byteLength) as ArrayBuffer
}

function fixture(): ArrayBuffer {
  const midi = new Midi()
  midi.header.setTempo(90)
  const t0 = midi.addTrack()
  t0.name = 'Melody'
  t0.addNote({ midi: 64, time: 0.5, duration: 0.5 })
  t0.addNote({ midi: 60, time: 0, duration: 0.5 })
  t0.addNote({ midi: 10, time: 0.25, duration: 0.5 }) // out of piano range
  t0.addNote({ midi: 67, time: 1, duration: 0.75 })
  const t1 = midi.addTrack()
  t1.name = 'Bass'
  t1.addNote({ midi: 48, time: 0, duration: 1.5 })
  const drums = midi.addTrack()
  drums.channel = 9
  drums.addNote({ midi: 38, time: 0, duration: 0.1 })
  midi.addTrack() // empty
  return toBuffer(midi)
}

describe('parseMidi', () => {
  test('keeps pitched tracks, drops percussion/empty/out-of-range, sorts notes', () => {
    const song = parseMidi(fixture(), 'fixture.mid')
    expect(song.tracks.length).toBe(2)
    expect(song.tracks[0].name).toBe('Melody')
    expect(song.tracks[0].noteCount).toBe(3)
    expect(song.tracks[1].name).toBe('Bass')
    expect(song.tracks[1].noteCount).toBe(1)
    expect(song.notes.length).toBe(4)
    expect(song.notes.every((n) => n.midi >= 21 && n.midi <= 108)).toBe(true)
    for (let i = 1; i < song.notes.length; i++) {
      expect(song.notes[i].time).toBeGreaterThanOrEqual(song.notes[i - 1].time)
    }
    expect(song.notes.every((n) => n.track === 0 || n.track === 1)).toBe(true)
    expect(song.notes.find((n) => n.midi === 48)!.track).toBe(1)
    expect(song.bpm).toBe(90)
    expect(song.duration).toBeCloseTo(1.75, 4) // last note end: 1 + 0.75 (tick-quantised)
    expect(song.source).toBe('upload')
    expect(song.kind).toBe('midi')
    expect(song.id).toBeTruthy()
  })

  test('title falls back to the file name when the midi has none', () => {
    const midi = new Midi()
    const t = midi.addTrack()
    t.addNote({ midi: 60, time: 0, duration: 1 })
    const song = parseMidi(toBuffer(midi), 'my song.mid')
    expect(song.title).toBe('my song')
  })

  test('uses the midi name when present', () => {
    const midi = new Midi()
    midi.name = 'Named Song'
    const t = midi.addTrack()
    t.addNote({ midi: 60, time: 0, duration: 1 })
    const song = parseMidi(toBuffer(midi), 'other.mid')
    expect(song.title).toBe('Named Song')
  })

  test('garbage bytes throw ImportError', () => {
    expect(() => parseMidi(new TextEncoder().encode('not a midi').buffer as ArrayBuffer, 'x.mid')).toThrow(
      ImportError,
    )
  })

  test('a drums-only file throws ImportError', () => {
    const midi = new Midi()
    const drums = midi.addTrack()
    drums.channel = 9
    drums.addNote({ midi: 38, time: 0, duration: 0.1 })
    drums.addNote({ midi: 42, time: 0.5, duration: 0.1 })
    expect(() => parseMidi(toBuffer(midi), 'drums.mid')).toThrow(ImportError)
  })
})
