import { useEffect, useRef, type ReactNode } from 'react'

/**
 * A decorative preview that must not take focus or reach screen readers, such
 * as a map thumbnail inside a link (Leaflet markers are focusable on their
 * own). Sets the HTML `inert` attribute, which React 18 does not type yet.
 */
export function Inert({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.setAttribute('inert', '')
  }, [])
  return (
    <div ref={ref} aria-hidden className={className}>
      {children}
    </div>
  )
}
