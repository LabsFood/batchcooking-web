'use client'

import { useState } from 'react'
import { useToast } from '@/components/shared/Toaster'
import {
  PAYMENT_METHOD_LABEL,
  useAnswerRequest,
  hour,
  longDate,
  type Booking,
} from '@/lib/api/bookings'
import { apiMessage } from '@/lib/api/messages'
import { ProposerAutreDate, RappelRegulier } from './SessionReguliere'

/**
 * Une demande de réservation à accepter ou refuser (CGV 5.2), avant
 * `request.acceptBy`. Accepter conclut le contrat ; refuser annule sans frais.
 * Le client a déjà choisi son moyen et enregistré sa carte.
 */
export function RequestAnswer({ booking: m }: { booking: Booking }) {
  const toast = useToast()
  const repondre = useAnswerRequest()
  const [refus, setRefus] = useState(false)
  const [motif, setMotif] = useState('')
  const r = m.request!
  const limite = r.acceptBy ? `${longDate(r.acceptBy)} à ${hour(r.acceptBy)}` : null
  const envoyer = (accept: boolean) =>
    repondre.mutate(
      { id: m.id, accept, reason: motif.trim() || undefined },
      {
        onSuccess: () =>
          accept
            ? toast.success('Demande acceptée', 'La session est confirmée et le client prévenu.')
            : toast.info('Demande refusée', 'Le client est prévenu, rien ne lui est prélevé.'),
        onError: (e) => toast.error('La réponse n’a pas été enregistrée', apiMessage(e)),
      },
    )
  return (
    // Ce qui attend un geste : le même encadré que les bandeaux « à traiter » des espaces.
    <section className="rounded-2xl border border-amber/50 bg-[var(--warn-soft)] p-5 lg:p-6">
      <h2 className="font-display text-lg font-bold text-navy">Nouvelle demande de réservation</h2>
      <p className="mt-1 text-sm leading-relaxed text-ink-mid">
        {limite ? `Répondez avant le ${limite}` : 'Répondez dans les 48 heures'} : sans réponse,
        la demande est annulée et le créneau libéré. Le client paie après la session (
        {PAYMENT_METHOD_LABEL[r.paymentMethod]}) ; sa carte est enregistrée.
      </p>
      {m.series && (
        <div className="mt-3 border-t border-amber/40 pt-3">
          <RappelRegulier booking={m} />
        </div>
      )}
      {refus && (
        <label className="mt-4 block text-sm font-semibold text-navy">
          Un mot pour le client <span className="font-normal text-ink-soft">(facultatif)</span>
          {/* `input` n'existait pas : le champ s'affichait sans style. */}
          <textarea
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
            maxLength={500}
            rows={2}
            className="input-base mt-1.5"
          />
        </label>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {!refus ? (
          <>
            <button
              type="button"
              onClick={() => envoyer(true)}
              disabled={repondre.isPending}
              className="btn btn-amber"
            >
              {m.series ? 'Accepter cette session' : 'Accepter la demande'}
            </button>
            <ProposerAutreDate booking={m} disabled={repondre.isPending} />
            <button
              type="button"
              onClick={() => setRefus(true)}
              disabled={repondre.isPending}
              className="btn btn-outline"
            >
              Refuser
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => envoyer(false)}
              disabled={repondre.isPending}
              className="btn btn-navy"
            >
              Confirmer le refus
            </button>
            <button
              type="button"
              onClick={() => setRefus(false)}
              disabled={repondre.isPending}
              className="btn btn-outline"
            >
              Annuler
            </button>
          </>
        )}
      </div>
    </section>
  )
}
