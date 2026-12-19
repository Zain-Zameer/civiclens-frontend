import { CheckCircle, Camera, Gauge, type Icon } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'framer-motion'
import { useState, type ComponentType } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import {
  FixVerifiedIllustration,
  ReportSentIllustration,
  SplashIllustration,
  type IllustrationProps,
} from '@/components/illustrations'
import { Screen, Wordmark, useDocumentTitle } from '@/components/shell'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/lib/store'
import { dur, ease, haptic } from '@/lib/ui'
import { cn } from '@/lib/utils'

/* Onboarding, redesign v2: each slide's photo is now one of our illustrations
   on a white card. They illustrate the heading right below them, so they are
   decorative; the words carry the meaning. */
const SLIDES: { art: ComponentType<IllustrationProps>; icon: Icon; title: string; body: string }[] = [
  {
    art: SplashIllustration,
    icon: Camera,
    title: 'One photo is the whole report',
    body: 'Take a picture of the pothole, the rubbish or the broken light. No forms to fill in.',
  },
  {
    art: ReportSentIllustration,
    icon: Gauge,
    title: 'We work out how serious it is',
    body: 'CivicLens reads the photo, checks for schools and hospitals nearby, and sends it to the right team.',
  },
  {
    art: FixVerifiedIllustration,
    icon: CheckCircle,
    title: 'Follow it until it is fixed',
    body: 'You get a reference number and see each step, right up to the photo that proves the work is done.',
  },
]

export function Onboarding() {
  useDocumentTitle('Welcome')
  const [i, setI] = useState(0)
  const [dir, setDir] = useState(1)
  const navigate = useNavigate()
  const markOnboarded = useAuth((s) => s.markOnboarded)
  const slide = SLIDES[i]
  const last = i === SLIDES.length - 1
  const SlideArt = slide.art

  const go = (next: number) => {
    if (next < 0 || next > SLIDES.length - 1) return
    setDir(next > i ? 1 : -1)
    setI(next)
    haptic(8)
  }

  const finish = () => {
    markOnboarded()
    navigate('/signup')
  }

  return (
    <Screen scroll={false} className="overflow-hidden bg-background">
      <div className="flex items-center justify-between px-screen pb-3 pt-2 safe-top">
        <Wordmark />
        <Button asChild variant="ghost" size="sm">
          <Link to="/signup" onClick={markOnboarded}>
            Skip
          </Link>
        </Button>
      </div>

      <div className="relative min-h-0 flex-1 px-screen">
        <AnimatePresence initial={false} mode="wait">
          <motion.div
            key={i}
            initial={{ opacity: 0, x: dir * 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -24, transition: { duration: dur.fast } }}
            transition={{ duration: dur.base, ease }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.12}
            onDragEnd={(_, info) => {
              if (info.offset.x < -50) go(i + 1)
              else if (info.offset.x > 50) go(i - 1)
            }}
            className="flex h-full touch-pan-y flex-col"
          >
            <div className="grid min-h-0 flex-1 place-items-center overflow-hidden rounded-xl bg-card px-6 py-4">
              <SlideArt className="w-full max-w-[19rem]" />
            </div>
            <p className="num mt-5 text-caption text-muted-foreground" aria-hidden>
              {i + 1} of {SLIDES.length}
            </p>
            <h1 className="mt-1 text-display text-foreground outline-none">
              <span className="sr-only">
                Step {i + 1} of {SLIDES.length}:{' '}
              </span>
              {slide.title}
            </h1>
            <p className="mt-2 max-w-prose text-body text-muted-foreground">{slide.body}</p>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="px-screen pt-5 safe-bottom-lg">
        <div className="mb-4 grid grid-cols-3 gap-1.5" aria-hidden>
          {SLIDES.map((_, n) => (
            <span
              key={n}
              className={cn(
                'h-1 rounded-full transition-colors duration-base ease-out',
                n <= i ? 'bg-foreground' : 'bg-border',
              )}
            />
          ))}
        </div>

        <div className="flex gap-3">
          {i > 0 && (
            <Button variant="outline" size="lg" onClick={() => go(i - 1)}>
              Back
            </Button>
          )}
          <Button size="lg" className="flex-1" onClick={last ? finish : () => go(i + 1)}>
            {last ? 'Create my account' : 'Next'}
          </Button>
        </div>
        <p className="mt-3 text-center text-callout text-muted-foreground">
          Already have an account?{' '}
          <Link
            to="/login"
            onClick={markOnboarded}
            className="rounded-sm font-semibold text-foreground underline underline-offset-4 focus-ring"
          >
            Log in
          </Link>
        </p>
      </div>
    </Screen>
  )
}
