/* Form pieces for the sign-in screens (redesign v2). AuthField keeps the old
   Field's behaviour exactly: errors show after the field is left or the form
   is submitted, and the message is tied to the input for screen readers. */
import { WarningCircle } from '@phosphor-icons/react'
import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'

import { cn } from '@/lib/utils'

export function AuthField({
  label,
  helper,
  error,
  showErrors,
  right,
  className,
  onBlur,
  ...props
}: {
  label: string
  helper?: string
  error?: string
  showErrors?: boolean
  right?: ReactNode
} & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  const [touched, setTouched] = useState(false)
  const show = !!error && (touched || !!showErrors)
  const msg = show ? error : helper

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-callout font-medium text-foreground">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          {...props}
          onBlur={(e) => {
            setTouched(true)
            onBlur?.(e)
          }}
          aria-invalid={show || undefined}
          aria-describedby={msg ? `${id}-help` : undefined}
          className={cn(
            'flex h-12 w-full rounded-md border border-transparent bg-muted px-4 text-body text-foreground transition-colors placeholder:text-muted-foreground',
            'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring',
            'aria-[invalid=true]:border-destructive aria-[invalid=true]:bg-severity-dangerous-tint',
            right && 'pr-20',
            className,
          )}
        />
        {right && <div className="absolute inset-y-0 right-1.5 flex items-center">{right}</div>}
      </div>
      {msg && (
        <p
          id={`${id}-help`}
          className={cn('mt-1.5 text-callout', show ? 'text-destructive' : 'text-muted-foreground')}
          role={show ? 'alert' : undefined}
        >
          {msg}
        </p>
      )}
    </div>
  )
}

/** A server-side failure above the submit button: title and plain body. */
export function FormError({ title, body }: { title: string; body: string }) {
  return (
    <div role="alert" className="mb-3 flex items-start gap-3 rounded-md bg-severity-dangerous-tint p-3.5">
      <WarningCircle size={20} weight="fill" className="mt-0.5 shrink-0 text-destructive" aria-hidden />
      <div className="min-w-0">
        <p className="text-headline text-foreground">{title}</p>
        <p className="text-callout text-foreground/80">{body}</p>
      </div>
    </div>
  )
}
