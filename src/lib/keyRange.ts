export interface KeyRange {
  low: number
  high: number
}

export const MIN_WHITE = 14
export const MAX_WHITE = 52
const WHITE_TOTAL = 52

// A0 = 0 … C8 = 51
const WHITE_MIDIS = [
  21, 23, 24, 26, 28, 29, 31, 33, 35, 36, 38, 40, 41, 43, 45, 47, 48, 50, 52, 53, 55, 57, 59, 60, 62,
  64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84, 86, 88, 89, 91, 93, 95, 96, 98, 100, 101, 103,
  105, 107, 108,
]

export const FULL_RANGE: KeyRange = { low: 21, high: 108 }

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

export function whiteIndex(midi: number): number {
  let lo = 0
  let hi = WHITE_MIDIS.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (WHITE_MIDIS[mid] < midi) lo = mid + 1
    else hi = mid
  }
  // lower_bound: first white >= midi; black keys land on the white just below
  if (WHITE_MIDIS[lo] > midi) return lo - 1
  return lo
}

export function midiOfWhite(index: number): number {
  return WHITE_MIDIS[clamp(index, 0, WHITE_TOTAL - 1)]
}

function indices(r: KeyRange): [number, number] {
  return [whiteIndex(r.low), whiteIndex(r.high)]
}

export function panRange(r: KeyRange, deltaWhite: number): KeyRange {
  const [lo, hi] = indices(r)
  const size = hi - lo + 1
  const nLo = clamp(lo + deltaWhite, 0, WHITE_TOTAL - size)
  return { low: midiOfWhite(nLo), high: midiOfWhite(nLo + size - 1) }
}

export function zoomRange(r: KeyRange, newWhiteCount: number, anchor: number): KeyRange {
  const [lo, hi] = indices(r)
  const size = hi - lo + 1
  const count = clamp(Math.round(newWhiteCount), MIN_WHITE, MAX_WHITE)
  const anchorIdx = lo + clamp(anchor, 0, 1) * (size - 1)
  const nLo = clamp(Math.round(anchorIdx - clamp(anchor, 0, 1) * (count - 1)), 0, WHITE_TOTAL - count)
  return { low: midiOfWhite(nLo), high: midiOfWhite(nLo + count - 1) }
}

export function fitRange(minMidi: number, maxMidi: number, pad = 2): KeyRange {
  let lo = whiteIndex(minMidi) - pad
  let hi = whiteIndex(maxMidi) + pad
  let size = hi - lo + 1
  if (size >= WHITE_TOTAL) return FULL_RANGE
  if (size < MIN_WHITE) {
    size = MIN_WHITE
    const mid = (lo + hi) / 2
    lo = Math.round(mid - (size - 1) / 2)
    hi = lo + size - 1
  }
  if (lo < 0) {
    hi += -lo
    lo = 0
  }
  if (hi > WHITE_TOTAL - 1) {
    lo -= hi - (WHITE_TOTAL - 1)
    hi = WHITE_TOTAL - 1
  }
  lo = Math.max(0, lo)
  return { low: midiOfWhite(lo), high: midiOfWhite(hi) }
}

// ctrl+wheel zooms around the pointer, shift/deltaX pans 1 white key per 40 px
export function attachRangeWheel(
  el: HTMLElement,
  getRange: () => KeyRange,
  setRange: (r: KeyRange) => void,
): () => void {
  const onWheel = (e: WheelEvent) => {
    if (e.ctrlKey) {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      const anchor = rect.width ? (e.clientX - rect.left) / rect.width : 0.5
      const r = getRange()
      const size = whiteIndex(r.high) - whiteIndex(r.low) + 1
      setRange(zoomRange(r, size + Math.sign(e.deltaY) * 4, anchor))
    } else if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      e.preventDefault()
      const d = e.shiftKey ? e.deltaY || e.deltaX : e.deltaX
      const steps = Math.round(d / 40)
      if (steps) setRange(panRange(getRange(), steps))
    }
  }
  el.addEventListener('wheel', onWheel, { passive: false })
  return () => el.removeEventListener('wheel', onWheel)
}
