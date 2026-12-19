import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useMemo, useState } from 'react'
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'

import { haptic, sev } from '../lib/ui'
import type { Complaint } from '../lib/types'

/* CARTO's Voyager basemap now answers with an API-KEY-REQUIRED placeholder,
   so the keyless default is OpenStreetMap's standard street map — the closest
   free match for the friendly street look. Point VITE_TILE_URL_LIGHT at
   Voyager (with your CARTO key) to use it instead. */
const TILE_LIGHT =
  (import.meta.env.VITE_TILE_URL_LIGHT as string) || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const TILE_DARK = (import.meta.env.VITE_TILE_URL_DARK as string) || TILE_LIGHT
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

/* -------------------------------------------------------------- markers */

/* Pins are styled by .map-pin classes in index.css, from tokens. Severity is
   a number on the pin (not colour alone); fixed reports carry a check. Leaflet
   needs pixel geometry for anchoring, so sizes here mirror the CSS. */
const CHECK_SVG =
  '<svg viewBox="0 0 256 256" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M229.66 77.66l-128 128a8 8 0 0 1-11.32 0l-56-56a8 8 0 0 1 11.32-11.32L96 188.69 218.34 66.34a8 8 0 0 1 11.32 11.32Z"/></svg>'

function pinTitle(c: Complaint) {
  const s = sev(c.final_severity)
  return c.status === 'resolved' ? `${c.title}, fixed` : `${c.title}, how serious ${s.level} of 5, ${s.label}`
}

function dot(complaint: Complaint) {
  const fixed = complaint.status === 'resolved'
  const level = sev(complaint.final_severity).level
  const size = level >= 4 ? 30 : 26
  return L.divIcon({
    className: '',
    html: fixed
      ? `<span class="map-pin map-pin--fixed" style="width:${size}px;height:${size}px">${CHECK_SVG}</span>`
      : `<span class="map-pin map-pin--sev${level}" style="width:${size}px;height:${size}px">${level}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  })
}

function clusterDot(count: number, worst: number) {
  const level = sev(worst).level
  const size = count > 20 ? 44 : count > 8 ? 40 : 36
  return L.divIcon({
    className: '',
    html: `<span class="map-pin map-pin--cluster map-pin--sev${level}" style="width:${size}px;height:${size}px">${count}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  })
}

function pickerPin() {
  return L.divIcon({
    className: '',
    html: '<span class="map-picker"><span class="map-picker__head"></span><span class="map-picker__eye"></span></span>',
    iconSize: [34, 42],
    iconAnchor: [17, 38],
  })
}

/* ------------------------------------------------------------ utilities */

function Tiles() {
  const dark =
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  return (
    <TileLayer
      url={dark ? TILE_DARK : TILE_LIGHT}
      attribution={ATTRIBUTION}
      maxZoom={19}
      detectRetina
    />
  )
}

function Resizer() {
  const map = useMap()
  useEffect(() => {
    const fix = () => map.invalidateSize()
    const t = setTimeout(fix, 80)
    window.addEventListener('resize', fix)
    return () => {
      clearTimeout(t)
      window.removeEventListener('resize', fix)
    }
  }, [map])
  return null
}

