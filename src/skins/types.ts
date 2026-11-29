import type { KeyboardLayout } from '@/lib/keyboardLayout'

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
}

export interface Skin {
  id: SkinId
  name: string
  paintKeyboard(input: KeyboardPaintInput): void
}
