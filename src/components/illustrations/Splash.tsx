import { Blob, C, Body, Frame, Ground, Hand, Limb, Pivot, Road, line, loop, motion, play, useMotionOn, type IllustrationProps } from './kit'

/** Splash: a citizen photographs a cracked road; the phone flashes. */
export function SplashIllustration({ className, title, animated }: IllustrationProps) {
  const on = useMotionOn(animated)
  // one flash per 2.4s cycle, near the end so the pose reads first
  const flash = { times: [0, 0.55, 0.62, 0.8, 1] }
  return (
    <Frame className={className} title={title}>
      <Blob />
      <Ground />
      <Road x={100} y={140} w={120} crackAt={170} />

      {/* the flash lighting the crack */}
      <motion.path
        d="M122 100L156 143H190L130 96Z"
        fill={C.yellow}
        {...play(on, { opacity: [0, 0, 0.45, 0, 0] }, { opacity: 0.25 }, loop(2.4, { ...flash, ease: 'easeOut' }))}
      />

      <motion.g {...play(on, { y: [0, -1.5, 0] }, { y: 0 }, loop(3.6))}>
        <Limb x1={68} y1={114} x2={62} y2={140} fill={C.yellow} />
        <Hand x={62} y={141} skin={C.skin.mid} />
        <Body x={76} skin={C.skin.mid} top={C.yellow} />
        <Limb x1={86} y1={114} x2={108} y2={108} fill={C.yellow} />
        {/* phone, camera side towards the road */}
        <rect x={106} y={92} width={14} height={22} rx={3.5} fill={C.ink} {...line} />
        <circle cx={116} cy={97} r={1.8} fill={C.white} />
        <Hand x={108} y={109} skin={C.skin.mid} />
      </motion.g>

      {/* the flash burst */}
      <motion.g
        style={{ transformBox: 'view-box' }}
        {...play(
          on,
          { opacity: [0, 0, 1, 0, 0], scale: [0.6, 0.6, 1.15, 0.9, 0.6] },
          { opacity: 1, scale: 1 },
          loop(2.4, { ...flash, ease: 'easeOut' }),
        )}
      >
        <Pivot x={126} y={92} r={18} />
        <circle cx={126} cy={92} r={4} fill={C.yellow} {...line} />
        <g {...line}>
          <path d="M126 81v-4M135 84l3-3M138 92h4M117 84l-3-3" />
        </g>
      </motion.g>
    </Frame>
  )
}
