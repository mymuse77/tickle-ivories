import type { KeyboardLayout } from '@/lib/keyboardLayout'
import type { ComboFrame } from '@/practice/comboFx'
import type { Hand } from '@/songs/hands'

export type SkinId = 'classic' | 'minecraft'

export interface SkinColors {
  bg: string
  surface1: string
  text: string
  muted: string
  faint: string
  rh: string
  lh: string
  ok: string
  bad: string
  felt: string
  line: string
}

export interface KeyboardPaintInput {
  ctx: CanvasRenderingContext2D
  width: number
  height: number
  layout: KeyboardLayout
  nowMs: number
  colors: SkinColors
  hints: boolean
  octaveShift: number
  waitingKeys?: ReadonlyMap<number, Hand>
}

export interface HighwayNote {
  x: number
  w: number
  top: number
  bottom: number // y of the note start
  hand: Hand
  black: boolean
  state: 0 | 1 | 2
  active: boolean
}

export interface LightColumn {
  x: number
  y: number
  w: number
  hand: Hand
  age: number // 0..1
}

export interface Spark {
  x: number
  y: number
  size: number
  hand: Hand
  life: number // 1..0
}

export interface Ripple {
  x: number
  y: number
  w: number
  hand: Hand
  age: number // 0..1
}

export interface EdgeMarker {
  side: 'left' | 'right'
  y: number
  hand: Hand
}

export interface HighwayGroundInput {
  ctx: CanvasRenderingContext2D
  width: number
  height: number
  layout?: KeyboardLayout
  laneCount?: number
  colors: SkinColors
}

export interface HighwayPaintInput extends HighwayGroundInput {
  backdrop?: HTMLCanvasElement
  combo?: ComboFrame
  nowMs: number
  notes: HighwayNote[]
  columns: LightColumn[]
  sparks: Spark[]
  ripples: Ripple[]
  edges: EdgeMarker[]
  waiting: boolean
  loop?: { yA: number | null; yB: number | null }
}

export interface Skin {
  id: SkinId
  name: string
  paintKeyboard(input: KeyboardPaintInput): void
  paintGround(input: HighwayGroundInput): void
  paintHighway(input: HighwayPaintInput): void
}
