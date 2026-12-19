/* Dev-only review page for the illustration system (/dev/illustrations).
   App.tsx mounts it only when import.meta.env.DEV, so it never ships. */
import { useState, type ComponentType } from 'react'

import {
  CctvIdleIllustration,
  EmptyNearbyIllustration,
  EmptyReportsIllustration,
  FixVerifiedIllustration,
  ReportSentIllustration,
  SplashIllustration,
  type IllustrationProps,
} from '@/components/illustrations'
import { Screen, useDocumentTitle } from '@/components/shell'
import { Button } from '@/components/ui/button'

const SCENES: { name: string; where: string; motion: string; C: ComponentType<IllustrationProps> }[] = [
  { name: 'Splash', where: 'Onboarding / splash', motion: 'Phone flash, 2.4s', C: SplashIllustration },
  { name: 'No reports', where: 'Home and My reports, empty', motion: 'Sparkles twinkle, 2.8s', C: EmptyReportsIllustration },
  { name: 'Nothing nearby', where: 'Map / Near you, empty', motion: 'Pin drops, 3s', C: EmptyNearbyIllustration },
  { name: 'Report sent', where: 'Report flow, success', motion: 'Paper plane flies, 3.6s', C: ReportSentIllustration },
  { name: 'Fix verified', where: 'Complaint detail, resolved', motion: 'Thumbs up + badge, 2.4s / 3s', C: FixVerifiedIllustration },
  { name: 'CCTV idle', where: 'Monitor dashboard, empty', motion: 'Camera scans + light blinks, 4s / 2s', C: CctvIdleIllustration },
]

export default function IllustrationsPage() {
  useDocumentTitle('Illustrations')
  const [animated, setAnimated] = useState(true)

  return (
    <Screen className="bg-background">
      <header className="flex items-end justify-between gap-3 px-screen pb-4 pt-[max(env(safe-area-inset-top),1.25rem)]">
        <div>
          <h1 className="text-title text-foreground outline-none">Illustrations</h1>
          <p className="text-callout text-muted-foreground">Six scenes, one system. Dev only.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setAnimated((a) => !a)} aria-pressed={!animated}>
          {animated ? 'Pause motion' : 'Play motion'}
        </Button>
      </header>

      <div className="space-y-4 px-screen pb-10">
        {SCENES.map(({ name, where, motion, C }) => (
          <section key={name} className="rounded-lg bg-card p-4" aria-label={name}>
            <C animated={animated} className="mx-auto max-w-[20rem]" title={name} />
            <div className="mt-3 flex items-end justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-headline text-foreground">{name}</h2>
                <p className="text-callout text-muted-foreground">{where}</p>
                <p className="text-caption text-muted-foreground">{motion}</p>
              </div>
              {/* small size check: strokes must stay 2px and read */}
              <div className="w-24 shrink-0 rounded-md bg-background p-1">
                <C animated={animated} />
              </div>
            </div>
          </section>
        ))}
      </div>
    </Screen>
  )
}
