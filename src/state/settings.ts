import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { SkinId } from '@/skins/types'

interface Settings {
  skin: SkinId
  showKeyHints: boolean
  volume: number
  setSkin(skin: SkinId): void
  setShowKeyHints(showKeyHints: boolean): void
  setVolume(volume: number): void
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      skin: 'classic',
      showKeyHints: true,
      volume: 0.8,
      setSkin: (skin) => set({ skin }),
      setShowKeyHints: (showKeyHints) => set({ showKeyHints }),
      setVolume: (volume) => set({ volume: Math.min(1, Math.max(0, volume)) }),
    }),
    { name: 'tickle-ivories:settings' },
  ),
)
