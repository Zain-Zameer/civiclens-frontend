import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { Button, TextLink } from '../components/bits'
import { Screen, Wordmark } from '../components/shell'
import { useAuth } from '../lib/store'
import { cn, ease, haptic } from '../lib/ui'

const SLIDES = [
  {
    photo: '/onboarding/report.jpg',
    title: 'One photo is the whole report',
    body: 'Take a picture of the pothole, the rubbish or the broken light. You do not have to fill in forms.',
  },
  {
    photo: '/onboarding/severity.jpg',
    title: 'We work out how serious it is',
    body: 'CivicLens reads the photo, checks for schools and hospitals nearby, and sends it to the right team.',
  },
  {
    photo: '/onboarding/fixed.jpg',
    title: 'Follow it until it is fixed',
    body: 'You get a reference number and see each step, right up to the photo that proves the work is done.',
  },
] as const

export function Onboarding() {
  const [i, setI] = useState(0)
  const [dir, setDir] = useState(1)
  const navigate = useNavigate()
  const markOnboarded = useAuth((s) => s.markOnboarded)
  const slide = SLIDES[i]
  const last = i === SLIDES.length - 1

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
    <Screen scroll={false} className="justify-between overflow-hidden">
      <div className="flex items-center justify-between px-screen pb-2 pt-3 safe-top">
        <Wordmark />
        <TextLink onClick={finish}>Skip</TextLink>
      </div>

      <div className="relative min-h-0 flex-1 px-screen">
        <AnimatePresence initial={false} mode="wait">
          <motion.div
            key={i}
            initial={{ opacity: 0, x: dir * 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -28 }}
            transition={{ duration: 0.24, ease }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.12}
            onDragEnd={(_, info) => {
              if (info.offset.x < -50) go(i + 1)
              else if (info.offset.x > 50) go(i - 1)
            }}
            className="flex h-full touch-pan-y flex-col"
          >
            <div className="min-h-0 flex-1 overflow-hidden rounded-card border border-line bg-fill">
              <img
                src={slide.photo}
                alt=""
                className="h-full w-full object-cover"
                draggable={false}
              />
            </div>
            <h2 className="mt-6 text-title text-ink">{slide.title}</h2>
            <p className="mt-2 text-body text-ink2">{slide.body}</p>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="px-screen pb-4 pt-6 safe-bottom">
        <div className="mb-5 flex justify-center gap-2">
          {SLIDES.map((_, n) => (
            <button
              key={n}
              aria-label={`Go to step ${n + 1} of ${SLIDES.length}`}
              onClick={() => go(n)}
              className="p-2 focus-ring"
            >
              <span
                className={cn(
                  'block h-2 rounded-full transition-all duration-200 ease-out',
                  n === i ? 'w-6 bg-yellow' : 'w-2 bg-line2',
                )}
              />
            </button>
          ))}
        </div>

        <Button onClick={last ? finish : () => go(i + 1)}>
          {last ? 'Create my account' : 'Next'}
        </Button>
        <p className="mt-4 text-center text-small text-ink2">
          Already have an account?{' '}
          <TextLink
            onClick={() => {
              markOnboarded()
              navigate('/login')
            }}
          >
            Log in
          </TextLink>
        </p>
      </div>
    </Screen>
  )
}
