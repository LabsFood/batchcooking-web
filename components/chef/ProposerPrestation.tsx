'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { CalendarPlus, Loader2, X } from 'lucide-react'
import DatePicker from '@/components/shared/DatePicker'
import { SlotPicker } from '@/components/shared/TimeField'
import { useToast } from '@/components/shared/Toaster'
import { apiMessage } from '@/lib/api/messages'
import { dayKey } from '@/lib/time'
import { useOwnSlots } from '@/lib/api/agenda'
import { useServiceOffers, offerDuration, offerEuros } from '@/lib/api/service-offers'
import {
  useChefBookings,
  useCreateChefBooking,
  type Booking,
} from '@/lib/api/bookings'
import { useChefQuotes, type QuoteStatus } from '@/lib/api/quotes'
import { useOpenForQuote } from '@/lib/api/messaging'
import { comprisLabel, supplementsLabel } from '@/lib/offres/supplements'
import OffreLibre from '@/components/chef/offres/OffreLibre'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { track } from '@/lib/analytics'

/* ─────────────────────────────────────────────────────────────────────────────
   Proposer une prestation à un client qu'on connaît déjà.

   L'API le permettait depuis le début, aucun écran ne le faisait. C'est
   pourtant le geste le plus courant d'un batch cooker qui tourne : « je repasse
   chez vous jeudi prochain ? » — et jusqu'ici il fallait demander au client
   d'aller le saisir lui-même.

   Ce n'est pas une réservation imposée : elle naît en attente, et **c'est le
   client qui l'accepte ou la refuse** (MajorD, 15/12), dans les 72 heures et au
   plus tard 12 heures avant le début ; acceptée, elle se règle après la séance.
   Le créneau est tenu pendant ce temps. L'écran le dit, parce qu'un batch cooker
   qui croit avoir bloqué sa journée et voit la prestation disparaître
   trois jours plus tard ne recommencera pas.

   Les clients proposés sont ceux des prestations et ceux des demandes sur-mesure
   (03/12) : l'API n'accepte que des gens avec qui une relation existe déjà, une
   prestation ou une conversation. Une demande ouvre le droit à la conversation,
   mais elle ne naît qu'au premier usage : on l'ouvre juste avant d'envoyer.

   Depuis le 14/12, le batch cooker peut aussi partir d'une offre libre
   (`OffreLibre`) : une demande sur mesure qu'il écrit et chiffre lui-même, que
   le client accepte comme une offre reçue. La formule reste le parcours
   ci-dessous, inchangé.
   ───────────────────────────────────────────────────────────────────────────── */

/** Une demande retirée, déclinée ou classée n'ouvre pas de conversation. */
const DEMANDE_OUVERTE = new Set<QuoteStatus>([
  'submitted',
  'in_review',
  'quoted',
  'accepted',
  'declined',
])

export default function ProposerPrestation() {
  const [ouvert, setOuvert] = useState(false)

  return (
    <>
      <button onClick={() => setOuvert(true)} className="btn btn-primary text-sm">
        <CalendarPlus className="h-4 w-4" aria-hidden />
        Proposer une prestation
      </button>

      {ouvert && <Formulaire onClose={() => setOuvert(false)} />}
    </>
  )
}

