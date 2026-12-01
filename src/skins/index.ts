import { paintGround, paintHighway } from './classic/highwayPainter'
import { paintKeyboard } from './classic/keyboardPainter'
import { paintGround as paintMcGround, paintHighway as paintMcHighway } from './minecraft/highwayPainter'
import { paintKeyboard as paintMcKeyboard } from './minecraft/keyboardPainter'
import type { Skin, SkinId } from './types'

const classic: Skin = { id: 'classic', name: '标准', paintKeyboard, paintGround, paintHighway }
const minecraft: Skin = {
  id: 'minecraft', name: '方块世界', paintKeyboard: paintMcKeyboard,
  paintGround: paintMcGround, paintHighway: paintMcHighway,
}

export const skins: Record<SkinId, Skin> = { classic, minecraft }

export function getSkin(id: SkinId): Skin {
  return skins[id]
}

export type { Skin, SkinId }
