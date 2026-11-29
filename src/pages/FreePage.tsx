import { useEffect, useRef, useState } from 'react'
import { PianoKeyboard } from '@/components/PianoKeyboard'
import { attachComputerKeyboard, useOctaveShift } from '@/instrument/computerKeyboard'
import { instrument } from '@/instrument/instrument'
import { keyLights } from '@/instrument/keyLights'
import { midiToName } from '@/lib/pitch'

export function FreePage() {
  const [names, setNames] = useState<string[]>([])
  const heldRef = useRef(new Set<number>())
  const shift = useOctaveShift((s) => s.shift)

  useEffect(() => {
    const detach = attachComputerKeyboard()
    const unsubscribe = instrument.subscribe((e) => {
      if (e.type === 'on') {
        heldRef.current.add(e.midi)
        keyLights.hold(e.midi, 'user', e.midi >= 60 ? 'rh' : 'lh')
      } else {
        heldRef.current.delete(e.midi)
        keyLights.unhold(e.midi, 'user')
      }
      setNames([...heldRef.current].sort((a, b) => a - b).map(midiToName))
    })
    return () => {
      detach()
      unsubscribe()
      keyLights.clear()
    }
  }, [])

  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-6">
        {names.length ? (
          <div className="tnum font-ui text-[64px] font-semibold leading-none tracking-wide text-text">
            {names.join('  ')}
          </div>
        ) : (
          <p className="max-w-xl text-center font-ui text-[14px] leading-relaxed text-muted">
            用鼠标、触屏或电脑键盘弹奏（Z–M 为 C3–B3，Q–] 为 C4–G5，← → 切换八度）
          </p>
        )}
        {shift !== 0 && (
          <div className="tnum font-ui text-[13px] text-faint">键盘八度 {shift > 0 ? `+${shift}` : shift}</div>
        )}
      </div>
      <PianoKeyboard low={48} high={84} className="h-[clamp(180px,38vh,340px)] w-full shrink-0" />
    </div>
  )
}
