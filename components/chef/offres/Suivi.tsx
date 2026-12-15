'use client'

import { useMemo, useState } from 'react'
import { Inbox, Send } from 'lucide-react'
import { Card, Empty } from '@/components/chef/ChefPage'
import StatusBadge, { OfferBadge, type Tone } from '@/components/chef/StatusBadge'
import { InfoPopover } from '@/components/shared/InfoPopover'
import {
  centsToEuros,
  dayLabel,
  useWithdrawOffer,
  type Quote,
  type QuoteOffer,
  type QuoteStatus,
} from '@/lib/api/quotes'

/* ─────────────────────────────────────────────────────────────────────────────
   Le suivi (MajorD, 15/12) : tout ce que le batch cooker a reçu ou envoyé.
   Les demandes des clients, avec ou sans offre, et ses offres, offres libres
   comprises. Une colonne « Type » dit ce qu'est chaque ligne. Cinq lignes par
   page, comme toutes les listes ; les plus récentes d'abord.
   ───────────────────────────────────────────────────────────────────────────── */

const PAR_PAGE = 5

type Type = 'demande' | 'offre' | 'libre'
type Filtre = 'tout' | 'demandes' | 'offres'

type Ligne =
  | { cle: string; type: 'demande'; quote: Quote; quand: string }
  | { cle: string; type: 'offre' | 'libre'; quote: Quote; offer: QuoteOffer; quand: string }

/** L'état d'une demande, vu du batch cooker. */
const DEMANDE: Record<QuoteStatus, { label: string; tone: Tone }> = {
  submitted: { label: 'À répondre', tone: 'warning' },
  in_review: { label: 'À répondre', tone: 'warning' },
  quoted: { label: 'Offre envoyée', tone: 'info' },
  accepted: { label: 'Confirmée', tone: 'success' },
  declined: { label: 'Offre refusée', tone: 'danger' },
  chef_declined: { label: 'Déclinée', tone: 'neutral' },
  cancelled: { label: 'Retirée par le client', tone: 'neutral' },
  closed: { label: 'Sans suite', tone: 'neutral' },
}

const TYPE: Record<Type, { label: string; Icone: typeof Inbox; accent?: boolean }> = {
  demande: { label: 'Demande reçue', Icone: Inbox },
  offre: { label: 'Offre envoyée', Icone: Send },
  libre: { label: 'Offre libre', Icone: Send, accent: true },
}

const jourCourt = (iso: string | null) =>
  iso
    ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'short',
      })
    : '—'

