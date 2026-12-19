/**
 * CivicLens illustration kit. One small system so every scene matches:
 *
 * - Palette: yellow, ink, white, canvas, one skin range, soft gray shade.
 * - Strokes: 2px, round caps and joins, the same weight as our Phosphor
 *   icons. `.illo` in index.css keeps them 2px at any rendered size.
 * - Every scene sits on a canvas blob and a ground ellipse. The ground's
 *   soft shadow is the only gradient.
 * - Motion: gentle 2-4s loops, off under prefers-reduced-motion.
 *
 * Scenes are drawn in scene units x 0-240, y 36-188 (the viewBox) with the
 * ground line at y = 176.
 */
import { PresenceContext, motion, useReducedMotion, type TargetAndTransition, type Transition } from 'framer-motion'
import { useId, type ReactNode } from 'react'

import { cn } from '@/lib/utils'

export const C = {
  yellow: '#FFC825',
  ink: '#1C1C1C',
  white: '#FFFFFF',
  canvas: '#F2F4F5',
  shade: '#E3E6E8',
  /** road surface: dark asphalt so roads never read as input boxes */
  asphalt: '#3A3A3A',
  skin: { light: '#F1C9A5', mid: '#D49A6A', deep: '#9A6241' },
} as const

/** The outline every shape shares. */
export const line = {
  stroke: C.ink,
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

export interface IllustrationProps {
  className?: string
  /** Give a title when the picture carries meaning; without one it is decorative. */
  title?: string
  /** Turn the loops off (they are always off under prefers-reduced-motion). */
  animated?: boolean
}

/** True when this scene should move. */
export function useMotionOn(animated = true) {
  const reduce = useReducedMotion()
  return animated && !reduce
}

/** A seamless loop of the given length (seconds). */
export function loop(duration: number, extra?: Transition): Transition {
  return { duration, repeat: Infinity, ease: 'easeInOut', ...extra }
}

/**
 * Motion props for one moving part: the loop when motion is on, otherwise a
 * still rest pose (so pausing or reduced motion never leaves a part mid-move).
 */
export function play(on: boolean, moving: TargetAndTransition, rest: TargetAndTransition, transition: Transition) {
  return on ? { animate: moving, transition } : { animate: rest, transition: { duration: 0 } }
}

/** Style for a group that rotates or scales in scene coordinates. */
export const spin = { transformBox: 'view-box' } as const

/**
 * Framer-motion rotates an SVG group around the centre of its bounding box.
 * Put this invisible circle first in the group to move that centre onto
 * (x, y); r must reach past everything else in the group.
 */
export function Pivot({ x, y, r }: { x: number; y: number; r: number }) {
  return <circle cx={x} cy={y} r={r} fill="none" stroke="none" pointerEvents="none" />
}

function cleanId(id: string) {
  return id.replace(/[^a-zA-Z0-9_-]/g, '')
}

export function Frame({
  title,
  className,
  children,
}: {
  title?: string
  className?: string
  children: ReactNode
}) {
  const id = cleanId(useId())
  return (
    <svg
      viewBox="0 36 240 152"
      fill="none"
      overflow="visible"
      className={cn('illo block h-auto w-full', className)}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-labelledby={title ? `${id}-t` : undefined}
      focusable="false"
    >
      {title && <title id={`${id}-t`}>{title}</title>}
      {/* the app's route transitions set AnimatePresence initial={false},
          which would freeze these loops on their last frame */}
      <PresenceContext.Provider value={null}>{children}</PresenceContext.Provider>
    </svg>
  )
}

/** The soft canvas blob behind a scene. */
export function Blob() {
  return (
    <path
      d="M58 62C92 38 166 40 198 66C226 90 222 146 180 166C134 186 58 182 32 148C12 120 26 84 58 62Z"
      fill={C.canvas}
    />
  )
}

/** Ground ellipse with the one permitted gradient: a soft shadow. */
export function Ground({ cx = 120, cy = 176, rx = 100, ry = 12 }: { cx?: number; cy?: number; rx?: number; ry?: number }) {
  const id = cleanId(useId())
  return (
    <>
      <defs>
        <radialGradient id={`${id}-g`}>
          <stop offset="0" stopColor={C.ink} stopOpacity="0.12" />
          <stop offset="1" stopColor={C.ink} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={C.canvas} />
      <ellipse cx={cx} cy={cy} rx={rx * 0.62} ry={ry * 0.55} fill={`url(#${id}-g)`} />
    </>
  )
}

/** A capsule between two points: arms, legs, poles. */
export function Limb({
  x1,
  y1,
  x2,
  y2,
  w = 8,
  fill,
}: {
  x1: number
  y1: number
  x2: number
  y2: number
  w?: number
  fill: string
}) {
  const len = Math.hypot(x2 - x1, y2 - y1)
  const deg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI
  return (
    <rect
      x={x1 - w / 2}
      y={y1 - w / 2}
      width={len + w}
      height={w}
      rx={w / 2}
      transform={`rotate(${deg} ${x1} ${y1})`}
      fill={fill}
      {...line}
    />
  )
}

/** A straight asphalt road with yellow lane dashes; optionally cracked. */
export function Road({
  x = 24,
  y = 140,
  w = 192,
  h = 28,
  crackAt,
}: {
  x?: number
  y?: number
  w?: number
  h?: number
  /** x position of a crack, if the road is damaged */
  crackAt?: number
}) {
  const dashes: number[] = []
  for (let dx = x + 14; dx + 14 <= x + w - 10; dx += 26) {
    if (crackAt === undefined || Math.abs(dx + 7 - crackAt) > 16) dashes.push(dx)
  }
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={10} fill={C.asphalt} {...line} />
      {dashes.map((dx) => (
        <rect key={dx} x={dx} y={y + h / 2 - 2} width={14} height={4} rx={2} fill={C.yellow} />
      ))}
      {/* light crack lines so they read on the dark surface */}
      {crackAt !== undefined && (
        <g {...line} stroke={C.white}>
          <path d={`M${crackAt - 6} ${y + 3}l6 7-5 5 8 6-3 5`} />
          <path d={`M${crackAt + 1} ${y + 15}l9-2 4 3`} />
          <path d={`M${crackAt - 2} ${y + 10}l-8 3`} />
        </g>
      )}
    </g>
  )
}

