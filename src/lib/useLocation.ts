import { useEffect, useState } from 'react'

import { currentPosition } from './photo'

export interface LatLng {
  lat: number
  lng: number
}

/** Last known position, remembered between sessions so maps open sensibly. */
const KEY = 'civiclens.lastPos'
const FALLBACK: LatLng = { lat: 28.6139, lng: 77.209 } // New Delhi

export function lastKnown(): LatLng {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const p = JSON.parse(raw) as LatLng
      if (Number.isFinite(p.lat) && Number.isFinite(p.lng)) return p
    }
  } catch {
    /* ignore */
  }
  return FALLBACK
}

export function remember(p: LatLng) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
  } catch {
    /* ignore */
  }
}

export function useMyLocation(ask = true) {
  const [position, setPosition] = useState<LatLng>(lastKnown)
  const [precise, setPrecise] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!ask) return
    let alive = true
    currentPosition()
      .then((p) => {
        if (!alive) return
        setPosition(p)
        setPrecise(true)
        remember(p)
      })
      .catch((e: Error) => alive && setError(e.message))
    return () => {
      alive = false
    }
  }, [ask])

  return { position, precise, error }
}

export function distanceM(a: LatLng, b: LatLng): number {
  const R = 6371000
  const p1 = (a.lat * Math.PI) / 180
  const p2 = (b.lat * Math.PI) / 180
  const dp = p2 - p1
  const dl = ((b.lng - a.lng) * Math.PI) / 180
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function prettyDistance(m: number): string {
  if (m < 950) return `${Math.round(m / 10) * 10} m away`
  if (m < 20_000) return `${(m / 1000).toFixed(1)} km away`
  return `${Math.round(m / 1000)} km away`
}
