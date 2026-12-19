/**
 * The browser's mirror of the server's simulated clock.
 *
 * The clock itself lives in Postgres so the server and the browser agree
 * (contract section 6). But at the demo speed of 43200x, a month passes every
 * real minute — asking the server for the time often enough to animate that
 * would be silly. So we poll the anchor every 15 seconds and *interpolate*
 * locally in between, four times a second, with the contract's formula:
 *
 *     sim_now = epoch_sim + (real_now - epoch_real) * speed      (running)
 *     sim_now = epoch_sim                                        (paused)
 *
 * Because the anchor is re-fetched regularly, local drift can never build up.
 */

import { useCallback, useEffect, useRef, useState } from 'react'

import { monitoringApi, type Clock } from './monitoring'

/** The contract's formula, in one place so nothing else re-derives it. */
function simNowFrom(clock: Clock, realNowMs: number): Date {
  const epochSim = new Date(clock.epoch_sim).getTime()
  if (clock.paused) return new Date(epochSim)
  const epochReal = new Date(clock.epoch_real).getTime()
  return new Date(epochSim + (realNowMs - epochReal) * clock.speed)
}

export interface SimClock {
  clock: Clock | null
  /** interpolated locally between polls, updated ~4x a second */
  simNow: Date | null
  loading: boolean
  error: string | null
  setSpeed: (speed: number) => Promise<void>
  setPaused: (paused: boolean) => Promise<void>
  reset: () => Promise<void>
  refresh: () => Promise<void>
}

export function useSimClock(pollMs = 15000): SimClock {
  const [clock, setClock] = useState<Clock | null>(null)
  const [simNow, setSimNow] = useState<Date | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // The clock the ticking timer reads. A ref, not state, so the timer is set up
  // once and never torn down and rebuilt on every poll.
  const clockRef = useRef<Clock | null>(null)
  // Guards setState after the screen has gone (a poll can land late).
  const alive = useRef(true)

  const apply = useCallback((next: Clock) => {
    clockRef.current = next
    setClock(next)
    setSimNow(simNowFrom(next, Date.now()))
    setError(null)
  }, [])

  const refresh = useCallback(async () => {
    try {
      const next = await monitoringApi.clock()
      if (!alive.current) return
      apply(next)
    } catch (err) {
      if (!alive.current) return
      setError(err instanceof Error ? err.message : 'The demo clock could not be read.')
    } finally {
      if (alive.current) setLoading(false)
    }
  }, [apply])

  // One effect owns both timers, and clears both on unmount.
  useEffect(() => {
    alive.current = true
    void refresh()

    const poll = window.setInterval(() => {
      void refresh()
    }, pollMs)

    // 250 ms is smooth enough to read and cheap enough to ignore.
    const tick = window.setInterval(() => {
      const c = clockRef.current
      if (c) setSimNow(simNowFrom(c, Date.now()))
    }, 250)

    return () => {
      alive.current = false
      window.clearInterval(poll)
      window.clearInterval(tick)
    }
  }, [pollMs, refresh])

  // Every change re-anchors on the server, so we just adopt the row it returns.
  const send = useCallback(
    async (body: { speed?: number; paused?: boolean; reset?: boolean }) => {
      try {
        const next = await monitoringApi.setClock(body)
        if (!alive.current) return
        apply(next)
      } catch (err) {
        if (!alive.current) return
        setError(err instanceof Error ? err.message : 'The demo clock could not be changed.')
      }
    },
    [apply],
  )

  const setSpeed = useCallback((speed: number) => send({ speed }), [send])
  const setPaused = useCallback((paused: boolean) => send({ paused }), [send])
  const reset = useCallback(() => send({ reset: true }), [send])

  return { clock, simNow, loading, error, setSpeed, setPaused, reset, refresh }
}
