'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { AlertTriangle, Mail, MapPin, Phone } from 'lucide-react'
import StatusBadge, { OfferBadge } from '@/components/chef/StatusBadge'
import { Accordeon } from '@/components/sessions/Accordeon'
import { Surligne } from '@/components/sessions/Surligne'
import OfferDishes from '@/components/shared/OfferDishes'
import {
  SLOT_LABEL,
  centsToEuros,
  dayLabel,
  useDeclineQuote,
  type Quote,
  type QuoteOffer,
} from '@/lib/api/quotes'
import { eurosDits, eurosExacts } from '@/lib/chef/argent'
import { refusDit } from './refus'

/* Les lignes d'« Offres sur-mesure » : une demande à traiter, une offre en attente du
   client, une prestation née d'une offre acceptée. */

export type Ligne = { ouvert: boolean; basculer: () => void; fermer: () => void; recherche: string }

const ilYA = (iso: string) => {
  const jours = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  return jours <= 0 ? 'reçue aujourd’hui' : jours === 1 ? 'reçue hier' : `reçue il y a ${jours} j`
}

const quandDemande = (quote: Quote) =>
  quote.desiredDate
    ? `${dayLabel(quote.desiredDate)}${quote.timeSlot ? `, ${SLOT_LABEL[quote.timeSlot].split(' (')[0].toLowerCase()}` : ''}`
    : 'date libre'

/** Le titre d'une ligne, son statut, et ce qu'on lit replié. */
function Entete({
  titre,
  recherche,
  statut,
  children,
}: {
  titre: string
  recherche: string
  statut: ReactNode
  children: ReactNode
}) {
  return (
    <>
      <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="font-display text-base font-bold text-navy">
          <Surligne texte={titre} recherche={recherche} />
        </span>
        {statut}
      </p>
      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-ink-mid">{children}</p>
    </>
  )
}

const Point = () => <span aria-hidden className="text-ink-soft">·</span>

/** Ce que paie le client, puis ce que le batch cooker encaisse. */
export function PrixOffre({ offre }: { offre: Pick<QuoteOffer, 'clientPriceCents' | 'netCents'> }) {
  return (
    <span className="tabular-nums">
      <span className="font-semibold text-navy">{eurosDits(offre.clientPriceCents)} TTC</span>
      {offre.netCents != null && ` (net ${eurosExacts(offre.netCents)})`}
    </span>
  )
}

/** Les allergies restent visibles repliées : c'est une information de sécurité. */
export function Allergies({ liste }: { liste: string[] }) {
  return (
    <>
      {liste.map((a) => (
        <span
          key={a}
          className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700"
        >
          <AlertTriangle className="h-3 w-3" aria-hidden />
          {a}
        </span>
      ))}
    </>
  )
}

function Detail({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]">
      {items.map(([label, valeur]) => (
        <div key={label} className="contents">
          <dt className="text-ink-soft">{label}</dt>
          <dd className="font-semibold text-navy">{valeur}</dd>
        </div>
      ))}
    </dl>
  )
}

/* ── Une demande à traiter ────────────────────────────────────────────────── */

export function RequestItem({ quote, onCompose, recherche, ...ligne }: { quote: Quote; onCompose: () => void } & Ligne) {
  const decline = useDeclineQuote()
  const [declining, setDeclining] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const lastDeclined = quote.status === 'declined' ? quote.offers.find((o) => o.status === 'declined') : null

  return (
    <Accordeon
      {...ligne}
      accent={!lastDeclined}
      entete={
        <Entete
          titre={quote.title}
          recherche={recherche}
          statut={
            <StatusBadge tone={lastDeclined ? 'danger' : 'warning'}>
              {lastDeclined ? 'Offre refusée' : 'À répondre'}
            </StatusBadge>
          }
        >
          <span>
            <Surligne texte={quote.client?.name ?? 'Client'} recherche={recherche} />
          </span>
          <Point />
          <strong className="font-semibold text-navy">{quandDemande(quote)}</strong>
          <Point />
          <span>
            {quote.persons} pers. · {quote.mealsCount} plats
          </span>
          {quote.address.city && (
            <>
              <Point />
              <span>
                <Surligne texte={quote.address.city} recherche={recherche} />
              </span>
            </>
          )}
          {quote.budgetCents != null && (
            <>
              <Point />
              <span>budget {centsToEuros(quote.budgetCents)}</span>
            </>
          )}
          {quote.allergies.length > 0 && (
            <span className="ml-1 inline-flex flex-wrap gap-1">
              <Allergies liste={quote.allergies} />
            </span>
          )}
        </Entete>
      }
      actions={
        <>
          <span className="hidden text-xs text-ink-soft sm:inline">{ilYA(quote.createdAt)}</span>
          <button onClick={onCompose} className="btn btn-outline px-4 py-2 text-xs">
            {lastDeclined ? 'Nouvelle offre' : 'Composer'}
          </button>
        </>
      }
    >
      <div className="grid gap-5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-soft">La demande</p>
          <p className="mt-1.5 whitespace-pre-line text-[13px] leading-relaxed text-ink-mid">{quote.brief}</p>
          {lastDeclined?.declineReason && (
            <p className="mt-3 rounded-xl bg-cream-soft px-3 py-2 text-[13px] text-ink-mid">
              <span className="font-semibold text-navy">Le client a refusé votre offre :</span>{' '}
              {lastDeclined.declineReason}
            </p>
          )}
        </div>
        <div>
          <Detail
            items={[
              ['Cuisine', quote.cuisine],
              ['Régime', quote.diet.length ? quote.diet.join(', ') : 'Aucun'],
              ['Allergies', quote.allergies.length ? quote.allergies.join(', ') : 'Aucune déclarée'],
              [
                'Adresse',
                [quote.address.postalCode, quote.address.city].filter(Boolean).join(' ') || '—',
              ],
              ['Budget', quote.budgetCents != null ? centsToEuros(quote.budgetCents) : 'Non précisé'],
              ['Reçue le', dayLabel(quote.createdAt)],
            ]}
          />

          {error && (
            <p role="alert" className="mt-3 text-xs text-red-700">
              {error}
            </p>
          )}

          {declining ? (
            <div className="mt-4 space-y-2">
              <textarea
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={1000}
                placeholder="Pourquoi déclinez-vous ? (facultatif, lu par l’équipe Lab’s Food)"
                className="input-base resize-none text-xs"
              />
              <div className="flex gap-3 text-xs">
                <button
                  disabled={decline.isPending}
                  onClick={() =>
                    decline.mutate(
                      { quoteId: quote.id, reason: reason.trim() || undefined },
                      { onError: (cause) => setError(refusDit(cause, 'La demande n’a pas pu être déclinée.')) },
                    )
                  }
                  className="font-semibold text-red-700 disabled:opacity-60"
                >
                  Confirmer : je décline
                </button>
                <button onClick={() => setDeclining(false)} className="font-semibold text-ink-mid">
                  Annuler
                </button>
              </div>
              <p className="text-xs text-ink-soft">
                La demande quittera votre liste : l’équipe la confiera à un autre batch cooker.
              </p>
            </div>
          ) : (
            <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
              <button
                onClick={() => setDeclining(true)}
                className="hit font-semibold text-ink-soft hover:text-red-700"
              >
                Décliner la demande
              </button>
              <Link
                href={`/espace-chef/messagerie?quote=${quote.id}`}
                className="font-semibold text-navy underline underline-offset-[3px] hover:text-amber-ink"
              >
                Écrire au client
              </Link>
            </p>
          )}
        </div>
      </div>
    </Accordeon>
  )
}

