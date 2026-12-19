import { Blob, C, Body, Frame, Ground, Hand, Limb, Pivot, Road, line, loop, motion, play, spin, useMotionOn, type IllustrationProps } from './kit'

/** Fix verified: a road worker gives a thumbs up beside a smooth road. */
export function FixVerifiedIllustration({ className, title, animated }: IllustrationProps) {
  const on = useMotionOn(animated)
  return (
    <Frame className={className} title={title}>
      <Blob />
      <Ground />
      <Road x={96} y={142} w={124} />

      {/* traffic cone on the verge */}
      <g>
        <path d="M198 168L204 143Q206 139 208 143L214 168Z" fill={C.yellow} {...line} />
        <path d="M200.8 157H211.2L210.2 152H201.8Z" fill={C.white} />
        <rect x={194} y={166} width={24} height={6} rx={3} fill={C.ink} {...line} />
      </g>

      {/* the verified badge */}
      <motion.g
        style={spin}
        {...play(on, { y: [0, -4, 0], scale: [1, 1.05, 1] }, { y: 0, scale: 1 }, loop(3))}
      >
        <circle cx={150} cy={96} r={15} fill={C.ink} {...line} />
        <path d="M143 96l5 5 9-10" stroke={C.white} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </motion.g>

      <Limb x1={54} y1={114} x2={50} y2={140} fill={C.skin.deep} />
      <Hand x={50} y={141} skin={C.skin.deep} />
      <Body x={64} skin={C.skin.deep} top={C.yellow} headwear="hardhat" stripe />

      {/* thumbs-up arm, waving from the shoulder */}
      <motion.g style={spin} {...play(on, { rotate: [0, -7, 0] }, { rotate: 0 }, loop(2.4))}>
        <Pivot x={74} y={114} r={48} />
        <Limb x1={74} y1={114} x2={86} y2={98} fill={C.skin.deep} />
        {/* thumbs up, side view: the thumb rises from the back edge of a
            closed fist and leans back; curled fingers show on the front */}
        <path d="M84 90L80.5 77.5a3 3 0 0 1 5.6-2.1L90 88" fill={C.skin.deep} {...line} />
        <rect x={82} y={86} width={16} height={16} rx={5} fill={C.skin.deep} {...line} />
        <path d="M91 91h7M91 96.5h7" {...line} />
      </motion.g>
    </Frame>
  )
}
