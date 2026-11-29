import type { ReactNode } from 'react'

interface SegmentedProps<T extends string> {
  value: T
  onChange(value: T): void
  options: { value: T; label: ReactNode; disabled?: boolean }[]
  size?: 'sm' | 'md'
  'aria-label'?: string
  className?: string
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  size = 'md',
  className = '',
  ...rest
}: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      className={`inline-flex items-center gap-0.5 rounded-control border border-line bg-surface-2 p-0.5 ${className}`}
      {...rest}
    >
      {options.map((o) => {
        const selected = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={[
              'rounded-[calc(var(--radius-control)-3px)] px-3 font-ui font-medium transition-all duration-150',
              'disabled:pointer-events-none disabled:opacity-40',
              size === 'sm' ? 'h-6 text-[12px]' : 'h-8 text-[13px]',
              selected
                ? 'bg-primary text-primary-ink shadow-[var(--control-shadow)]'
                : 'text-muted hover:text-text',
            ].join(' ')}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
