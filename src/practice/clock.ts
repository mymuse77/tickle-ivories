export class SongClock {
  private anchorSong = 0
  private anchorNow = 0
  private rateValue = 1
  private isRunning = false

  constructor(private now: () => number) {} // seconds

  get time(): number {
    return this.isRunning
      ? this.anchorSong + (this.now() - this.anchorNow) * this.rateValue
      : this.anchorSong
  }

  get running(): boolean {
    return this.isRunning
  }

  get rate(): number {
    return this.rateValue
  }

  private reanchor(): void {
    this.anchorSong = this.time
    this.anchorNow = this.now()
  }

  start(): void {
    if (this.isRunning) return
    this.reanchor()
    this.isRunning = true
  }

  pause(): void {
    if (!this.isRunning) return
    this.reanchor()
    this.isRunning = false
  }

  seek(t: number): void {
    this.anchorSong = t
    this.anchorNow = this.now()
  }

  setRate(r: number): void {
    this.reanchor()
    this.rateValue = r
  }
}
