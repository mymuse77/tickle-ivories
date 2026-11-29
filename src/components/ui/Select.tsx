import { forwardRef, type SelectHTMLAttributes } from 'react'
import { ChevronDown } from 'lucide-react'

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className = '', children, ...rest }, ref) {
    return (
      <div className={`relative inline-flex items-center ${className}`}>
        <select
          ref={ref}
          className="h-9 w-full appearance-none rounded-control border border-line bg-surface-2 pl-2.5 pr-8 font-ui text-text transition-colors duration-150 hover:bg-surface-3 disabled:pointer-events-none disabled:opacity-40"
          {...rest}
        >
          {children}
        </select>
        <ChevronDown size={14} className="pointer-events-none absolute right-2.5 text-muted" />
      </div>
    )
  },
)