function Recenter({ center }: { center: [number, number] }) {
  const map = useMap()
  useEffect(() => {
    map.flyTo(center, map.getZoom(), { duration: 0.5 })
  }, [center[0], center[1]]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

/* ------------------------------------------------ clustered complaints */

type Cluster = { key: string; lat: number; lng: number; items: Complaint[] }

function clusterBy(complaints: Complaint[], zoom: number): Cluster[] {
  const cell = zoom >= 16 ? 0 : 0.6 / Math.pow(1.85, zoom - 3)
  if (!cell) return complaints.map((c) => ({ key: c.id, lat: c.lat, lng: c.lng, items: [c] }))

  const buckets = new Map<string, Complaint[]>()
  for (const c of complaints) {
    const key = `${Math.round(c.lat / cell)}:${Math.round(c.lng / cell)}`
    const arr = buckets.get(key)
    arr ? arr.push(c) : buckets.set(key, [c])
  }
  return [...buckets.entries()].map(([key, items]) => ({
    key,
    lat: items.reduce((s, c) => s + c.lat, 0) / items.length,
    lng: items.reduce((s, c) => s + c.lng, 0) / items.length,
    items,
  }))
}

function ComplaintLayer({
  complaints,
  onSelect,
}: {
  complaints: Complaint[]
  onSelect: (c: Complaint) => void
}) {
  const map = useMap()
  const [zoom, setZoom] = useState(map.getZoom())
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) })
  const clusters = useMemo(() => clusterBy(complaints, zoom), [complaints, zoom])

  return (
    <>
      {clusters.map((cluster) =>
        cluster.items.length === 1 ? (
          <Marker
            key={cluster.items[0].id}
            position={[cluster.items[0].lat, cluster.items[0].lng]}
            icon={dot(cluster.items[0])}
            keyboard
            title={pinTitle(cluster.items[0])}
            eventHandlers={{
              click: () => {
                haptic(8)
                onSelect(cluster.items[0])
              },
            }}
          />
        ) : (
          <Marker
            key={cluster.key}
            position={[cluster.lat, cluster.lng]}
            icon={clusterDot(cluster.items.length, Math.max(...cluster.items.map((c) => c.final_severity)))}
            title={`${cluster.items.length} reports here`}
            eventHandlers={{
              click: () => {
                haptic(8)
                map.flyTo([cluster.lat, cluster.lng], Math.min(17, map.getZoom() + 2.5), {
                  duration: 0.5,
                })
              },
            }}
          />
        ),
      )}
    </>
  )
}

/* ------------------------------------------------------------- exported */

export function ComplaintsMap({
  complaints,
  center,
  zoom = 14,
  onSelect,
  className,
  recenterTo,
}: {
  complaints: Complaint[]
  center: [number, number]
  zoom?: number
  onSelect: (c: Complaint) => void
  className?: string
  recenterTo?: [number, number] | null
}) {
  return (
    <MapContainer
      center={center}
      zoom={zoom}
      zoomControl={false}
      className={className}
      style={{ height: '100%', width: '100%' }}
      preferCanvas
    >
      <Tiles />
      <Resizer />
      {recenterTo && <Recenter center={recenterTo} />}
      <ComplaintLayer complaints={complaints} onSelect={onSelect} />
    </MapContainer>
  )
}

export function PinPicker({
  value,
  onChange,
  className,
  recenterTo,
}: {
  value: { lat: number; lng: number }
  onChange: (p: { lat: number; lng: number }) => void
  className?: string
  recenterTo?: [number, number] | null
}) {
  return (
    <MapContainer
      center={[value.lat, value.lng]}
      zoom={17}
      zoomControl={false}
      className={className}
      style={{ height: '100%', width: '100%' }}
    >
      <Tiles />
      <Resizer />
      {recenterTo && <Recenter center={recenterTo} />}
      <TapToMove onChange={onChange} />
      <Marker
        position={[value.lat, value.lng]}
        icon={pickerPin()}
        draggable
        autoPan
        eventHandlers={{
          dragstart: () => haptic(6),
          dragend: (e) => {
            const p = (e.target as L.Marker).getLatLng()
            haptic(10)
            onChange({ lat: p.lat, lng: p.lng })
          },
        }}
      />
    </MapContainer>
  )
}

function TapToMove({ onChange }: { onChange: (p: { lat: number; lng: number }) => void }) {
  useMapEvents({
    click: (e) => {
      haptic(8)
      onChange({ lat: e.latlng.lat, lng: e.latlng.lng })
    },
  })
  return null
}

export function MiniMap({
  lat,
  lng,
  severity,
  className,
}: {
  lat: number
  lng: number
  severity: number
  className?: string
}) {
  const level = sev(severity).level
  return (
    <MapContainer
      center={[lat, lng]}
      zoom={16}
      zoomControl={false}
      dragging={false}
      scrollWheelZoom={false}
      doubleClickZoom={false}
      touchZoom={false}
      keyboard={false}
      attributionControl={false}
      className={className}
      style={{ height: '100%', width: '100%' }}
    >
      <Tiles />
      <Resizer />
      <Marker
        position={[lat, lng]}
        icon={L.divIcon({
          className: '',
          html: `<span class="map-pin map-pin--sev${level}" style="width:26px;height:26px">${level}</span>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        })}
      />
    </MapContainer>
  )
}
