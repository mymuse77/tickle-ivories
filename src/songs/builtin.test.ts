import { describe, expect, it } from 'vitest'
import { BUILTIN_SONGS, parseMelody } from './builtin'

describe('parseMelody', () => {
  it('defaults to one beat per note', () => {
    const { notes } = parseMelody('C4 D4', 120)
    expect(notes).toHaveLength(2)
    expect(notes[0]).toMatchObject({ midi: 60, time: 0 })
    expect(notes[1].time).toBeCloseTo(0.5)
    expect(notes[0].duration).toBeCloseTo(0.45)
  })

  it('honours fractional beats', () => {
    const { notes, end } = parseMelody('C4:1.5 D4:0.5', 120)
    expect(notes[0].duration).toBeCloseTo(0.75 - 0.05)
    expect(notes[1].time).toBeCloseTo(0.75)
    expect(end).toBeCloseTo(1)
  })

  it('skips rests but advances time', () => {
    const { notes } = parseMelody('C4 R D4', 120)
    expect(notes).toHaveLength(2)
    expect(notes[1].time).toBeCloseTo(1)
  })

  it('expands chords into notes sharing a start', () => {
    const { notes } = parseMelody('C4+E4+G4', 120)
    expect(notes.map((n) => n.midi)).toEqual([60, 64, 67])
    expect(notes.every((n) => n.time === 0)).toBe(true)
  })

  it('ignores bar markers', () => {
    expect(parseMelody('C4 | D4', 120).notes).toHaveLength(2)
  })
})

describe('BUILTIN_SONGS', () => {
  const byId = Object.fromEntries(BUILTIN_SONGS.map((s) => [s.id, s]))

  it('twinkle: 66 notes, 28.8 s', () => {
    expect(byId['builtin-twinkle'].notes).toHaveLength(66)
    expect(byId['builtin-twinkle'].duration).toBeCloseTo(28.8)
  })

  it('ode: 80 notes, 32 s', () => {
    expect(byId['builtin-ode'].notes).toHaveLength(80)
    expect(byId['builtin-ode'].duration).toBeCloseTo(32)
  })

  it('canon: 60 notes, 32.5 s, final RH chord shares one start', () => {
    const canon = byId['builtin-canon']
    expect(canon.notes).toHaveLength(60)
    expect(canon.duration).toBeCloseTo(32.5)
    const rh = canon.notes.filter((n) => n.track === 0)
    const last3 = rh.slice(-3)
    expect(new Set(last3.map((n) => n.time)).size).toBe(1)
  })

  it('every song: sorted, midi in 48..79, exactly 2 tracks', () => {
    for (const song of BUILTIN_SONGS) {
      expect(song.tracks).toHaveLength(2)
      for (let i = 1; i < song.notes.length; i++) {
        const a = song.notes[i - 1]
        const b = song.notes[i]
        expect(b.time > a.time || (b.time === a.time && b.midi >= a.midi)).toBe(true)
      }
      for (const n of song.notes) {
        expect(n.midi).toBeGreaterThanOrEqual(48)
        expect(n.midi).toBeLessThanOrEqual(79)
      }
    }
  })
})
