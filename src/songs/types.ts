export interface SongNote {
  midi: number
  time: number
  duration: number
  velocity: number
  track: number
} // seconds at 1x

export interface SongTrack {
  name: string
  noteCount: number
  avgPitch: number
}

export interface Song {
  id: string
  title: string
  source: 'builtin' | 'upload'
  kind: 'midi' | 'audio'
  bpm: number | null
  duration: number // seconds
  notes: SongNote[] // sorted by time, then midi
  tracks: SongTrack[]
  createdAt: number
  audio?: Blob
}
