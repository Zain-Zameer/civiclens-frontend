import imageCompression from 'browser-image-compression'
import exifr from 'exifr'

export interface PhotoResult {
  blob: Blob
  previewUrl: string
  gps: { lat: number; lng: number } | null
  gpsSource: 'exif' | null
}

export async function readExifGps(file: File): Promise<{ lat: number; lng: number } | null> {
  try {
    const gps = await exifr.gps(file)
    if (gps && Number.isFinite(gps.latitude) && Number.isFinite(gps.longitude)) {
      return { lat: gps.latitude, lng: gps.longitude }
    }
  } catch {
    /* most camera photos from browsers strip EXIF — that's fine */
  }
  return null
}

export async function preparePhoto(file: File): Promise<PhotoResult> {
  const gps = await readExifGps(file)
  let blob: Blob = file
  try {
    blob = await imageCompression(file, {
      maxSizeMB: 1.1,
      maxWidthOrHeight: 1280,
      useWebWorker: true,
      fileType: 'image/jpeg',
      initialQuality: 0.82,
    })
  } catch {
    blob = file
  }
  return {
    blob,
    previewUrl: URL.createObjectURL(blob),
    gps,
    gpsSource: gps ? 'exif' : null,
  }
}

export function currentPosition(timeout = 9000): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('This device cannot share its location.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) =>
        reject(
          new Error(
            err.code === err.PERMISSION_DENIED
              ? 'Location permission is off, so drag the pin to the right spot.'
              : 'We could not get a GPS fix — drag the pin to the right spot.',
          ),
        ),
      { enableHighAccuracy: true, timeout, maximumAge: 20_000 },
    )
  })
}

const NOMINATIM = 'https://nominatim.openstreetmap.org/reverse'

export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  try {
    const url = `${NOMINATIM}?lat=${lat}&lon=${lng}&format=jsonv2&zoom=18&addressdetails=1`
    const res = await fetch(url, { headers: { Accept: 'application/json' } })
    if (!res.ok) return null
    const data = (await res.json()) as { display_name?: string }
    return data.display_name ?? null
  } catch {
    return null
  }
}
