'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Card } from '@/components/chef/ChefPage'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import DatePicker from '@/components/shared/DatePicker'
import TimeField, { SlotPicker } from '@/components/shared/TimeField'
import { useToast } from '@/components/shared/Toaster'
import { atTime, dayKey, durationLabel } from '@/lib/time'
import { useOwnSlots } from '@/lib/api/agenda'
import {
  PAYMENT_METHOD_LABEL,
  useAnswerRequest,
  hour,
  longDate,
  useAnswerReschedule,
  useProposeReschedule,
  type Booking,
} from '@/lib/api/bookings'
import { apiMessage } from '@/lib/api/messages'

// ── Déplacer la session ─────────────────────────────────────────────────────

/**
 * Proposer un autre horaire au client.
 *
 * Avant, c'était un `datetime-local` : le batch cooker tapait une date, et
 * découvrait le refus de l'API après l'envoi — journée fermée, créneau déjà
 * pris, moins de 48 h. Ici il choisit dans **ses propres créneaux libres**
 * (`GET /chef/availability/slots`, la même route que voit un client), pour la
 * durée exacte de la prestation. Un horaire qu'on ne peut pas tenir ne
 * s'affiche plus.
 *
 * L'API garde le dernier mot : le délai de 48 h et la disponibilité sont
 * revérifiés à l'envoi, et son message est montré tel quel.
 */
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
              Accepter la demande
            </button>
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

export function RescheduleCard({
  booking: m,
  enAttente,
}: {
  booking: Booking
  enAttente: NonNullable<Booking['reschedule']> | null
}) {
  const toast = useToast()
  const proposer = useProposeReschedule('chef')
  const repondre = useAnswerReschedule('chef')

  const [jour, setJour] = useState<Date | null>(null)
  const [choisi, setChoisi] = useState<string | null>(null)
  /** Repli quand l'API ne propose rien : l'heure se tape, à vos risques. */
  const [heure, setHeure] = useState('09:00')
  const [manuel, setManuel] = useState(false)

  /* La durée de la prestation, pas une durée au hasard : c'est elle qui
     décide quels créneaux sont assez longs. */
  const duree =
    m.endsAt && m.startsAt
      ? Math.max(
        30,
        Math.round(
          (new Date(m.endsAt).getTime() - new Date(m.startsAt).getTime()) / 60_000,
        ),
      )
      : 180

  const slots = useOwnSlots(
    jour ? dayKey(jour) : undefined,
    jour ? dayKey(new Date(jour.getTime() + 86_400_000)) : undefined,
    duree,
  )

  /* L'API refuse tout mouvement à moins de 48 h : autant ne pas proposer ces
     journées. Le lendemain d'aujourd'hui + 2 jours, pour rester du bon côté. */
  const plancher = new Date()
  plancher.setHours(0, 0, 0, 0)
  plancher.setDate(plancher.getDate() + 2)

  const libres = slots.data?.slots ?? []
  const sansHoraire = slots.data?.scheduled === false
  const horaire = manuel && jour ? atTime(jour, heure).toISOString() : choisi

  if (enAttente) {
    return (
      <Card title="Déplacer la session">
        <p className="text-[13px] leading-relaxed text-ink-mid">
          Vous avez proposé le{' '}
          <strong className="font-semibold text-navy">
            {longDate(enAttente.to)} à {hour(enAttente.to)}
          </strong>
          . Le client n’a pas encore répondu.
        </p>
        <button
          onClick={() =>
            repondre.mutate(
              { id: m.id, decision: 'withdrawn' },
              {
                onSuccess: () => toast.info('Proposition retirée'),
                onError: () => toast.error('Le retrait a échoué'),
              },
            )
          }
          disabled={repondre.isPending}
          className="btn btn-outline mt-3 w-full justify-center text-xs"
        >
          Retirer ma proposition
        </button>
      </Card>
    )
  }

  return (
    <Card title="Déplacer la session">
      <p className="text-[13px] leading-relaxed text-ink-mid">
        Vous proposez, le client confirme. Rien ne bouge dans les 48 dernières
        heures — ni l’horaire actuel, ni le nouveau.
      </p>

      <DatePicker
        mode="single"
        selected={jour ?? undefined}
        onSelect={(d) => {
          setJour(d ?? null)
          setChoisi(null)
          setManuel(false)
        }}
        disabled={{ before: plancher }}
        startMonth={plancher}
        className="mx-auto mt-3 w-fit"
      />

      {jour && (
        <div className="mt-3 border-t border-[rgba(31,42,55,0.07)] pt-3">
          <p className="text-[12px] text-ink-soft">
            Créneaux libres de {durationLabel(duree)} le{' '}
            {jour.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}
          </p>

          <div className="mt-2">
            {slots.isPending ? (
              <SkeletonGroup className="flex flex-wrap gap-1.5">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-[2.125rem] w-16 rounded-full" />
                ))}
              </SkeletonGroup>
            ) : manuel ? (
              <TimeField
                id="report-heure"
                label="Heure proposée"
                value={heure}
                onChange={setHeure}
                className="w-32"
              />
            ) : (
              <SlotPicker
                slots={libres}
                value={choisi}
                onSelect={setChoisi}
                empty={
                  sansHoraire
                    ? 'Vous n’avez aucun horaire déclaré : aucun créneau ne peut être proposé.'
                    : 'Aucun créneau de cette durée ce jour-là.'
                }
              />
            )}
          </div>

          <button
            onClick={() => {
              setManuel(!manuel)
              setChoisi(null)
            }}
            className="mt-2 text-[12px] font-semibold text-amber-ink hover:underline"
          >
            {manuel
              ? 'Revenir à mes créneaux libres'
              : 'Proposer une autre heure quand même'}
          </button>
        </div>
      )}

      <button
        onClick={() =>
          horaire &&
          proposer.mutate(
            { id: m.id, startsAt: horaire },
            {
              onSuccess: () => {
                setJour(null)
                setChoisi(null)
                setManuel(false)
                toast.success('Proposition envoyée', 'Le client a 48 h pour répondre.')
              },
              onError: (e) =>
                toast.error(
                  'La proposition a été refusée',
                  apiMessage(e),
                ),
            },
          )
        }
        disabled={!horaire || proposer.isPending}
        className="btn btn-outline mt-3 w-full justify-center text-xs disabled:opacity-55"
      >
        {proposer.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
        {horaire
          ? `Proposer le ${new Date(horaire).toLocaleDateString('fr-FR', {
            day: 'numeric',
            month: 'long',
          })} à ${hour(horaire)}`
          : 'Choisissez une date et un créneau'}
      </button>
    </Card>
  )
}
