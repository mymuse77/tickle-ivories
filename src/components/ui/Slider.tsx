import { forwardRef, type InputHTMLAttributes } from 'react'

export const Slider = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Slider({ className = '', ...rest }, ref) {
    return <input ref={ref} type="range" className={`ti-slider ${className}`} {...rest} />
  },
)
