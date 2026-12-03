import { keyLights } from '@/instrument/keyLights'
import { keyHintForMidi } from '@/instrument/computerKeyboard'
import { midiToName } from '@/lib/pitch'
import { withAlpha as alpha } from '../color'
import type { KeyboardPaintInput } from '../types'
import { tilePattern } from './textures'

const FELT_H = 5
const BLACK_H_FRAC = 0.62
const LABEL_COLOR = '#6b665c'
const HINT_WHITE = '#6f6b5f'
const HINT_BLACK = '#9da1ad'
const FONT = `'Pixelify Sans Variable', 'PingFang SC', 'Microsoft YaHei', sans-serif`

export function paintKeyboard(input: KeyboardPaintInput): void {
  const { ctx, width, height, layout, nowMs, colors, hints, octaveShift, waitingKeys } = input
  ctx.imageSmoothingEnabled = false
  const keyTop = FELT_H
  const keyH = height - keyTop
  const blackH = keyH * BLACK_H_FRAC

  ctx.fillStyle = colors.bg
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = colors.felt
  ctx.fillRect(0, 0, width, FELT_H)

  interface Lit {
    x: number
    w: number
    color: string
    strength: number
  }
  const lit: Lit[] = []

  const bevel = (x: number, y: number, w: number, h: number, lightA: number, darkA: number) => {
    ctx.fillStyle = `rgba(255, 255, 255, ${lightA})`
    ctx.fillRect(x, y, w, 2)
    ctx.fillRect(x, y, 2, h)
    ctx.fillStyle = `rgba(0, 0, 0, ${darkA})`
    ctx.fillRect(x, y + h - 2, w, 2)
    ctx.fillRect(x + w - 2, y, 2, h)
  }

  const flatWash = (x: number, y: number, w: number, h: number, color: string, a: number) => {
    ctx.fillStyle = alpha(color, a)
    ctx.fillRect(x, y, w, h)
  }

  for (const k of layout.keys) {
    if (k.black) continue
    const w = k.w - 2
    const state = keyLights.get(k.midi, nowMs)
    const light = state.color ? colors[state.color] : null
    const y = keyTop + (state.down ? 3 : 0)
    const h = keyH - (state.down ? 3 : 0)

    ctx.save()
    ctx.translate(Math.round(k.x), Math.round(y))
    ctx.fillStyle = tilePattern(ctx, 'quartz', 3)
    ctx.fillRect(0, 0, Math.round(w), Math.round(h))
    ctx.restore()
    // 2 px gap between keys shows the ground
    ctx.fillStyle = colors.line
    ctx.fillRect(Math.round(k.x + w), keyTop, 2, keyH)

    bevel(Math.round(k.x), Math.round(y), Math.round(w), Math.round(h), 0.55, 0.22)

    if (state.down) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)'
      ctx.fillRect(Math.round(k.x), Math.round(y), Math.round(w), 3)
      if (light) {
        flatWash(Math.round(k.x), Math.round(y), Math.round(w), Math.round(h), light, 0.45)
        lit.push({ x: k.x, w, color: light, strength: 1 })
      }
    }
    if (state.flash > 0 && state.flashColor) {
      const fc = colors[state.flashColor]
      const a = Math.round(state.flash * 4) / 4
      flatWash(Math.round(k.x), Math.round(y), Math.round(w), Math.round(h), fc, 0.5 * a)
      if (!state.down) lit.push({ x: k.x, w, color: fc, strength: a })
    }
  }

  for (const k of layout.keys) {
    if (!k.black) continue
    const state = keyLights.get(k.midi, nowMs)
    const light = state.color ? colors[state.color] : null
    const x = Math.round(k.x)
    const w = Math.round(k.w)

    ctx.save()
    ctx.translate(x, keyTop)
    ctx.fillStyle = tilePattern(ctx, 'obsidian', 3)
    ctx.fillRect(0, 0, w, Math.round(blackH))
    ctx.restore()

    bevel(x, keyTop, w, Math.round(blackH), 0.14, 0.5)
    ctx.strokeStyle = colors.line
    ctx.lineWidth = 1
    ctx.strokeRect(x + 0.5, keyTop + 0.5, w - 1, Math.round(blackH) - 1)

    if (state.down && light) {
      flatWash(x, keyTop, w, Math.round(blackH), light, 0.6)
      lit.push({ x: k.x, w: k.w, color: light, strength: 1 })
    }
    if (state.flash > 0 && state.flashColor) {
      const fc = colors[state.flashColor]
      const a = Math.round(state.flash * 4) / 4
      flatWash(x, keyTop, w, Math.round(blackH), fc, 0.5 * a)
      if (!state.down) lit.push({ x: k.x, w: k.w, color: fc, strength: a })
    }
  }

  for (const l of lit) {
    ctx.fillStyle = alpha(l.color, l.strength)
    ctx.fillRect(Math.round(l.x), 0, Math.round(l.w), FELT_H)
  }

  if (waitingKeys?.size) {
    for (const k of layout.keys) {
      const hand = waitingKeys.get(k.midi)
      if (!hand) continue
      const size = Math.max(3, Math.min(9, Math.round(k.w * 0.35)))
      const x = Math.round(k.x + (k.w - size) / 2)
      const y = keyTop + 14 - Math.floor(size / 2)
      ctx.fillStyle = colors.bg
      ctx.fillRect(x - 1, y - 1, size + 2, size + 2)
      ctx.fillStyle = colors[hand]
      ctx.fillRect(x, y, size, size)
    }
  }

  const showLabel = layout.whiteW >= 13
  const showHints = hints && layout.whiteW >= 22
  if (showLabel || showHints) {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
  }
  if (showLabel) {
    ctx.font = `10px ${FONT}`
    ctx.fillStyle = LABEL_COLOR
    for (const k of layout.keys) {
      if (!k.black && k.midi % 12 === 0) {
        ctx.fillText(midiToName(k.midi), k.x + k.w / 2, height - 6)
      }
    }
  }
  if (showHints) {
    ctx.font = `10px ${FONT}`
    for (const k of layout.keys) {
      const hint = keyHintForMidi(k.midi, octaveShift)
      if (!hint) continue
      if (k.black) {
        ctx.fillStyle = HINT_BLACK
        ctx.fillText(hint, k.x + k.w / 2, keyTop + blackH - 6)
      } else {
        ctx.fillStyle = HINT_WHITE
        ctx.fillText(hint, k.x + k.w / 2, height - 18)
      }
    }
  }
}
