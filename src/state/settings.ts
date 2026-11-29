import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { PracticeMode } from '@/practice/session'
import type { SkinId } from '@/skins/types'

interface Settings {
  skin: SkinId
  showKeyHints: boolean
  volume: number
  practiceMode: PracticeMode
  setSkin(skin: SkinId): void
  setShowKeyHints(showKeyHints: boolean): void
  setVolume(volume: number): void
  setPracticeMode(mode: PracticeMode): void
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      skin: 'classic',
      showKeyHints: true,
      volume: 0.8,
      practiceMode: 'wait',
      setSkin: (skin) => set({ skin }),
      setShowKeyHints: (showKeyHints) => set({ showKeyHints }),
      setVolume: (volume) => set({ volume: Math.min(1, Math.max(0, volume)) }),
      setPracticeMode: (practiceMode) => set({ practiceMode }),
    }),
    { name: 'tickle-ivories:settings' },
  ),
)
