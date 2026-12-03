import type { TouchTiming } from '@/practice/session'
import type { Hand } from '@/songs/hands'
import { withAlpha } from './color'
import type { SkinColors, SkinId } from './types'

export type TouchFeedback = TouchTiming | 'complete' | 'tooEarly' | 'empty' | 'miss' | 'drop'

export interface TouchFlash {
  x: number
  y: number
  hand?: Hand
  kind: TouchFeedback
  at: number
}

export interface TouchPad {
  key?: string
  ready?: Hand
  held?: Hand
}

interface StagePaint {
  ctx: CanvasRenderingContext2D
  width: number
  height: number
  lineY: number
  colors: SkinColors
  skin: SkinId
}

export const TOUCH_FLASH_MS = 650

const labels: Record<TouchFeedback, string> = {
  perfect: '准拍', early: '稍早', late: '稍晚', complete: '长按完成',
  tooEarly: '太早', empty: '空拍', miss: '漏按', drop: '提前松手',
}

const fontOf = (skin: SkinId) => skin === 'minecraft'
  ? '"Pixelify Sans Variable", "PingFang SC", "Microsoft YaHei UI", sans-serif'
  : '"Figtree Variable", "PingFang SC", "Microsoft YaHei UI", sans-serif'

export function paintTouchPads({ ctx, width, height, lineY, colors, skin }: StagePaint, pads: readonly TouchPad[]): void {
  const laneWidth = width / pads.length
  const inset = Math.min(5, laneWidth * 0.1)
  const pixel = skin === 'minecraft'
  ctx.fillStyle = colors.bg
  ctx.fillRect(0, lineY, width, height - lineY)
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `600 15px ${fontOf(skin)}`

  for (let lane = 0; lane < pads.length; lane++) {
    const { key, ready, held } = pads[lane]
    const hand = held ?? ready
    const x = lane * laneWidth + inset
    const w = laneWidth - 2 * inset
    const y = lineY + (held ? 5 : 2)
    const h = height - y - 3
    if (h < 4) continue
    const glow = hand ? colors[hand] : colors.muted
    if (!pixel && hand) {
      const plate = ctx.createLinearGradient(0, y, 0, y + h)
      plate.addColorStop(0, withAlpha(glow, held ? 0.48 : 0.3))
      plate.addColorStop(1, colors.surface1)
      ctx.fillStyle = plate
    } else {
      ctx.fillStyle = colors.surface1
    }
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, pixel ? 0 : Math.min(5, w / 4))
    ctx.fill()
    ctx.strokeStyle = hand ? withAlpha(glow, 0.7) : colors.line
    ctx.lineWidth = 1
    ctx.stroke()
    if (pixel && hand) {
      ctx.fillStyle = withAlpha(glow, held ? 0.48 : 0.25)
      ctx.fillRect(x, y, w, Math.min(h, 12))
    }
    const mark = Math.min(w * 0.48, hand ? 30 : 18)
    ctx.fillStyle = withAlpha(glow, hand ? 1 : 0.48)
    ctx.fillRect(x + (w - mark) / 2, y + (key ? 0 : h / 2), mark, hand ? 3 : 2)
    if (key && h >= 24 && w >= 12) {
      ctx.fillStyle = hand ? colors.text : colors.muted
      ctx.fillText(key, x + w / 2, y + h / 2, w - 2)
    }
  }
  ctx.restore()
}

export function paintTouchFlashes(
  { ctx, width, lineY, colors, skin }: StagePaint,
  flashes: Iterable<TouchFlash>, now: number, reduced: boolean,
): void {
  const pixel = skin === 'minecraft'
  ctx.save()
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.lineJoin = 'round'
  for (const flash of flashes) {
    const { x, y, hand, kind } = flash
    const age = Math.min(1, Math.max(0, (now - flash.at) / TOUCH_FLASH_MS))
    const strong = kind === 'perfect' || kind === 'complete'
    const color = hand ? colors[hand] : colors.bad
    if (!reduced) {
      const radius = 12 + (strong ? 69 : 36) * (1 - (1 - age) ** 2)
      const energy = (1 - age) ** 2
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      if (pixel) {
        const r = 3 * Math.ceil(radius / 3)
        const cx = Math.round(x / 3) * 3
        const cy = Math.round(y / 3) * 3
        ctx.fillStyle = withAlpha(color, 0.25 * energy)
        ctx.fillRect(cx - r, cy - 6, r * 2, 12)
        ctx.fillRect(cx - 6, cy - r, 12, r * 2)
        ctx.strokeStyle = withAlpha(color, Math.ceil(energy * 4) / 4)
        ctx.lineWidth = 3
        ctx.strokeRect(cx - r, cy - r, r * 2, r * 2)
      } else {
        const spread = radius * 1.4
        const bloom = ctx.createRadialGradient(x, y, 0, x, y, spread)
        bloom.addColorStop(0, withAlpha(color, (strong ? 0.9 : 0.5) * energy))
        bloom.addColorStop(1, withAlpha(color, 0))
        ctx.fillStyle = bloom
        ctx.fillRect(x - spread, y - spread, 2 * spread, 2 * spread)
        ctx.strokeStyle = withAlpha(color, 0.9 * energy)
        ctx.lineWidth = strong ? 3 : 2
        ctx.beginPath()
        ctx.ellipse(x, y, radius, radius * 0.48, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.restore()
    }
    const label = labels[kind]
    ctx.font = `600 ${strong ? 19 : 15}px ${fontOf(skin)}`
    const edge = ctx.measureText(label).width / 2 + 6
    const tx = Math.max(edge, Math.min(width - edge, x))
    const ty = Math.max(18, Math.min(lineY - 20, y - 22 - (reduced ? 0 : age * 18)))
    ctx.globalAlpha = reduced ? 1 : Math.min(1, (1 - age) * 3)
    ctx.strokeStyle = colors.bg
    ctx.lineWidth = 4
    ctx.strokeText(label, tx, ty)
    ctx.fillStyle = strong ? colors.ok : hand ? colors.text : colors.bad
    ctx.fillText(label, tx, ty)
    ctx.globalAlpha = 1
  }
  ctx.restore()
}