export default function Suivi({ quotes, recherche }: { quotes: Quote[]; recherche: string }) {
  const [filtre, setFiltre] = useState<Filtre>('tout')
  const [page, setPage] = useState(0)

  const lignes = useMemo(() => {
    const out: Ligne[] = []
    for (const quote of quotes) {
      // Une offre libre n'a pas de demande à suivre : seule son offre compte.
      if (!quote.proposedByChef) {
        out.push({ cle: `d-${quote.id}`, type: 'demande', quote, quand: quote.createdAt })
      }
      for (const offer of quote.offers) {
        out.push({
          cle: `o-${offer.id}`,
          type: quote.proposedByChef ? 'libre' : 'offre',
          quote,
          offer,
          quand: offer.createdAt,
        })
      }
    }
    return out.sort((a, b) => b.quand.localeCompare(a.quand))
  }, [quotes])

  const nbDemandes = lignes.filter((l) => l.type === 'demande').length
  const nbOffres = lignes.length - nbDemandes
  const visibles = lignes.filter((l) =>
    filtre === 'tout' ? true : filtre === 'demandes' ? l.type === 'demande' : l.type !== 'demande',
  )
  const pages = Math.max(1, Math.ceil(visibles.length / PAR_PAGE))
  // Une recherche ou un filtre qui raccourcit la liste ramène sur une page qui existe.
  const courante = Math.min(page, pages - 1)
  const tranche = visibles.slice(courante * PAR_PAGE, (courante + 1) * PAR_PAGE)

  const choisir = (f: Filtre) => {
    setFiltre(f)
    setPage(0)
  }

  return (
    <Card
      title="Suivi"
      bandeau
      action={
        lignes.length > 0 && (
          <div role="group" aria-label="Filtrer le suivi" className="flex flex-wrap gap-1.5">
            {(
              [
                ['tout', `Tout (${lignes.length})`],
                ['demandes', `Demandes reçues (${nbDemandes})`],
                ['offres', `Offres envoyées (${nbOffres})`],
              ] as const
            ).map(([valeur, libelle]) => (
              <button
                key={valeur}
                type="button"
                onClick={() => choisir(valeur)}
                aria-pressed={filtre === valeur}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors hover:border-terra ${
                  filtre === valeur
                    ? 'border-navy bg-navy text-white'
                    : 'border-[color:var(--line-strong)] bg-paper text-ink-mid'
                }`}
              >
                {libelle}
              </button>
            ))}
          </div>
        )
      }
    >
      {visibles.length === 0 ? (
        <Empty
          text={
            recherche.trim()
              ? `Rien ne correspond à « ${recherche.trim()} ».`
              : lignes.length === 0
                ? 'Vous n’avez encore reçu aucune demande ni envoyé d’offre.'
                : 'Rien dans cette catégorie.'
          }
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-[rgba(31,42,55,0.08)] text-left text-xs uppercase tracking-[0.12em] text-ink-soft">
                  <th className="pb-2 font-normal">
                    <span className="inline-flex items-center gap-1">
                      Type
                      <InfoPopover label="Que veulent dire les types ?">
                        Demande reçue : un client vous a écrit. Offre envoyée : votre prix sur une
                        demande. Offre libre : une prestation que vous avez proposée vous-même.
                      </InfoPopover>
                    </span>
                  </th>
                  <th className="pb-2 font-normal">Client</th>
                  <th className="pb-2 font-normal">Titre</th>
                  <th className="pb-2 font-normal">Montant</th>
                  <th className="pb-2 font-normal">Date</th>
                  <th className="pb-2 font-normal">Statut</th>
                  <th className="pb-2 font-normal" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(31,42,55,0.06)]">
                {tranche.map((l) => (
                  <LigneSuivi key={l.cle} ligne={l} />
                ))}
              </tbody>
            </table>
          </div>
          {visibles.length > PAR_PAGE && (
            <div className="mt-3 flex items-center justify-between gap-3 text-xs text-ink-soft">
              <span className="tabular-nums">
                {courante * PAR_PAGE + 1} à {Math.min((courante + 1) * PAR_PAGE, visibles.length)}{' '}
                sur {visibles.length}
              </span>
              <span className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setPage(courante - 1)}
                  disabled={courante === 0}
                  className="rounded-full border border-[color:var(--line-strong)] bg-paper px-3 py-1.5 font-semibold text-navy transition-colors hover:border-terra disabled:opacity-45 disabled:hover:border-[color:var(--line-strong)]"
                >
                  Précédent
                </button>
                <button
                  type="button"
                  onClick={() => setPage(courante + 1)}
                  disabled={courante >= pages - 1}
                  className="rounded-full border border-[color:var(--line-strong)] bg-paper px-3 py-1.5 font-semibold text-navy transition-colors hover:border-terra disabled:opacity-45 disabled:hover:border-[color:var(--line-strong)]"
                >
                  Suivant
                </button>
              </span>
            </div>
          )}
        </>
      )}
    </Card>
  )
}

function LigneSuivi({ ligne }: { ligne: Ligne }) {
  const withdraw = useWithdrawOffer()
  const { quote } = ligne
  const { label, Icone, accent } = TYPE[ligne.type]
  const offer = ligne.type === 'demande' ? null : ligne.offer
  const active = offer && (offer.status === 'sent' || offer.status === 'viewed')

  return (
    <tr className="transition-colors hover:bg-[#FBF6EC]">
      <td className="py-3 pr-2">
        <span
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2 py-1 text-xs font-semibold text-navy ${
            accent
              ? 'border-[rgba(243,156,18,0.55)] bg-[#FDF0D5]'
              : 'border-[color:var(--line-strong)] bg-paper'
          }`}
        >
          <Icone className="h-3 w-3" aria-hidden />
          {label}
        </span>
      </td>
      <td className="py-3 pr-2 font-semibold text-navy">{quote.client?.name ?? 'Client'}</td>
      <td className="py-3 pr-2 text-ink-mid">{quote.title}</td>
      <td className="tabular-nums py-3 pr-2">
        {offer ? (
          <span className="font-semibold text-navy">
            {offer.netCents != null ? `net ${centsToEuros(offer.netCents)}` : '—'}
          </span>
        ) : (
          <span className="text-ink-mid">
            {quote.budgetCents != null ? `budget ${centsToEuros(quote.budgetCents)}` : '—'}
          </span>
        )}
      </td>
      <td className="tabular-nums whitespace-nowrap py-3 pr-2 text-ink-mid">
        {jourCourt(offer?.proposedDate ?? quote.desiredDate)}
      </td>
      <td className="py-3 pr-2">
        {offer ? (
          <span className="inline-flex flex-col items-start gap-0.5">
            <OfferBadge status={offer.status} />
            {active && (
              <span className="text-[11px] text-ink-soft">
                jusqu’au {dayLabel(offer.validUntil)}
              </span>
            )}
          </span>
        ) : (
          <StatusBadge tone={DEMANDE[quote.status].tone}>{DEMANDE[quote.status].label}</StatusBadge>
        )}
      </td>
      <td className="py-3 text-right">
        {offer && active && (
          <button
            disabled={withdraw.isPending}
            onClick={() => withdraw.mutate({ quoteId: quote.id, offerId: offer.id })}
            className="hit text-xs font-semibold text-ink-soft hover:text-red-700 disabled:opacity-60"
          >
            {withdraw.isError ? 'Réessayer' : 'Retirer'}
          </button>
        )}
      </td>
    </tr>
  )
}
