import { NOTE_HIT, NOTE_MISSED } from '@/practice/session'
import { darken, lighten, mix, withAlpha } from '../color'
import type { HighwayPaintInput } from '../types'

const GROUND_TOP = '#0a0c11'
const GROUND_BOTTOM = '#11141c'
const WINDOW_MS = 900

export function paintHighway(input: HighwayPaintInput): void {
  const { ctx, width, height, layout, nowMs, colors, notes, columns, sparks, waiting } = input

  const ground = ctx.createLinearGradient(0, 0, 0, height)
  ground.addColorStop(0, GROUND_TOP)
  ground.addColorStop(1, GROUND_BOTTOM)
  ctx.fillStyle = ground
  ctx.fillRect(0, 0, width, height)

  const stage = ctx.createRadialGradient(
    width / 2, -0.1 * height, 0,
    width / 2, -0.1 * height, 0.9 * width,
  )
  stage.addColorStop(0, withAlpha(colors.text, 0.05))
  stage.addColorStop(1, withAlpha(colors.text, 0))
  ctx.fillStyle = stage
  ctx.fillRect(0, 0, width, height)

  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)'
  for (const k of layout.keys) {
    if (k.black) ctx.fillRect(k.x, 0, k.w, height)
  }
  for (const k of layout.keys) {
    if (k.black) continue
    if (k.midi % 12 === 0) {
      ctx.fillStyle = withAlpha(colors.line, 0.7)
      ctx.fillRect(k.x, 0, 1, height)
    } else if (k.midi % 12 === 5) {
      ctx.fillStyle = withAlpha(colors.line, 0.35)
      ctx.fillRect(k.x, 0, 1, height)
    }
  }

  if (columns.length) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const c of columns) {
      const strength = 0.5 * (1 - c.age) * (1 - c.age)
      const g = ctx.createLinearGradient(0, height, 0, height * 0.45)
      g.addColorStop(0, withAlpha(colors[c.hand], strength))
      g.addColorStop(1, withAlpha(colors[c.hand], 0))
      ctx.fillStyle = g
      ctx.fillRect(c.x, height * 0.45, c.w, height * 0.55)
    }
    ctx.restore()
  }

  for (const n of notes) {
    const h = n.bottom - n.top
    const r = Math.min(6, n.w * 0.35)
    const missed = n.state === NOTE_MISSED
    const base = n.black ? darken(colors[n.hand], 0.22) : colors[n.hand]

    const lit = n.active || n.state === NOTE_HIT
    if (!missed) {
      const bloomScale = lit ? 2.2 : 1
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.fillStyle = withAlpha(base, 0.06 * bloomScale)
      ctx.beginPath()
      ctx.roundRect(n.x - 7, n.top - 7, n.w + 14, h + 14, r + 4)
      ctx.fill()
      ctx.fillStyle = withAlpha(base, 0.16 * bloomScale)
      ctx.beginPath()
      ctx.roundRect(n.x - 3, n.top - 3, n.w + 6, h + 6, r + 2)
      ctx.fill()
      ctx.restore()
    }

    if (missed) {
      ctx.fillStyle = withAlpha(base, 0.28)
      ctx.beginPath()
      ctx.roundRect(n.x, n.top, n.w, h, r)
      ctx.fill()
      continue
    }

    let topColor = lighten(base, 0.3)
    let bottomColor = base
    if (lit) {
      topColor = mix(topColor, 'rgb(255, 255, 255)', 0.45)
      bottomColor = mix(bottomColor, 'rgb(255, 255, 255)', 0.45)
    }
    const body = ctx.createLinearGradient(0, n.top, 0, n.bottom)
    body.addColorStop(0, topColor)
    body.addColorStop(1, bottomColor)
    ctx.fillStyle = body
    ctx.beginPath()
    ctx.roundRect(n.x, n.top, n.w, h, r)
    ctx.fill()

    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'
    ctx.fillRect(n.x + r * 0.7, n.top, n.w - r * 1.4, 1)
  }

  const lineAlpha = waiting
    ? 0.55 + 0.45 * (0.5 + 0.5 * Math.sin((nowMs / WINDOW_MS) * Math.PI * 2))
    : 0.55
  const lineGlow = ctx.createLinearGradient(0, height - 48, 0, height)
  lineGlow.addColorStop(0, withAlpha(colors.text, 0))
  lineGlow.addColorStop(1, withAlpha(colors.text, 0.09))
  ctx.fillStyle = lineGlow
  ctx.fillRect(0, height - 48, width, 48)
  ctx.fillStyle = withAlpha(colors.text, lineAlpha)
  ctx.fillRect(0, height - 2, width, 2)

  if (sparks.length) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const s of sparks) {
      ctx.fillStyle = withAlpha(mix(colors[s.hand], 'rgb(255, 255, 255)', 0.4), s.life)
      ctx.beginPath()
      ctx.arc(s.x, s.y, Math.max(0.1, s.size * s.life), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }
}
