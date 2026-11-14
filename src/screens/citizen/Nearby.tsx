import { ArrowRight, Crosshair, HandsClapping, MapPin } from '@phosphor-icons/react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { Button, Chip, SeverityMeter, StatusTag } from '../../components/bits'
import { ComplaintsMap } from '../../components/MapView'
import { Sheet } from '../../components/Sheet'
import { AppBar } from '../../components/shell'
import { ApiError, api } from '../../lib/api'
import { useComplaints, useRealtime } from '../../lib/queries'
import { distanceM, prettyDistance, useMyLocation } from '../../lib/useLocation'
import { CATEGORY, haptic, reference, shortAddress, timeAgo } from '../../lib/ui'
import type { Complaint } from '../../lib/types'

type Lens = 'open' | 'all' | 'fixed'

export function Nearby() {
  const navigate = useNavigate()
  const { position, precise } = useMyLocation()
  const complaints = useComplaints()
  const [lens, setLens] = useState<Lens>('open')
  const [selected, setSelected] = useState<Complaint | null>(null)
  const [recenter, setRecenter] = useState<[number, number] | null>(null)
  const [voting, setVoting] = useState(false)
  useRealtime(['complaints'])

  const visible = useMemo(() => {
    const rows = complaints.data ?? []
    if (lens === 'open') return rows.filter((c) => !['resolved', 'rejected'].includes(c.status))
    if (lens === 'fixed') return rows.filter((c) => c.status === 'resolved')
    return rows
  }, [complaints.data, lens])

  const backThis = async () => {
    if (!selected || voting) return
    setVoting(true)
    try {
      const res = await api.upvote(selected.id)
      haptic(10)
      if (res.already) toast.info('You have already backed this report')
      else if (res.closed) toast.info('This report is already closed')
      else {
        toast.success('Added. Thank you.')
        setSelected(res.complaint)
        void complaints.refetch()
      }
    } catch (e) {
      toast.error((e as ApiError).message)
    } finally {
      setVoting(false)
    }
  }

  return (
    <>
      <AppBar
        title="Map"
        subtitle={`${visible.length} ${visible.length === 1 ? 'report' : 'reports'} shown`}
      />

      <div className="flex gap-2 px-screen pb-3">
        {(
          [
            ['open', 'Still open'],
            ['fixed', 'Fixed'],
            ['all', 'Everything'],
          ] as [Lens, string][]
        ).map(([key, label]) => (
          <Chip
            key={key}
            active={lens === key}
            onClick={() => {
              haptic(6)
              setLens(key)
            }}
          >
            {label}
          </Chip>
        ))}
      </div>

      <div className="relative min-h-0 flex-1 border-t border-line">
        <div className="absolute inset-0">
          <ComplaintsMap
            complaints={visible}
            center={[position.lat, position.lng]}
            recenterTo={recenter}
            onSelect={setSelected}
            className="h-full w-full"
          />
        </div>

        <button
          aria-label="Centre the map on me"
          onClick={() => {
            haptic(10)
            setRecenter([position.lat, position.lng])
            if (!precise) toast.info('Using the last place we knew')
          }}
          className="absolute bottom-4 right-4 z-20 grid h-12 w-12 place-items-center rounded-full border border-line bg-surface text-primary shadow-card press focus-ring"
        >
          <Crosshair size={22} aria-hidden />
        </button>
      </div>

      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)} title="Report details">
        {selected && (
          <div className="px-screen pb-7">
            <div className="flex gap-3">
              <div className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-input border border-line bg-fill">
                {selected.cover_image_url && (
                  <img src={selected.cover_image_url} alt="" className="h-full w-full object-cover" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-section text-ink">{CATEGORY[selected.category].label}</h2>
                <p className="mt-0.5 flex items-center gap-1 text-small text-ink2">
                  <MapPin size={15} aria-hidden /> {shortAddress(selected.address)}
                </p>
                <p className="num mt-0.5 text-tiny text-muted">{reference(selected.id)}</p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <SeverityMeter value={selected.final_severity} />
              <StatusTag status={selected.status} />
            </div>

            <p className="mt-3 text-small text-ink2">
              {prettyDistance(distanceM(position, { lat: selected.lat, lng: selected.lng }))} ·
              reported {timeAgo(selected.created_at)} ·{' '}
              <span className="num">{selected.report_count}</span>{' '}
              {selected.report_count === 1 ? 'person' : 'people'}
            </p>

            {selected.ai_summary && (
              <p className="mt-3 rounded-input border border-line bg-fill p-3.5 text-small text-ink2">
                {selected.ai_summary}
              </p>
            )}

            <div className="mt-5 space-y-3">
              {!['resolved', 'rejected'].includes(selected.status) && (
                <Button loading={voting} onClick={backThis}>
                  <HandsClapping size={20} weight="fill" aria-hidden /> I see this too
                </Button>
              )}
              <Button
                variant="secondary"
                onClick={() => {
                  const id = selected.id
                  setSelected(null)
                  navigate(`/app/complaint/${id}`)
                }}
              >
                Open the full report <ArrowRight size={18} aria-hidden />
              </Button>
            </div>
          </div>
        )}
      </Sheet>
    </>
  )
}
