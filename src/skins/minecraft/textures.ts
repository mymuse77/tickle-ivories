function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type TileName = 'deepslate' | 'quartz' | 'obsidian' | 'gold' | 'lapis' | 'lava' | 'dim'

interface TileOpts {
  base: [number, number, number]
  variance: number
  seed: number
  flecks?: { color: [number, number, number]; chance: number }
}

const TILES: Record<TileName, TileOpts> = {
  deepslate: { base: [38, 38, 43], variance: 9, seed: 101 },
  quartz: { base: [235, 230, 220], variance: 5, seed: 102 },
  obsidian: { base: [26, 19, 38], variance: 6, seed: 103, flecks: { color: [59, 42, 92], chance: 0.12 } },
  gold: { base: [252, 217, 74], variance: 22, seed: 104, flecks: { color: [255, 246, 170], chance: 0.1 } },
  lapis: { base: [90, 176, 255], variance: 24, seed: 105, flecks: { color: [190, 226, 255], chance: 0.1 } },
  lava: { base: [232, 100, 26], variance: 30, seed: 106, flecks: { color: [255, 214, 90], chance: 0.18 } },
  dim: { base: [70, 70, 78], variance: 10, seed: 107 },
}

const tileCache = new Map<TileName, HTMLCanvasElement>()
const patternCache = new Map<string, CanvasPattern>()

export function makeTile(opts: TileOpts): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 16
  c.height = 16
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(16, 16)
  const rnd = mulberry32(opts.seed)
  for (let i = 0; i < 16 * 16; i++) {
    const fleck = opts.flecks !== undefined && rnd() < opts.flecks.chance
    const rgb = fleck ? opts.flecks!.color : opts.base
    const d = fleck ? 0 : Math.round((rnd() * 2 - 1) * opts.variance)
    img.data[i * 4] = Math.max(0, Math.min(255, rgb[0] + d))
    img.data[i * 4 + 1] = Math.max(0, Math.min(255, rgb[1] + d))
    img.data[i * 4 + 2] = Math.max(0, Math.min(255, rgb[2] + d))
    img.data[i * 4 + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  return c
}

function tile(name: TileName): HTMLCanvasElement {
  let t = tileCache.get(name)
  if (!t) {
    t = makeTile(TILES[name])
    tileCache.set(name, t)
  }
  return t
}

export function tilePattern(ctx: CanvasRenderingContext2D, name: TileName, texel: number): CanvasPattern {
  const key = `${name}@${texel}`
  let p = patternCache.get(key)
  if (!p) {
    const t = tile(name)
    const scaled = document.createElement('canvas')
    scaled.width = 16 * texel
    scaled.height = 16 * texel
    const sctx = scaled.getContext('2d')!
    sctx.imageSmoothingEnabled = false
    sctx.drawImage(t, 0, 0, 16 * texel, 16 * texel)
    p = ctx.createPattern(scaled, 'repeat')!
    patternCache.set(key, p)
  }
  return p
}

export function tileDataUrl(name: TileName): string {
  return `url("${tile(name).toDataURL()}")`
}
