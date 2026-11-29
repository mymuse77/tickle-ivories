import { describe, expect, test } from 'vitest'
import type { Song } from '@/songs/types'
import { resolveHandConfig, useSettings } from './settings'

const SONG: Song = {
  id: 'test-song',
  title: 't',
  source: 'upload',
  kind: 'midi',
  bpm: 120,
  duration: 2,
  notes: [
    { midi: 60, time: 0, duration: 1, velocity: 0.8, track: 0 },
    { midi: 48, time: 0, duration: 1, velocity: 0.6, track: 1 },
  ],
  tracks: [
    { name: 'a', noteCount: 1, avgPitch: 60 },
    { name: 'b', noteCount: 1, avgPitch: 48 },
  ],
  createdAt: 0,
}

const ONE_TRACK: Song = { ...SONG, id: 'one-track', tracks: [{ name: 'a', noteCount: 2, avgPitch: 55 }] }

describe('resolveHandConfig', () => {
  test('returns a valid saved config', () => {
    useSettings.getState().setHandConfig(SONG.id, { mode: 'track', rhTrack: 1, lhTrack: 0 })
    expect(resolveHandConfig(SONG)).toEqual({ mode: 'track', rhTrack: 1, lhTrack: 0 })
    useSettings.getState().clearSong(SONG.id)
  })

  test('falls back when a saved track index is out of range', () => {
    useSettings.getState().setHandConfig(SONG.id, { mode: 'track', rhTrack: 0, lhTrack: 7 })
    expect(resolveHandConfig(SONG)).toEqual({ mode: 'track', rhTrack: 0, lhTrack: 1 })
    useSettings.getState().setHandConfig(ONE_TRACK.id, { mode: 'track', rhTrack: 0, lhTrack: 1 })
    expect(resolveHandConfig(ONE_TRACK)).toEqual({ mode: 'pitch', split: 60 })
    useSettings.getState().clearSong(SONG.id)
    useSettings.getState().clearSong(ONE_TRACK.id)
  })
})
