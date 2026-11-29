import { isBlackKey, MIDI_MAX, MIDI_MIN } from './pitch'

export interface KeyRect {
  midi: number
  x: number
  w: number
  black: boolean
}

export interface KeyboardLayout {
  low: number
  high: number
  width: number
  whiteW: number
  blackW: number
  keys: KeyRect[] // keys[midi - low]
}

const BLACK_HEIGHT_FRAC = 0.62
const BLACK_WIDTH_FRAC = 0.58

export function computeLayout(low: number, high: number, width: number): KeyboardLayout {
  const keys: KeyRect[] = new Array(high - low + 1)
  let whiteCount = 0
  for (let m = low; m <= high; m++) if (!isBlackKey(m)) whiteCount++
  const whiteW = width / whiteCount
  const blackW = BLACK_WIDTH_FRAC * whiteW
  let whiteIndex = 0
  for (let m = low; m <= high; m++) {
    if (isBlackKey(m)) {
      keys[m - low] = { midi: m, x: whiteIndex * whiteW - blackW / 2, w: blackW, black: true }
    } else {
      keys[m - low] = { midi: m, x: whiteIndex * whiteW, w: whiteW, black: false }
      whiteIndex++
    }
  }
  return { low, high, width, whiteW, blackW, keys }
}

export function keyRect(layout: KeyboardLayout, midi: number): KeyRect | undefined {
  if (midi < layout.low || midi > layout.high) return undefined
  return layout.keys[midi - layout.low]
}

export function keyAt(layout: KeyboardLayout, x: number, yFrac: number): number | undefined {
  if (x < 0 || x >= layout.width) return undefined
  if (yFrac <= BLACK_HEIGHT_FRAC) {
    for (const k of layout.keys) {
      if (k.black && x >= k.x && x < k.x + k.w) return k.midi
    }
  }
  const whiteIndex = Math.min(
    Math.floor(x / layout.whiteW),
    layout.keys.filter((k) => !k.black).length - 1,
  )
  let seen = -1
  for (const k of layout.keys) {
    if (!k.black && ++seen === whiteIndex) return k.midi
  }
  return undefined
}

// Range edges always move outward: low snaps to the nearest white key strictly
// below, high to the nearest white key strictly above.
export function snapRange(low: number, high: number): { low: number; high: number } {
  let l = Math.round(low) - 1
  while (l >= MIDI_MIN && isBlackKey(l)) l--
  if (l < MIDI_MIN) l = MIDI_MIN
  let h = Math.round(high) + 1
  while (h <= MIDI_MAX && isBlackKey(h)) h++
  if (h > MIDI_MAX) h = MIDI_MAX
  return { low: l, high: h }
}
