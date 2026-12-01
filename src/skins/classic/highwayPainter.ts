import { NOTE_HIT, NOTE_MISSED } from '@/practice/session'
import { darken, lighten, mix, withAlpha } from '../color'
import type { HighwayGroundInput, HighwayPaintInput } from '../types'
import { paintCombo } from '../comboPainter'

const GROUND_TOP = '#0a0c11'
const GROUND_BOTTOM = '#11141c'
const WINDOW_MS = 900

export function paintGround({ ctx, width, height, layout, colors, laneCount = 0 }: HighwayGroundInput): void {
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

  // vignette
  const vw = width * 0.12
  for (const side of [0, 1] as const) {
    const g = side === 0 ? ctx.createLinearGradient(0, 0, vw, 0) : ctx.createLinearGradient(width, 0, width - vw, 0)
    g.addColorStop(0, 'rgba(0, 0, 0, 0.3)')
    g.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = g
    ctx.fillRect(side === 0 ? 0 : width - vw, 0, vw, height)
  }
  const vTop = ctx.createLinearGradient(0, 0, 0, height * 0.18)
  vTop.addColorStop(0, 'rgba(0, 0, 0, 0.35)')
  vTop.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = vTop
  ctx.fillRect(0, 0, width, height * 0.18)

  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)'
  for (const k of layout?.keys ?? []) {
    if (k.black) ctx.fillRect(k.x, 0, k.w, height)
  }
  for (const k of layout?.keys ?? []) {
    if (k.black) continue
    if (k.midi % 12 === 0) {
      ctx.fillStyle = withAlpha(colors.line, 0.7)
      ctx.fillRect(k.x, 0, 1, height)
    } else if (k.midi % 12 === 5) {
      ctx.fillStyle = withAlpha(colors.line, 0.35)
      ctx.fillRect(k.x, 0, 1, height)
    }
  }

  ctx.fillStyle = withAlpha(colors.line, 0.75)
  for (let lane = 1; lane < laneCount; lane++) {
    ctx.fillRect(Math.round(width * lane / laneCount), 0, 1, height)
  }
}

export function paintHighway(input: HighwayPaintInput): void {
  const { ctx, width, height, nowMs, colors, notes, columns, sparks, ripples, edges, waiting, loop, laneCount } = input
  if (input.backdrop) ctx.drawImage(input.backdrop, 0, 0, width, height)
  else paintGround(input)

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (const c of columns) {
    const strength = 0.5 * (1 - c.age) * (1 - c.age)
    const g = ctx.createLinearGradient(0, c.y, 0, c.y - height * 0.55)
    g.addColorStop(0, withAlpha(colors[c.hand], strength))
    g.addColorStop(1, withAlpha(colors[c.hand], 0))
    ctx.fillStyle = g
    ctx.fillRect(c.x, c.y - height * 0.55, c.w, height * 0.55)
  }
  // sustained light under held notes
  for (const n of notes) {
    if (!n.active) continue
    const y = laneCount ? n.bottom : height
    const top = y - height * 0.4
    const g = ctx.createLinearGradient(0, y, 0, top)
    g.addColorStop(0, withAlpha(colors[n.hand], 0.14))
    g.addColorStop(1, withAlpha(colors[n.hand], 0))
    ctx.fillStyle = g
    ctx.fillRect(n.x, top, n.w, height * 0.4)
  }
  ctx.restore()

  paintCombo(input, 'classic')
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

    // gloss: left edge line + darkened bottom
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)'
    ctx.fillRect(n.x, n.top, 1, h)
    const gloss = ctx.createLinearGradient(0, n.bottom - h * 0.3, 0, n.bottom)
    gloss.addColorStop(0, 'rgba(0, 0, 0, 0)')
    gloss.addColorStop(1, 'rgba(0, 0, 0, 0.14)')
    ctx.fillStyle = gloss
    ctx.fillRect(n.x, n.bottom - h * 0.3, n.w, h * 0.3)

    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'
    ctx.fillRect(n.x + r * 0.7, n.top, n.w - r * 1.4, 1)
  }

  if (loop) {
    const { yA, yB } = loop
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'
    if (yB !== null) ctx.fillRect(0, 0, width, yB)
    if (yA !== null) ctx.fillRect(0, yA, width, height - yA)
    ctx.save()
    ctx.strokeStyle = withAlpha(colors.text, 0.5)
    ctx.lineWidth = 1
    ctx.setLineDash([6, 6])
    ctx.font = '10px sans-serif'
    ctx.fillStyle = withAlpha(colors.text, 0.7)
    if (yB !== null) {
      ctx.beginPath()
      ctx.moveTo(0, yB - 0.5)
      ctx.lineTo(width, yB - 0.5)
      ctx.stroke()
      ctx.fillText('B', 4, yB - 4)
    }
    if (yA !== null) {
      ctx.beginPath()
      ctx.moveTo(0, yA - 0.5)
      ctx.lineTo(width, yA - 0.5)
      ctx.stroke()
      ctx.fillText('A', 4, yA - 4)
    }
    ctx.restore()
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

  // edge markers: 7 px triangles pointing outward
  for (const e of edges) {
    const x = e.side === 'left' ? 0 : width
    const dir = e.side === 'left' ? 1 : -1
    ctx.fillStyle = withAlpha(colors[e.hand], 0.8)
    ctx.beginPath()
    ctx.moveTo(x, e.y)
    ctx.lineTo(x - dir * 7, e.y - 3.5)
    ctx.lineTo(x - dir * 7, e.y + 3.5)
    ctx.fill()
  }

  if (ripples.length || sparks.length) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const rp of ripples) {
      const hw = rp.w * (0.6 + 1.8 * rp.age)
      ctx.fillStyle = withAlpha(colors[rp.hand], 0.5 * (1 - rp.age))
      ctx.beginPath()
      ctx.ellipse(rp.x, rp.y - 2, Math.max(0.1, hw), 5, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    for (const s of sparks) {
      ctx.fillStyle = withAlpha(mix(colors[s.hand], 'rgb(255, 255, 255)', 0.4), s.life)
      ctx.beginPath()
      ctx.arc(s.x, s.y, Math.max(0.1, s.size * s.life), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }
}
