'use client'

import { MapPin, UtensilsCrossed } from 'lucide-react'
import { Card } from '@/components/chef/ChefPage'
import {
  bookingPortions,
  bookingStatusTone,
  isBookingOpen,
  longDate,
  slot,
  type Booking,
} from '@/lib/api/bookings'
import { aAccepter, reportARepondre } from '@/lib/sessions/chef'
import { Surligne } from '@/components/sessions/Surligne'
import { eurosDits, eurosExacts, prixDetaille } from '@/lib/chef/argent'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/utils'
import { RepereRegulier } from './SessionReguliere'
import { etiquette, nonRemuneree, prochaineEtape } from './outils'

/** Ce que paie le client d'abord, puis ce que le batch cooker encaisse. */
function PrixPrestation({ m, compact }: { m: Booking; compact?: boolean }) {
  if (nonRemuneree(m)) return <p className={cn('whitespace-nowrap text-sm text-ink-soft', compact && 'text-right')}>Non rémunérée</p>
  const prix = prixDetaille(m)
  if (!prix) return null
  return (
    <div className="whitespace-nowrap text-right tabular-nums">
      <p
        className={cn(
          'font-display font-bold text-navy',
          compact ? 'text-[15px]' : 'text-xl',
        )}
      >
        {eurosDits(prix.ttcCents)} <span className="font-sans text-xs font-semibold">TTC</span>
      </p>
      <p className="text-[12px] text-ink-mid">
        {eurosExacts(prix.netCents)} {m.commissionEstimated ? 'net estimé' : 'net'}
      </p>
    </div>
  )
}

export function MissionCard({
  mission: m,
  onOpen,
  recherche,
}: {
  mission: Booking
  onOpen: () => void
  recherche: string
}) {
  const portions = bookingPortions(m)
  const plats = (m.meals ?? []).map((x) => x.name).filter(Boolean) as string[]
  const etape = prochaineEtape(m)
  const ouverte = isBookingOpen(m)

  return (
    <Card className={cn('flex flex-col', aAccepter(m) && 'ring-2 ring-amber', !ouverte && 'bg-[#FDFDFE]')}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {m.reference && (
            <p className="font-mono text-xs text-ink-soft">
              <Surligne texte={m.reference} recherche={recherche} />
            </p>
          )}
          <p className="mt-0.5 font-display text-lg font-bold text-navy">
            <Surligne texte={m.client?.name ?? 'Client'} recherche={recherche} />
          </p>
          <p className="text-sm cap-first text-ink-mid">
            {longDate(m.startsAt) ?? 'Date à confirmer'}
            {slot(m) ? ` · ${slot(m)}` : ''}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <span className={`status ${reportARepondre(m) ? 'status-warn' : bookingStatusTone(m.status)}`}>
            {etiquette(m)}
          </span>
          <PrixPrestation m={m} />
        </div>
      </div>

      <p className="mt-2 inline-flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-mid">
        {m.city && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-ink-soft" aria-hidden />
            <Surligne texte={m.city} recherche={recherche} />
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <UtensilsCrossed className="h-4 w-4 text-ink-soft" aria-hidden />
          {plats.length} plat{plats.length > 1 ? 's' : ''}
          {portions > 0 ? ` · ${portions.toLocaleString('fr-FR')} portions` : ''}
        </span>
        <RepereRegulier booking={m} />
      </p>

      {ouverte && plats.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {plats.map((nom) => (
            <span key={nom} className="rounded-full bg-cream-soft px-2.5 py-1 text-xs text-navy">
              <Surligne texte={nom} recherche={recherche} />
            </span>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(31,42,55,0.08)] pt-3">
        <p className={cn('text-[13px]', etape?.urgent ? 'font-semibold text-amber-ink' : 'text-ink-soft')}>
          {etape?.texte ?? ' '}
        </p>
        <div className="flex items-center gap-1.5">
          <button onClick={onOpen} className="btn btn-ghost px-4 py-2 text-xs">
            Ouvrir
          </button>
          {(aAccepter(m) || reportARepondre(m)) && (
            <button
              onClick={() => {
                track('prestation_repondre', { depuis: 'carte', motif: aAccepter(m) ? 'demande' : 'report' })
                onOpen()
              }}
              className="btn btn-outline px-4 py-2 text-xs"
            >
              Répondre
            </button>
          )}
        </div>
      </div>
    </Card>
  )
}

/** La même prestation en une ligne : un tableau sur ordinateur, compacte sur téléphone. */
export function MissionRow({
  mission: m,
  onOpen,
  recherche,
}: {
  mission: Booking
  onOpen: () => void
  recherche: string
}) {
  const plats = (m.meals ?? []).map((x) => x.name).filter(Boolean)
  const portions = bookingPortions(m)
  const client = m.client?.name ?? 'Client'
  const etape = prochaineEtape(m)
  const court = m.startsAt
    ? new Date(m.startsAt).toLocaleDateString('fr-FR', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone: 'Europe/Paris',
      })
    : 'À confirmer'

  return (
    <li
      className={cn(
        'relative grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-cream-soft md:grid-cols-[7.5rem_minmax(0,1fr)_9rem_7.5rem_7.5rem_10.5rem_minmax(10rem,1fr)] lg:px-5',
        aAccepter(m) && 'bg-[#FFFBF2] shadow-[inset_3px_0_0_var(--amber)]',
      )}
    >
      <div className="min-w-0">
        {/* Toute la ligne ouvre la prestation. */}
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Ouvrir la prestation de ${client}`}
          className="text-left font-display text-[15px] font-bold cap-first text-navy after:absolute after:inset-0"
        >
          {court}
        </button>
        <p className="text-xs tabular-nums text-ink-soft">{slot(m)}</p>
      </div>
      <div className="col-span-2 min-w-0 text-sm text-ink-mid md:col-span-1">
        <p className="truncate font-semibold text-navy md:font-normal md:text-ink-mid">
          <Surligne texte={client} recherche={recherche} />
          {m.city && (
            <span className="font-normal text-ink-soft md:hidden">
              {' · '}
              <Surligne texte={m.city} recherche={recherche} />
            </span>
          )}
        </p>
        {m.city && (
          <p className="hidden truncate text-xs text-ink-soft md:block">
            <Surligne texte={m.city} recherche={recherche} />
          </p>
        )}
        <RepereRegulier booking={m} className="text-xs [&>svg]:h-3.5 [&>svg]:w-3.5" />
      </div>
      <p className="hidden font-mono text-xs text-ink-soft md:block">
        {m.reference && <Surligne texte={m.reference} recherche={recherche} />}
      </p>
      <p className="hidden text-sm text-ink-mid md:block">
        {plats.length} plat{plats.length > 1 ? 's' : ''}
        {portions > 0 ? ` · ${portions.toLocaleString('fr-FR')} port.` : ''}
      </p>
      <div className="hidden md:block">
        <PrixPrestation m={m} compact />
      </div>
      <div className="col-start-2 row-start-1 md:col-start-auto md:row-start-auto">
        <span className={`status ${reportARepondre(m) ? 'status-warn' : bookingStatusTone(m.status)}`}>
          {etiquette(m)}
        </span>
      </div>
      <div className="col-span-2 flex items-center justify-between gap-3 md:col-span-1">
        <p className={cn('text-[13px] cap-first', etape?.urgent ? 'font-semibold text-amber-ink' : 'text-ink-soft')}>
          {etape?.texte.replace(/^Prochaine étape : /, '') ?? '—'}
        </p>
        <div className="md:hidden">
          <PrixPrestation m={m} compact />
        </div>
      </div>
    </li>
  )
}
