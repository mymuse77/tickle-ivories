import { Midi } from '@tonejs/midi'
import { MIDI_MAX, MIDI_MIN } from '@/lib/pitch'
import type { Song, SongNote, SongTrack } from './types'

export class ImportError extends Error {} // message is user-facing Chinese

const baseName = (fileName: string) => fileName.replace(/\.[^.]+$/, '')

export function parseMidi(data: ArrayBuffer, fileName: string): Song {
  let midi: Midi
  try {
    midi = new Midi(data)
  } catch {
    throw new ImportError('无法解析这个 MIDI 文件')
  }

  const kept = midi.tracks.filter(
    (t) => t.notes.length > 0 && !t.instrument.percussion && t.channel !== 9,
  )
  const notes: SongNote[] = []
  const tracks: SongTrack[] = []
  kept.forEach((track, trackIndex) => {
    let count = 0
    let sum = 0
    for (const n of track.notes) {
      if (n.midi < MIDI_MIN || n.midi > MIDI_MAX) continue
      notes.push({
        midi: n.midi,
        time: n.time,
        duration: Math.max(0.03, n.duration),
        velocity: n.velocity,
        track: trackIndex,
      })
      count++
      sum += n.midi
    }
    tracks.push({
      name: track.name.trim() || track.instrument.name || `轨道 ${trackIndex + 1}`,
      noteCount: count,
      avgPitch: count ? sum / count : 0,
    })
  })
  if (!notes.length) throw new ImportError('这个 MIDI 文件里没有可弹奏的音符')
  notes.sort((a, b) => a.time - b.time || a.midi - b.midi)
  let duration = 0
  for (const n of notes) duration = Math.max(duration, n.time + n.duration)

  return {
    id: crypto.randomUUID(),
    title: midi.name.trim() || baseName(fileName),
    source: 'upload',
    kind: 'midi',
    bpm: Math.round(midi.header.tempos[0]?.bpm ?? 120),
    duration,
    notes,
    tracks,
    createdAt: Date.now(),
  }
}

export function parseAudio(file: File): Promise<Song> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const el = new Audio()
    el.onloadedmetadata = () => {
      URL.revokeObjectURL(url)
      if (!Number.isFinite(el.duration)) {
        reject(new ImportError('无法读取这个音频文件'))
        return
      }
      resolve({
        id: crypto.randomUUID(),
        title: baseName(file.name),
        source: 'upload',
        kind: 'audio',
        bpm: null,
        duration: el.duration,
        notes: [],
        tracks: [],
        createdAt: Date.now(),
        audio: file,
      })
    }
    el.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new ImportError('无法读取这个音频文件'))
    }
    el.src = url
  })
}

export async function importFile(file: File): Promise<Song> {
  const ext = file.name.toLowerCase().match(/\.[^.]+$/)?.[0] ?? ''
  if (ext === '.mid' || ext === '.midi') return parseMidi(await file.arrayBuffer(), file.name)
  if (ext === '.mp3' || ext === '.wav' || ext === '.ogg') return parseAudio(file)
  throw new ImportError('不支持的文件类型（支持 .mid .midi .mp3 .wav .ogg）')
}
