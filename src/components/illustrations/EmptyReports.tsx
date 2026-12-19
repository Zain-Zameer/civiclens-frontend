import { Blob, C, Body, Frame, Ground, Hand, Limb, Road, Sparkle, line, loop, motion, play, useMotionOn, type IllustrationProps } from './kit'

/** Empty "no reports": an inspector with a clipboard looks over a clean road. */
export function EmptyReportsIllustration({ className, title, animated }: IllustrationProps) {
  const on = useMotionOn(animated)
  const twinkle = (delay: number) =>
    play(on, { scale: [0.7, 1, 0.7], opacity: [0.5, 1, 0.5] }, { scale: 1, opacity: 1 }, loop(2.8, { delay }))
  return (
    <Frame className={className} title={title}>
      <Blob />
      <Ground />
      <Road x={96} y={140} w={124} />

      {[
        [150, 118, 6, 0],
        [196, 126, 5, 0.9],
        [174, 100, 4, 1.7],
      ].map(([x, y, r, d]) => (
        <motion.g key={x} style={{ transformBox: 'view-box' }} {...twinkle(d)}>
          <Sparkle x={x} y={y} r={r} />
        </motion.g>
      ))}

      <motion.g {...play(on, { y: [0, -1.5, 0] }, { y: 0 }, loop(3.4))}>
        <Body x={62} skin={C.skin.light} top={C.white} headwear="cap" />
        {/* clipboard held in front, a tick on it */}
        <rect x={68} y={110} width={24} height={30} rx={4} fill={C.white} {...line} />
        <rect x={74} y={106} width={12} height={6} rx={2.5} fill={C.yellow} {...line} />
        <g {...line}>
          <path d="M74 120h12M74 126h8" />
          <path d="M74 133l3 3 6-6" />
        </g>
        <Limb x1={52} y1={116} x2={68} y2={132} fill={C.white} />
        <Hand x={69} y={132} skin={C.skin.light} />
        <Limb x1={72} y1={114} x2={90} y2={124} fill={C.white} />
        <Hand x={91} y={124} skin={C.skin.light} />
      </motion.g>
    </Frame>
  )
}
