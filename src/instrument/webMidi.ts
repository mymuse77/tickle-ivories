import { create } from 'zustand'
import { instrument } from './instrument'

export type MidiStatus = 'unsupported' | 'idle' | 'pending' | 'denied' | 'ready'

export const useMidi = create<{ status: MidiStatus; inputs: string[] }>(() => ({
  status: typeof navigator !== 'undefined' && !navigator.requestMIDIAccess ? 'unsupported' : 'idle',
  inputs: [],
}))

export function parseMidiMessage(
  data: Uint8Array,
): { type: 'on' | 'off'; midi: number; velocity: number } | null {
  // TODO: sustain pedal (CC 64) is ignored for now
  if (data.length < 3) return null
  const status = data[0] & 0xf0
  const midi = data[1]
  const velocity = data[2]
  if (status === 0x90) {
    return velocity > 0
      ? { type: 'on', midi, velocity: velocity / 127 }
      : { type: 'off', midi, velocity: 0 }
  }
  if (status === 0x80) return { type: 'off', midi, velocity: 0 }
  return null
}

export async function connectMidi(): Promise<void> {
  if (!navigator.requestMIDIAccess) {
    useMidi.setState({ status: 'unsupported' })
    return
  }
  useMidi.setState({ status: 'pending' })
  let access: MIDIAccess
  try {
    access = await navigator.requestMIDIAccess()
  } catch {
    useMidi.setState({ status: 'denied' })
    return
  }
  const scan = () => {
    const names: string[] = []
    for (const input of access.inputs.values()) {
      names.push(input.name ?? input.id)
      input.onmidimessage = (e: MIDIMessageEvent) => {
        if (!e.data) return
        const m = parseMidiMessage(e.data)
        if (!m) return
        if (m.type === 'on') instrument.noteOn(m.midi, m.velocity, 'midi')
        else instrument.noteOff(m.midi, 'midi')
      }
    }
    useMidi.setState({ status: 'ready', inputs: names })
  }
  scan()
  access.onstatechange = scan
}

export function autoConnectMidi(): void {
  try {
    void navigator.permissions
      ?.query({ name: 'midi' as PermissionName })
      .then((p) => {
        if (p.state === 'granted') void connectMidi()
      })
      .catch(() => {})
  } catch {
    // permissions API missing or 'midi' unknown — stay idle until the user clicks
  }
}
