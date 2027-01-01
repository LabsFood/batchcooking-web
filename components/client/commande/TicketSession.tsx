'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { Clock, CreditCard, MapPin, Star, Utensils, type LucideIcon } from 'lucide-react'
import { euros, PAYMENT_METHOD_LABEL, slot, type Booking } from '@/lib/api/bookings'
import { useChefPublic } from '@/lib/api/menus'
import { reductionLabel } from '@/lib/api/codes'
import { prixSession } from '@/lib/client/a-payer'
import { platsLabel } from '@/lib/api/service-offers'
import { personnesLabel } from '@/lib/offres/supplements'
import { carteLabel, duree, estArretee, estReglee, jourCourt } from './suite'
import { aParis } from '@/lib/time'

/**
 * Le ticket de la session (piste B, MajorD, 06/12) : le récapitulatif bleu nuit
 * déjà vu à la réservation, repris tel quel. Le batch cooker, la date en page
 * de calendrier, le lieu, la formule, le paiement, et ce que vous payez.
 *
 * Le moyen de paiement vit ici : plus de carte « Règlement » à part. Le lien
 * vers la page de règlement ne paraît que lorsqu'elle a quelque chose à dire,
 * une fois la demande acceptée.
 */
export function TicketSession({ booking: b }: { booking: Booking }) {
  const chef = useChefPublic(b.chef?.id)
  const nom = b.chef?.displayName ?? null
  const note = chef.data?.rating ?? null
  const avis = chef.data?.reviewCount ?? null
  const jour = b.startsAt ? aParis(b.startsAt) : null
  const horaire = slot(b)
  const temps = duree(b.startsAt, b.endsAt)
  const formule = b.serviceOffer?.name ?? null
  const plats = b.meals?.length ?? b.mealsCount ?? 0
  const r = b.request
  const prix = prixSession(b)
  const { total, creditPlusTard } = prix
  // Annulée : ni crédit d'impôt, ni débit à venir (cahier du 23/12).
  const apresCredit = b.status === 'cancelled' ? null : prix.apresCredit
  const reglement = !estArretee(b) && (r ? r.state === 'accepted' : b.status !== 'pending')

  return (
    <aside className="rounded-3xl bg-navy p-5 text-white lg:p-6">
      <div className="flex items-center gap-3.5">
        {nom && (
          <span
            aria-hidden
            className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-amber font-display text-[22px] font-bold text-navy shadow-[0_0_0_3px_theme(colors.navy.DEFAULT),0_0_0_4.5px_rgba(243,156,18,0.6)]"
          >
            {nom.trim().charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <p className="text-xs font-medium text-white/75">Votre batch cooker</p>
          <p className="mt-0.5 truncate font-display text-[19px] font-bold leading-tight">
            {nom ?? 'À confirmer'}
          </p>
          {note != null && (
            <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-white/90">
              <Star className="h-3.5 w-3.5 fill-[#F5B041] text-[#F5B041]" aria-hidden />
              {note.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
              {avis ? ` · ${avis} avis` : ''}
            </p>
          )}
        </div>
        {b.reference && (
          <span className="ml-auto self-start font-mono text-xs text-white/60">{b.reference}</span>
        )}
      </div>

      {/* La date, comme une page de calendrier. */}
      <div className="mt-[18px] flex items-center gap-3.5 border-y border-white/10 py-3.5">
        <span
          aria-hidden
          className="w-14 shrink-0 overflow-hidden rounded-xl bg-white text-center text-navy"
        >
          <span className="block bg-amber py-1 text-xs font-bold">
            {jour ? jour.toLocaleDateString('fr-FR', { month: 'short' }) : 'date'}
          </span>
          <span className="block pb-[7px] pt-1.5 font-display text-2xl font-bold leading-none">
            {jour ? jour.getDate() : '?'}
          </span>
        </span>
        <span className="min-w-0">
          <span className="block font-display text-base font-bold leading-snug first-letter:uppercase">
            {jourCourt(b.startsAt) ?? 'Date à confirmer'}
          </span>
          {horaire && (
            <span className="mt-1 flex items-center gap-1.5 text-[13px] font-medium tabular-nums text-white/80">
              <Clock className="h-4 w-4 shrink-0 text-[#F5B041]" aria-hidden />
              {horaire}
              {temps ? ` · ${temps}` : ''}
            </span>
          )}
        </span>
      </div>

      <ul className="mt-4 space-y-3.5">
        {b.addressLine && (
          <Ligne Icon={MapPin} label="Où" valeur={b.addressLine}>
            {b.city && <Sous>{b.city}</Sous>}
          </Ligne>
        )}
        <Ligne Icon={Utensils} label="Formule" valeur={formule ?? 'Formule'}>
          <Sous>
            {[plats > 0 ? platsLabel(plats) : null, b.persons ? personnesLabel(b.persons) : null]
              .filter(Boolean)
              .join(', ')}
          </Sous>
        </Ligne>
        {(r || reglement) && (
          <Ligne
            Icon={CreditCard}
            label="Paiement"
            valeur={
              r
                ? PAYMENT_METHOD_LABEL[r.paymentMethod]
                : estReglee(b)
                  ? 'Réglée'
                  : 'Une part reste à régler'
            }
          >
            {r && <Sous>{lignePaiement(b)}</Sous>}
            {reglement && (
              <Link
                href={`/espace-client/commandes/${b.id}/paiement`}
                className="mt-1 inline-flex min-h-8 items-center text-xs font-semibold text-[#F5B041] underline underline-offset-2 hover:text-white"
              >
                Voir le règlement
              </Link>
            )}
          </Ligne>
        )}
      </ul>

      {total && (
        <div className="mt-[18px] border-t border-white/10 pt-3.5">
          {b.reduction && b.reduction.amountCents > 0 && (
            <Montant label={reductionLabel(b.reduction)} valeur={`− ${euros(b.reduction.amountCents)}`} />
          )}
          {!!b.giftCents && <Montant label="Carte cadeau" valeur={`− ${euros(b.giftCents)}`} />}
          <div className="flex items-end justify-between gap-3">
            <span>
              <span className="block text-[13px] font-semibold">
                {estReglee(b)
                  ? 'Ce que vous avez payé'
                  : estArretee(b)
                    ? 'Montant prévu'
                    : 'Ce que vous payez'}
              </span>
              {apresCredit ? (
                <>
                  <span className="mt-0.5 block text-xs text-white/85">après crédit d’impôt</span>
                  <span className="mt-0.5 block text-xs tabular-nums text-white/70">
                    {total} avant déduction
                  </span>
                </>
              ) : (
                creditPlusTard &&
                !estArretee(b) && (
                  <span className="mt-0.5 block text-xs tabular-nums text-white/85">
                    puis {creditPlusTard} de crédit d’impôt
                  </span>
                )
              )}
            </span>
            <span className="whitespace-nowrap font-display text-[32px] font-bold leading-none tabular-nums text-amber">
              {apresCredit ?? total}
            </span>
          </div>
        </div>
      )}
    </aside>
  )
}

function Montant({ label, valeur }: { label: string; valeur: string }) {
  return (
    <p className="mb-2 flex items-center justify-between gap-3 text-[13px]">
      <span className="text-white/90">{label}</span>
      <span className="font-semibold tabular-nums text-amber">{valeur}</span>
    </p>
  )
}

/** « Visa •••• 4242, débitée à la fin de la session ». */
function lignePaiement(b: Booking): string {
  const r = b.request!
  const carte = carteLabel(r.card)
  if (r.neverSent) return 'Aucune carte enregistrée'
  if (r.paymentMethod === 'cb') {
    if (!carte) return 'Carte bancaire à enregistrer'
    if (r.chargedAt) return `${carte}, débitée le ${jourCourt(r.chargedAt)}`
    if (b.status === 'cancelled') return carte
    return `${carte}, débitée à la fin de la session`
  }
  return carte ? `${carte} en secours` : 'Carte de secours à enregistrer'
}

function Ligne({
  Icon,
  label,
  valeur,
  children,
}: {
  Icon: LucideIcon
  label: string
  valeur: string
  children?: ReactNode
}) {
  return (
    <li className="grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-3">
      <span
        aria-hidden
        className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-amber text-navy"
      >
        <Icon className="h-4 w-4" strokeWidth={1.9} />
      </span>
      <span className="min-w-0">
        <span className="block text-xs text-white/70">{label}</span>
        <span className="mt-0.5 block text-[13px] font-semibold leading-snug">{valeur}</span>
        {children}
      </span>
    </li>
  )
}

function Sous({ children }: { children: ReactNode }) {
  return <span className="mt-px block text-xs leading-relaxed text-white/75">{children}</span>
}
