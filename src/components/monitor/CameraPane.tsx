/**
 * The camera surface: a 4:3 card with the live feed in it.
 *
 * This component only *shows* things. Starting the camera, flipping it and
 * sampling frames all live in `src/lib/camera.ts` — the screen above passes the
 * values down. Keeping it dumb means the demo mode (bundled sample photos) can
 * reuse the same frame without a camera at all.
 */

import { Camera, CameraRotate } from '@phosphor-icons/react'
import type { ReactNode, RefObject } from 'react'

import { Button, IconButton, Skeleton } from '../bits'
import type { Facing } from '../../lib/camera'
import { cn, haptic } from '../../lib/ui'

export function CameraPane({
  enabled,
  facing,
  onFlip,
  videoRef,
  error,
  starting,
  hasMultipleCameras,
  onRetry,
  overlay,
  footer,
  className,
}: {
  enabled: boolean
  facing: Facing
  onFlip: () => void
  videoRef: RefObject<HTMLVideoElement>
  error: string | null
  starting: boolean
  hasMultipleCameras: boolean
  onRetry: () => void
  /** shown as a small overlay chip, e.g. "12 frames · 3 checked" */
  overlay?: ReactNode
  /** drawn over the feed, e.g. a severity badge */
  footer?: ReactNode
  className?: string
}) {
  const showFeed = enabled && !error
  const ready = showFeed && !starting

  return (
    <div
      className={cn(
        'relative aspect-[4/3] w-full overflow-hidden rounded-card border border-line bg-fill',
        className,
      )}
    >
      {/* The <video> stays mounted the whole time the camera is on, even while
          the "starting" placeholder covers it — the stream needs an element to
          attach to before it can report any dimensions. */}
      {showFeed && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={cn(
            'h-full w-full object-cover',
            // The front camera behaves like a mirror, the way a selfie view
            // should. The back camera must not be flipped.
            facing === 'user' && 'scale-x-[-1]',
          )}
        />
      )}

      {/* starting ------------------------------------------------------- */}
      {showFeed && starting && (
        <div className="absolute inset-0">
          <Skeleton className="h-full w-full" />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-ink2">
            <Camera size={28} aria-hidden />
            <p className="text-small">Starting the camera…</p>
          </div>
        </div>
      )}

      {/* camera off ----------------------------------------------------- */}
      {!enabled && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-fill px-6 text-center text-ink2">
          <Camera size={28} aria-hidden />
          <p className="text-small">The camera is off.</p>
        </div>
      )}

      {/* a problem — calm, with one thing to do ------------------------- */}
      {enabled && error && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-fill px-6 text-center"
          role="status"
        >
          <Camera size={28} className="text-ink2" aria-hidden />
          <p className="max-w-[19rem] text-small text-ink2">{error}</p>
          <Button variant="secondary" full={false} onClick={onRetry} className="min-h-[44px] px-5">
            Retry
          </Button>
        </div>
      )}

      {/* chrome over the live feed -------------------------------------- */}
      {ready && (
        <>
          <div className="pointer-events-none absolute left-3 top-3 flex flex-col items-start gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-tiny font-semibold text-ink shadow-card">
              {/* the one spot of road-marking yellow on this screen */}
              <span className="h-2 w-2 rounded-full bg-yellow" aria-hidden />
              LIVE
            </span>
            {overlay && (
              <span className="inline-flex items-center rounded-full bg-surface px-2.5 py-1 text-tiny text-ink2 shadow-card">
                {overlay}
              </span>
            )}
          </div>

          {hasMultipleCameras && (
            <IconButton
              label={facing === 'user' ? 'Use the back camera' : 'Use the front camera'}
              onClick={() => {
                haptic(8)
                onFlip()
              }}
              className="absolute right-2 top-2 bg-surface shadow-card hover:bg-fill"
            >
              <CameraRotate size={22} aria-hidden />
            </IconButton>
          )}

          {footer && <div className="absolute inset-x-3 bottom-3 flex justify-start">{footer}</div>}
        </>
      )}
    </div>
  )
}
