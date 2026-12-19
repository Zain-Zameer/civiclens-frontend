import { Blob, C, Frame, Ground, line, loop, motion, play, useMotionOn, type IllustrationProps } from './kit'

const WIN = (x: number, y: number, lit = false) => (
  <rect key={`${x}-${y}`} x={x} y={y} width={7} height={8} rx={2} fill={lit ? C.yellow : C.canvas} />
)

/** Empty "nothing nearby": a quiet city block with a map pin dropping in. */
export function EmptyNearbyIllustration({ className, title, animated }: IllustrationProps) {
  const on = useMotionOn(animated)
  // drop, small bounce, rest, then lift away and drop again (3s)
  const times = [0, 0.22, 0.32, 0.42, 0.85, 1]
  return (
    <Frame className={className} title={title}>
      <Blob />
      <Ground />
      {/* pavement */}
      <rect x={34} y={160} width={172} height={14} rx={7} fill={C.white} {...line} />

      {/* left building */}
      <rect x={46} y={100} width={38} height={60} rx={6} fill={C.white} {...line} />
      {[0, 1, 2].flatMap((r) => [WIN(54, 110 + r * 15, r === 1), WIN(69, 110 + r * 15)])}

      {/* middle tower */}
      <rect x={92} y={84} width={46} height={76} rx={6} fill={C.white} {...line} />
      {[0, 1, 2].flatMap((r) => [WIN(101, 94 + r * 15, r === 1), WIN(111.5, 94 + r * 15), WIN(122, 94 + r * 15, r === 0)])}
      <rect x={109} y={142} width={12} height={18} rx={4} fill={C.ink} {...line} />

      {/* corner shop with an awning */}
      <rect x={146} y={112} width={40} height={48} rx={6} fill={C.yellow} {...line} />
      <path d="M144 112h44v6a5.5 5.5 0 0 1-11 0 5.5 5.5 0 0 1-11 0 5.5 5.5 0 0 1-11 0 5.5 5.5 0 0 1-11 0Z" fill={C.white} {...line} />
      <rect x={154} y={130} width={24} height={16} rx={3} fill={C.white} {...line} />

      {/* tree */}
      <path d="M198 160v-18" {...line} />
      <circle cx={198} cy={136} r={10} fill={C.white} {...line} />

      {/* pin shadow on the roof */}
      <motion.ellipse
        cx={115}
        cy={83}
        rx={7}
        ry={2}
        fill={C.ink}
        fillOpacity={0.15}
        style={{ transformBox: 'view-box' }}
        {...play(on, { scaleX: [0.3, 1, 0.8, 1, 1, 0.3], opacity: [0, 1, 1, 1, 1, 0] }, { scaleX: 1, opacity: 1 }, loop(3, { times }))}
      />
      {/* the pin; its tip rests on the roof */}
      <motion.g
        {...play(on, { y: [-16, 0, -4, 0, 0, -16], opacity: [0, 1, 1, 1, 1, 0] }, { y: 0, opacity: 1 }, loop(3, { times, ease: 'easeOut' }))}
      >
        <path
          d="M115 82C111 74 101 68 101 58A14 14 0 0 1 129 58C129 68 119 74 115 82Z"
          fill={C.ink}
          {...line}
        />
        <circle cx={115} cy={58} r={5.5} fill={C.yellow} />
      </motion.g>
    </Frame>
  )
}
