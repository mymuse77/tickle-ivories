export class PianoPointers {
  private keys = new Map<number, number | null>()

  constructor(private press: (midi: number) => void, private lift: (midi: number) => void) {}

  has(id: number): boolean {
    return this.keys.has(id)
  }

  move(id: number, midi: number | null): void {
    if (this.keys.get(id) === midi) return
    this.release(id)
    const alreadyDown = midi !== null && this.isHeld(midi)
    this.keys.set(id, midi)
    if (midi !== null && !alreadyDown) this.press(midi)
  }

  release(id: number): void {
    const midi = this.keys.get(id)
    this.keys.delete(id)
    if (midi != null && !this.isHeld(midi)) this.lift(midi)
  }

  clear(): void {
    for (const id of this.keys.keys()) this.release(id)
  }

  private isHeld(midi: number): boolean {
    for (const key of this.keys.values()) if (key === midi) return true
    return false
  }
}
