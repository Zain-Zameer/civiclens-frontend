/**
 * Plain-words error copy for the citizen screens. DESIGN.md (Voice): errors
 * name the problem and the way out, and raw server or library messages are
 * never shown. Messages the CivicLens API writes for people on purpose (a
 * photo too large, a scan that expired, the AI's reason a photo was refused)
 * are kept; anything that may carry a stack trace or a database error is not.
 */
import { ApiError } from '../../lib/api'

export const OFFLINE = "Can't reach CivicLens right now. Check your connection and try again."

export type Problem = { title: string; body: string; retry: boolean }

/** POST /api/analyze */
export function scanProblem(e: unknown): Problem {
  const status = e instanceof ApiError ? e.status : -1
  const msg = e instanceof ApiError ? e.message : ''
  if (status === 0) return { title: "We couldn't check your photo", body: OFFLINE, retry: true }
  if (status === 422)
    return {
      title: "This doesn't look like a problem we can send",
      body: msg || 'Try a photo that shows the pothole, rubbish, light or water clearly.',
      retry: false,
    }
  if (status === 413 || status === 415 || status === 400)
    return { title: "We couldn't open this photo", body: msg || 'Please try another photo.', retry: false }
  if (status === 503)
    return {
      title: 'The photo checker is busy',
      body: 'It should be back in a moment. Try again shortly.',
      retry: true,
    }
  return {
    title: "We couldn't check your photo",
    body: 'Something went wrong on our side. Try again in a moment.',
    retry: true,
  }
}

/** POST /api/reports */
export function sendProblem(e: unknown): string {
  const status = e instanceof ApiError ? e.status : -1
  if (status === 0) return OFFLINE
  if (status === 410) return 'This check expired. Go back one step and check the photo again.'
  if (status === 409) return 'This report was already sent. Look for it in My reports.'
  return "Your report didn't send. Nothing was lost, so try again in a moment."
}

/** POST /api/complaints/:id/upvote */
export function backProblem(e: unknown): string {
  const status = e instanceof ApiError ? e.status : -1
  if (status === 0) return OFFLINE
  return "We couldn't add your voice just now. Try again in a moment."
}

/** Supabase auth errors, in plain words. */
export function authProblem(message: string | undefined): string {
  const m = message ?? ''
  if (/invalid login|invalid credentials/i.test(m))
    return "That email and password don't match an account. Check both and try again."
  if (/already registered|already exists/i.test(m))
    return 'That email already has an account. Log in instead.'
  if (/rate|limit|too many|seconds/i.test(m)) return 'Too many tries just now. Wait a minute and try again.'
  if (/fetch|network|failed to/i.test(m)) return OFFLINE
  if (/password/i.test(m)) return 'That password is not accepted. Use 8 or more characters with a mix of letters and numbers.'
  if (/email/i.test(m)) return "That email address can't be used. Check it for typos."
  return 'Something went wrong on our side. Please try again in a moment.'
}