/** Head, hair or hat, torso and legs of a standing person; arms come from the scene. */
export function Body({
  x,
  skin,
  top,
  headwear = 'hair',
  stripe,
}: {
  /** feet centre; the ground is y = 176 */
  x: number
  skin: string
  /** torso colour */
  top: string
  headwear?: 'hair' | 'cap' | 'hardhat'
  /** reflective stripe across the torso (workers) */
  stripe?: boolean
}) {
  const hy = 96 // head centre
  return (
    <g>
      {/* legs */}
      <rect x={x - 11} y={138} width={9} height={38} rx={4.5} fill={C.ink} {...line} />
      <rect x={x + 2} y={138} width={9} height={38} rx={4.5} fill={C.ink} {...line} />
      {/* torso */}
      <rect x={x - 14} y={108} width={28} height={36} rx={11} fill={top} {...line} />
      {stripe && <rect x={x - 13} y={127} width={26} height={4} fill={C.white} />}
      {/* neck + head */}
      <rect x={x - 3} y={102} width={6} height={8} rx={3} fill={skin} />
      <circle cx={x} cy={hy} r={11} fill={skin} {...line} />
      {headwear === 'hair' && (
        <path d={`M${x - 11} ${hy}a11 11 0 0 1 22 0c-4-4-9-5-14-3-3 1-6 2-8 3Z`} fill={C.ink} {...line} />
      )}
      {headwear === 'cap' && (
        <g {...line}>
          <path d={`M${x - 11} ${hy - 1}a11 11 0 0 1 22 0Z`} fill={C.ink} />
          <path d={`M${x + 6} ${hy - 1}h10`} />
        </g>
      )}
      {headwear === 'hardhat' && (
        <g {...line}>
          <path d={`M${x - 12} ${hy - 1}a12 12 0 0 1 24 0Z`} fill={C.yellow} />
          <path d={`M${x - 15} ${hy - 1}h30`} />
          <path d={`M${x} ${hy - 13}v5`} />
        </g>
      )}
    </g>
  )
}

/** A hand at the end of an arm. */
export function Hand({ x, y, skin }: { x: number; y: number; skin: string }) {
  return <circle cx={x} cy={y} r={4.5} fill={skin} {...line} />
}

/** A four-point sparkle centred on (x, y). */
export function Sparkle({ x, y, r = 6 }: { x: number; y: number; r?: number }) {
  const k = r * 0.22
  return (
    <path
      d={`M${x} ${y - r}C${x + k} ${y - k} ${x + k} ${y - k} ${x + r} ${y}C${x + k} ${y + k} ${x + k} ${y + k} ${x} ${y + r}C${x - k} ${y + k} ${x - k} ${y + k} ${x - r} ${y}C${x - k} ${y - k} ${x - k} ${y - k} ${x} ${y - r}Z`}
      fill={C.yellow}
      {...line}
    />
  )
}

/** A soft cloud whose bottom-left corner is near (x, y); about 30 wide. */
export function Cloud({ x, y }: { x: number; y: number }) {
  return (
    <path
      d={`M${x + 6} ${y}h22a6 6 0 0 0 1-11.9a9 9 0 0 0-16.6-3.6a6.5 6.5 0 0 0-7.4 7.8a4 4 0 0 0 1 7.7Z`}
      fill={C.white}
      {...line}
    />
  )
}

export { motion }
