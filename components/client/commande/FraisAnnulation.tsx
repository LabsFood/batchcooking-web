'use client'

import Link from 'next/link'
import { Loader2, Lock } from 'lucide-react'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { useToast } from '@/components/shared/Toaster'
import { apiMessage } from '@/lib/api/messages'
import {
  euros,
  longDate,
  useCancellationFeeCheckout,
  type CancellationCharge,
} from '@/lib/api/bookings'
import { MontantFrais } from './MontantFrais'

/* ─────────────────────────────────────────────────────────────────────────────
   Les frais d'une annulation tardive, sur la fiche (maquettes 1 et 2) : en
   attente d'un justificatif, à régler, réglés ou levés. Chaque montant détaille
   HT, taux de TVA et TTC, tels que figés à l'annulation.
   ───────────────────────────────────────────────────────────────────────────── */

const ETAT: Record<string, { label: string; ton: 'due' | 'ok' }> = {
  attente: { label: 'En attente du justificatif', ton: 'due' },
  regler: { label: 'À régler', ton: 'due' },
  cours: { label: 'Débit en cours', ton: 'due' },
  regles: { label: 'Réglés', ton: 'ok' },
  leves: { label: 'Rien à payer', ton: 'ok' },
}

export function FraisAnnulation({
  bookingId,
  charge: c,
}: {
  bookingId: string
  charge: CancellationCharge
}) {
  const toast = useToast()
  const payer = useCancellationFeeCheckout()
  const etat =
    c.status === 'waived'
      ? 'leves'
      : c.status === 'paid'
        ? 'regles'
        : c.status === 'failed'
          ? 'regler'
          : c.holdUntil
            ? 'attente'
            : 'cours'
  const { label, ton } = ETAT[etat]

  const regler = () => {
    const base = `${window.location.origin}/espace-client/commandes/${bookingId}`
    payer.mutate(
      {
        id: bookingId,
        successUrl: `${base}?frais=regles`,
        cancelUrl: `${base}?frais=annule`,
      },
      {
        onSuccess: ({ url }) => window.location.assign(url),
        onError: (e) => toast.error('La page de paiement n’a pas pu s’ouvrir', apiMessage(e)),
      },
    )
  }

  return (
    <section className="card-shell rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1 font-display text-[17px] font-bold text-navy">
          Frais d’annulation
          <InfoPopover label="D’où viennent ces frais ?">
            Une prestation annulée à moins de 48 h du début coûte 50 % de son prix, 100 % à moins de
            24 h (article 16 des CGV). Un motif grave justifié les lève.
          </InfoPopover>
        </h3>
        <span
          className={
            ton === 'ok'
              ? 'inline-flex items-center gap-1.5 rounded-full bg-mint px-2.5 py-0.5 text-[11.5px] font-semibold text-mint-ink'
              : 'inline-flex items-center gap-1.5 rounded-full bg-amber-soft px-2.5 py-0.5 text-[11.5px] font-semibold text-amber-ink'
          }
        >
          <span
            className={
              ton === 'ok'
                ? 'h-1.5 w-1.5 rounded-full bg-mint-ink'
                : 'h-1.5 w-1.5 rounded-full bg-amber'
            }
            aria-hidden
          />
          {label}
        </span>
      </div>
      <p className="mt-1 text-[12.5px] text-ink-soft">
        {c.shareBps / 100} % du prix, annulée le {longDate(c.cancelledAt)}
      </p>

      {etat !== 'leves' && (
        <MontantFrais
          htCents={c.amountHtCents}
          vatCents={c.amountVatCents}
          ttcCents={c.amountTtcCents}
          vatRateBps={c.vatRateBps}
        />
      )}

      <p className="mt-2.5 text-[13px] leading-relaxed text-ink-mid">
        {etat === 'attente' && (
          <>
            Rien n’est débité avant le {longDate(c.holdUntil)}. Envoyez votre justificatif à
            l’équipe : si votre motif est retenu, vous ne payez rien.
          </>
        )}
        {etat === 'regler' &&
          'Le débit sur votre carte n’a pas abouti. Réglez ces frais sur la page sécurisée Stripe, avec la même carte ou une autre.'}
        {etat === 'cours' && 'Le débit sur votre carte est en cours.'}
        {etat === 'regles' && 'Les frais sont réglés. La facture est dans vos documents.'}
        {etat === 'leves' && 'Les frais ont été levés : vous ne payez rien.'}
      </p>

      {etat === 'attente' && (
        <Link
          href="/espace-client/messages"
          className="btn btn-amber mt-3 w-full justify-center text-xs"
        >
          Envoyer le justificatif
        </Link>
      )}
      {etat === 'regler' && (
        <button
          type="button"
          onClick={regler}
          disabled={payer.isPending}
          className="btn btn-amber mt-3 w-full justify-center text-xs"
        >
          {payer.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <Lock className="h-3.5 w-3.5" aria-hidden />
          )}
          Régler {euros(c.amountTtcCents)}
        </button>
      )}
    </section>
  )
}
