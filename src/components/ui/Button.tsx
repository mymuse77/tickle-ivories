import { forwardRef, type ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost'
type Size = 'sm' | 'md'

interface BaseProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
}

export type ButtonProps = BaseProps &
  ({ iconOnly: true; 'aria-label': string } | { iconOnly?: false; 'aria-label'?: string })

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-primary text-primary-ink shadow-[var(--control-shadow)] hover:brightness-95 active:brightness-90',
  secondary:
    'bg-surface-2 text-text border border-line shadow-[var(--control-shadow)] hover:bg-surface-3 active:bg-surface-2',
  ghost: 'text-muted hover:bg-surface-2 hover:text-text active:bg-surface-3',
}

const SIZES: Record<Size, string> = {
  sm: 'h-7 px-2.5 text-[13px]',
  md: 'h-9 px-3.5',
}

const ICON_SIZES: Record<Size, string> = {
  sm: 'h-7 w-7',
  md: 'h-9 w-9',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', iconOnly, className = '', type = 'button', ...rest },
  ref,
) {
  const cls = [
    'ti-btn inline-flex select-none items-center justify-center gap-1.5 rounded-control font-ui font-medium transition-all duration-150',
    'disabled:pointer-events-none disabled:opacity-40',
    VARIANTS[variant],
    iconOnly ? `ti-icon ${ICON_SIZES[size]}` : SIZES[size],
    className,
  ].join(' ')
  return <button ref={ref} type={type} className={cls} {...rest} />
})
