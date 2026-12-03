import { create } from 'zustand'
import { instrument } from './instrument'

const LOWER_ROW: Record<string, number> = {
  KeyZ: 48, KeyS: 49, KeyX: 50, KeyD: 51, KeyC: 52, KeyV: 53, KeyG: 54,
  KeyB: 55, KeyH: 56, KeyN: 57, KeyJ: 58, KeyM: 59, Comma: 60, KeyL: 61,
  Period: 62, Semicolon: 63, Slash: 64,
}

const UPPER_ROW: Record<string, number> = {
  KeyQ: 60, Digit2: 61, KeyW: 62, Digit3: 63, KeyE: 64, KeyR: 65, Digit5: 66,
  KeyT: 67, Digit6: 68, KeyY: 69, Digit7: 70, KeyU: 71, KeyI: 72, Digit9: 73,
  KeyO: 74, Digit0: 75, KeyP: 76, BracketLeft: 77, Equal: 78, BracketRight: 79,
}

const BASE: Record<string, number> = { ...LOWER_ROW, ...UPPER_ROW }

const CODE_LABEL: Record<string, string> = {
  Comma: ',', Period: '.', Semicolon: ';', Slash: '/',
  BracketLeft: '[', BracketRight: ']', Equal: '=',
}

const MIN_SHIFT = -2
const MAX_SHIFT = 2
const VELOCITY = 0.8

export const useOctaveShift = create<{ shift: number }>(() => ({ shift: 0 }))

export function keyHintForMidi(midi: number, shift: number): string | undefined {
  const base = midi - shift * 12
  for (const row of [UPPER_ROW, LOWER_ROW]) {
    for (const [code, m] of Object.entries(row)) {
      if (m === base) return CODE_LABEL[code] ?? code.replace(/^Key|^Digit/, '')
    }
  }
  return undefined
}

export function attachComputerKeyboard(): () => void {
  const heldByCode = new Map<string, number>()

  const releaseAll = () => {
    for (const midi of heldByCode.values()) instrument.noteOff(midi, 'keyboard')
    heldByCode.clear()
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.isComposing || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    const target = e.target
    if (target instanceof HTMLElement && (
      target.isContentEditable || target.closest('input:not([type="range"]), select, textarea')
    )) return
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      if (target instanceof HTMLInputElement && target.type === 'range') return
      const delta = e.code === 'ArrowLeft' ? -1 : 1
      const next = Math.min(MAX_SHIFT, Math.max(MIN_SHIFT, useOctaveShift.getState().shift + delta))
      if (next !== useOctaveShift.getState().shift) useOctaveShift.setState({ shift: next })
      releaseAll()
      e.preventDefault()
      return
    }
    const base = BASE[e.code]
    if (base === undefined) return
    e.preventDefault()
    if (heldByCode.has(e.code)) return
    const midi = base + useOctaveShift.getState().shift * 12
    heldByCode.set(e.code, midi)
    instrument.noteOn(midi, VELOCITY, 'keyboard')
  }

  const onKeyUp = (e: KeyboardEvent) => {
    const midi = heldByCode.get(e.code)
    if (midi === undefined) return
    heldByCode.delete(e.code)
    instrument.noteOff(midi, 'keyboard')
  }

  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', releaseAll)
  return () => {
    releaseAll()
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    window.removeEventListener('blur', releaseAll)
  }
}
