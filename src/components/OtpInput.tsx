import { useEffect, useRef } from 'react'

import { cn, haptic } from '../lib/ui'

const LEN = 6

/**
 * Six one-digit boxes that behave like one field: typing moves forward,
 * Backspace moves back, paste and SMS autofill fill every box. The boxes
 * share the row's width, so they fit a 320px phone and never overflow.
 */
export function OtpInput({
  value,
  onChange,
  onComplete,
  error,
  disabled,
  autoFocus = true,
  describedBy,
}: {
  value: string
  onChange: (v: string) => void
  onComplete?: (v: string) => void
  error?: boolean
  disabled?: boolean
  autoFocus?: boolean
  /** id of the help or error text under the boxes */
  describedBy?: string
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
      className={cn('flex gap-2', error && 'animate-nudge')}
      role="group"
      aria-label="Six digit code"
      aria-describedby={describedBy}
    >
      {Array.from({ length: LEN }).map((_, i) => {
        const char = value[i] ?? ''
        const next = value.length === i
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
            aria-label={`Digit ${i + 1} of ${LEN}`}
            aria-invalid={error || undefined}
            maxLength={LEN}
            className={cn(
              // redesign v2: white boxes on the canvas, ink edge once filled or next, red when wrong
              'num h-14 min-w-0 flex-1 rounded-md border-2 bg-card text-center text-title text-foreground caret-foreground',
              'transition duration-fast ease-out focus:outline-none disabled:bg-muted disabled:text-muted-foreground',
              error
                ? 'border-destructive bg-severity-dangerous-tint focus:shadow-focus-danger'
                : char || next
                  ? 'border-foreground focus:shadow-focus'
                  : 'border-transparent focus:border-foreground focus:shadow-focus',
            )}
          />
        )
      })}
    </div>
  )
}
