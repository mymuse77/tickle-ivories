export const MIDI_MIN = 21
export const MIDI_MAX = 108

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const BLACK = new Set([1, 3, 6, 8, 10])

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

export function midiToName(midi: number): string {
  return `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`
}

export function isBlackKey(midi: number): boolean {
  return BLACK.has(midi % 12)
}

export function clampMidi(midi: number): number {
  return Math.min(MIDI_MAX, Math.max(MIDI_MIN, Math.round(midi)))
}
