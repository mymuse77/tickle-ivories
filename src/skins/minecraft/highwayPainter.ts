import { NOTE_HIT, NOTE_MISSED } from '@/practice/session'
import { mix, withAlpha } from '../color'
import type { HighwayGroundInput, HighwayPaintInput } from '../types'
import { tilePattern } from './textures'
import { paintCombo } from '../comboPainter'

const ROW_H = 48
const SHADE = [0, 0, 0.12, 0.22, 0.3, 0.36]

export function paintGround({ ctx, width, height, layout, colors, laneCount = 0 }: HighwayGroundInput): void {
  ctx.imageSmoothingEnabled = false

  ctx.fillStyle = tilePattern(ctx, 'deepslate', 3)
  ctx.fillRect(0, 0, width, height)

  // stepped block-light: rows darken with distance from the bottom
  for (let row = 0; ; row++) {
    const y = height - (row + 1) * ROW_H
    if (y + ROW_H <= 0) break
    const a = row < SHADE.length ? SHADE[row] : 0.4
    if (a > 0) {
      ctx.fillStyle = `rgba(0, 0, 0, ${a})`
      ctx.fillRect(0, Math.max(0, y), width, Math.min(ROW_H, y + ROW_H))
    }
  }

  // lava glow above the hit line, three flat bands
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const LAVA_ALPHA = [0.2, 0.11, 0.05]
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = withAlpha(colors.felt, LAVA_ALPHA[i])
    ctx.fillRect(0, height - 16 * (i + 1), width, 16)
  }
  ctx.restore()

  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)'
  for (const k of layout?.keys ?? []) {
    if (k.black) ctx.fillRect(Math.round(k.x), 0, Math.round(k.w), height)
  }
  ctx.fillStyle = colors.line
  for (const k of layout?.keys ?? []) {
    if (!k.black && k.midi % 12 === 0) ctx.fillRect(Math.round(k.x), 0, 2, height)
  }

  for (let lane = 1; lane < laneCount; lane++) {
    ctx.fillRect(Math.round(width * lane / laneCount), 0, 2, height)
  }
}

export function paintHighway(input: HighwayPaintInput): void {
  const { ctx, width, height, nowMs, colors, notes, columns, sparks, ripples, edges, waiting, loop } = input
  ctx.imageSmoothingEnabled = false
  if (input.backdrop) ctx.drawImage(input.backdrop, 0, 0, width, height)
  else paintGround(input)

  // light columns: four quantised stacked bands
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const BANDS = [0.3, 0.18, 0.09, 0.04]
  for (const c of columns) {
    const q = Math.max(0, Math.ceil((1 - c.age) * 4) / 4)
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = withAlpha(colors[c.hand], BANDS[i] * q)
      const bH = height * 0.12
      ctx.fillRect(Math.round(c.x), Math.round(c.y - bH * (i + 1)), Math.round(c.w), Math.round(bH))
    }
  }
  ctx.restore()

  paintCombo(input, 'minecraft')
  for (const n of notes) {
    const x = Math.round(n.x)
    const w = Math.round(n.w)
    const top = Math.round(n.top)
    const bottom = Math.round(n.bottom)
    const h = bottom - top
    if (h <= 0) continue
    const missed = n.state === NOTE_MISSED
    const lit = n.active || n.state === NOTE_HIT

    ctx.save()
    ctx.translate(x, top)
    ctx.fillStyle = tilePattern(ctx, missed ? 'dim' : n.hand === 'rh' ? 'gold' : 'lapis', 3)
    ctx.fillRect(0, 0, w, h)
    ctx.restore()

    if (!missed) {
      if (n.black) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)'
        ctx.fillRect(x, top, w, h)
      }
      // bevel: top/left light, bottom/right dark
      ctx.fillStyle = 'rgba(255, 255, 255, 0.38)'
      ctx.fillRect(x, top, w, 2)
      ctx.fillRect(x, top, 2, h)
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)'
      ctx.fillRect(x, bottom - 2, w, 2)
      ctx.fillRect(x + w - 2, top, 2, h)
      ctx.strokeStyle = colors.line
      ctx.lineWidth = 1
      ctx.strokeRect(x + 0.5, top + 0.5, w - 1, h - 1)
    }

    if (lit && !missed) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'
      ctx.fillRect(x, top, w, h)
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      for (const [grow, a] of [[3, 0.3], [6, 0.14]] as const) {
        ctx.strokeStyle = withAlpha(colors[n.hand], a)
        ctx.lineWidth = 3
        ctx.strokeRect(x - grow, top - grow, w + grow * 2, h + grow * 2)
      }
      ctx.restore()
    }
  }

  if (loop) {
    const { yA, yB } = loop
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)'
    if (yB !== null) ctx.fillRect(0, 0, width, Math.round(yB))
    if (yA !== null) ctx.fillRect(0, Math.round(yA), width, height - Math.round(yA))
    ctx.fillStyle = colors.text
    ctx.font = '10px sans-serif'
    if (yB !== null) {
      ctx.fillRect(0, Math.round(yB) - 1, width, 2)
      ctx.fillText('B', 4, Math.round(yB) - 4)
    }
    if (yA !== null) {
      ctx.fillRect(0, Math.round(yA) - 1, width, 2)
      ctx.fillText('A', 4, Math.round(yA) - 4)
    }
  }

  // lava hit strip, scrolling texel offset
  const off = Math.floor(nowMs / 120) * 3
  ctx.save()
  ctx.translate(-(off % (16 * 3)), height - 6)
  ctx.fillStyle = tilePattern(ctx, 'lava', 3)
  ctx.fillRect(0, 0, width + 16 * 3, 6)
  ctx.restore()
  if (waiting && Math.floor(nowMs / 450) % 2 === 0) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)'
    ctx.fillRect(0, height - 6, width, 6)
  }

  // edge markers: 6x6 squares
  for (const e of edges) {
    ctx.fillStyle = colors[e.hand]
    ctx.fillRect(e.side === 'left' ? 0 : width - 6, Math.round(e.y) - 3, 6, 6)
  }

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (const rp of ripples) {
    const steps = 4
    const hw = rp.w * (0.6 + (1.8 * Math.floor(rp.age * steps)) / steps)
    ctx.fillStyle = withAlpha(colors[rp.hand], 0.5 * (1 - rp.age))
    ctx.fillRect(Math.round(rp.x - hw), Math.round(rp.y) - 5, Math.round(hw * 2), 3)
  }
  for (const s of sparks) {
    const side = 3 * Math.max(1, Math.round((s.size * s.life) / 2))
    const a = Math.max(0.25, Math.round(s.life * 4) / 4)
    ctx.fillStyle = withAlpha(mix(colors[s.hand], 'rgb(255, 255, 255)', 0.4), a)
    ctx.fillRect(3 * Math.round(s.x / 3) - side / 2, 3 * Math.round(s.y / 3) - side / 2, side, side)
  }
  ctx.restore()
}
