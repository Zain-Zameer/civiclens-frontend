/**
 * The demo clock: a readout on the feed, and this sheet for changing it.
 *
 * It used to be a 350 to 500 px block above the camera. The clock is set once
 * per demo, so it now lives one tap away and the feed gets the space.
 *
 * The sheet says the one thing the professor should understand about it
 * (contract section 6): the sim clock speeds up DETERIORATION only. The camera
 * still samples in real seconds, because a phone camera cannot be sped up.
 */

import { ArrowCounterClockwise, Clock, PaperPlaneTilt, Pause, Play } from '@phosphor-icons/react'

import { Button } from './ui'
import { Sheet } from '../Sheet'
import { simStamp } from '../../lib/monitoring'
import type { SimClock } from '../../lib/simClock'
import { cn, haptic } from '../../lib/ui'

/** Short words for the HUD, where "1 month a minute" does not fit. */
export function speedShort(speed: number): string {
  if (speed === 1) return 'real time'
  if (speed === 3600) return '1 h/s'
  if (speed === 43200) return '1 mo/min'
  if (speed === 86400) return '2 mo/min'
  return `${speed.toLocaleString()}×`
}

/** How long a 6-month window takes in real time at this speed. */
function sixMonthsTakes(speed: number): string {
  const realSeconds = (180 * 86_400) / Math.max(1, speed)
  if (realSeconds < 120) return `about ${Math.round(realSeconds)} seconds`
  if (realSeconds < 7200) return `about ${Math.round(realSeconds / 60)} minutes`
  if (realSeconds < 172_800) return `about ${Math.round(realSeconds / 3600)} hours`
  return `about ${Math.round(realSeconds / 86_400)} days`
}

export function ClockSheet({
  open,
  onOpenChange,
  clock,
  speeds,
  onTick,
  ticking,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  clock: SimClock
  speeds: { value: number; label: string }[]
  /** "send what is due now": nudges the server's scheduler */
  onTick: () => void
  ticking: boolean
}) {
  const paused = clock.clock?.paused ?? false
  const speed = clock.clock?.speed ?? 1

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Demo clock"
      description="Speeds up how fast damage ages, so a repair window plays out during the demo."
    >
      <div className="space-y-6 px-screen pb-2 pt-2">
        {/* ------------------------------------------------ the readout */}
        <div className="flex items-center gap-3">
          <span className="grid size-tap shrink-0 place-items-center rounded-full bg-muted text-foreground" aria-hidden>
            <Clock size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="num text-heading text-foreground">
              {clock.simNow ? simStamp(clock.simNow.toISOString()) : 'Reading the clock…'}
            </p>
            <p className="text-callout text-muted-foreground">
              {paused ? 'Paused' : `Running at ${speedShort(speed)}`}
            </p>
          </div>
          <button
            type="button"
            aria-pressed={!paused}
            aria-label="Demo clock running"
            onClick={() => {
              haptic(8)
              void clock.setPaused(!paused)
            }}
            className={cn(
              'grid size-control shrink-0 place-items-center rounded-full press focus-ring',
              paused ? 'bg-primary text-primary-foreground' : 'border-1.5 border-foreground bg-card text-foreground',
            )}
          >
            {paused ? <Play size={22} weight="fill" aria-hidden /> : <Pause size={22} weight="fill" aria-hidden />}
          </button>
        </div>

        {clock.error && (
          <p role="alert" className="rounded-md bg-severity-dangerous-tint p-3 text-callout text-foreground">
            The demo clock could not be reached. Check the server, then try again.
          </p>
        )}

        {/* --------------------------------------------------- the speeds */}
        <div>
          <h3 id="clock-speed" className="mb-2 text-body font-semibold text-foreground">
            Speed
          </h3>
          <div role="radiogroup" aria-labelledby="clock-speed" className="space-y-2">
            {speeds.map((s) => {
              const on = speed === s.value
              return (
                <button
                  key={s.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    haptic(6)
                    void clock.setSpeed(s.value)
                  }}
                  className={cn(
                    'flex min-h-control w-full items-center gap-3 rounded-md border-1.5 px-4 text-left press focus-ring',
                    on ? 'border-foreground bg-muted' : 'border-border-strong bg-card hover:bg-muted',
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      'grid size-5 shrink-0 place-items-center rounded-full border-1.5',
                      on ? 'border-foreground' : 'border-border-strong',
                    )}
                  >
                    {on && <span className="size-2.5 rounded-full bg-primary" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-body font-semibold text-foreground">{s.label}</span>
                    <span className="block text-caption text-muted-foreground">
                      A 6-month window takes {sixMonthsTakes(s.value)}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
          <p className="mt-3 text-callout text-muted-foreground">
            Only damage ages faster. The camera still looks every few real seconds, because a phone
            camera cannot be sped up.
          </p>
        </div>

        {/* -------------------------------------------------- the actions */}
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={<ArrowCounterClockwise size={18} aria-hidden />}
            onClick={() => {
              haptic(8)
              void clock.reset()
            }}
          >
            Reset to today
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={ticking}
            icon={<PaperPlaneTilt size={18} aria-hidden />}
            onClick={() => {
              haptic(8)
              onTick()
            }}
          >
            Send what's due
          </Button>
        </div>
      </div>
    </Sheet>
  )
}
