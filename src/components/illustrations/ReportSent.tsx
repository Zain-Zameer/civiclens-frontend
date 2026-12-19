import { Blob, C, Cloud, Frame, Ground, line, loop, motion, play, useMotionOn, type IllustrationProps } from './kit'

/** Report sent: a paper plane flies along a dotted path to city hall. */
export function ReportSentIllustration({ className, title, animated }: IllustrationProps) {
  const on = useMotionOn(animated)
  // sampled from the trail curve below, with the heading at each point
  const times = [0, 0.28, 0.56, 0.84, 1]
  return (
    <Frame className={className} title={title}>
      <Blob />
      <Ground />

      <motion.g {...play(on, { x: [0, 4, 0] }, { x: 0 }, loop(4))}>
        <Cloud x={40} y={76} />
      </motion.g>
      <motion.g {...play(on, { x: [0, -3, 0] }, { x: 0 }, loop(3.6))}>
        <Cloud x={88} y={62} />
      </motion.g>

      {/* city hall */}
      <g>
        <rect x={126} y={166} width={84} height={8} rx={3} fill={C.white} {...line} />
        <rect x={134} y={118} width={68} height={48} rx={3} fill={C.white} {...line} />
        <g {...line}>
          <path d="M146 126v32M158 126v32M178 126v32M190 126v32" />
        </g>
        <rect x={162} y={144} width={12} height={22} rx={6} fill={C.ink} {...line} />
        <rect x={130} y={110} width={76} height={9} rx={3} fill={C.white} {...line} />
        <path d="M130 110L168 86L206 110Z" fill={C.white} {...line} />
        <circle cx={168} cy={101} r={4} fill={C.yellow} {...line} />
        <path d="M168 86V68" {...line} />
        <path d="M168 68h15l-4 5 4 5h-15Z" fill={C.yellow} {...line} />
      </g>

      {/* the trail */}
      <path d="M24 130C60 80 96 140 132 96" stroke={C.ink} strokeOpacity={0.35} strokeWidth={2} strokeLinecap="round" strokeDasharray="1 7" />

      {/* the plane, nose pointing +x */}
      <motion.g
        initial={{ x: 96, y: 113, rotate: 2 }}
        {...play(
          on,
          { x: [24, 60, 96, 132, 136], y: [130, 109, 113, 96, 93], rotate: [-54, 0, 2, -51, -51], opacity: [0, 1, 1, 1, 0], scale: [1, 1, 1, 1, 0.5] },
          { x: 96, y: 113, rotate: 2, opacity: 1, scale: 1 },
          loop(3.6, { times, ease: 'linear' }),
        )}
      >
        <path d="M-12-2L13-9L1 9L-3 2Z" fill={C.white} {...line} />
        <path d="M-3 2L13-9" {...line} />
      </motion.g>
    </Frame>
  )
}