function Formulaire({ onClose }: { onClose: () => void }) {
  const toast = useToast()
  const offres = useServiceOffers()
  const passees = useChefBookings({ limit: 100 })
  const demandes = useChefQuotes()
  const ouvrirConversation = useOpenForQuote()
  const creer = useCreateChefBooking()

  const [clientId, setClientId] = useState('')
  const [mode, setMode] = useState<'formule' | 'libre'>('formule')
  const [offerId, setOfferId] = useState('')
  const [jour, setJour] = useState<Date | undefined>()
  const [debut, setDebut] = useState<string | null>(null)
  const [personnes, setPersonnes] = useState(2)
  const [notes, setNotes] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)

  /**
   * Les clients d'une prestation, puis ceux d'une demande sur-mesure, sans
   * doublon. `demande` : connu par sa demande seulement.
   */
  const clients = useMemo(() => {
    const vus = new Map<string, { nom: string; demande?: string }>()
    for (const b of (passees.data?.data ?? []) as Booking[]) {
      if (b.client?.id) vus.set(b.client.id, { nom: b.client.name ?? 'Client' })
    }
    for (const q of demandes.data ?? []) {
      if (q.client?.id && !vus.has(q.client.id) && DEMANDE_OUVERTE.has(q.status)) {
        vus.set(q.client.id, { nom: q.client.name || 'Client', demande: q.id })
      }
    }
    return [...vus]
      .map(([id, v]) => ({ id, ...v }))
      .sort((x, y) => x.nom.localeCompare(y.nom, 'fr'))
  }, [passees.data, demandes.data])

  const offresActives = (offres.data ?? []).filter((o) => o.active)
  const offre = offresActives.find((o) => o.id === offerId)
  const duree = offre?.durationMinutes ?? 0

  // La fin est exclue par l'API : la journée va jusqu'au lendemain. Avec deux fois
  // le même jour, la période était vide et aucun créneau ne s'affichait jamais.
  const creneaux = useOwnSlots(
    jour ? dayKey(jour) : undefined,
    jour ? dayKey(new Date(jour.getFullYear(), jour.getMonth(), jour.getDate() + 1)) : undefined,
    duree,
  )

  const pret = clientId && offerId && debut
  // Un bouton grisé dit ce qu'il attend.
  const manque = [
    !clientId && 'un client',
    !offerId && 'une formule',
    offerId && !debut && 'un créneau',
  ].filter(Boolean)
  const [aujourdhui] = useState(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d
  })

  async function envoyer() {
    if (!pret || ouvrirConversation.isPending) return
    setErreur(null)
    const demande = clients.find((c) => c.id === clientId)?.demande
    if (demande) {
      try {
        await ouvrirConversation.mutateAsync(demande)
      } catch (e) {
        setErreur(apiMessage(e, 'La prestation n’a pas pu être créée.'))
        return
      }
    }
    creer.mutate(
      {
        clientId,
        serviceOfferId: offerId,
        startsAt: debut,
        persons: personnes,
        // Une offre sans courses : c'est le client qui les fait, et il lit sa liste.
        ...(offre && !offre.shoppingIncluded ? { shoppingByClient: true } : {}),
        notes: notes.trim() || undefined,
      },
      {
        onSuccess: () => {
          track('chef_booking_proposed', { persons: personnes })
          toast.success(
            'Proposition envoyée',
            'Votre client l’accepte ou la refuse dans les 72 heures. D’ici là, le créneau lui est réservé.',
          )
          onClose()
        },
        onError: (e) =>
          setErreur(apiMessage(e, 'La prestation n’a pas pu être créée.')),
      },
    )
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Proposer une prestation"
      className="fixed inset-0 z-50 flex items-end justify-center bg-navy/40 p-0 backdrop-blur-sm sm:items-center sm:p-6"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-paper p-6 sm:rounded-2xl">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-navy">
              Proposer une prestation
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-mid">
              {mode === 'libre'
                ? 'Votre client reçoit l’offre dans ses demandes sur mesure et l’accepte, ou la refuse, avant qu’elle n’expire.'
                : 'Votre client l’accepte ou la refuse dans les 72 heures, et la règle après la séance. D’ici là, le créneau lui est réservé.'}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Fermer"
            className="hit shrink-0 rounded-full p-1.5 text-ink-soft transition-colors hover:bg-cream-soft hover:text-navy"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="space-y-4">
          <label className="block text-sm font-semibold text-navy">
            Client
            <select
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="input-base mt-1.5"
            >
              <option value="">Choisissez un client</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.demande ? `${c.nom} (demande sur-mesure)` : c.nom}
                </option>
              ))}
            </select>
            {clients.length === 0 && !passees.isPending && !demandes.isPending && (
              <span className="mt-1.5 block text-[13px] font-normal text-ink-soft">
                Vous n’avez pas encore de client. Vous pourrez choisir ceux qui ont
                réservé avec vous ou vous ont envoyé une demande sur-mesure.
              </span>
            )}
          </label>

          <div>
            <div className="mb-1.5 flex items-center gap-1">
              <p className="text-sm font-semibold text-navy">Partir de</p>
              <InfoPopover label="Formule ou offre libre ?">
                Offre libre : vous fixez vous-même le contenu et le prix, comme une demande
                sur mesure. Une formule reprend la durée et le prix de Mes tarifs.
              </InfoPopover>
            </div>
            <div
              role="group"
              aria-label="Partir de"
              className="grid grid-cols-2 gap-1 rounded-full bg-cream-soft p-1"
            >
              {(
                [
                  ['formule', 'Une de mes formules'],
                  ['libre', 'Offre libre'],
                ] as const
              ).map(([valeur, libelle]) => (
                <button
                  key={valeur}
                  type="button"
                  onClick={() => setMode(valeur)}
                  aria-pressed={mode === valeur}
                  // Survol : contour terracotta, comme les autres choix du site.
                  className={`rounded-full border px-3 py-2 text-[13px] font-semibold transition-colors hover:border-terra focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terra ${
                    mode === valeur
                      ? 'border-transparent bg-paper text-navy shadow-sm'
                      : 'border-transparent text-ink-mid hover:text-navy'
                  }`}
                >
                  {libelle}
                </button>
              ))}
            </div>
          </div>

          {mode === 'libre' ? (
            <OffreLibre
              clientId={clientId}
              clientName={clients.find((c) => c.id === clientId)?.nom ?? 'votre client'}
              onClose={onClose}
            />
          ) : (
            <>
              <label className="block text-sm font-semibold text-navy">
                Formule
                <select
                  value={offerId}
                  onChange={(e) => {
                    setOfferId(e.target.value)
                    setDebut(null)
                  }}
                  className="input-base mt-1.5"
                >
                  <option value="">Choisissez une formule</option>
                  {offresActives.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name} — {offerDuration(o.durationMinutes)}, {offerEuros(o.priceCents)}
                    </option>
                  ))}
                </select>
                {offresActives.length === 0 && !offres.isPending && (
                  <span className="mt-1.5 block text-[13px] font-normal text-ink-soft">
                    Créez d’abord une formule dans Mes tarifs : c’est elle qui donne
                    la durée et le prix.
                  </span>
                )}
              </label>

              {offre && (
                <div>
                  <p className="mb-1.5 text-sm font-semibold text-navy">Quand</p>
                  <DatePicker
                    mode="single"
                    selected={jour}
                    disabled={{ before: aujourdhui }}
                    startMonth={aujourdhui}
                    onSelect={(d: Date | undefined) => {
                      setJour(d)
                      setDebut(null)
                    }}
                  />
                  {jour && (
                    <div className="mt-3">
                      {creneaux.isPending ? (
                        <p className="text-[13px] text-ink-soft">Recherche des créneaux…</p>
                      ) : creneaux.isLoadingError ? (
                        <p className="text-[13px] text-red-700">
                          Vos créneaux n’ont pas pu être lus.{' '}
                          <button
                            type="button"
                            onClick={() => creneaux.refetch()}
                            className="font-semibold underline"
                          >
                            Réessayer
                          </button>
                        </p>
                      ) : creneaux.data?.scheduled === false ? (
                        <p className="text-[13px] text-ink-soft">
                          Vous n’avez pas encore d’horaires : posez-les dans votre{' '}
                          <Link href="/espace-chef/agenda" className="font-semibold underline">
                            agenda
                          </Link>
                          .
                        </p>
                      ) : (creneaux.data?.slots ?? []).length === 0 ? (
                        <p className="text-[13px] text-ink-soft">
                          Aucun créneau libre ce jour-là pour cette durée.
                        </p>
                      ) : (
                        <SlotPicker
                          slots={creneaux.data?.slots ?? []}
                          value={debut}
                          onSelect={setDebut}
                        />
                      )}
                    </div>
                  )}
                </div>
              )}

              <label className="block text-sm font-semibold text-navy">
                Personnes
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={personnes}
                  onChange={(e) => setPersonnes(Number(e.target.value))}
                  className="input-base mt-1.5 sm:max-w-[10rem]"
                />
                {offre?.supplements && (
                  <span className="mt-1.5 block text-[13px] font-normal text-ink-soft">
                    {comprisLabel(offre.supplements)}, puis {supplementsLabel(offre.supplements)}.
                  </span>
                )}
                <span className="mt-1.5 block text-[13px] font-normal text-ink-soft">
                  La séance a lieu à l’adresse de votre client, celle de son profil.
                </span>
              </label>

              <label className="block text-sm font-semibold text-navy">
                Note pour votre client
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  placeholder="Ce que vous proposez de cuisiner, ce qu’il faut prévoir…"
                  className="input-base mt-1.5 resize-y"
                />
              </label>

              {erreur && (
                <p role="alert" className="text-[13px] leading-relaxed text-red-700">
                  {erreur}
                </p>
              )}

              {manque.length > 0 && (
                <p className="text-[13px] text-ink-soft">
                  Pour envoyer, choisissez {manque.join(', ').replace(/, ([^,]*)$/, ' et $1')}.
                </p>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={envoyer}
                  disabled={!pret || creer.isPending || ouvrirConversation.isPending}
                  className="btn btn-primary text-sm disabled:opacity-50"
                >
                  {(creer.isPending || ouvrirConversation.isPending) && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  )}
                  Envoyer la proposition
                </button>
                <button onClick={onClose} className="btn btn-ghost text-sm">
                  Annuler
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
