/**
 * Live camera + frame sampling.
 *
 * Two jobs, both written for the "CCTV mode" screen:
 *
 *  1. `useCamera` opens the phone camera, hands you a <video> to point at it,
 *     and turns the browser's cryptic errors into sentences a person can act on.
 *  2. `useFrameSampler` takes a *picture* every few seconds instead of streaming
 *     video. Streaming would cost a fortune in API calls; a still frame every
 *     4-10 seconds is enough to watch a crack grow, and we throw away frames
 *     that look identical to the last one we sent.
 *
 * No libraries — just canvas, getUserMedia and React 18 hooks.
 */

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'

export type Facing = 'environment' | 'user'

export interface CameraState {
  stream: MediaStream | null
  facing: Facing
  error: string | null
  starting: boolean
  hasMultipleCameras: boolean
}

/* ------------------------------------------------------------- messages */

/* Plain sentences. Every one of them tells the user what to do next, because
   "NotAllowedError" means nothing to the professor watching the demo. */
const INSECURE =
  'The camera needs HTTPS or localhost. Open the app over https or on localhost.'

function cameraErrorMessage(err: unknown): string {
  // Phones on a local network are the usual case: http://192.168.x.x has no
  // camera at all, and the browser only says "NotAllowedError" about it.
  if (typeof window !== 'undefined' && !window.isSecureContext) return INSECURE

  const name = err instanceof Error ? err.name : ''
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Camera permission is off. Allow the camera in your browser settings, then tap Retry.'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No camera was found on this device.'
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Another app is using the camera. Close it and tap Retry.'
  }
  return 'The camera could not start. Tap Retry.'
}

/* --------------------------------------------------------------- camera */

/** Starts getUserMedia, exposes a video-ready stream, and can flip front/back. */
export function useCamera(opts?: { enabled?: boolean; facing?: Facing }): CameraState & {
  videoRef: RefObject<HTMLVideoElement>
  flip: () => void
  stop: () => void
  retry: () => void
} {
  const enabled = opts?.enabled ?? true
  const requestedFacing = opts?.facing

  const [facing, setFacing] = useState<Facing>(requestedFacing ?? 'environment')
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false)
  // Bumped by retry(); it is only there to re-run the start effect.
  const [attempt, setAttempt] = useState(0)

  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  /* A camera left running drains the battery and keeps the little recording
     light on, which frightens people. Stop every track, every time. */
  const stopTracks = useCallback(() => {
    const live = streamRef.current
    streamRef.current = null
    if (live) live.getTracks().forEach((t) => t.stop())
    setStream(null)
  }, [])

  /* If the caller passes a different `facing` prop later, follow it — but only
     on a real change, so our own flip() is not overruled on every render. */
  const lastRequested = useRef(requestedFacing)
  useEffect(() => {
    if (requestedFacing && requestedFacing !== lastRequested.current) {
      lastRequested.current = requestedFacing
      setFacing(requestedFacing)
    }
  }, [requestedFacing])

  /* Start / restart. Changing `facing` re-runs this effect, and the cleanup
     stops the old tracks first — that is the "stop before a flip" rule. */
  useEffect(() => {
    if (!enabled) {
      stopTracks()
      setStarting(false)
      return
    }

    let cancelled = false
    setError(null)
    setStarting(true)

    const start = async () => {
      if (!window.isSecureContext) {
        if (!cancelled) {
          setError(INSECURE)
          setStarting(false)
        }
        return
      }
      try {
        // Ask for the exact lens first. `ideal` is only a preference, and some
        // phone browsers quietly ignore it and hand back whichever camera is
        // already open — which makes the flip button look broken. `exact`
        // either gives us the camera we asked for or throws, and then we fall
        // back to the soft constraint for laptops that only have one.
        let media: MediaStream
        try {
          media = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { exact: facing }, width: { ideal: 1280 } },
            audio: false,
          })
        } catch {
          media = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: facing }, width: { ideal: 1280 } },
            audio: false,
          })
        }
        if (cancelled) {
          // The effect was torn down while we waited; do not leak this stream.
          media.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = media
        setStream(media)
      } catch (err) {
        if (!cancelled) setError(cameraErrorMessage(err))
      } finally {
        if (!cancelled) setStarting(false)
      }
    }

    void start()

    return () => {
      cancelled = true
      stopTracks()
    }
  }, [enabled, facing, attempt, stopTracks])

  /* Point the <video> at the stream once both exist. The consuming component
     also sets playsInline/muted/autoplay in JSX; we repeat it here because iOS
     Safari refuses to play inline without them and goes fullscreen instead. */
  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (!stream) {
      video.srcObject = null
      return
    }
    if (video.srcObject !== stream) video.srcObject = stream
    video.muted = true
    video.playsInline = true
    video.autoplay = true
    // play() rejects if the element is removed mid-play; that is harmless.
    void video.play().catch(() => undefined)
  }, [stream, starting])

  /* Is there a second camera to flip to? A laptop has one, so the flip button
     should not be there at all. Labels only appear after permission is given,
     so we re-check once the stream arrives. */
  useEffect(() => {
    let alive = true
    const detect = async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices()
        const cams = devices.filter((d) => d.kind === 'videoinput')
        if (alive) setHasMultipleCameras(cams.length > 1)
      } catch {
        if (alive) setHasMultipleCameras(false) // assume one camera
      }
    }
    void detect()
    return () => {
      alive = false
    }
  }, [stream])

  const flip = useCallback(() => {
    setFacing((f) => (f === 'environment' ? 'user' : 'environment'))
  }, [])

  const stop = useCallback(() => {
    stopTracks()
  }, [stopTracks])

  const retry = useCallback(() => {
    setError(null)
    setAttempt((n) => n + 1)
  }, [])

  return { stream, facing, error, starting, hasMultipleCameras, videoRef, flip, stop, retry }
}

