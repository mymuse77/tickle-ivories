import { paintHighway } from './classic/highwayPainter'
import { paintKeyboard } from './classic/keyboardPainter'
import type { Skin, SkinId } from './types'

const classic: Skin = { id: 'classic', name: 'Classic', paintKeyboard, paintHighway }

export const skins: Record<SkinId, Skin> = {
  classic,
  // TODO(M6): minecraft skin
  minecraft: { ...classic, id: 'minecraft', name: 'Minecraft' },
}

export function getSkin(id: SkinId): Skin {
  return skins[id]
}

export type { Skin, SkinId }
