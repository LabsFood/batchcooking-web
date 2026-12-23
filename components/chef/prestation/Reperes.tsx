import { ClipboardList, Clock, Info, MapPin, Users, UtensilsCrossed } from 'lucide-react'
import { Card } from '@/components/chef/ChefPage'
import { Decomposition } from '@/components/chef/argent/Decomposition'
import {
  bookingLabel,
  bookingPortions,
  bookingStatusTone,
  euros,
  hour,
  longDate,
  slot,
  type Booking,
} from '@/lib/api/bookings'
import { eurosDits, prixDetaille } from '@/lib/chef/argent'
import { personnesLabel } from '@/lib/offres/supplements'
import { deroule } from './deroule'
import { Timeline } from './Timeline'

/** La date, le prix, le déroulé et les repères pratiques d'une prestation. */
export function Reperes({ booking: m }: { booking: Booking }) {
  const portions = bookingPortions(m)
  const prix = prixDetaille(m)
  const etapes = deroule(m)

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className={`status ${bookingStatusTone(m.status)}`}>
            {bookingLabel(m, 'chef')}
          </span>
          <p className="mt-2 font-display text-xl font-bold cap-first text-navy">
            {longDate(m.startsAt) ?? 'Date à confirmer'}
          </p>
          <p className="text-sm text-ink-mid">{slot(m) ?? 'Horaire à confirmer'}</p>
        </div>
        <div className="sm:text-right">
          <p className="text-xs uppercase tracking-wide text-ink-soft">
            Prix payé par le client
          </p>
          <p className="font-display text-2xl font-bold tabular-nums text-navy">
            {eurosDits(m.amountTtc ?? m.priceCents)}{' '}
            <span className="font-sans text-sm font-semibold text-ink-mid">TTC</span>
          </p>
          {prix && (
            <Decomposition
              className="mt-1"
              prix={prix}
              net={m.commissionEstimated ? 'Vous encaisserez' : 'Vous encaissez'}
            />
          )}
        </div>
      </div>

      {/* Le déroulé en cinq étapes (06/12, N° 2b). */}
      {etapes && (
        <div className="mt-5 border-t border-[rgba(31,42,55,0.08)] pt-5">
          <Timeline etapes={etapes} />
        </div>
      )}

      <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-[rgba(31,42,55,0.08)] pt-4 sm:grid-cols-2">
        <Info2
          icon={<MapPin className="h-4 w-4" />}
          label="Adresse"
          value={
            m.addressLine
              ? `${m.addressLine}${m.city ? `, ${m.city}` : ''}`
              : (m.city ?? 'Non communiquée')
          }
        />
        {m.persons != null && (
          <Info2
            icon={<Users className="h-4 w-4" />}
            label="Personnes"
            value={`${personnesLabel(m.persons)}${
              m.extraPersonsCents ? ` · supplément ${euros(m.extraPersonsCents)}` : ''
            }`}
          />
        )}
        <Info2
          icon={<UtensilsCrossed className="h-4 w-4" />}
          label="Portions"
          value={
            portions > 0
              ? `${portions.toLocaleString('fr-FR')} portions en tout${
                  m.extraPortionsCents ? ` · supplément ${euros(m.extraPortionsCents)}` : ''
                }`
              : 'Non précisé'
          }
        />
        <Info2
          icon={<ClipboardList className="h-4 w-4" />}
          label="Courses"
          value={
            m.shoppingByClient
              ? 'Faites par le client'
              : m.shoppingFeeCents
                ? `À votre charge · forfait ${euros(m.shoppingFeeCents)}`
                : 'À votre charge'
          }
        />
        <Info2
          icon={<Clock className="h-4 w-4" />}
          label="Arrivée"
          value={
            m.arrivedAt ? `Pointée à ${hour(m.arrivedAt)}` : 'Pas encore pointée'
          }
        />
      </dl>

      {m.commissionEstimated && prix && (
        <p className="mt-3 flex items-start gap-2 text-[12px] leading-relaxed text-ink-soft">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          Ce net est une estimation tant que la prestation n’est pas
          entièrement payée : la part de Lab’s Food se fixe au paiement.
        </p>
      )}
    </Card>
  )
}

function Info2({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <div className="flex gap-2.5">
      <span className="mt-0.5 shrink-0 text-amber-ink" aria-hidden>
        {icon}
      </span>
      <div className="min-w-0">
        <dt className="text-xs uppercase tracking-wide text-ink-soft">{label}</dt>
        <dd className="text-[13px] font-medium text-navy">{value}</dd>
      </div>
    </div>
  )
}
