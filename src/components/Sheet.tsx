import { X } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { Drawer } from 'vaul'

import { cn } from '../lib/ui'
import { useFrame } from './shell'

/**
 * Bottom sheet, portalled inside the phone frame. Swipe down, tap the scrim or
 * the close button to dismiss. A visible title, a 44px close button and a
 * safe-area bottom inset (DESIGN.md, Components).
 *
 * `dismissible={false}` locks it while work is in flight (e.g. the AI is
 * checking a fix photo), so a stray swipe cannot throw the result away.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  dismissible = true,
  hideTitle = false,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
  /** sticky footer for the sheet's primary action */
  footer?: ReactNode
  dismissible?: boolean
  /** keep the title for screen readers only (when the content has its own heading) */
  hideTitle?: boolean
}) {
  const frame = useFrame()

  return (
    <Drawer.Root
      open={open}
      onOpenChange={(o) => (dismissible || o ? onOpenChange(o) : undefined)}
      dismissible={dismissible}
      shouldScaleBackground={false}
    >
      <Drawer.Portal container={frame ?? undefined}>
        <Drawer.Overlay className="absolute inset-0 z-scrim" />
        <Drawer.Content
          className="absolute inset-x-0 bottom-0 z-sheet flex max-h-sheet flex-col rounded-t-sheet bg-surface shadow-overlay outline-none"
        >
          <div className="flex shrink-0 justify-center pt-2.5" aria-hidden>
            <span className="h-1 w-10 rounded-full bg-line2" />
          </div>
          <div className="flex shrink-0 items-start gap-2 px-screen pb-2 pt-1">
            <div className={cn('min-w-0 flex-1 pt-2', hideTitle && 'sr-only')}>
              <Drawer.Title className="text-section text-ink">{title}</Drawer.Title>
              {description ? (
                <Drawer.Description className="mt-0.5 text-small text-ink2">{description}</Drawer.Description>
              ) : (
                <Drawer.Description className="sr-only">{title}</Drawer.Description>
              )}
            </div>
            {dismissible && (
              <button
                type="button"
                aria-label="Close"
                onClick={() => onOpenChange(false)}
                className="-mr-2 ml-auto grid size-tap shrink-0 place-items-center rounded-full text-ink2 press focus-ring hover:bg-fill"
              >
                <X size={22} aria-hidden />
              </button>
            )}
          </div>
          <div className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain no-scrollbar', !footer && 'safe-bottom-lg')}>
            {children}
          </div>
          {footer && <div className="shrink-0 border-t border-line px-screen pt-3 safe-bottom-lg">{footer}</div>}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
