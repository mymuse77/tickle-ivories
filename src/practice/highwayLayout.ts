// Both stages use song seconds, so changing playback speed moves the bars with the music.
export const HIGHWAY_WINDOW = 3
export const MIN_BAR_HEIGHT = 4

export function highwayY(beatTime: number, songTime: number, height: number): number {
  return height * (1 - (beatTime - songTime) / HIGHWAY_WINDOW)
}

export function barHeight(duration: number, height: number): number {
  return Math.max(MIN_BAR_HEIGHT, duration * height / HIGHWAY_WINDOW)
}
