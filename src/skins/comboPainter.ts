import { withAlpha } from './color'
import type { HighwayPaintInput, SkinId } from './types'

// Draw behind the notes so the next target always wins visual priority.
export function paintCombo({ ctx, combo, colors, width, height }: HighwayPaintInput, skin: SkinId): void {
  if (!combo) return
  const pixel = skin === 'minecraft'
  ctx.save()
  for (const { from, to, age } of combo.links) {
    ctx.globalAlpha = 0.58 * (1 - age)
    ctx.strokeStyle = colors[to.hand]
    ctx.lineWidth = pixel ? 3 : 2
    ctx.beginPath()
    ctx.moveTo(from.x, from.y)
    if (pixel) {
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)) / 22))
      for (let i = 1; i <= steps; i++) {
        const x = Math.round((from.x + (to.x - from.x) * i / steps) / 3) * 3
        ctx.lineTo(x, Math.round((from.y + (to.y - from.y) * (i - 1) / steps) / 3) * 3)
        ctx.lineTo(x, Math.round((from.y + (to.y - from.y) * i / steps) / 3) * 3)
      }
    } else {
      ctx.quadraticCurveTo((from.x + to.x) / 2, (from.y + to.y) / 2 - 24, to.x, to.y)
    }
    ctx.stroke()
  }

  const accent = combo.accent
  if (accent) {
    const { point, count, kind, age } = accent
    const broken = kind === 'break'
    const color = broken ? colors.bad : colors[point.hand]
    const major = !broken && count % 50 === 0
    if (!combo.reducedMotion) {
      const phase = pixel ? Math.floor(age * 12) / 12 : age
      const radius = 12 + (major ? 65 : 42) * (1 - (1 - phase) ** 2)
      if (!broken) {
        const reach = width * Math.min(1, phase * 2.4 + 0.08)
        const y = height - 10
        ctx.globalAlpha = 0.55 * (1 - age) ** 2
        if (pixel) {
          ctx.fillStyle = color
          ctx.fillRect(Math.round(point.x - reach), y, Math.round(reach * 2), major ? 7 : 4)
        } else {
          const beam = ctx.createLinearGradient(0, y - 17, 0, y + 5)
          beam.addColorStop(0, withAlpha(color, 0))
          beam.addColorStop(0.78, color)
          beam.addColorStop(1, withAlpha(color, 0))
          ctx.fillStyle = beam
          ctx.fillRect(point.x - reach, y - 17, reach * 2, 22)
        }
      }
      ctx.globalAlpha = 0.8 * (1 - age)
      ctx.strokeStyle = color
      ctx.lineWidth = pixel ? 3 : 2
      if (broken) ctx.setLineDash([5, 12])
      for (const scale of major ? [1, 0.68] : [1]) {
        const r = Math.round(radius * scale)
        ctx.beginPath()
        if (pixel) ctx.rect(Math.round(point.x) - r, Math.round(point.y) - r, r * 2, r * 2)
        else ctx.arc(point.x, point.y, r, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.setLineDash([])
    }
    const label = broken ? `${count} 连击中断` : `${count} 连击`
    ctx.font = `600 ${major ? 23 : 17}px "${pixel ? 'Pixelify Sans Variable' : 'Figtree Variable'}", sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const inset = ctx.measureText(label).width / 2 + 5
    const x = Math.max(inset, Math.min(width - inset, point.x))
    const y = Math.max(18, Math.min(height - 18, point.y - 74))
    ctx.globalAlpha = combo.reducedMotion ? 1 : Math.min(1, (1 - age) * 4)
    ctx.lineWidth = 4
    ctx.lineJoin = 'round'
    ctx.strokeStyle = colors.bg
    ctx.strokeText(label, x, y)
    ctx.fillStyle = broken ? colors.bad : colors.text
    ctx.fillText(label, x, y)
  }
  ctx.restore()
}
