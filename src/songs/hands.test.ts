import { describe, expect, it } from 'vitest'
import { assignHands, defaultHandConfig, type HandConfig } from './hands'
import type { Song, SongNote } from './types'

function makeSong(trackMidis: number[][]): Song {
  const notes: SongNote[] = []
  const tracks = trackMidis.map((midis, track) => {
    for (const midi of midis) {
      notes.push({ midi, time: 0, duration: 1, velocity: 0.8, track })
    }
    return {
      name: `t${track}`,
      noteCount: midis.length,
      avgPitch: midis.length ? midis.reduce((a, b) => a + b, 0) / midis.length : 0,
    }
  })
  return {
    id: 'test', title: 'test', source: 'builtin', kind: 'midi', bpm: 120,
    duration: 1, notes, tracks, createdAt: 0,
  }
}

describe('defaultHandConfig', () => {
  it('uses track mode when 2+ tracks have notes, highest avgPitch is rh', () => {
    const song = makeSong([[72, 76], [48, 52]])
    expect(defaultHandConfig(song)).toEqual({ mode: 'track', rhTrack: 0, lhTrack: 1 })
  })

  it('picks hands by avgPitch regardless of track order', () => {
    const song = makeSong([[48], [72], []])
    expect(defaultHandConfig(song)).toEqual({ mode: 'track', rhTrack: 1, lhTrack: 0 })
  })

  it('falls back to pitch split for a single-track song', () => {
    expect(defaultHandConfig(makeSong([[60, 70]]))).toEqual({ mode: 'pitch', split: 60 })
    expect(defaultHandConfig(makeSong([[]]))).toEqual({ mode: 'pitch', split: 60 })
  })
})

describe('assignHands', () => {
  it('assigns by track and routes other tracks to the nearer hand', () => {
    const song = makeSong([[72], [48], [71]])
    const cfg: HandConfig = { mode: 'track', rhTrack: 0, lhTrack: 1 }
    expect(assignHands(song, cfg)).toEqual(['rh', 'lh', 'rh'])
    const songLow = makeSong([[72], [48], [49]])
    expect(assignHands(songLow, cfg)).toEqual(['rh', 'lh', 'lh'])
  })

  it('pitch mode splits at the boundary', () => {
    const song = makeSong([[59, 60, 61]])
    expect(assignHands(song, { mode: 'pitch', split: 60 })).toEqual(['lh', 'rh', 'rh'])
  })
})
