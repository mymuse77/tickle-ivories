import type { SkinColors, SkinId } from './types'

const VAR_MAP: [keyof SkinColors, string][] = [
  ['bg', '--c-bg'],
  ['surface1', '--c-surface-1'],
  ['text', '--c-text'],
  ['muted', '--c-muted'],
  ['faint', '--c-faint'],
  ['rh', '--c-rh'],
  ['lh', '--c-lh'],
  ['ok', '--c-ok'],
  ['bad', '--c-bad'],
  ['felt', '--c-felt'],
  ['line', '--c-line'],
]

let cache: { id: SkinId; colors: SkinColors } | null = null

export function readSkinColors(): SkinColors {
  const id = (document.documentElement.dataset.skin ?? 'classic') as SkinId
  if (cache?.id === id) return cache.colors
  const style = getComputedStyle(document.documentElement)
  const colors = {} as SkinColors
  for (const [key, varName] of VAR_MAP) {
    colors[key] = `rgb(${style.getPropertyValue(varName).trim().split(/\s+/).join(', ')})`
  }
  cache = { id, colors }
  return colors
}
