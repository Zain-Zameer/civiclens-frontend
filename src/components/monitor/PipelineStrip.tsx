/**
 * "What just happened": the four steps one frame goes through, lit up as the
 * answers come back.
 *
 *   Frame  ->  Screener (cheap model)  ->  Grader (expensive model)  ->  Rules engine (our code)
 *
 * Nothing here is invented: every value is a field the server already returned
 * (FrameResult / GradeResult). It exists so the student can point at the phone
 * and explain the system, including the parts that deliberately did NOT run
 * (a skipped frame, a grader that waited) — that is the cost control working.
 */

import { Check, Minus, Warning } from '@phosphor-icons/react'
import { motion } from 'framer-motion'
import type { ReactNode } from 'react'

import { cn, dur, ease } from '../../lib/ui'

export type StepState = 'idle' | 'working' | 'done' | 'skipped' | 'warn'

export interface PipelineStep {
  key: string
  name: string
  /** the model name or "our code" */
  sub: string
  state: StepState
  value: ReactNode
}

const STATE_WORD: Record<StepState, string> = {
  idle: 'waiting',
  working: 'working',
  done: 'done',
  skipped: 'skipped',
  warn: 'problem',
}

function Dot({ state }: { state: StepState }) {
  return (
    <span
      aria-hidden
      className={cn(
        'relative z-raised grid size-6 shrink-0 place-items-center rounded-full transition-colors duration-base ease-out',
        state === 'idle' && 'border-1.5 border-on-media/40 bg-media',
        state === 'working' && 'bg-accent text-accent-foreground',
        state === 'done' && 'bg-on-media text-media',
        state === 'skipped' && 'border-1.5 border-dashed border-on-media/50 bg-media text-on-media/70',
        state === 'warn' && 'bg-accent text-accent-foreground',
      )}
    >
      {state === 'done' && <Check size={14} weight="bold" />}
      {state === 'skipped' && <Minus size={14} weight="bold" />}
      {state === 'warn' && <Warning size={14} weight="fill" />}
      {state === 'working' && <span className="size-2 rounded-full bg-accent-foreground" />}
    </span>
  )
}

export function PipelineStrip({
  steps,
  resultKey,
  note,
  footer,
}: {
  steps: PipelineStep[]
  /** bumps on every new answer, so the steps light up again in order */
  resultKey: number
  note?: ReactNode
  footer?: ReactNode
}) {
  return (
    <section aria-labelledby="pipeline-title" className="px-screen pb-5 pt-4">
      <h2 id="pipeline-title" className="text-body font-semibold text-on-media">
        What just happened
      </h2>
      {note && <p className="mt-1 max-w-prose text-caption text-on-media/70">{note}</p>}

      <ol className="relative mt-3">
        {/* the rail joining the four dots */}
        <span aria-hidden className="absolute bottom-5 left-3 top-3 -ml-px w-0.5 bg-on-media/20" />
        {steps.map((step, i) => (
          <motion.li
            key={`${step.key}-${resultKey}`}
            initial={{ opacity: 0.45 }}
            animate={{ opacity: step.state === 'idle' ? 0.7 : 1 }}
            transition={{ duration: dur.base, ease, delay: i * 0.07 }}
            className="relative flex min-h-tap items-start gap-3 py-1.5"
          >
            <Dot state={step.state} />
            <div className="min-w-0 flex-1">
              <p className="text-body font-semibold text-on-media">
                {step.name}
                <span className="sr-only">, {STATE_WORD[step.state]}</span>
              </p>
              <p className="num truncate text-caption text-on-media/70">{step.sub}</p>
            </div>
            <div className="num flex min-w-0 flex-1 flex-col items-end gap-1 pt-0.5 text-right text-caption text-on-media">
              {step.value}
            </div>
          </motion.li>
        ))}
      </ol>

      {footer && <div className="mt-2 border-t border-on-media/15 pt-3">{footer}</div>}
    </section>
  )
}
