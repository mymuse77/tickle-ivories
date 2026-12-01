import { NavLink } from 'react-router-dom'
import { skins, type SkinId } from '@/skins'
import { useSettings } from '@/state/settings'
import { AudioStatus } from './AudioStatus'
import { MidiStatus } from './MidiStatus'
import { Segmented } from './ui/Segmented'

function PianoGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <g fill="rgb(var(--c-primary))">
        <rect x="1" y="1" width="5" height="16" rx="1" />
        <rect x="6.5" y="1" width="5" height="16" rx="1" />
        <rect x="12" y="1" width="5" height="16" rx="1" />
      </g>
      <rect x="4.4" y="1" width="3.2" height="9.5" rx="0.7" fill="rgb(var(--c-surface-1))" />
      <rect x="9.9" y="1" width="3.2" height="9.5" rx="0.7" fill="rgb(var(--c-surface-1))" />
    </svg>
  )
}

export function AppHeader() {
  const skin = useSettings((s) => s.skin)
  const setSkin = useSettings((s) => s.setSkin)
  return (
    <header className="ti-app-header flex min-h-[52px] shrink-0 items-center gap-6 border-b border-line bg-surface-1 px-4 shadow-[var(--panel-shadow),var(--chrome-highlight)]">
      <div className="flex items-center gap-2">
        <PianoGlyph />
        <span className="whitespace-nowrap font-ui text-[16px] font-semibold text-text">Tickle Ivories</span>
      </div>
      <nav className="flex items-center gap-1">
        {[
          { to: '/', label: '曲库', end: true },
          { to: '/free', label: '自由练习', end: false },
        ].map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.end}
            className={({ isActive }) =>
              [
                'flex h-8 items-center rounded-control px-2.5 font-ui transition-colors duration-150',
                isActive ? 'bg-surface-2 text-text' : 'text-muted hover:bg-surface-2 hover:text-text',
              ].join(' ')
            }
          >
            {l.label}
          </NavLink>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-2">
        <Segmented
          options={(Object.keys(skins) as SkinId[]).map((id) => ({ value: id, label: skins[id].name }))}
          value={skin}
          onChange={setSkin}
          aria-label="皮肤"
        />
        <MidiStatus />
        <AudioStatus />
      </div>
    </header>
  )
}
