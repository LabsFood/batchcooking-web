'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'

import { ContractBoxes, allTicked, consentsOf, type Ticks } from '@/components/client/ContractBoxes'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { useToast } from '@/components/shared/Toaster'
import { euros, hour, useAnswerProposal, type Booking } from '@/lib/api/bookings'
import { ApiError } from '@/lib/api/client'
import { consentGaps, neededGaps, type ContractGap } from '@/lib/api/contract'
import { useMeProfile } from '@/lib/api/me-profile'
import { apiMessage } from '@/lib/api/messages'
import { usePaymentOptions } from '@/lib/api/payments'
import { jourCourt } from './suite'

/**
 * La proposition d'un batch cooker sur une de ses formules (MajorD, 15/12) :
 * comme une offre sur mesure, le client l'accepte ou la refuse. Acceptée, la
 * session est confirmée et se règle après la séance ; sans réponse avant
 * `proposal.acceptBy`, elle tombe et le créneau est libéré.
 */
export function PropositionChef({ booking: b }: { booking: Booking }) {
  const toast = useToast()
  const repondre = useAnswerProposal()
  const options = usePaymentOptions(b.id)
  const terms = useMeProfile().data?.contractTerms
  const [ticks, setTicks] = useState<Ticks>({})
  const [manquantes, setManquantes] = useState<ContractGap[]>([])
  const [refus, setRefus] = useState(false)

  const proposition = b.proposal
  if (!proposition || proposition.state !== 'awaiting') return null

  // CGV V1 (art. 5.1) : accepter conclut le contrat, d'où les cases.
  const cases = Array.from(
    new Set([
      ...neededGaps({
        chefShops: !!proposition.chefShops,
        startsAt: b.startsAt,
        windowDays: 18,
      }),
      ...manquantes,
    ]),
  )
  const prenom = b.chef?.displayName?.split(' ')[0] ?? 'Votre batch cooker'
  const montants = options.data?.amounts
  const credit =
    b.amountTtc != null && b.amountAfterTax != null && b.amountAfterTax < b.amountTtc
      ? euros(b.amountTtc - b.amountAfterTax)
      : null

  const accepter = () =>
    repondre.mutate(
      { id: b.id, accept: true, ...(terms ? { consents: consentsOf(terms, ticks) } : {}) },
      {
        onSuccess: () =>
          toast.success('Session acceptée', 'Vous la réglerez après la séance.'),
        onError: (e) => {
          const gaps = consentGaps(e instanceof ApiError ? e.body : null)
          if (gaps) setManquantes(gaps.missing)
          toast.error('La session n’a pas pu être acceptée', apiMessage(e))
        },
      },
    )

  const refuser = () =>
    repondre.mutate(
      { id: b.id, accept: false },
      {
        onSuccess: () => toast.info('Proposition refusée', 'Le créneau est libéré.'),
        onError: (e) => toast.error('La réponse n’a pas été enregistrée', apiMessage(e)),
      },
    )

  return (
    <section className="rounded-2xl border border-amber/40 bg-amber-soft/60 p-5">
      <p className="flex items-center gap-1.5 font-display text-base font-bold text-navy">
        {prenom} vous propose cette session
        <InfoPopover label="Pourquoi accepter ?">
          Votre batch cooker a préparé cette session pour vous. Rien n’est dû tant que vous ne
          l’acceptez pas.
        </InfoPopover>
      </p>
      <p className="mt-1.5 max-w-prose text-[13px] leading-relaxed text-ink-mid">
        Acceptez-la pour la confirmer : vous la réglerez après la séance. Sans réponse avant le{' '}
        {jourCourt(proposition.acceptBy)} à {hour(proposition.acceptBy)}, la proposition tombe
        et le créneau est libéré.
      </p>

      <p className="mt-3 text-[13px] tabular-nums text-ink-mid">
        {montants?.htCents != null && montants.vatCents != null && montants.vatRateBps != null ? (
          <>
            {euros(montants.htCents)} HT · TVA {montants.vatRateBps / 100} %{' '}
            {euros(montants.vatCents)} ·{' '}
          </>
        ) : null}
        <strong className="font-semibold text-navy">
          {euros(montants?.totalCents ?? b.amountTtc ?? b.priceCents)} TTC
        </strong>
        {credit && <>, puis {credit} de crédit d’impôt</>}
      </p>

      {terms && (
        <div className="mt-3">
          <ContractBoxes
            terms={terms}
            gaps={cases}
            ticks={ticks}
            onChange={setTicks}
            missing={manquantes}
          />
        </div>
      )}

      {refus ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p className="text-[13px] text-navy">Refuser cette session ? Le créneau sera libéré.</p>
          <button
            onClick={refuser}
            disabled={repondre.isPending}
            className="btn btn-outline text-xs"
          >
            {repondre.isPending && <Loader2 className="h-3 w-3 animate-spin" aria-hidden />}
            Confirmer le refus
          </button>
          <button
            onClick={() => setRefus(false)}
            className="text-xs font-semibold text-ink-mid underline-offset-4 hover:text-navy hover:underline"
          >
            Annuler
          </button>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            onClick={accepter}
            disabled={repondre.isPending || (!!terms && !allTicked(cases, ticks))}
            className="btn btn-primary text-xs"
          >
            {repondre.isPending && <Loader2 className="h-3 w-3 animate-spin" aria-hidden />}
            Accepter la session
          </button>
          <button
            onClick={() => setRefus(true)}
            disabled={repondre.isPending}
            className="text-xs font-semibold text-ink-mid underline-offset-4 hover:text-navy hover:underline"
          >
            Refuser
          </button>
        </div>
      )}
    </section>
  )
}
