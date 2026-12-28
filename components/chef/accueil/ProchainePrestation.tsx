import Link from 'next/link'
import { ArrowRight, MessageCircle, TriangleAlert } from 'lucide-react'
import { bookingStatusText, hour, longDate, type Booking } from '@/lib/api/bookings'
import { Decomposition } from '@/components/chef/argent/Decomposition'
import { eurosDits, prixDetaille } from '@/lib/chef/argent'
import { aParis } from '@/lib/time'

const JOUR_MS = 86_400_000

/** « Aujourd'hui », « Demain », « Dans 4 jours » — en jours de calendrier. */
function echeance(iso: string, maintenant: Date): string {
  const debut = aParis(iso)
  const ici = aParis(maintenant)
  const a = new Date(ici.getFullYear(), ici.getMonth(), ici.getDate())
  const b = new Date(debut.getFullYear(), debut.getMonth(), debut.getDate())
  const n = Math.round((b.getTime() - a.getTime()) / JOUR_MS)
  if (n <= 0) return 'Aujourd’hui'
  if (n === 1) return 'Demain'
  return `Dans ${n} jours`
}

/** La prochaine prestation : chez qui, quand, quoi — et ce qu'il ne faut pas servir. */
export function ProchainePrestation({ b, maintenant }: { b: Booking; maintenant: Date }) {
  const plats = (b.meals ?? []).map((m) => m.name ?? 'Plat')
  const interdits = [...(b.allergies ?? []), ...(b.diets ?? [])]
  const prenom = b.client?.name?.split(' ')[0]
  const prix = prixDetaille(b)

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="p-6 lg:p-8">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h2 className="text-sm font-semibold text-white/70">Prochaine prestation</h2>
          <span className="status status-on-dark">{echeance(b.startsAt, maintenant)}</span>
          <span className="status status-on-dark">{bookingStatusText(b.status)}</span>
        </div>

        <p className="cap-first mt-3 font-display text-3xl font-bold leading-tight lg:text-[2.5rem]">
          {longDate(b.startsAt) ?? 'Date à confirmer'}
        </p>

        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm tabular-nums text-white/75">
          {hour(b.startsAt) && (
            <span>
              {hour(b.startsAt)}
              {hour(b.endsAt) ? ` → ${hour(b.endsAt)}` : ''}
            </span>
          )}
          <span>chez {b.client?.name ?? 'votre client'}</span>
          <span>{b.city ?? b.addressLine ?? 'Adresse à confirmer'}</span>
          {b.persons ? <span>{b.persons} personnes</span> : null}
        </p>

        {plats.length > 0 && (
          <p className="mt-4 max-w-[65ch] text-sm leading-relaxed text-white/60">
            {plats.join(' · ')}
          </p>
        )}

        {/* Ce que le client ne peut pas manger : dit ici, avant d'aller faire les courses. */}
        {interdits.length > 0 && (
          <p className="mt-5 inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-white/[0.08] px-3 py-2 text-sm text-white">
            <TriangleAlert className="h-4 w-4 shrink-0 text-amber" aria-hidden />
            <span className="font-semibold">À respecter :</span>
            <span className="text-white/80">{interdits.join(', ')}</span>
          </p>
        )}
      </div>

      <div className="flex flex-col justify-between gap-6 border-t border-white/10 p-6 lg:border-l lg:border-t-0 lg:p-8">
        <div>
          <p className="text-xs text-white/55">Prix payé par le client</p>
          <p className="mt-1.5 font-display text-3xl font-bold leading-none tabular-nums text-amber">
            {eurosDits(b.amountTtc ?? b.priceCents)}{' '}
            <span className="font-sans text-sm font-semibold text-white/70">TTC</span>
          </p>
          {prix && (
            <Decomposition
              className="mt-2.5"
              prix={prix}
              sombre
              net={b.commissionEstimated ? 'Vous encaisserez' : 'Vous encaissez'}
            />
          )}
          <p className="mt-1.5 text-xs text-white/55">
            {b.paidCents ? 'Déjà réglée par le client.' : 'Réglée par le client après la prestation.'}
          </p>
        </div>
        <div className="space-y-2">
          <Link href={`/espace-chef/prestations?prestation=${b.id}`} className="btn btn-amber w-full">
            Préparer la prestation
            <ArrowRight className="icon-arrow h-4 w-4" aria-hidden />
          </Link>
          <Link href={`/espace-chef/messagerie?booking=${b.id}`} className="btn btn-outline-light w-full">
            <MessageCircle className="h-4 w-4" aria-hidden />
            Écrire à {prenom ?? 'mon client'}
          </Link>
        </div>
      </div>
    </div>
  )
}