/* ---------------------------------------------------------- still frames */

/** Grabs the current video frame, downscaled, as a JPEG blob. */
export function grabFrame(
  video: HTMLVideoElement,
  maxPx: number,
  quality: number,
): Promise<{ blob: Blob; hash: string } | null> {
  const w = video.videoWidth
  const h = video.videoHeight
  // For the first few hundred ms the stream has no dimensions yet.
  if (!w || !h) return Promise.resolve(null)

  const scale = Math.min(1, maxPx / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * scale))
  canvas.height = Math.max(1, Math.round(h * scale))

  const ctx = canvas.getContext('2d')
  if (!ctx) return Promise.resolve(null)
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

  // Hash the same pixels we are about to send, so "same frame" means the same
  // thing on both sides.
  const hash = averageHash(canvas)

  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => resolve(blob ? { blob, hash } : null),
      'image/jpeg',
      quality,
    )
  })
}

/** 8x8 grayscale average hash of a canvas, as 16 hex chars. */
export function averageHash(canvas: HTMLCanvasElement): string {
  const small = document.createElement('canvas')
  small.width = 8
  small.height = 8
  const ctx = small.getContext('2d')
  if (!ctx) return '0'.repeat(16)

  // Shrinking to 8x8 throws away detail and noise; what is left is the shape of
  // the scene, which is exactly what "has anything moved?" needs.
  ctx.drawImage(canvas, 0, 0, 8, 8)
  const { data } = ctx.getImageData(0, 0, 8, 8)

  const grays: number[] = new Array(64)
  let total = 0
  for (let i = 0; i < 64; i++) {
    const p = i * 4
    const g = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]
    grays[i] = g
    total += g
  }
  const mean = total / 64

  // One bit per pixel: brighter than average or not. 64 bits = 16 hex chars.
  let hex = ''
  for (let nibble = 0; nibble < 16; nibble++) {
    let value = 0
    for (let bit = 0; bit < 4; bit++) {
      if (grays[nibble * 4 + bit] >= mean) value |= 1 << (3 - bit)
    }
    hex += value.toString(16)
  }
  return hex
}

