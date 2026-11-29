import type { Song, SongNote, SongTrack } from './types'

const SEMITONE: Record<string, number> = {
  C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11,
}

const NOTE_GAP = 0.05

export interface ParsedNote {
  midi: number
  time: number
  duration: number
}

export interface ParsedMelody {
  notes: ParsedNote[]
  end: number // total beats * beat length
}

function pitchToMidi(p: string): number {
  const m = /^([A-G]#?)(-?\d+)$/.exec(p)
  if (!m || SEMITONE[m[1]] === undefined) throw new Error(`bad pitch "${p}"`)
  return (Number(m[2]) + 1) * 12 + SEMITONE[m[1]]
}

export function parseMelody(src: string, bpm: number): ParsedMelody {
  const beat = 60 / bpm
  const notes: ParsedNote[] = []
  let cursor = 0
  for (const token of src.split(/\s+/)) {
    if (!token || token === '|') continue
    const [body, beatsStr] = token.split(':')
    const beats = beatsStr === undefined ? 1 : Number(beatsStr)
    if (body !== 'R') {
      for (const p of body.split('+')) {
        notes.push({ midi: pitchToMidi(p), time: cursor * beat, duration: beats * beat - NOTE_GAP })
      }
    }
    cursor += beats
  }
  return { notes, end: cursor * beat }
}

function makeSong(id: string, title: string, bpm: number, rh: string, lh: string): Song {
  const notes: SongNote[] = []
  const tracks: SongTrack[] = [
    { name: '右手', noteCount: 0, avgPitch: 0 },
    { name: '左手', noteCount: 0, avgPitch: 0 },
  ]
  let duration = 0
  const parts = [
    { track: 0, src: rh, velocity: 0.8 },
    { track: 1, src: lh, velocity: 0.6 },
  ]
  for (const part of parts) {
    const parsed = parseMelody(part.src, bpm)
    duration = Math.max(duration, parsed.end)
    let sum = 0
    for (const n of parsed.notes) {
      notes.push({ midi: n.midi, time: n.time, duration: n.duration, velocity: part.velocity, track: part.track })
      sum += n.midi
    }
    tracks[part.track].noteCount = parsed.notes.length
    tracks[part.track].avgPitch = parsed.notes.length ? sum / parsed.notes.length : 0
  }
  notes.sort((a, b) => a.time - b.time || a.midi - b.midi)
  return { id, title, source: 'builtin', kind: 'midi', bpm, duration, notes, tracks, createdAt: 0 }
}

// TODO: 《温布进行曲》(Masquerade) is a copyrighted track, so its notes are not bundled. Upload its MIDI and use "设为默认" in the library instead.
export const BUILTIN_SONGS: Song[] = [
  makeSong(
    'builtin-twinkle',
    '小星星',
    100,
    'C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2 | G4 G4 F4 F4 | E4 E4 D4:2 | G4 G4 F4 F4 | E4 E4 D4:2 | C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2',
    'C3:2 C3:2 | F3:2 C3:2 | F3:2 C3:2 | G3:2 C3:2 | C3:2 F3:2 | C3:2 G3:2 | C3:2 F3:2 | C3:2 G3:2 | C3:2 C3:2 | F3:2 C3:2 | F3:2 C3:2 | G3:2 C3:2',
  ),
  makeSong(
    'builtin-ode',
    '欢乐颂',
    120,
    'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:1.5 D4:0.5 D4:2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:0.5 C4:2 | D4 D4 E4 C4 | D4 E4:0.5 F4:0.5 E4 C4 | D4 E4:0.5 F4:0.5 E4 D4 | C4 D4 G3:2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:0.5 C4:2',
    'C3:4 | G3:4 | C3:4 | G3:4 | C3:4 | G3:4 | C3:4 | G3:2 C3:2 | G3:4 | G3:4 | G3:4 | C3:2 R:2 | C3:4 | G3:4 | C3:4 | G3:2 C3:2',
  ),
  makeSong(
    'builtin-canon',
    '卡农（片段）',
    96,
    'F#5:2 E5:2 D5:2 C#5:2 | B4:2 A4:2 B4:2 C#5:2 | D5:2 C#5:2 B4:2 A4:2 | G4:2 F#4:2 G4:2 E4:2 | D4 F#4 A4 G4 F#4 D4 F#4 E4 | D4 B3 D4 A4 G4 B4 A4 G4 | D4+F#4+A4:4',
    'D3:2 A3:2 B3:2 F#3:2 | G3:2 D3:2 G3:2 A3:2 | D3:2 A3:2 B3:2 F#3:2 | G3:2 D3:2 G3:2 A3:2 | D3:2 A3:2 B3:2 F#3:2 | G3:2 D3:2 G3:2 A3:2 | D3:4',
  ),
]
