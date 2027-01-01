'use client'

import { useState } from 'react'
import { ChevronLeft, ChevronRight, Clock, Download, FileText, Loader2 } from 'lucide-react'
import { Card, Empty } from '@/components/chef/ChefPage'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import { useToast } from '@/components/shared/Toaster'
import { moneyCents } from '@/lib/api/chef-money'
import { useChefPdf, useMyStatements, type StatementMonth } from '@/lib/api/chef-statements'
import { apiMessage } from '@/lib/api/messages'

const APERCU = 3
const PAR_PAGE = 5

const nomDuMois = (month: string) => {
  const nom = new Date(`${month}-01T00:00:00Z`).toLocaleDateString('fr-FR', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  })
  return nom.charAt(0).toUpperCase() + nom.slice(1)
}

/** « Mes relevés et factures » : un mois par ligne, trois d'abord, puis par pages de cinq. */
export function RelevesEtFactures() {
  const releves = useMyStatements()
  const [tous, setTous] = useState(false)
  const [page, setPage] = useState(0)
  const mois = releves.data ?? []
  const pages = Math.ceil(mois.length / PAR_PAGE)
  const visibles = tous
    ? mois.slice(page * PAR_PAGE, (page + 1) * PAR_PAGE)
    : mois.slice(0, APERCU)

  return (
    <Card
      title={
        <span className="flex items-center gap-1.5">
          Mes relevés et factures
          <InfoPopover label="Relevé ou facture ?">
            Le relevé récapitule le mois ; pour votre comptabilité, utilisez la facture
            d’abonnement et vos autofactures.
          </InfoPopover>
        </span>
      }
    >
      <p className="text-[13px] leading-relaxed text-ink-mid">
        Chaque mois, votre abonnement et les commissions déjà retenues sur vos prestations.
      </p>
      {releves.isPending ? (
        <SkeletonGroup className="mt-3 space-y-2">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-[5.25rem] w-full rounded-2xl" />
          ))}
        </SkeletonGroup>
      ) : releves.isLoadingError ? (
        <p className="mt-3 text-[13px] text-ink-soft">{apiMessage(releves.error)}</p>
      ) : mois.length === 0 ? (
        <Empty text="Votre premier relevé arrivera au début du mois qui suit votre premier versement." />
      ) : (
        <ul className="mt-3 space-y-2">
          {visibles.map((m) => (
            <Mois key={m.month} m={m} />
          ))}
        </ul>
      )}

      {!tous && mois.length > APERCU && (
        <button
          type="button"
          onClick={() => setTous(true)}
          className="mx-auto mt-1 flex min-h-11 items-center text-sm font-semibold text-navy underline underline-offset-2"
        >
          Voir tous les mois
        </button>
      )}
      {tous && pages > 1 && (
        <nav aria-label="Pages des relevés" className="mt-2 flex items-center justify-center gap-2">
          <Fleche
            label="Mois plus récents"
            inactif={page === 0}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </Fleche>
          <span className="tabular-nums text-xs text-ink-mid">
            {page + 1} / {pages}
          </span>
          <Fleche
            label="Mois plus anciens"
            inactif={page === pages - 1}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Fleche>
        </nav>
      )}
    </Card>
  )
}

function Fleche({
  label,
  inactif,
  onClick,
  children,
}: {
  label: string
  inactif: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={inactif}
      onClick={onClick}
      className="flex h-11 w-11 items-center justify-center rounded-full text-navy hover:bg-cream-soft disabled:opacity-40"
    >
      {children}
    </button>
  )
}

function Mois({ m }: { m: StatementMonth }) {
  const nom = nomDuMois(m.month)
  return (
    <li className="flex flex-col gap-3 rounded-2xl bg-cream-soft p-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-sm font-semibold text-navy">
          <FileText className="h-3.5 w-3.5 shrink-0 text-amber-ink" aria-hidden />
          {nom}
        </p>
        {m.subscription.map((a) => (
          <p key={a.id} className="mt-1 text-xs tabular-nums text-ink-mid">
            Abonnement {a.tierLabel} {moneyCents(a.amountTtcCents)} TTC{' '}
            <span className="text-ink-soft">
              ({moneyCents(a.amountHtCents)} HT, TVA{' '}
              {(a.vatRateBps / 100).toLocaleString('fr-FR')} %)
            </span>
          </p>
        ))}
        {m.subscription.length === 0 && (
          <p className="mt-1 text-xs text-ink-mid">Sans abonnement</p>
        )}
        <p className="mt-0.5 text-xs tabular-nums text-ink-mid">
          Commissions retenues {moneyCents(m.commissionCents)} HT
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end">
        {m.statementReady ? (
          <Pdf
            texte="Relevé"
            label={`Relevé, ${nom}`}
            path={`/me/chef/statements/${m.month}/pdf`}
            fileName={`releve-${m.month}.pdf`}
          />
        ) : (
          <AVenir texte="Relevé à venir" />
        )}
        {m.subscription.map((a) =>
          a.invoiceNumber ? (
            <Pdf
              key={a.id}
              texte={m.subscription.length > 1 ? `Facture ${a.tierLabel}` : 'Facture'}
              label={`Facture ${a.invoiceNumber}`}
              path={`/me/chef/subscription/invoices/${a.id}/pdf`}
              fileName={`facture-${a.invoiceNumber.replace(/\//g, '-')}.pdf`}
            />
          ) : (
            <AVenir key={a.id} texte="Facture à venir" />
          ),
        )}
      </div>
    </li>
  )
}

function AVenir({ texte }: { texte: string }) {
  return (
    <span className="flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap px-2 text-xs text-ink-soft sm:flex-none">
      <Clock className="h-3.5 w-3.5" aria-hidden />
      {texte}
    </span>
  )
}

function Pdf({
  texte,
  label,
  path,
  fileName,
}: {
  texte: string
  label: string
  path: string
  fileName: string
}) {
  const toast = useToast()
  const telecharger = useChefPdf()
  return (
    <button
      type="button"
      aria-label={label}
      disabled={telecharger.isPending}
      onClick={() =>
        telecharger.mutate(
          { path, fileName },
          { onError: (e) => toast.error('Le téléchargement a échoué', apiMessage(e)) },
        )
      }
      className="btn btn-outline flex-1 justify-center whitespace-nowrap text-xs sm:flex-none"
    >
      {telecharger.isPending ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
      ) : (
        <Download className="h-3.5 w-3.5" aria-hidden />
      )}
      {texte}
    </button>
  )
}