/* ── Une offre en attente du client ───────────────────────────────────────── */

export function WaitingItem({ quote, recherche, ...ligne }: { quote: Quote } & Ligne) {
  const offer = quote.activeOffer
  return (
    <Accordeon
      {...ligne}
      entete={
        <Entete titre={quote.title} recherche={recherche} statut={offer && <OfferBadge status={offer.status} />}>
          <span>
            <Surligne texte={quote.client?.name ?? 'Client'} recherche={recherche} />
          </span>
          <Point />
          <span>{offer?.proposedDate ? dayLabel(offer.proposedDate) : quandDemande(quote)}</span>
          <Point />
          <span>
            {quote.persons} pers. · {offer?.dishes?.length ?? 0} plats
          </span>
          {quote.address.city && (
            <>
              <Point />
              <span>
                <Surligne texte={quote.address.city} recherche={recherche} />
              </span>
            </>
          )}
          {offer && (
            <>
              <Point />
              <PrixOffre offre={offer} />
            </>
          )}
          {offer && (
            <>
              <Point />
              <span>valable jusqu’au {dayLabel(offer.validUntil)}</span>
            </>
          )}
          {quote.allergies.length > 0 && (
            <span className="ml-1 inline-flex flex-wrap gap-1">
              <Allergies liste={quote.allergies} />
            </span>
          )}
        </Entete>
      }
    >
      <OfferDishes
        dishes={offer?.dishes ?? []}
        allergy={offer?.allergy}
        viewer="chef"
        talkHref={`/espace-chef/messagerie?quote=${quote.id}`}
      />
    </Accordeon>
  )
}

/* ── Une prestation née d'une offre acceptée ──────────────────────────────── */

export function ConfirmedItem({ quote, recherche, ...ligne }: { quote: Quote } & Ligne) {
  const accepted = quote.offers.find((o) => o.status === 'accepted')
  const quand = quote.booking
    ? new Date(quote.booking.startsAt).toLocaleString('fr-FR', {
        weekday: 'short',
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Europe/Paris',
      })
    : null
  return (
    <Accordeon
      {...ligne}
      entete={
        <Entete titre={quote.title} recherche={recherche} statut={<StatusBadge tone="success">Confirmée</StatusBadge>}>
          <span>
            <Surligne texte={quote.client?.name ?? 'Client'} recherche={recherche} />
          </span>
          {quand && (
            <>
              <Point />
              <strong className="font-semibold text-navy">{quand}</strong>
            </>
          )}
          {quote.address.city && (
            <>
              <Point />
              <span>
                <Surligne texte={quote.address.city} recherche={recherche} />
              </span>
            </>
          )}
          {accepted && (
            <>
              <Point />
              <PrixOffre offre={accepted} />
            </>
          )}
          {quote.booking?.reference && (
            <>
              <Point />
              <span className="font-mono text-xs text-ink-soft">
                <Surligne texte={quote.booking.reference} recherche={recherche} />
              </span>
            </>
          )}
          {quote.allergies.length > 0 && (
            <span className="ml-1 inline-flex flex-wrap gap-1">
              <Allergies liste={quote.allergies} />
            </span>
          )}
        </Entete>
      }
    >
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="space-y-1.5 text-[13px] text-ink-mid">
          <p className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 text-amber-ink" aria-hidden />
            {[quote.address.line, quote.address.postalCode, quote.address.city].filter(Boolean).join(', ')}
          </p>
          {quote.client?.phone && (
            <p className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 text-amber-ink" aria-hidden /> {quote.client.phone}
            </p>
          )}
          {quote.client?.email && (
            <p className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 text-amber-ink" aria-hidden /> {quote.client.email}
            </p>
          )}
        </div>
        {accepted && <OfferDishes dishes={accepted.dishes ?? []} allergy={accepted.allergy} viewer="chef" />}
      </div>
    </Accordeon>
  )
}
