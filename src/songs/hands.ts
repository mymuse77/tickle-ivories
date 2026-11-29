import type { Song } from './types'

export type Hand = 'rh' | 'lh'

export type HandConfig =
  | { mode: 'track'; rhTrack: number; lhTrack: number }
  | { mode: 'pitch'; split: number }

export function defaultHandConfig(song: Song): HandConfig {
  const sounding = song.tracks
    .map((t, index) => ({ t, index }))
    .filter((x) => x.t.noteCount > 0)
  if (sounding.length >= 2) {
    let rh = sounding[0]
    let lh = sounding[0]
    for (const x of sounding) {
      if (x.t.avgPitch > rh.t.avgPitch) rh = x
      if (x.t.avgPitch < lh.t.avgPitch) lh = x
    }
    return { mode: 'track', rhTrack: rh.index, lhTrack: lh.index }
  }
  return { mode: 'pitch', split: 60 }
}

export function assignHands(song: Song, cfg: HandConfig): Hand[] {
  if (cfg.mode === 'pitch') {
    return song.notes.map((n) => (n.midi >= cfg.split ? 'rh' : 'lh'))
  }
  const rhAvg = song.tracks[cfg.rhTrack]?.avgPitch ?? 0
  const lhAvg = song.tracks[cfg.lhTrack]?.avgPitch ?? 0
  return song.notes.map((n) => {
    if (n.track === cfg.rhTrack) return 'rh'
    if (n.track === cfg.lhTrack) return 'lh'
    const avg = song.tracks[n.track]?.avgPitch ?? n.midi
    return Math.abs(avg - rhAvg) <= Math.abs(avg - lhAvg) ? 'rh' : 'lh'
  })
}
