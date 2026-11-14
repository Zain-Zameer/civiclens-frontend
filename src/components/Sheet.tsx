import type { ReactNode } from 'react'
import { Drawer } from 'vaul'

import { useFrame } from './shell'

/** Bottom sheet, portalled inside the phone frame. Swipe down to close. */
export function Sheet({
  open,
  onOpenChange,
  title,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: ReactNode
}) {
  const frame = useFrame()

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} shouldScaleBackground={false}>
      <Drawer.Portal container={frame ?? undefined}>
        <Drawer.Overlay className="absolute inset-0 z-40" />
        <Drawer.Content
          aria-label={title}
          className="absolute inset-x-0 bottom-0 z-50 flex max-h-[88%] flex-col rounded-t-sheet border-t border-line bg-surface outline-none"
        >
          <div className="flex shrink-0 justify-center pb-1 pt-3">
            <span className="h-1 w-10 rounded-full bg-line2" aria-hidden />
          </div>
          <Drawer.Title className="sr-only">{title}</Drawer.Title>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain no-scrollbar">
            {children}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
