import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

// Pills. `status` (yellow) = a report still moving; `done` = finished.
// Severity badges always carry an icon and a word (see components/severity).
const badgeVariants = cva(
  'inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-caption font-medium [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground',
        status: 'bg-accent text-accent-foreground',
        done: 'bg-status-done text-status-done-foreground',
        secondary: 'bg-secondary text-secondary-foreground',
        outline: 'border border-border bg-card text-foreground',
        destructive: 'bg-destructive text-destructive-foreground',
        'severity-neutral': 'bg-severity-neutral-tint text-severity-neutral',
        'severity-minor': 'bg-severity-minor-tint text-severity-minor',
        'severity-medium': 'bg-severity-medium-tint text-severity-medium',
        'severity-severe': 'bg-severity-severe-tint text-severity-severe',
        'severity-dangerous': 'bg-severity-dangerous text-severity-dangerous-foreground',
      },
      size: {
        default: '',
        sm: 'h-6 gap-1 px-2.5',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, size, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, size }), className)} {...props} />
}

export { Badge, badgeVariants }
