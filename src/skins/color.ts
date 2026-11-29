const channelCache = new Map<string, [number, number, number]>()
const mixCache = new Map<string, string>()
const WHITE: [number, number, number] = [255, 255, 255]
const BLACK: [number, number, number] = [0, 0, 0]

export function channel(color: string): [number, number, number] {
  let c = channelCache.get(color)
  if (!c) {
    c = color.match(/\d+(\.\d+)?/g)!.map(Number) as [number, number, number]
    channelCache.set(color, c)
  }
  return c
}

export function withAlpha(color: string, a: number): string {
  const [r, g, b] = channel(color)
  return `rgba(${r}, ${g}, ${b}, ${a})`
}

export function mix(from: string, to: string, t: number): string {
  const key = `${from}|${to}|${t}`
  let out = mixCache.get(key)
  if (!out) {
    const [r1, g1, b1] = channel(from)
    const [r2, g2, b2] = channel(to)
    const f = (a: number, b: number) => Math.round(a + (b - a) * t)
    out = `rgb(${f(r1, r2)}, ${f(g1, g2)}, ${f(b1, b2)})`
    mixCache.set(key, out)
  }
  return out
}

export function lighten(color: string, t: number): string {
  const [r, g, b] = WHITE
  return mix(color, `rgb(${r}, ${g}, ${b})`, t)
}

export function darken(color: string, t: number): string {
  const [r, g, b] = BLACK
  return mix(color, `rgb(${r}, ${g}, ${b})`, t)
}
