import { keyLights } from '@/instrument/keyLights'
import { keyHintForMidi } from '@/instrument/computerKeyboard'
import { midiToName } from '@/lib/pitch'
import { mix, withAlpha as alpha } from '../color'
import type { KeyboardPaintInput } from '../types'

const FELT_H = 5
const BLACK_H_FRAC = 0.62
const WHITE_TOP = '#f6f2e9'
const WHITE_BOTTOM = '#e4dfd3'
const WHITE_LIP = '#c9c3b5'
const BLACK_TOP = '#2a2d36'
const BLACK_BOTTOM = '#0b0c10'
const BLACK_EDGE = 'rgba(69, 74, 88, 0.6)'
const BLACK_BEVEL = '#3a3e4a'
const LABEL_COLOR = '#8b8778'
const HINT_WHITE = '#6f6b5f'
const HINT_BLACK = '#9da1ad'
const FONT = `'Figtree Variable', 'PingFang SC', 'Microsoft YaHei', sans-serif`

export function paintKeyboard(input: KeyboardPaintInput): void {
  const { ctx, width, height, layout, nowMs, colors, hints, octaveShift, waitingKeys } = input
  const keyTop = FELT_H
  const keyH = height - keyTop
  const blackH = keyH * BLACK_H_FRAC

  ctx.fillStyle = colors.bg
  ctx.fillRect(0, 0, width, height)

  ctx.fillStyle = colors.felt
  ctx.fillRect(0, 0, width, FELT_H)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)'
  ctx.fillRect(0, FELT_H - 1, width, 1)

  interface Lit {
    x: number
    w: number
    color: string
    strength: number
  }
  const lit: Lit[] = []

  const wash = (x: number, w: number, y0: number, h: number, color: string, top: number, bottom: number) => {
    const g = ctx.createLinearGradient(0, y0, 0, y0 + h)
    g.addColorStop(0, alpha(color, top))
    g.addColorStop(1, alpha(color, bottom))
    ctx.fillStyle = g
    ctx.fillRect(x, y0, w, h)
  }

  for (const k of layout.keys) {
    if (k.black) continue
    const w = k.w - 1
    const state = keyLights.get(k.midi, nowMs)
    const light = state.color ? colors[state.color] : null

    const body = ctx.createLinearGradient(0, keyTop, 0, height)
    body.addColorStop(0, WHITE_TOP)
    body.addColorStop(1, WHITE_BOTTOM)
    ctx.fillStyle = body
    ctx.beginPath()
    ctx.roundRect(k.x, keyTop, w, keyH, [0, 0, 4, 4])
    ctx.fill()

    ctx.save()
    ctx.beginPath()
    ctx.roundRect(k.x, keyTop, w, keyH, [0, 0, 4, 4])
    ctx.clip()

    if (!state.down) {
      ctx.fillStyle = WHITE_LIP
      ctx.fillRect(k.x, height - 3, w, 3)
    }
    const shadowLen = state.down ? 24 : 14
    const shadow = ctx.createLinearGradient(0, keyTop, 0, keyTop + shadowLen)
    shadow.addColorStop(0, 'rgba(0, 0, 0, 0.28)')
    shadow.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = shadow
    ctx.fillRect(k.x, keyTop, w, shadowLen)

    if (state.down && light) {
      wash(k.x, w, keyTop, keyH, light, 0.3, 0.6)
      lit.push({ x: k.x, w, color: light, strength: 1 })
    }
    if (state.flash > 0 && state.flashColor) {
      const fc = colors[state.flashColor]
      wash(k.x, w, keyTop, keyH, fc, 0.3 * state.flash, 0.6 * state.flash)
      if (!state.down) lit.push({ x: k.x, w, color: fc, strength: state.flash })
    }
    const litColor = state.down && light ? light : state.flash > 0 && state.flashColor ? colors[state.flashColor] : null
    if (litColor) {
      const s = state.down ? 1 : state.flash
      ctx.globalCompositeOperation = 'lighter'
      const gg = ctx.createLinearGradient(0, keyTop, 0, keyTop + keyH * 0.35)
      gg.addColorStop(0, alpha(litColor, 0.35 * s))
      gg.addColorStop(1, alpha(litColor, 0))
      ctx.fillStyle = gg
      ctx.fillRect(k.x, keyTop, w, keyH * 0.35)
      ctx.globalCompositeOperation = 'source-over'
    }
    ctx.restore()
  }

  for (const k of layout.keys) {
    if (!k.black) continue
    const state = keyLights.get(k.midi, nowMs)
    const light = state.color ? colors[state.color] : null
    const bevelFrac = state.down ? 0.04 : 0.09

    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'
    ctx.fillRect(k.x - 1, keyTop, k.w + 2, blackH + 4)

    const top = state.down && light ? mix(BLACK_TOP, light, 0.7) : BLACK_TOP
    const bottom = state.down && light ? mix(BLACK_BOTTOM, light, 0.7) : BLACK_BOTTOM
    const body = ctx.createLinearGradient(0, keyTop, 0, keyTop + blackH)
    body.addColorStop(0, top)
    body.addColorStop(1, bottom)
    ctx.fillStyle = body
    ctx.fillRect(k.x, keyTop, k.w, blackH)

    ctx.fillStyle = BLACK_EDGE
    ctx.fillRect(k.x, keyTop, 1, blackH)
    ctx.fillRect(k.x, keyTop, k.w, 1)

    ctx.fillStyle = BLACK_BEVEL
    ctx.fillRect(k.x, keyTop + blackH * (1 - bevelFrac), k.w, blackH * bevelFrac)

    if (state.flash > 0 && state.flashColor) {
      const fc = colors[state.flashColor]
      wash(k.x, k.w, keyTop, blackH, fc, 0.3 * state.flash, 0.6 * state.flash)
      if (!state.down) lit.push({ x: k.x, w: k.w, color: fc, strength: state.flash })
    }
    if (state.down && light) lit.push({ x: k.x, w: k.w, color: light, strength: 1 })
    const litColor = state.down && light ? light : state.flash > 0 && state.flashColor ? colors[state.flashColor] : null
    if (litColor) {
      const s = state.down ? 1 : state.flash
      ctx.globalCompositeOperation = 'lighter'
      const gg = ctx.createLinearGradient(0, keyTop, 0, keyTop + blackH * 0.35)
      gg.addColorStop(0, alpha(litColor, 0.35 * s))
      gg.addColorStop(1, alpha(litColor, 0))
      ctx.fillStyle = gg
      ctx.fillRect(k.x, keyTop, k.w, blackH * 0.35)
      ctx.globalCompositeOperation = 'source-over'
    }
  }

  for (const l of lit) {
    ctx.fillStyle = alpha(l.color, l.strength)
    ctx.fillRect(l.x, 0, l.w, FELT_H - 1)
  }

  if (waitingKeys?.size) {
    for (const k of layout.keys) {
      const hand = waitingKeys.get(k.midi)
      if (!hand) continue
      ctx.beginPath()
      ctx.arc(k.x + k.w / 2, keyTop + 14, Math.min(5, k.w * 0.18), 0, Math.PI * 2)
      ctx.fillStyle = colors[hand]
      ctx.fill()
      ctx.strokeStyle = colors.bg
      ctx.lineWidth = 1.5
      ctx.stroke()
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
    ctx.font = `600 10px ${FONT}`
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

