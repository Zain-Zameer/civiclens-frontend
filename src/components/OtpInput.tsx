import { useEffect, useRef } from 'react'

import { cn, haptic } from '../lib/ui'

const LEN = 6

export function OtpInput({
  value,
  onChange,
  onComplete,
  error,
  disabled,
  autoFocus = true,
}: {
  value: string
  onChange: (v: string) => void
  onComplete?: (v: string) => void
  error?: boolean
  disabled?: boolean
  autoFocus?: boolean
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus()
  }, [autoFocus])

  useEffect(() => {
    if (error) {
      haptic([25, 50, 25])
      refs.current[Math.min(value.length, LEN - 1)]?.focus()
    }
  }, [error]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (next: string) => {
    const clean = next.replace(/\D/g, '').slice(0, LEN)
    onChange(clean)
    if (clean.length === LEN) {
      haptic(12)
      refs.current[LEN - 1]?.blur()
      onComplete?.(clean)
    }
  }

  const handleChange = (index: number, raw: string) => {
    const digits = raw.replace(/\D/g, '')
    if (!digits) return
    if (digits.length > 1) {
      set(digits)
      refs.current[Math.min(digits.length, LEN - 1)]?.focus()
      return
    }
    const chars = value.padEnd(LEN, ' ').split('')
    chars[index] = digits
    set(chars.join('').replace(/\s/g, ''))
    if (index < LEN - 1) refs.current[index + 1]?.focus()
  }

  const handleKey = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault()
      if (value[index]) {
        const chars = value.split('')
        chars.splice(index, 1)
        onChange(chars.join(''))
        return
      }
      if (index > 0) {
        onChange(value.slice(0, index - 1) + value.slice(index))
        refs.current[index - 1]?.focus()
      }
      return
    }
    if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault()
      refs.current[index - 1]?.focus()
    }
    if (e.key === 'ArrowRight' && index < LEN - 1) {
      e.preventDefault()
      refs.current[index + 1]?.focus()
    }
  }

  return (
    <div
      className={cn('flex justify-between gap-2', error && 'animate-nudge')}
      role="group"
      aria-label="Six digit code"
    >
      {Array.from({ length: LEN }).map((_, i) => {
        const char = value[i] ?? ''
        const focused = value.length === i
        return (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el
            }}
            value={char}
            onChange={(e) => handleChange(i, e.target.value)}
            onKeyDown={(e) => handleKey(i, e)}
            onFocus={(e) => e.currentTarget.select()}
            onPaste={(e) => {
              e.preventDefault()
              set(e.clipboardData.getData('text'))
            }}
            disabled={disabled}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label={`Digit ${i + 1}`}
            maxLength={LEN}
            className={cn(
              'num h-[56px] w-[48px] rounded-input border-[1.5px] bg-surface text-center',
              'text-[1.5rem] font-semibold text-ink caret-primary',
              'transition-[border-color,box-shadow] duration-200 ease-out focus:outline-none',
              error
                ? 'border-danger focus:border-danger focus:shadow-[0_0_0_3px_rgb(var(--danger)/0.14)]'
                : focused || char
                  ? 'border-primary focus:shadow-[0_0_0_3px_rgb(var(--primary-tint))]'
                  : 'border-line2 focus:border-primary focus:shadow-[0_0_0_3px_rgb(var(--primary-tint))]',
            )}
          />
        )
      })}
    </div>
  )
}
