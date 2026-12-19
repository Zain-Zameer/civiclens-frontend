/**
 * The feed of the monitoring console: a full-bleed square on `media`
 * (a warm near-black that does not change with the theme, because a camera
 * feed is always dark).
 *
 * It only *shows* things. Starting the camera, flipping it and sampling frames
 * all live in `src/lib/camera.ts`; the screen passes the values down. That is
 * what lets demo mode show a sample photo in exactly the same frame.
 *
 * Both the video and the photo are drawn with `object-contain`, never
 * `object-cover`: the frame sampler sends the WHOLE video frame to the AI, so
 * cropping it on screen would hide part of what the model saw. The reticle is
 * then laid on the real edges of the picture.
 */

import type { ReactNode, RefObject } from 'react'
import { useEffect, useRef, useState } from 'react'

import type { Facing } from '../../lib/camera'
import { cn } from '../../lib/ui'
import { FALLBACK_RECT, Reticle, containRect } from './Reticle'

export function CameraPane({
  showVideo,
  videoRef,
  facing,
  image,
  cover,
  analysing,
  reduceMotion,
  pinned,
  topLeft,
  topRight,
  bottomRight,
  label,
}: {
  /** the camera is on and has no error: keep the <video> mounted */
  showVideo: boolean
  videoRef: RefObject<HTMLVideoElement>
  facing: Facing
  /** a still to show instead of the video: a sample, a full photo, the last frame */
  image?: { url: string; alt: string } | null
  /** a full panel over the feed: starting, an error, a prompt. Hides the reticle. */
  cover?: ReactNode
  analysing: boolean
  reduceMotion: boolean
  /** the result, pinned to the reticle's corner */
  pinned?: ReactNode
  topLeft?: ReactNode
  topRight?: ReactNode
  bottomRight?: ReactNode
  /** accessible name of the whole feed region */
  label: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 })
  const [videoSize, setVideoSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 })
  const [imageSize, setImageSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 })

  /* The feed box changes size with the phone (375 / 390 / 430) and rotation. */
  useEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setBoxSize({ w: width, h: height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  /* The video's own size arrives after the stream starts, and changes when
     the camera is flipped. The 'resize' media event covers both. */
  useEffect(() => {
    const video = videoRef.current
    if (!showVideo || !video) return
    const read = () => setVideoSize({ w: video.videoWidth, h: video.videoHeight })
    read()
    video.addEventListener('loadedmetadata', read)
    video.addEventListener('resize', read)
    return () => {
      video.removeEventListener('loadedmetadata', read)
      video.removeEventListener('resize', read)
    }
  }, [showVideo, videoRef])

  const media = image ? imageSize : showVideo ? videoSize : null
  const hasMedia = !!image || (showVideo && videoSize.w > 0)
  const rect =
    (media && containRect(boxSize.w, boxSize.h, media.w, media.h)) ?? FALLBACK_RECT

  return (
    <div
      ref={box}
      role="region"
      aria-label={label}
      className="relative aspect-square w-full overflow-hidden bg-media text-on-media"
    >
      {/* The <video> stays mounted whenever the camera is on, even under a
          still or the "starting" panel: the stream needs an element to attach
          to before it can report any dimensions. */}
      {showVideo && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          aria-hidden
          className={cn(
            'absolute inset-0 size-full object-contain',
            // The front camera behaves like a mirror, the way a selfie view
            // should. The back camera must not be flipped.
            facing === 'user' && '-scale-x-100',
          )}
        />
      )}

      {image && (
        <img
          key={image.url}
          src={image.url}
          alt={image.alt}
          onLoad={(e) =>
            setImageSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })
          }
          className="absolute inset-0 size-full bg-media object-contain"
          draggable={false}
        />
      )}

      {cover ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-media px-8 text-center">
          {cover}
        </div>
      ) : (
        <Reticle rect={rect} analysing={analysing} reduceMotion={reduceMotion} dim={!hasMedia}>
          {hasMedia ? pinned : null}
        </Reticle>
      )}

      {/* HUD. Chips sit on media at 75% so they read over any picture. */}
      {(topLeft || topRight) && (
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">{topLeft}</div>
          <div className="shrink-0">{topRight}</div>
        </div>
      )}
      {bottomRight && <div className="absolute bottom-3 right-3">{bottomRight}</div>}
    </div>
  )
}

/** A small HUD readout chip on top of the feed. `yellow` is for ANALYSING only. */
export function HudChip({
  children,
  tone = 'default',
  wrap,
  className,
}: {
  children: ReactNode
  tone?: 'default' | 'yellow'
  /** long status text: wrap onto two lines instead of clipping */
  wrap?: boolean
  className?: string
}) {
  return (
    <span
      className={cn(
        'num inline-flex max-w-full items-center gap-1.5 px-2.5 py-1 text-caption',
        wrap ? 'rounded-md' : 'truncate whitespace-nowrap rounded-full',
        tone === 'yellow' ? 'bg-accent text-accent-foreground' : 'bg-media/75 text-on-media',
        className,
      )}
    >
      {children}
    </span>
  )
}
