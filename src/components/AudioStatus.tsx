import { Loader2, Music, Piano, VolumeX } from 'lucide-react'
import { useAudioVoice } from '@/audio/engine'

const LABELS = {
  off: '点击页面任意处启用声音',
  loading: '正在加载钢琴采样…',
  sampler: '钢琴采样',
  synth: '合成音色（采样加载失败）',
} as const

export function AudioStatus() {
  const voice = useAudioVoice()
  const Icon = voice === 'off' ? VolumeX : voice === 'loading' ? Loader2 : voice === 'sampler' ? Piano : Music
  return (
    <div
      className="flex h-7 items-center gap-1.5 rounded-control border border-line bg-surface-2 px-2"
      title={LABELS[voice]}
    >
      <Icon size={13} className={`text-muted ${voice === 'loading' ? 'animate-spin' : ''}`} />
      <span className="hidden font-ui text-[12px] text-muted lg:inline">{LABELS[voice]}</span>
    </div>
  )
}
