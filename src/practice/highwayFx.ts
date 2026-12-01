import type { LightColumn, Ripple, Spark } from '@/skins/types'
import type { Hand } from '@/songs/hands'

const COLUMN_LIFE = 0.45
const RIPPLE_LIFE = 0.32
const GRAVITY = 1400 // px/s^2

interface Column {
  x: number
  y: number
  w: number
  hand: Hand
  start: number
}

interface SparkState {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  hand: Hand
  start: number
  dur: number
}

export class HighwayFx {
  private t = 0
  private cols: Column[] = []
  private spks: SparkState[] = []
  private rps: Column[] = []

  burst(x: number, w: number, hand: Hand, yLine: number): void {
    this.cols.push({ x, y: yLine, w, hand, start: this.t })
    this.ripple(x, w, hand, yLine)
    for (let i = 0; i < 10; i++) {
      this.spks.push({
        x: x + w / 2 + (Math.random() - 0.5) * w,
        y: yLine,
        vx: (Math.random() - 0.5) * 160,
        vy: -(160 + Math.random() * 320),
        size: 1.5 + Math.random() * 2.5,
        hand,
        start: this.t,
        dur: 0.5 + Math.random() * 0.2,
      })
    }
  }

  ripple(x: number, w: number, hand: Hand, y: number): void {
    this.rps.push({ x: x + w / 2, y, w, hand, start: this.t })
  }

  step(dtSec: number): void {
    this.t += dtSec
    for (const s of this.spks) {
      s.x += s.vx * dtSec
      s.y += s.vy * dtSec
      s.vy += GRAVITY * dtSec
    }
    this.cols = this.cols.filter((c) => this.t - c.start < COLUMN_LIFE)
    this.spks = this.spks.filter((s) => this.t - s.start < s.dur)
    this.rps = this.rps.filter((r) => this.t - r.start < RIPPLE_LIFE)
  }

  get columns(): LightColumn[] {
    return this.cols.map((c) => ({ ...c, age: (this.t - c.start) / COLUMN_LIFE }))
  }

  get sparks(): Spark[] {
    return this.spks.map((s) => ({
      x: s.x,
      y: s.y,
      size: s.size,
      hand: s.hand,
      life: 1 - (this.t - s.start) / s.dur,
    }))
  }

  get ripples(): Ripple[] {
    return this.rps.map((r) => ({ ...r, age: (this.t - r.start) / RIPPLE_LIFE }))
  }

  get active(): boolean {
    return this.cols.length > 0 || this.spks.length > 0 || this.rps.length > 0
  }
}
