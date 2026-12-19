/**
 * The analysis reticle: four yellow corner brackets around the picture the AI
 * was given.
 *
 * Why the whole picture and not a box on the crack? The screener and the
 * grader return words and numbers (contract 4.1 and 4.2): damage type,
 * severity, sizes, reasons. They return NO coordinates. Drawing a box on the
 * crack would be inventing data in a safety tool, so the reticle frames
 * exactly what was analysed — the whole frame — and the result is pinned to
 * its corner.
 *
 * `rect` is in percent of the feed box, so the brackets sit on the real edges
 * of a letterboxed photo or video (see `containRect`).
 */

import type { ReactNode } from 'react'

import { cn } from '../../lib/ui'

export interface Rect {
  left: number
  top: number
  width: number
  height: number
}

/** The whole box, minus a small margin: used before the media has a size. */
export const FALLBACK_RECT: Rect = { left: 6, top: 6, width: 88, height: 88 }

/**
 * Where an `object-contain` picture of `mw x mh` lands inside a `cw x ch` box,
 * in percent. This is the same maths the browser uses to letterbox it.
 */
export function containRect(cw: number, ch: number, mw: number, mh: number): Rect | null {
  if (!cw || !ch || !mw || !mh) return null
  const scale = Math.min(cw / mw, ch / mh)
  const w = mw * scale
  const h = mh * scale
  return {
    left: ((cw - w) / 2 / cw) * 100,
    top: ((ch - h) / 2 / ch) * 100,
    width: (w / cw) * 100,
    height: (h / ch) * 100,
  }
}

const CORNER = 'absolute size-7 border-yellow'

export function Reticle({
  rect,
  analysing,
  reduceMotion,
  dim,
  children,
}: {
  rect: Rect
  /** a frame or photo is with the AI right now: sweep the scan line */
  analysing: boolean
  reduceMotion: boolean
  /** nothing to analyse yet: draw the brackets faintly */
  dim?: boolean
  /** the result, pinned inside the bottom-left corner */
  children?: ReactNode
}) {
  return (
    <div
      className={cn(
        'pointer-events-none absolute transition-all duration-base ease-out',
        dim && 'opacity-40',
      )}
      style={{
        left: `${rect.left}%`,
        top: `${rect.top}%`,
        width: `${rect.width}%`,
        height: `${rect.height}%`,
      }}
    >
      <span aria-hidden className={cn(CORNER, 'left-0 top-0 rounded-tl-tag border-l-3 border-t-3')} />
      <span aria-hidden className={cn(CORNER, 'right-0 top-0 rounded-tr-tag border-r-3 border-t-3')} />
      <span aria-hidden className={cn(CORNER, 'bottom-0 left-0 rounded-bl-tag border-b-3 border-l-3')} />
      <span aria-hidden className={cn(CORNER, 'bottom-0 right-0 rounded-br-tag border-b-3 border-r-3')} />

      {/* The scan line is a live status indicator, so it may loop. Under
          reduced motion it is not drawn at all; the HUD says "Analysing". */}
      {analysing && !reduceMotion && (
        <span aria-hidden className="absolute inset-x-1 h-0.5 animate-sweep rounded-full bg-yellow" />
      )}

      {children && (
        <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center gap-1.5">
          {children}
        </div>
      )}
    </div>
  )
}
