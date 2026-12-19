/**
 * Profile photo upload (supabase/avatars.sql sets up the bucket + policies).
 *
 * The photo is shrunk on the phone to a 512px JPEG, uploaded to
 * avatars/<user id>/<timestamp>.jpg, and its public address is saved to
 * profiles.avatar_url. A new file name each time means no stale caches and
 * no overwrite permission; the previous photo is then removed (best effort).
 */
import imageCompression from 'browser-image-compression'

import { supabase } from './supabase'

export const AVATAR_BUCKET = 'avatars'
const MAX_INPUT_BYTES = 15 * 1024 * 1024 // reject huge files before compressing

export class AvatarError extends Error {}

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new AvatarError('That file is not a photo. Pick a JPG or PNG image.')
  if (file.size > MAX_INPUT_BYTES) throw new AvatarError('That photo is too large. Pick one under 15 MB.')

  let blob: Blob
  try {
    blob = await imageCompression(file, {
      maxSizeMB: 0.4,
      maxWidthOrHeight: 512,
      useWebWorker: true,
      fileType: 'image/jpeg',
      initialQuality: 0.85,
    })
  } catch {
    throw new AvatarError("Couldn't read that photo. Try a different one.")
  }

  const path = `${userId}/${Date.now()}.jpg`
  const store = supabase.storage.from(AVATAR_BUCKET)
  const { error: upErr } = await store.upload(path, blob, {
    contentType: 'image/jpeg',
    cacheControl: '31536000',
    upsert: false,
  })
  if (upErr) throw new AvatarError(uploadMessage(upErr.message))

  const url = store.getPublicUrl(path).data.publicUrl
  const { error: dbErr } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', userId)
  if (dbErr) {
    await store.remove([path]) // don't leave an orphan behind
    throw new AvatarError("Couldn't save your photo. Check your connection and try again.")
  }

  // tidy up older photos in this user's folder; failure here is harmless
  try {
    const { data } = await store.list(userId)
    const old = (data ?? []).map((f) => `${userId}/${f.name}`).filter((p) => p !== path)
    if (old.length) await store.remove(old)
  } catch {
    /* ignore */
  }

  return url
}

function uploadMessage(raw: string): string {
  const m = raw.toLowerCase()
  if (m.includes('bucket not found')) return "Photo uploads aren't switched on for this app yet."
  if (m.includes('row-level security') || m.includes('unauthorized') || m.includes('not allowed'))
    return "You don't have permission to upload a photo. Try logging out and in again."
  if (m.includes('size') || m.includes('too large')) return 'That photo is too large. Pick a smaller one.'
  return "Couldn't upload your photo. Check your connection and try again."
}
