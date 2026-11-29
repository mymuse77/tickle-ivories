type FrameCb = (nowMs: number) => void

const subscribers = new Set<FrameCb>()
let rafId = 0

const tick = (nowMs: number) => {
  rafId = 0
  if (subscribers.size === 0) return
  for (const cb of subscribers) cb(nowMs)
  rafId = requestAnimationFrame(tick)
}

export const frameLoop = {
  subscribe(cb: FrameCb): () => void {
    subscribers.add(cb)
    if (!rafId) rafId = requestAnimationFrame(tick)
    return () => {
      subscribers.delete(cb)
      if (subscribers.size === 0 && rafId) {
        cancelAnimationFrame(rafId)
        rafId = 0
      }
    }
  },
}
