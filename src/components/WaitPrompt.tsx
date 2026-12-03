import { keyHintForMidi, useOctaveShift } from '@/instrument/computerKeyboard'
import { fitRange, type KeyRange } from '@/lib/keyRange'
import { midiToName } from '@/lib/pitch'
import type { Hand } from '@/songs/hands'
import { useSettings } from '@/state/settings'
import { Button } from './ui/Button'

interface Props {
  keys: ReadonlyMap<number, Hand>
  range: KeyRange
  onFit(range: KeyRange): void
}

export function WaitPrompt({ keys, range, onFit }: Props) {
  const shift = useOctaveShift((s) => s.shift)
  const showKeyHints = useSettings((s) => s.showKeyHints)
  const pitches = [...keys.keys()].sort((a, b) => a - b)
  const low = pitches[0]
  const high = pitches[pitches.length - 1]
  const outsideRange = keys.size > 0 && (low < range.low || high > range.high)

  return (
    <div className="pointer-events-none absolute left-3 right-3 top-3 flex items-start gap-2">
      <div role="status" className={keys.size ? 'flex max-w-lg flex-wrap items-center gap-x-2 gap-y-1 rounded-control border border-line bg-surface-1 px-3 py-2' : undefined}>
        {keys.size > 0 && (
          <>
            <span className="text-[13px] text-muted">待弹琴键</span>
            {pitches.map((midi) => {
              const hint = showKeyHints ? keyHintForMidi(midi, shift) : undefined
              return (
                <span key={midi} className="inline-flex items-center gap-1.5 whitespace-nowrap text-[14px] font-semibold">
                  {midiToName(midi)}
                  {hint && <kbd className="ti-desktop-hint rounded-control border border-line bg-surface-2 px-1.5 font-ui text-[12px] font-medium text-muted">{hint}</kbd>}
                </span>
              )
            })}
          </>
        )}
      </div>
      {outsideRange && (
        <Button size="sm" className="pointer-events-auto shrink-0 self-center" onClick={() => onFit(fitRange(low, high))}>
          显示待弹键
        </Button>
      )}
    </div>
  )
}
