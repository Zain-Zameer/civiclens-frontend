import { Blob, C, Frame, Ground, Pivot, Road, line, loop, motion, play, spin, useMotionOn, type IllustrationProps } from './kit'

/** CCTV mode idle: a friendly camera on a pole slowly scans the road. */
export function CctvIdleIllustration({ className, title, animated }: IllustrationProps) {
  const on = useMotionOn(animated)
  return (
    <Frame className={className} title={title}>
      <Blob />
      <Ground />
      <Road x={84} y={146} w={136} h={26} />

      {/* pole on the verge beside the road, arm reaching over it */}
      <rect x={56} y={52} width={8} height={120} rx={4} fill={C.white} {...line} />
      <rect x={48} y={168} width={24} height={7} rx={3.5} fill={C.ink} {...line} />
      <rect x={60} y={56} width={28} height={7} rx={3.5} fill={C.white} {...line} />

      {/* camera + its view, sweeping together around the mount */}
      <motion.g style={spin} {...play(on, { rotate: [-9, 9, -9] }, { rotate: 0 }, loop(4))}>
        <Pivot x={88} y={62} r={160} />
        <path d="M126 80L112 160H196Z" fill={C.yellow} fillOpacity={0.3} />
        <path d="M86 68h30a8 8 0 0 1 8 8v6a8 8 0 0 1-8 8H94a8 8 0 0 1-8-8Z" fill={C.white} {...line} />
        <path d="M84 66h36" {...line} />
        <circle cx={118} cy={79} r={7} fill={C.ink} {...line} />
        <circle cx={116} cy={77} r={2} fill={C.white} />
        <motion.circle
          cx={95}
          cy={76}
          r={3}
          fill={C.yellow}
          {...line}
          {...play(on, { opacity: [1, 1, 0.2, 1] }, { opacity: 1 }, loop(2, { times: [0, 0.6, 0.75, 1] }))}
        />
      </motion.g>
      <circle cx={88} cy={62} r={3.5} fill={C.ink} {...line} />
    </Frame>
  )
}
