import { audio } from '@/audio/engine'
import { MIDI_MAX, MIDI_MIN } from '@/lib/pitch'

export type NoteSource = 'pointer' | 'keyboard' | 'midi'

export interface NoteEvent {
  type: 'on' | 'off'
  midi: number
  velocity: number
  source: NoteSource
  time: number
}

type Listener = (e: NoteEvent) => void
const listeners = new Set<Listener>()

function emit(e: NoteEvent): void {
  for (const fn of listeners) fn(e)
}

export const instrument = {
  noteOn(midi: number, velocity: number, source: NoteSource): void {
    if (midi < MIDI_MIN || midi > MIDI_MAX) return
    if (!audio.ready) void audio.init()
    audio.noteOn(midi, velocity, source)
    emit({ type: 'on', midi, velocity, source, time: performance.now() })
  },

  noteOff(midi: number, source: NoteSource): void {
    if (midi < MIDI_MIN || midi > MIDI_MAX) return
    audio.noteOff(midi, source)
    emit({ type: 'off', midi, velocity: 0, source, time: performance.now() })
  },

  subscribe(fn: Listener): () => void {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },
}