const BITS_SET = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4]

/** Hamming distance between two average hashes. */
export function hashDistance(a: string, b: string): number {
  // Anything we cannot compare counts as "completely different" (64 bits), so a
  // bad hash never makes us skip a frame we should have sent.
  if (!a || !b || a.length !== b.length) return 64
  let distance = 0
  for (let i = 0; i < a.length; i++) {
    const x = parseInt(a[i], 16)
    const y = parseInt(b[i], 16)
    if (Number.isNaN(x) || Number.isNaN(y)) return 64
    distance += BITS_SET[(x ^ y) & 15]
  }
  return distance
}

/* -------------------------------------------------------------- sampler */

export interface SamplerOptions {
  enabled: boolean
  intervalMs: number           // how often to consider a frame
  maxPx?: number               // default 512
  quality?: number             // default 0.6
  sameFrameDistance?: number   // default 4 — skip a frame this similar to the last sent one
  onFrame: (frame: { blob: Blob; hash: string }) => Promise<void> | void
}

export interface SamplerState {
  sampled: number    // frames considered
  sent: number       // frames actually handed to onFrame
  skipped: number    // frames skipped as near-identical
  busy: boolean
  lastSentAt: number | null
}

const EMPTY_SAMPLER: SamplerState = {
  sampled: 0,
  sent: 0,
  skipped: 0,
  busy: false,
  lastSentAt: null,
}

/** Samples frames on a timer, skipping near-identical ones. */
export function useFrameSampler(
  videoRef: RefObject<HTMLVideoElement>,
  options: SamplerOptions,
): SamplerState {
  const { enabled, intervalMs } = options
  const maxPx = options.maxPx ?? 512
  const quality = options.quality ?? 0.6
  const sameFrameDistance = options.sameFrameDistance ?? 4

  const [state, setState] = useState<SamplerState>(EMPTY_SAMPLER)

  // The one call in flight, if any. A ref, not state, because the timer must
  // read the current value without waiting for a re-render.
  const busyRef = useRef(false)
  const lastSentHash = useRef<string | null>(null)

  // Latest onFrame without restarting the timer when the parent re-renders.
  const latest = useRef(options)
  useEffect(() => {
    latest.current = options
  })

  useEffect(() => {
    if (!enabled) return

    let stopped = false

    const tick = async () => {
      if (stopped) return
      // The main cost guard: never two analyses at once. If the last frame is
      // still being screened, this tick simply does not happen.
      if (busyRef.current) return
      const video = videoRef.current
      if (!video) return

      busyRef.current = true
      setState((s) => ({ ...s, busy: true }))
      try {
        const frame = await grabFrame(video, maxPx, quality)
        // No dimensions yet — nothing was considered, so nothing is counted.
        if (stopped || !frame) return

        setState((s) => ({ ...s, sampled: s.sampled + 1 }))

        const last = lastSentHash.current
        if (last && hashDistance(frame.hash, last) <= sameFrameDistance) {
          // A tripod pointed at a static crack lands here every time, and costs
          // us nothing but a canvas draw.
          setState((s) => ({ ...s, skipped: s.skipped + 1 }))
          return
        }

        await latest.current.onFrame(frame)
        if (stopped) return
        // Only remember it once the send succeeded, so a failed send is retried.
        lastSentHash.current = frame.hash
        setState((s) => ({ ...s, sent: s.sent + 1, lastSentAt: Date.now() }))
      } catch {
        /* one bad frame must not stop the camera watching */
      } finally {
        busyRef.current = false
        if (!stopped) setState((s) => ({ ...s, busy: false }))
      }
    }

    const id = window.setInterval(() => void tick(), intervalMs)
    return () => {
      stopped = true
      window.clearInterval(id)
      busyRef.current = false
    }
  }, [enabled, intervalMs, maxPx, quality, sameFrameDistance, videoRef])

  return state
}
