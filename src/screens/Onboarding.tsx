import { CheckCircle, Camera, Gauge, type Icon } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { Button, TextLink } from '../components/bits'
import { Screen, Wordmark, useDocumentTitle } from '../components/shell'
import { useAuth } from '../lib/store'
import { cn, dur, ease, haptic } from '../lib/ui'

/* The photos illustrate the heading right below them, so they are decorative
   (alt=""); the words carry the meaning. */
const SLIDES: { photo: string; icon: Icon; title: string; body: string }[] = [
  {
    photo: '/onboarding/report.jpg',
    icon: Camera,
    title: 'One photo is the whole report',
    body: 'Take a picture of the pothole, the rubbish or the broken light. No forms to fill in.',
  },
  {
    photo: '/onboarding/severity.jpg',
    icon: Gauge,
    title: 'We work out how serious it is',
    body: 'CivicLens reads the photo, checks for schools and hospitals nearby, and sends it to the right team.',
  },
  {
    photo: '/onboarding/fixed.jpg',
    icon: CheckCircle,
    title: 'Follow it until it is fixed',
    body: 'You get a reference number and see each step, right up to the photo that proves the work is done.',
  },
]

export function Onboarding() {
  useDocumentTitle('Welcome')
  const [i, setI] = useState(0)
  const [dir, setDir] = useState(1)
  const [broken, setBroken] = useState<Record<number, boolean>>({})
  const navigate = useNavigate()
  const markOnboarded = useAuth((s) => s.markOnboarded)
  const slide = SLIDES[i]
  const last = i === SLIDES.length - 1
  const SlideIcon = slide.icon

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
    <Screen scroll={false} className="overflow-hidden">
      <div className="flex items-center justify-between px-screen pb-2 pt-2 safe-top">
        <Wordmark />
        <TextLink to="/signup" onClick={markOnboarded}>
          Skip
        </TextLink>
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
            <div className="relative min-h-0 flex-1 overflow-hidden rounded-card border border-line bg-fill">
              {broken[i] ? (
                <div className="grid size-full place-items-center text-ink2">
                  <SlideIcon size={28} aria-hidden />
                </div>
              ) : (
                <img
                  src={slide.photo}
                  alt=""
                  onError={() => setBroken((b) => ({ ...b, [i]: true }))}
                  className="size-full object-cover"
                  draggable={false}
                />
              )}
            </div>
            <p className="num mt-5 text-tiny text-ink2" aria-hidden>
              {i + 1} of {SLIDES.length}
            </p>
            <h1 className="mt-1 text-title text-ink">
              <span className="sr-only">
                Step {i + 1} of {SLIDES.length}:{' '}
              </span>
              {slide.title}
            </h1>
            <p className="mt-2 max-w-prose text-body text-ink2">{slide.body}</p>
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
                n <= i ? 'bg-ink' : 'bg-line',
              )}
            />
          ))}
        </div>

        <div className="flex gap-3">
          {i > 0 && (
            <Button variant="secondary" full={false} onClick={() => go(i - 1)}>
              Back
            </Button>
          )}
          <Button className="flex-1" onClick={last ? finish : () => go(i + 1)}>
            {last ? 'Create my account' : 'Next'}
          </Button>
        </div>
        <p className="mt-2 text-center text-small text-ink2">
          Already have an account?{' '}
          <TextLink to="/login" onClick={markOnboarded}>
            Log in
          </TextLink>
        </p>
      </div>
    </Screen>
  )
}
