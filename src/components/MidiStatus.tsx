import { Cable } from 'lucide-react'
import { connectMidi, useMidi } from '@/instrument/webMidi'
import { Button } from './ui/Button'

function label(status: string, inputs: string[]): string {
  switch (status) {
    case 'unsupported':
      return '浏览器不支持 MIDI'
    case 'idle':
      return '连接 MIDI 键盘'
    case 'pending':
      return '正在连接…'
    case 'denied':
      return 'MIDI 权限被拒绝，重试'
    default:
      return inputs.length
        ? `MIDI：${inputs[0]}${inputs.length > 1 ? ` +${inputs.length - 1}` : ''}`
        : '未检测到 MIDI 设备'
  }
}

export function MidiStatus({ compact = false }: { compact?: boolean }) {
  const status = useMidi((s) => s.status)
  const inputs = useMidi((s) => s.inputs)
  const text = label(status, inputs)

  if (compact) {
    return (
      <Button
        variant="ghost"
        size="md"
        iconOnly
        aria-label={text}
        title={text}
        disabled={status === 'pending' || status === 'unsupported'}
        onClick={() => {
          if (status !== 'ready') void connectMidi()
        }}
        className="relative"
      >
        <Cable size={17} />
        {inputs.length > 0 && (
          <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-ok" />
        )}
      </Button>
    )
  }

  switch (status) {
    case 'unsupported':
      return (
        <span className="font-ui text-[12px] text-muted" title="请使用 Chrome 或 Edge">
          {text}
        </span>
      )
    case 'ready':
      return (
        <div className="flex h-7 items-center gap-1.5 rounded-control border border-line bg-surface-2 px-2">
          <Cable size={13} className="text-muted" />
          <span className="font-ui text-[12px] text-muted">{text}</span>
        </div>
      )
    default:
      return (
        <Button
          variant="secondary"
          size="sm"
          disabled={status === 'pending'}
          onClick={() => void connectMidi()}
        >
          <Cable size={14} />
          {text}
        </Button>
      )
  }
}
