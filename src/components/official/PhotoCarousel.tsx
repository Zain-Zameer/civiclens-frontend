import { CaretLeft, CaretRight, ImageSquare } from '@phosphor-icons/react'
import { useReducedMotion } from 'framer-motion'
import { useRef, useState } from 'react'

import { SharedHero } from '../SharedHero'
import { Button } from '../ui/button'

export type CarouselPhoto = { id: string; url: string; note: string | null; alt: string }

/**
 * Residents' photos, swipeable (scroll-snap), with "Photo 1 of 3" on a media
 * chip, previous/next buttons for keyboard and pointer users, and the
 * resident's note as a caption below the photo instead of text over the image.
 */
export function PhotoCarousel({ photos }: { photos: CarouselPhoto[] }) {
  const reduce = useReducedMotion()
  const track = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const many = photos.length > 1
  const current = photos[Math.min(index, photos.length - 1)]

  const go = (i: number) => {
    const el = track.current
    if (!el) return
    const next = Math.max(0, Math.min(photos.length - 1, i))
    el.scrollTo({ left: next * el.clientWidth, behavior: reduce ? 'auto' : 'smooth' })
  }

  return (
    <figure>
      <SharedHero className="relative rounded-lg bg-media" radius={20}>
        {photos.length === 0 ? (
          <div className="grid aspect-photo place-items-center bg-card text-muted-foreground">
            <span className="flex flex-col items-center gap-2 text-callout">
              <ImageSquare size={28} aria-hidden />
              No photo with this report
            </span>
          </div>
        ) : (
          <div
            ref={track}
            role={many ? 'region' : undefined}
            aria-roledescription={many ? 'carousel' : undefined}
            aria-label={many ? "Residents' photos" : undefined}
            tabIndex={many ? 0 : undefined}
            className="peer flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain no-scrollbar outline-none"
            onScroll={(e) => {
              const el = e.currentTarget
              setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)))
            }}
          >
            {photos.map((p, i) => (
              <div
                key={p.id}
                role={many ? 'group' : undefined}
                aria-roledescription={many ? 'slide' : undefined}
                aria-label={many ? `Photo ${i + 1} of ${photos.length}` : undefined}
                className="aspect-photo w-full shrink-0 snap-center"
              >
                <img src={p.url} alt={p.alt} className="size-full object-cover" draggable={false} />
              </div>
            ))}
          </div>
        )}
        {/* keyboard focus ring drawn over the photo (an outline would be clipped by the frame) */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-lg ring-inset ring-accent peer-focus-visible:ring-4"
        />

        {many && (
          <>
            <span
              aria-live="polite"
              className="num pointer-events-none absolute bottom-3 left-3 rounded-full bg-card px-3 py-1 text-caption font-medium text-foreground"
            >
              Photo {index + 1} of {photos.length}
            </span>
            <div className="absolute bottom-2.5 right-2.5 flex gap-2">
              <Button variant="outline" size="icon" aria-label="Previous photo" onClick={() => go(index - 1)} className="border-0 shadow-float">
                <CaretLeft size={20} aria-hidden />
              </Button>
              <Button variant="outline" size="icon" aria-label="Next photo" onClick={() => go(index + 1)} className="border-0 shadow-float">
                <CaretRight size={20} aria-hidden />
              </Button>
            </div>
          </>
        )}
      </SharedHero>

      {current?.note && (
        <figcaption className="mt-2 rounded-md bg-card px-3.5 py-2.5 text-callout text-muted-foreground">
          <span className="font-semibold text-foreground">Resident's note: </span>
          {current.note}
        </figcaption>
      )}
    </figure>
  )
}
