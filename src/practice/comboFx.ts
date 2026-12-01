import type { Hand } from '@/songs/hands'

interface HitPoint {
  x: number
  y: number
  hand: Hand
}

export interface ComboFrame {
  links: { from: HitPoint; to: HitPoint; age: number }[]
  accent?: { point: HitPoint; count: number; kind: 'milestone' | 'break'; age: number }
  reducedMotion: boolean
}

const LINK_MS = 360
const ACCENT_MS = 950

export class ComboFx {
  private last?: { point: HitPoint; count: number; at: number }
  private links: { from: HitPoint; to: HitPoint; at: number }[] = []
  private accent?: { point: HitPoint; count: number; kind: 'milestone' | 'break'; at: number }

  hit(point: HitPoint, count: number, now: number): void {
    if (count >= 3 && this.last?.count === count - 1 && now - this.last.at < 1500) {
      this.links.push({ from: this.last.point, to: point, at: now })
      if (this.links.length > 4) this.links.shift()
    }
    if (count > 0 && count % 10 === 0) this.accent = { point, count, kind: 'milestone', at: now }
    this.last = { point, count, at: now }
  }

  interrupt(now: number): void {
    if (this.last && this.last.count >= 3) this.accent = { ...this.last, kind: 'break', at: now }
    this.last = undefined
    this.links.length = 0
  }

  frame(now: number, reducedMotion: boolean): ComboFrame | undefined {
    while (this.links.length && now - this.links[0].at >= LINK_MS) this.links.shift()
    if (this.accent && now - this.accent.at >= ACCENT_MS) this.accent = undefined
    if (!this.accent && (reducedMotion || !this.links.length)) return
    return {
      links: reducedMotion ? [] : this.links.map(({ from, to, at }) => ({
        from, to, age: Math.max(0, now - at) / LINK_MS,
      })),
      accent: this.accent && { ...this.accent, age: Math.max(0, now - this.accent.at) / ACCENT_MS },
      reducedMotion,
    }
  }
}
