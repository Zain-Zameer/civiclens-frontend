/**
 * The panel that is operated live, on a phone, in front of an audience.
 *
 * So: big targets, words instead of icons-only, and no hidden state. The
 * live/demo switch is two chips rather than a toggle, because a toggle makes
 * the viewer guess which way is "on".
 *
 * It owns no state of its own — the screen above holds the mode and the clock,
 * and this component only draws them and calls back.
 */

import {
  ArrowCounterClockwise,
  CircleNotch,
  FastForward,
  Pause,
  Play,
  VideoCamera,
} from '@phosphor-icons/react'

import { Chip } from '../bits'
import {
  simStamp,
  type MonitorConfig,
  type MonitorMode,
} from '../../lib/monitoring'
import type { useSimClock } from '../../lib/simClock'
import { cn, haptic } from '../../lib/ui'

export function DemoControls({
  mode,
  onModeChange,
  samples,
  onPickSample,
  busySample,
  clock,
  speeds,
  onTick,
}: {
  mode: MonitorMode
  onModeChange: (m: MonitorMode) => void
  samples: MonitorConfig['samples']
  onPickSample: (id: string) => void
  /** the sample id currently being sent, so one thumbnail can show a spinner */
  busySample: string | null
  clock: ReturnType<typeof useSimClock>
  speeds: { value: number; label: string }[]
  onTick?: () => void
}) {
  const paused = clock.clock?.paused ?? false
  const speed = clock.clock?.speed ?? 1

  return (
    <section className="card p-4">
      {/* ------------------------------------------- live camera or samples */}
      <p className="mb-2 text-tiny font-semibold uppercase tracking-wide text-ink2">
        What the app is watching
      </p>
      <div className="flex gap-2">
        <Chip
          active={mode === 'live'}
          onClick={() => {
            haptic(8)
            onModeChange('live')
          }}
          className="min-h-[48px] flex-1 justify-center"
        >
          <span className="inline-flex items-center gap-1.5">
            <VideoCamera size={18} weight={mode === 'live' ? 'fill' : 'regular'} aria-hidden />
            Live camera
          </span>
        </Chip>
        <Chip
          active={mode === 'demo'}
          onClick={() => {
            haptic(8)
            onModeChange('demo')
          }}
          className="min-h-[48px] flex-1 justify-center"
        >
          <span className="inline-flex items-center gap-1.5">
            <FastForward size={18} weight={mode === 'demo' ? 'fill' : 'regular'} aria-hidden />
            Demo samples
          </span>
        </Chip>
      </div>

      {/* --------------------------------------------- the bundled photos */}
      {mode === 'demo' && (
        <div className="mt-4">
          <p className="mb-2 text-tiny font-semibold uppercase tracking-wide text-ink2">
            Tap a photo to analyse it
          </p>
          {samples.length === 0 ? (
            <p className="text-small text-ink2">
              The server has no sample photos bundled yet.
            </p>
          ) : (
            <div className="-mx-1 flex gap-2.5 overflow-x-auto px-1 pb-1 no-scrollbar">
              {samples.map((s) => {
                const busy = busySample === s.id
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={!!busySample}
                    onClick={() => {
                      haptic(10)
                      onPickSample(s.id)
                    }}
                    className={cn(
                      'w-[104px] shrink-0 overflow-hidden rounded-input border border-line bg-surface text-left press focus-ring',
                      'disabled:opacity-60',
                      busy && 'border-primary',
                    )}
                  >
                    <span className="relative block h-[78px] w-full bg-fill">
                      {s.url && (
                        <img
                          src={s.url}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      )}
                      {busy && (
                        <span className="absolute inset-0 grid place-items-center bg-surface/80">
                          <CircleNotch size={22} className="animate-spin text-primary" aria-hidden />
                        </span>
                      )}
                    </span>
                    <span className="block px-2 py-2 text-tiny font-semibold text-ink">
                      {s.name}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------- the demo clock */}
      <div className="mt-4 border-t border-line pt-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-tiny font-semibold uppercase tracking-wide text-ink2">Demo clock</p>
            <p className="num mt-0.5 truncate text-lede text-ink">
              {clock.simNow ? simStamp(clock.simNow.toISOString()) : 'Reading the clock…'}
            </p>
          </div>
          <button
            type="button"
            aria-label={paused ? 'Start the demo clock' : 'Pause the demo clock'}
            onClick={() => {
              haptic(8)
              void clock.setPaused(!paused)
            }}
            className={cn(
              'grid h-12 w-12 shrink-0 place-items-center rounded-full press focus-ring',
              paused ? 'bg-primary text-on-primary' : 'bg-fill text-ink',
            )}
          >
            {paused ? <Play size={22} weight="fill" /> : <Pause size={22} weight="fill" />}
          </button>
        </div>

        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {speeds.map((s) => (
            <Chip
              key={s.value}
              active={speed === s.value}
              onClick={() => {
                haptic(6)
                void clock.setSpeed(s.value)
              }}
              className="min-h-[44px]"
            >
              {s.label}
            </Chip>
          ))}
        </div>

        <p className="mt-2 text-tiny text-ink2">
          The demo clock runs fast so a six-month repair window plays out in about a minute.
        </p>
        {clock.error && <p className="mt-1 text-tiny text-danger">{clock.error}</p>}

        <div className="mt-3 flex gap-2">
          <Chip
            onClick={() => {
              haptic(8)
              void clock.reset()
            }}
            className="min-h-[44px]"
          >
            <span className="inline-flex items-center gap-1.5">
              <ArrowCounterClockwise size={16} weight="bold" aria-hidden />
              Reset
            </span>
          </Chip>
          {onTick && (
            <Chip onClick={() => { haptic(8); onTick() }} className="min-h-[44px]">
              Check now
            </Chip>
          )}
        </div>
      </div>
    </section>
  )
}
