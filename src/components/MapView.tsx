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

function dot(complaint: Complaint) {
  const color = complaint.status === 'resolved' ? 'rgb(var(--primary))' : sev(complaint.final_severity).color
  const size = complaint.final_severity >= 4 ? 26 : 22
  return L.divIcon({
    className: '',
    html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:50%;
      background:${color};border:3px solid #fff;box-shadow:0 1px 4px rgba(27,26,23,.35)"></span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  })
}

function clusterDot(count: number, worst: number) {
  const color = sev(worst).color
  const size = count > 20 ? 44 : count > 8 ? 40 : 36
  return L.divIcon({
    className: '',
    html: `<span style="display:grid;place-items:center;width:${size}px;height:${size}px;border-radius:50%;
      background:${color};border:3px solid #fff;box-shadow:0 1px 6px rgba(27,26,23,.35);
      color:#fff;font:600 ${count > 99 ? 12 : 14}px/1 Inter,system-ui;font-variant-numeric:tabular-nums">${count}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  })
}

function pickerPin() {
  return L.divIcon({
    className: '',
    html: `<span style="display:block;position:relative;width:34px;height:42px">
      <span style="position:absolute;top:0;left:0;width:34px;height:34px;border-radius:50% 50% 50% 4px;
        transform:rotate(45deg);background:rgb(var(--primary));border:3px solid #fff;
        box-shadow:0 2px 8px rgba(27,26,23,.4)"></span>
      <span style="position:absolute;top:11px;left:11px;width:12px;height:12px;border-radius:50%;background:#fff"></span>
    </span>`,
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
            title={cluster.items[0].title}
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
  const color = sev(severity).color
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
          html: `<span style="display:block;width:20px;height:20px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 1px 4px rgba(27,26,23,.35)"></span>`,
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        })}
      />
    </MapContainer>
  )
}
