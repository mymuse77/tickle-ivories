export type LightColor = 'rh' | 'lh' | 'ok' | 'bad'

interface Hold {
  token: string
  color: LightColor
}

interface Flash {
  color: LightColor
  start: number
  dur: number
}

const holds = new Map<number, Hold[]>()
const flashes = new Map<number, Flash>()
let versionCounter = 0

export const keyLights = {
  hold(midi: number, token: string, color: LightColor): void {
    const list = holds.get(midi) ?? []
    list.push({ token, color })
    holds.set(midi, list)
    versionCounter++
  },

  unhold(midi: number, token: string): void {
    const list = holds.get(midi)
    if (!list) return
    const next = list.filter((h) => h.token !== token)
    if (next.length) holds.set(midi, next)
    else holds.delete(midi)
    versionCounter++
  },

  flash(midi: number, color: LightColor, ms = 350): void {
    flashes.set(midi, { color, start: performance.now(), dur: ms })
    versionCounter++
  },

  clear(): void {
    holds.clear()
    flashes.clear()
    versionCounter++
  },

  get(
    midi: number,
    nowMs: number,
  ): { down: boolean; color: LightColor | null; flash: number; flashColor: LightColor | null } {
    const list = holds.get(midi)
    const down = !!list?.length
    const color = down ? list[list.length - 1].color : null
    const f = flashes.get(midi)
    let flash = 0
    let flashColor: LightColor | null = null
    if (f) {
      const t = (nowMs - f.start) / f.dur
      if (t < 1) {
        flash = 1 - t
        flashColor = f.color
      } else {
        flashes.delete(midi)
      }
    }
    return { down, color, flash, flashColor }
  },

  get version(): number {
    return versionCounter
  },

  animating(nowMs: number): boolean {
    for (const f of flashes.values()) {
      if (nowMs - f.start < f.dur) return true
    }
    return false
  },
}
